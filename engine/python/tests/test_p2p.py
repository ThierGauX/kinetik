from __future__ import annotations

import base64
import hashlib
import json
import tempfile
import threading
import time
import unittest
import urllib.request
from pathlib import Path

from kinetik_engine.p2p import BlockCrdtDocument, FileTransferStore, SecurityManager
from kinetik_engine.server import EngineService, create_stdlib_http_server


def _wait_until(predicate, timeout: float = 5.0, interval: float = 0.05) -> bool:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if predicate():
            return True
        time.sleep(interval)
    return False


class TestP2PSecurity(unittest.TestCase):
    def test_pin_pairing_lockout_and_hmac_tokens(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            sec = SecurityManager(Path(tmp), initial_peer_name="Gauthier")
            pin = sec.pin_code
            self.assertEqual(len(pin), 6)

            # Mauvais PIN
            bad = sec.verify_pin_and_pair("000000", "Intrus")
            self.assertFalse(bad["ok"])

            # Bon PIN
            ok = sec.verify_pin_and_pair(pin, "Aubin", peer_id="peer-aubin")
            self.assertTrue(ok["ok"])
            token = ok["sessionToken"]

            # Vérification HMAC valide
            payload = sec.verify_token(token)
            self.assertIsNotNone(payload)
            assert payload is not None
            self.assertEqual(payload["sub"], "peer-aubin")

            # Token altéré rejeté
            self.assertIsNone(sec.verify_token(token + "x"))

            # Révocation invalide le token
            self.assertTrue(sec.revoke_peer("peer-aubin"))
            self.assertIsNone(sec.verify_token(token))
            self.assertEqual(len(sec.list_trusted_peers()), 0)

            # Anti-brute-force lockout après 5 échecs
            for _ in range(5):
                sec.verify_pin_and_pair("999999", "Bot")
            locked = sec.verify_pin_and_pair(pin, "Gauthier")
            self.assertFalse(locked["ok"])
            self.assertIn("Trop de tentatives", locked["error"])


class TestP2PCrdt(unittest.TestCase):
    def test_convergence_tombstones_and_idempotence(self) -> None:
        a = BlockCrdtDocument("peer-a")
        b = BlockCrdtDocument("peer-b")

        op1 = {"op": "upsert_block", "blockId": "b1", "block": {"id": "b1", "content": "Hello"}, "orderKey": "00000000", "actor": "peer-a", "lamport": 2}
        op2 = {"op": "upsert_block", "blockId": "b2", "block": {"id": "b2", "content": "World"}, "orderKey": "00000001", "actor": "peer-b", "lamport": 2}
        op3_del = {"op": "delete_block", "blockId": "b1", "actor": "peer-b", "lamport": 5}
        op_stale = {"op": "upsert_block", "blockId": "b1", "block": {"id": "b1", "content": "Old"}, "orderKey": "00000000", "actor": "peer-a", "lamport": 3}

        # Ordres d'arrivée différents + doublon
        a.apply_delta([op1, op2, op3_del, op_stale, op2])
        b.apply_delta([op_stale, op3_del, op2, op1, op3_del])

        doc_a = a.materialize_document()
        doc_b = b.materialize_document()
        assert doc_a is not None and doc_b is not None

        # b1 ne doit pas ressusciter malgré op_stale reçu après op3_del
        self.assertEqual([blk["id"] for blk in doc_a["blocks"]], ["b2"])
        self.assertEqual([blk["id"] for blk in doc_b["blocks"]], ["b2"])

        # Vérification snapshot merge
        c = BlockCrdtDocument("peer-c")
        self.assertTrue(c.apply_snapshot(a.export_snapshot()))
        doc_c = c.materialize_document()
        assert doc_c is not None
        self.assertEqual([blk["id"] for blk in doc_c["blocks"]], ["b2"])

    def test_move_block_order(self) -> None:
        doc = BlockCrdtDocument("peer-a")
        doc.apply_delta([
            {"op": "upsert_block", "blockId": "b1", "block": {"id": "b1"}, "orderKey": "00000001", "actor": "peer-a", "lamport": 2},
            {"op": "upsert_block", "blockId": "b2", "block": {"id": "b2"}, "orderKey": "00000002", "actor": "peer-a", "lamport": 2},
            {"op": "move_block", "blockId": "b2", "orderKey": "00000000", "actor": "peer-a", "lamport": 3},
        ])
        mat = doc.materialize_document()
        assert mat is not None
        self.assertEqual([b["id"] for b in mat["blocks"]], ["b2", "b1"])


class TestP2PFileTransfer(unittest.TestCase):
    def test_chunked_upload_and_sha256_verification(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            store = FileTransferStore(Path(tmp))
            raw = b"Kinetik P2P chunk payload! " * 5000  # ~135 Ko
            sha = hashlib.sha256(raw).hexdigest()
            chunk_size = 50_000
            chunks = [raw[i : i + chunk_size] for i in range(0, len(raw), chunk_size)]

            init = store.init_chunked_upload("data.bin", len(raw), len(chunks), "Gauthier", sha)
            self.assertTrue(init["ok"])
            uid = init["uploadId"]

            for idx, chunk in enumerate(chunks):
                res = store.write_chunk(uid, idx, base64.b64encode(chunk).decode("ascii"))
                self.assertTrue(res["ok"])

            fin = store.finalize_upload(uid)
            self.assertTrue(fin["ok"])
            self.assertTrue(fin["file"]["verified"])
            self.assertEqual(fin["file"]["sha256"], sha)

            # Lecture intégrale identique
            fid = fin["file"]["id"]
            got_name, got_bytes = store.get_file_bytes(fid)  # type: ignore[misc]
            self.assertEqual(got_name, "data.bin")
            self.assertEqual(got_bytes, raw)

            # Upload corrompu rejeté
            bad_init = store.init_chunked_upload("bad.bin", 4, 1, "Aubin", "0" * 64)
            store.write_chunk(bad_init["uploadId"], 0, base64.b64encode(b"abcd").decode("ascii"))
            bad_fin = store.finalize_upload(bad_init["uploadId"])
            self.assertFalse(bad_fin["ok"])
            self.assertIn("SHA-256", bad_fin["error"])


class TestP2PTwoNodeWebSocketIntegration(unittest.TestCase):
    def test_two_nodes_pair_chat_and_crdt_over_websocket(self) -> None:
        with tempfile.TemporaryDirectory() as tmp1, tempfile.TemporaryDirectory() as tmp2:
            svc1 = EngineService(workspace_dir=tmp1, host_port=0, enable_udp_beacon=False)
            svc2 = EngineService(workspace_dir=tmp2, host_port=0, enable_udp_beacon=False)
            srv1 = create_stdlib_http_server("127.0.0.1", 0, svc1)
            srv2 = create_stdlib_http_server("127.0.0.1", 0, svc2)
            port1 = srv1.server_address[1]
            port2 = srv2.server_address[1]
            svc1.lan.host_port = port1
            svc2.lan.host_port = port2
            svc1.lan.discovery.host_port = port1
            svc2.lan.discovery.host_port = port2

            t1 = threading.Thread(target=srv1.serve_forever, daemon=True)
            t2 = threading.Thread(target=srv2.serve_forever, daemon=True)
            t1.start()
            t2.start()

            try:
                # 1. Node 2 découvre manuellement Node 1
                probe = svc2.lan.discovery.probe_peer("127.0.0.1", port1)
                self.assertTrue(probe["ok"])

                # 2. Node 2 s'appaire avec le PIN de Node 1 et ouvre le WebSocket P2P
                pair_res = svc2.lan.connect_to_peer("127.0.0.1", port1, svc1.lan.pin_code, "Aubin")
                self.assertTrue(pair_res["ok"], pair_res)

                connected = _wait_until(
                    lambda: any(
                        link["state"] == "connected"
                        for link in svc2.lan.p2p_status()["outboundLinks"]
                    )
                )
                self.assertTrue(connected, svc2.lan.p2p_status()["outboundLinks"])

                # 3. Propagation temps réel du chat Node 1 -> Node 2 via WebSocket
                svc1.lan.add_chat_message("Gauthier", "Ping P2P en direct !")
                got_chat = _wait_until(
                    lambda: any(
                        "Ping P2P en direct !" in m["text"]
                        for m in svc2.lan.status()["chatMessages"]
                    )
                )
                self.assertTrue(got_chat)

                # 4. Propagation temps réel d'un document CRDT Node 1 -> Node 2 via WebSocket
                svc1.lan.sync_document_crdt(
                    {
                        "id": "doc-p2p",
                        "title": "Cours Quantique Duo",
                        "blocks": [{"id": "blk-1", "type": "paragraph", "content": "Psi(x)"}],
                        "revision": 1,
                    },
                    peer_id=svc1.lan.peer_id,
                )
                got_doc = _wait_until(
                    lambda: (
                        svc2.lan.get_shared_document() is not None
                        and svc2.lan.get_shared_document().get("title") == "Cours Quantique Duo"
                        and len(svc2.lan.get_shared_document().get("blocks", [])) == 1
                    )
                )
                self.assertTrue(got_doc)

                # 5. Suppression tombstone propagée via endpoint REST -> WebSocket
                opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
                req = urllib.request.Request(
                    f"http://127.0.0.1:{port1}/api/v1/p2p/crdt/delete-block",
                    data=json.dumps({"blockId": "blk-1"}).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with opener.open(req, timeout=3.0) as resp:
                    self.assertEqual(resp.status, 200)

                deleted_on_node2 = _wait_until(
                    lambda: (
                        svc2.lan.get_shared_document() is not None
                        and len(svc2.lan.get_shared_document().get("blocks", [])) == 0
                    )
                )
                self.assertTrue(deleted_on_node2)

                # 6. Système d'amis, QR Code Apple AirDrop & page /drop
                self.assertTrue(svc1.lan.friends.friend_code.startswith("KNTK-"))
                self_add = svc1.lan.friends.add_friend("Moi", friend_code=svc1.lan.friends.friend_code)
                self.assertFalse(self_add["ok"])
                added = svc1.lan.friends.add_friend("Aubin", friend_code=svc2.lan.friends.friend_code)
                self.assertTrue(added["ok"])
                self.assertEqual(len(svc1.lan.friends.list_friends()), 1)

                with opener.open(f"http://127.0.0.1:{port1}/drop", timeout=3.0) as resp:
                    self.assertEqual(resp.status, 200)
                    drop_html = resp.read().decode("utf-8")
                    self.assertIn("Kinetik AirDrop", drop_html)

                with opener.open(f"http://127.0.0.1:{port1}/api/v1/p2p/drop/qr.svg", timeout=3.0) as resp:
                    self.assertEqual(resp.status, 200)
                    qr_svg = resp.read().decode("utf-8")
                    self.assertIn("<svg", qr_svg)
                    self.assertIn("<rect", qr_svg)

                # 7. Curseur temps réel & réaction chat
                cur = svc1.lan.update_cursor(svc1.lan.peer_id, "Gauthier", 0.42, 0.73, clicking=True)
                self.assertAlmostEqual(cur["x"], 0.42)
                got_cursor = _wait_until(
                    lambda: any(
                        c["peerId"] == svc1.lan.peer_id for c in svc2.lan.get_cursors()
                    )
                )
                self.assertTrue(got_cursor)

                first_msg_id = svc1.lan.status()["chatMessages"][-1]["id"]
                reacted = svc1.lan.react_to_chat_message(first_msg_id, "⚡", "Gauthier")
                self.assertIsNotNone(reacted)
                self.assertIn("⚡", reacted["reactions"])

                # 8. Déconnexion propre
                self.assertTrue(svc2.lan.disconnect_peer(svc1.lan.peer_id))
            finally:
                svc1.lan.close()
                svc2.lan.close()
                srv1.shutdown()
                srv2.shutdown()
                srv1.server_close()
                srv2.server_close()


if __name__ == "__main__":
    unittest.main()
