from __future__ import annotations

import base64
import http.client
import json
import tempfile
import threading
import unittest
from unittest.mock import patch
from pathlib import Path

from kinetik_engine.ai import HybridAiRouter
from kinetik_engine.exports import render_standalone_html
from kinetik_engine.ipynb import ipynb_to_kntk, kntk_to_ipynb
from kinetik_engine.kernel import InProcessKernel
from kinetik_engine.server import EngineService, create_stdlib_http_server
from kinetik_engine.workspace import WorkspaceStore


class TestPhase1WorkspaceAndPhase2Jupyter(unittest.TestCase):
    def test_workspace_store_crud(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            store = WorkspaceStore(Path(tmp))
            saved = store.save_document(
                {
                    "id": "doc-physique",
                    "title": "Cours de Mécanique",
                    "subtitle": "Gauthier & Aubin",
                    "blocks": [{"id": "b1", "type": "paragraph", "content": "Bonjour"}],
                }
            )
            self.assertEqual(saved["id"], "doc-physique")
            docs = store.list_documents()
            self.assertEqual(len(docs), 1)
            self.assertEqual(docs[0]["blockCount"], 1)

            loaded = store.load_document("doc-physique")
            self.assertIsNotNone(loaded)
            assert loaded is not None
            self.assertEqual(loaded["title"], "Cours de Mécanique")
            self.assertTrue(store.delete_document("doc-physique"))
            self.assertEqual(len(store.list_documents()), 0)

    def test_kernel_svg_plot_table_and_missing_module(self) -> None:
        kernel = InProcessKernel()
        code = (
            "xs = [1, 2, 3]\n"
            "ys = [10, 20, 30]\n"
            "kinetik_plot(xs, ys, title='Test SVG')\n"
            "[{'x': a, 'y': b} for a, b in zip(xs, ys)]"
        )
        res = kernel.execute(code)
        self.assertTrue(res.ok)
        self.assertEqual(res.execution_count, 1)
        self.assertEqual(len(res.figures), 1)
        self.assertEqual(res.figures[0]["format"], "svg")
        self.assertIn("<svg", res.figures[0]["data"])
        self.assertIsNotNone(res.table)
        assert res.table is not None
        self.assertEqual(res.table["columns"], ["x", "y"])
        self.assertEqual(res.table["totalRows"], 3)

        bad_mod = kernel.execute("import module_imaginaire_kinetik_xyz")
        self.assertFalse(bad_mod.ok)
        self.assertEqual(bad_mod.missing_module, "module_imaginaire_kinetik_xyz")

    def test_ipynb_roundtrip_conversion(self) -> None:
        sample_doc = {
            "id": "doc-roundtrip",
            "title": "Analyse Python",
            "subtitle": "Sous-titre",
            "themeId": "obsidian-oled",
            "blocks": [
                {"id": "h1", "type": "heading", "level": 2, "content": "Section Math"},
                {"id": "m1", "type": "latex", "expression": "E = mc^2"},
                {
                    "id": "py1",
                    "type": "python",
                    "code": "val = 99\nval",
                    "executionCount": 1,
                    "lastResult": "99",
                },
            ],
        }
        nb = kntk_to_ipynb(sample_doc)
        self.assertEqual(nb["nbformat"], 4)
        self.assertEqual(len(nb["cells"]), 4)  # header + 3 blocks

        reimported = ipynb_to_kntk(nb)
        self.assertEqual(reimported["title"], "Analyse Python")
        btypes = [b["type"] for b in reimported["blocks"]]
        self.assertEqual(btypes, ["heading", "latex", "python"])


class TestPhase3LanAndHttpApi(unittest.TestCase):
    def test_full_http_endpoints_and_lan_live(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            service = EngineService(
                workspace_dir=Path(tmp),
                host_port=0,
                enable_udp_beacon=False,
            )
            server = create_stdlib_http_server("127.0.0.1", 0, service)
            port = server.server_address[1]
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()

            try:
                conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)

                # 1. Exécution Python alimentant une variable vivante
                conn.request(
                    "POST",
                    "/api/v1/execute",
                    body=json.dumps({"code": "moyenne = 18.5\nmoyenne"}).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                )
                exec_resp = json.loads(conn.getresponse().read().decode("utf-8"))
                self.assertTrue(exec_resp["ok"])
                self.assertEqual(exec_resp["resultRepr"], "18.5")

                # 2. Sauvegarde .kntk + synchro LAN CRDT
                doc_payload = {
                    "id": "doc-lan-test",
                    "title": "Rapport Duo",
                    "subtitle": "Gauthier & Aubin",
                    "revision": 1,
                    "blocks": [
                        {
                            "id": "p1",
                            "type": "paragraph",
                            "content": "Moyenne live = {{moyenne}}",
                        }
                    ],
                }
                conn.request(
                    "POST",
                    "/api/v1/workspace/documents",
                    body=json.dumps(doc_payload).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                )
                save_resp = json.loads(conn.getresponse().read().decode("utf-8"))
                self.assertTrue(save_resp["ok"])

                # 3. Appairage PIN LAN (échec puis succès)
                conn.request(
                    "POST",
                    "/api/v1/lan/pair",
                    body=json.dumps({"pin": "000000", "displayName": "Intrus"}).encode(
                        "utf-8"
                    ),
                    headers={"Content-Type": "application/json"},
                )
                bad_pair = json.loads(conn.getresponse().read().decode("utf-8"))
                self.assertFalse(bad_pair["ok"])

                conn.request(
                    "POST",
                    "/api/v1/lan/pair",
                    body=json.dumps(
                        {"pin": service.lan.pin_code, "displayName": "Aubin"}
                    ).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                )
                good_pair = json.loads(conn.getresponse().read().decode("utf-8"))
                self.assertTrue(good_pair["ok"])
                self.assertEqual(good_pair["collaborator"]["displayName"], "Aubin")

                # 4. AirDrop LAN upload & download
                b64_csv = base64.b64encode(b"t,v\n0,0\n1,9.81\n").decode("ascii")
                conn.request(
                    "POST",
                    "/api/v1/lan/files",
                    body=json.dumps(
                        {
                            "filename": "mesures.csv",
                            "contentBase64": b64_csv,
                            "sender": "Aubin",
                        }
                    ).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                )
                up_resp = json.loads(conn.getresponse().read().decode("utf-8"))
                self.assertTrue(up_resp["ok"])
                fid = up_resp["file"]["id"]

                conn.request("GET", f"/api/v1/lan/files/{fid}")
                dl_resp = conn.getresponse()
                self.assertEqual(dl_resp.status, 200)
                self.assertIn(b"9.81", dl_resp.read())

                # 5. Page Web LAN Live /live avec variable interpolée
                conn.request("GET", "/live")
                live_resp = conn.getresponse()
                self.assertEqual(live_resp.status, 200)
                live_html = live_resp.read().decode("utf-8")
                self.assertIn("Rapport Duo", live_html)
                self.assertIn("18.5", live_html)

                conn.close()
            finally:
                service.lan.close()
                server.shutdown()
                server.server_close()


class TestPhase4AiAndPhase5Exports(unittest.TestCase):
    def test_explicit_local_models_and_unavailable_service(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            router = HybridAiRouter(Path(tmp))
            doc = {"id": "optique", "title": "Optique",
                   "blocks": [{"id": "p", "content": "Opaline décompose la lumière."}]}
            for model in ("qwen2.5:3b",):
                with self.subTest(model=model):
                    with patch("urllib.request.urlopen") as mock_open:
                        response = mock_open.return_value.__enter__.return_value
                        response.read.return_value = b'{"response": "Bonjour"}'
                        result = router.chat("Opaline", doc, {}, local_model=model)
                        request = mock_open.call_args.args[0]
                        payload = json.loads(request.data)
                        self.assertEqual(payload["model"], model)
                        self.assertFalse(payload["stream"])
                        self.assertEqual(result["reply"], "Bonjour")
                        self.assertEqual(result["citations"][0]["blockId"], "p")
                    with patch("urllib.request.urlopen", side_effect=OSError("offline")):
                        result = router.chat("Opaline", doc, {}, local_model=model)
                        self.assertTrue(result["providerUnavailable"])
                        self.assertEqual(result["reply"], "")
                        self.assertEqual(result["citations"], [])

    def test_assistant_sources_and_unavailable_provider(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            router = HybridAiRouter(root)
            active = {
                "id": "optique",
                "title": "Optique",
                "blocks": [{"id": "prisme", "content": "Une " * 90 + "Opaline décompose la lumière."}],
            }
            saved = {"id": "optique", "blocks": [{"content": "Périmé"}]}
            locked = {"id": "secret", "pinCode": "1234", "blocks": [{"content": "Privé"}]}
            (root / "saved.kntk").write_text(json.dumps(saved))
            (root / "locked.kntk").write_text(json.dumps(locked))
            result = router.chat("Opaline", active, {})
            self.assertFalse(result["providerUnavailable"])
            citation, = result["citations"]
            self.assertEqual(citation["documentId"], "optique")
            self.assertEqual(citation["blockId"], "prisme")
            self.assertIn("Opaline", citation["excerpt"])
            empty = router.chat("Une galaxie", active, {})
            self.assertEqual(empty["citations"], [])
            self.assertIn("Aucun passage", empty["reply"])
            self.assertEqual(router.chat("Périmé Privé", active, {})["citations"], [])
            router.provider = "openai-cloud"  # No API key, no network request.
            fallback = router.chat("Opaline", active, {})
            self.assertTrue(fallback["providerUnavailable"])
            self.assertEqual(fallback["providerUsed"], "kinetik-builtin")
            self.assertEqual(fallback["citations"], result["citations"])

    def test_ai_debugger_diff_transform_ghost_and_rag(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            (tmp_path / "cours_mecanique.md").write_text(
                "Le théorème de l'énergie cinétique relie le travail des forces à la vitesse.",
                encoding="utf-8",
            )
            router = HybridAiRouter(tmp_path)

            # 1. Débogueur NameError avec suggestion floue de variable active
            fix = router.debug_python_error(
                code="print(vitess_max)",
                error_traceback="NameError: name 'vitess_max' is not defined",
                variables={"vitesse_max": {"typeName": "float", "preview": "42.8"}},
            )
            self.assertIn("vitesse_max", fix["fixedCode"])
            self.assertTrue(any(d["kind"] == "add" for d in fix["diff"]))

            # 2. Action Ctrl+J : ajout de docstring AST
            doc_res = router.transform_selection(
                "add_docstring", "def energie(m, v):\n    return 0.5 * m * v * v"
            )
            self.assertIn('"""', doc_res["result"])

            # 3. Ghost text prédictif
            ghost = router.complete_ghost_text(
                "kinetik_plot(", "python", {"moyenne": {"preview": "17.5"}}
            )
            self.assertTrue(len(ghost["suggestion"]) > 5)

            # 4. Chat RAG local + génération de blocs exécutables
            chat_res = router.chat(
                "Explique l'énergie cinétique et trace un graphique Python",
                active_doc={"title": "TP Physique", "blocks": []},
                variables={"moyenne": {"preview": "17.5"}},
                create_blocks=True,
            )
            self.assertGreaterEqual(len(chat_res["citations"]), 1)
            self.assertGreaterEqual(len(chat_res["generatedBlocks"]), 1)

    def test_standalone_html_export(self) -> None:
        doc = {
            "title": "Rapport Final V1",
            "subtitle": "Gauthier & Aubin",
            "blocks": [
                {"id": "p1", "type": "paragraph", "content": "Score = {{score}}"},
            ],
        }
        html_out = render_standalone_html(doc, {"score": {"preview": "98.6"}})
        self.assertIn("<!doctype html>", html_out)
        self.assertIn("98.6", html_out)


if __name__ == "__main__":
    unittest.main()
