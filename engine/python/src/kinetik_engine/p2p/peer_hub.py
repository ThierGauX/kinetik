from __future__ import annotations

import html
import json
import platform
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from .crdt import BlockCrdtDocument
from .discovery import LanDiscovery
from .drop_page import render_drop_html
from .files import FileTransferStore
from .friends import FriendsStore
from .protocol import (
    DEFAULT_BEACON_PORT,
    MAX_CHAT_HISTORY,
    MAX_CHAT_LENGTH,
    MSG_CHAT,
    MSG_CHAT_REACT,
    MSG_CRDT_DELTA,
    MSG_CRDT_SNAPSHOT,
    MSG_CRDT_SNAPSHOT_REQ,
    MSG_CURSOR,
    MSG_FILE_ANNOUNCE,
    MSG_FRIEND_EVENT,
    MSG_HELLO,
    MSG_PEER_LIST,
    MSG_PING,
    MSG_PONG,
    MSG_PRESENCE,
    MSG_TYPING,
    MSG_WELCOME,
    PROTOCOL_VERSION,
    make_ws_envelope,
    new_id,
    now_iso,
    parse_ws_envelope,
    pick_peer_color,
)
from .qr_svg import render_qr_svg
from .security import SecurityManager
from .ws_stdlib import WsConnection, connect_ws_client

HEARTBEAT_INTERVAL_SECONDS = 15.0
MAX_BACKOFF_SECONDS = 30.0


class _OutboundLink:
    """Représente un lien WebSocket sortant persistant vers un autre PC Kinetik."""

    def __init__(self, peer_id: str, host: str, port: int, token: str) -> None:
        self.peer_id = peer_id
        self.host = host
        self.port = int(port)
        self.token = token
        self.state: str = "connecting"  # connecting | connected | reconnecting | closed
        self.last_error: str | None = None
        self.latency_ms: float | None = None
        self.reconnect_attempts: int = 0
        self.stop_event = threading.Event()
        self.ws: WsConnection | None = None
        self.thread: threading.Thread | None = None

    def public_info(self) -> dict[str, Any]:
        return {
            "peerId": self.peer_id,
            "host": self.host,
            "port": self.port,
            "state": self.state,
            "lastError": self.last_error,
            "latencyMs": self.latency_ms,
            "reconnectAttempts": self.reconnect_attempts,
        }


class P2PHub:
    """
    Orchestrateur central du réseau pair-à-pair Kinetik (Phases 1 → 5) :
    - Identité persistante, appairage PIN temps constant & tokens HMAC-SHA256
    - Découverte LAN UDP + ajout manuel IP:port
    - Transport WebSocket RFC 6455 bidirectionnel (entrant & sortant) + heartbeat + backoff
    - Synchronisation CRDT par bloc (Lamport, tombstones, ordre déterministe, snapshot + deltas)
    - Transfert de fichiers AirDrop LAN en chunks avec vérification SHA-256
    """

    def __init__(
        self,
        host_port: int = 8765,
        host_peer_name: str = "Gauthier",
        storage_dir: Path | None = None,
        enable_udp_beacon: bool = True,
        beacon_port: int = DEFAULT_BEACON_PORT,
    ) -> None:
        self.host_port = int(host_port)
        self.host_peer_name = host_peer_name

        base_dir = Path(storage_dir) if storage_dir else (Path.cwd() / "workspace_docs" / "lan_shared")
        base_dir.mkdir(parents=True, exist_ok=True)
        self.files_dir = base_dir
        self._state_dir = base_dir / ".p2p_state"

        self.security = SecurityManager(self._state_dir, initial_peer_name=host_peer_name)
        self.peer_id = self.security.peer_id
        self.friends = FriendsStore(self._state_dir, self.peer_id)
        self.crdt = BlockCrdtDocument(self.peer_id)
        self.files = FileTransferStore(base_dir)
        self._cursors: dict[str, dict[str, Any]] = {}
        self.discovery = LanDiscovery(
            peer_id=self.peer_id,
            display_name=self.host_peer_name,
            host_port=self.host_port,
            beacon_port=beacon_port,
            enable_udp_beacon=enable_udp_beacon,
        )
        self.local_ip = self.discovery.local_ip

        self._lock = threading.Lock()
        self._stop_event = threading.Event()

        # Connexions WS actives : conn_id -> {"ws": WsConnection, "peerId": str, "role": "peer"|"ui"}
        self._connections: dict[str, dict[str, Any]] = {}
        # Liens WS sortants persistants : remote_peer_id -> _OutboundLink
        self._outbound_links: dict[str, _OutboundLink] = {}

        self._collaborators: dict[str, dict[str, Any]] = {
            self.peer_id: {
                "peerId": self.peer_id,
                "displayName": self.host_peer_name,
                "color": "#38BDF8",
                "activeBlockId": None,
                "updatedAtIso": now_iso(),
            }
        }
        self._chat_messages: list[dict[str, Any]] = [
            {
                "id": "chat-init",
                "author": "Système P2P",
                "color": "#38BDF8",
                "text": f"Session P2P prête sur {self.local_ip}:{self.host_port} (PIN : {self.pin_code})",
                "createdAtIso": now_iso(),
            }
        ]

        self._heartbeat_thread = threading.Thread(
            target=self._heartbeat_loop, name="kinetik-p2p-heartbeat", daemon=True
        )
        self._heartbeat_thread.start()

    # --- Propriétés de compatibilité ---
    @property
    def pin_code(self) -> str:
        return self.security.pin_code

    @property
    def live_web_url(self) -> str:
        return f"http://{self.local_ip}:{self.host_port}/live"

    @property
    def drop_web_url(self) -> str:
        return f"http://{self.local_ip}:{self.host_port}/drop"

    def render_drop_html(self) -> str:
        return render_drop_html(
            host_name=self.host_peer_name,
            local_ip=self.local_ip,
            port=self.host_port,
            files=self.files.list_files(),
        )

    def render_drop_qr_svg(self, url: str | None = None) -> str:
        target = (url or self.drop_web_url).strip()
        try:
            return render_qr_svg(target)
        except ValueError:
            return render_qr_svg(f"http://{self.local_ip}:{self.host_port}/drop")

    def public_info(self) -> dict[str, Any]:
        return {
            "protocolVersion": PROTOCOL_VERSION,
            "peerId": self.peer_id,
            "displayName": self.host_peer_name,
            "color": "#38BDF8",
            "host": self.local_ip,
            "port": self.host_port,
            "platform": f"{platform.system()} {platform.machine()}",
            "wsPath": "/api/v1/p2p/ws",
        }

    # --- Sécurité & Appairage ---
    def regenerate_pin(self) -> str:
        return self.security.regenerate_pin()

    def pair_with_pin(
        self,
        pin: str,
        display_name: str,
        color: str = "#C084FC",
        peer_id: str | None = None,
        host: str | None = None,
        port: int | None = None,
        platform_name: str | None = None,
    ) -> dict[str, Any]:
        res = self.security.verify_pin_and_pair(
            pin=pin,
            display_name=display_name,
            color=color,
            peer_id=peer_id,
            host=host,
            port=port,
            platform_name=platform_name,
        )
        if not res.get("ok"):
            return res

        collab = res["collaborator"]
        pid = collab["peerId"]
        with self._lock:
            self._collaborators[pid] = collab
            join_msg = {
                "id": new_id("chat"),
                "author": collab["displayName"],
                "color": collab["color"],
                "text": f"{collab['displayName']} a rejoint la session P2P !",
                "createdAtIso": now_iso(),
            }
            self._append_chat_unlocked(join_msg)

        if host and port:
            self.discovery.register_peer(
                peer_id=pid,
                display_name=collab["displayName"],
                host=host,
                port=int(port),
                platform_name=platform_name or "Kinetik",
                color=collab["color"],
                pinned=True,
                source="paired",
            )

        self._broadcast_envelope(MSG_PRESENCE, {"collaborator": collab})
        self._broadcast_envelope(MSG_CHAT, {"message": join_msg})
        return res

    def connect_to_peer(
        self,
        host: str,
        port: int,
        pin: str,
        display_name: str | None = None,
    ) -> dict[str, Any]:
        """
        Initie un appairage sortant vers un autre PC Kinetik (`POST /api/v1/p2p/pair`),
        mémorise le pair de confiance et ouvre un lien WebSocket P2P persistant.
        """
        clean_host = host.strip()
        clean_port = int(port)
        clean_pin = str(pin).strip()
        if not clean_host or not (1 <= clean_port <= 65535):
            return {"ok": False, "error": "Adresse IP ou port invalide."}

        pair_url = f"http://{clean_host}:{clean_port}/api/v1/p2p/pair"
        payload = json.dumps(
            {
                "pin": clean_pin,
                "displayName": display_name or self.host_peer_name,
                "peerId": self.peer_id,
                "color": "#38BDF8",
                "host": self.local_ip,
                "port": self.host_port,
                "platform": f"{platform.system()} {platform.machine()}",
            }
        ).encode("utf-8")

        try:
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            req = urllib.request.Request(
                pair_url,
                data=payload,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with opener.open(req, timeout=5.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError) as exc:
            return {"ok": False, "error": f"Impossible de joindre {clean_host}:{clean_port} : {exc}"}

        if not data.get("ok"):
            return {"ok": False, "error": str(data.get("error", "Appairage refusé."))}

        remote_peer_id = str(data.get("hostPeerId") or f"peer-{clean_host}-{clean_port}")
        remote_name = str(data.get("hostDisplayName") or f"PC {clean_host}:{clean_port}")
        token = str(data.get("sessionToken") or "")

        trusted = self.security.record_outbound_trust(
            peer_id=remote_peer_id,
            display_name=remote_name,
            host=clean_host,
            port=clean_port,
            session_token=token,
            color=pick_peer_color(remote_peer_id),
        )
        self.discovery.register_peer(
            peer_id=remote_peer_id,
            display_name=remote_name,
            host=clean_host,
            port=clean_port,
            color=trusted["color"],
            pinned=True,
            source="paired",
        )
        self._start_outbound_link(remote_peer_id, clean_host, clean_port, token)
        return {"ok": True, "peer": trusted, "p2p": self.p2p_status()}

    def _start_outbound_link(
        self, remote_peer_id: str, host: str, port: int, token: str
    ) -> _OutboundLink:
        with self._lock:
            existing = self._outbound_links.get(remote_peer_id)
            if existing and existing.state in ("connecting", "connected"):
                return existing
            if existing:
                existing.stop_event.set()
            link = _OutboundLink(remote_peer_id, host, port, token)
            self._outbound_links[remote_peer_id] = link

        link.thread = threading.Thread(
            target=self._outbound_link_loop,
            args=(link,),
            name=f"kinetik-p2p-link-{remote_peer_id[:8]}",
            daemon=True,
        )
        link.thread.start()
        return link

    def _outbound_link_loop(self, link: _OutboundLink) -> None:
        backoff = 1.0
        while not self._stop_event.is_set() and not link.stop_event.is_set():
            link.state = "connecting" if link.reconnect_attempts == 0 else "reconnecting"
            qs = urllib.parse.urlencode(
                {"token": link.token, "peerId": self.peer_id, "role": "peer"}
            )
            conn_id = new_id("out")
            try:
                t0 = time.monotonic()
                ws = connect_ws_client(
                    link.host, link.port, path=f"/api/v1/p2p/ws?{qs}", timeout=5.0
                )
                link.latency_ms = round((time.monotonic() - t0) * 1000.0, 1)
                link.ws = ws
                link.state = "connected"
                link.last_error = None
                link.reconnect_attempts = 0
                backoff = 1.0

                with self._lock:
                    self._connections[conn_id] = {
                        "ws": ws,
                        "peerId": link.peer_id,
                        "role": "peer",
                    }

                ws.send_json(
                    make_ws_envelope(
                        MSG_HELLO,
                        self.peer_id,
                        {
                            "displayName": self.host_peer_name,
                            "color": "#38BDF8",
                            "port": self.host_port,
                        },
                        lamport=self.crdt.lamport,
                    )
                )
                ws.send_json(make_ws_envelope(MSG_CRDT_SNAPSHOT_REQ, self.peer_id))

                while not self._stop_event.is_set() and not link.stop_event.is_set():
                    msg = ws.recv_json()
                    if msg is None:
                        break
                    self._handle_ws_message(conn_id, msg, ws)
            except (ConnectionError, OSError, TimeoutError) as exc:
                link.last_error = str(exc)
            finally:
                with self._lock:
                    self._connections.pop(conn_id, None)
                if link.ws:
                    link.ws.close()
                    link.ws = None

            if self._stop_event.is_set() or link.stop_event.is_set():
                break
            link.state = "reconnecting"
            link.reconnect_attempts += 1
            link.stop_event.wait(backoff)
            backoff = min(backoff * 2.0, MAX_BACKOFF_SECONDS)

        link.state = "closed"

    def disconnect_peer(self, peer_id: str) -> bool:
        with self._lock:
            link = self._outbound_links.pop(peer_id, None)
            if link:
                link.stop_event.set()
                if link.ws:
                    link.ws.close()
            to_close = [
                (cid, entry["ws"])
                for cid, entry in self._connections.items()
                if entry["peerId"] == peer_id
            ]
            for cid, _ in to_close:
                self._connections.pop(cid, None)
        for _, ws in to_close:
            ws.close()
        return bool(link or to_close)

    def revoke_peer(self, peer_id: str) -> bool:
        self.disconnect_peer(peer_id)
        revoked = self.security.revoke_peer(peer_id)
        with self._lock:
            self._collaborators.pop(peer_id, None)
        return revoked

    # --- Gestion des WebSockets entrants ---
    def handle_incoming_ws(
        self, ws: WsConnection, query_params: dict[str, list[str]]
    ) -> None:
        role = (query_params.get("role", ["ui"])[0] or "ui").lower()
        token = query_params.get("token", [None])[0]
        claimed_peer_id = query_params.get("peerId", [None])[0]

        if role == "peer":
            verified = self.security.verify_token(token)
            if not verified:
                ws.send_json(
                    make_ws_envelope(
                        "error", self.peer_id, {"error": "Token P2P invalide ou expiré."}
                    )
                )
                ws.close()
                return
            remote_peer_id = str(verified.get("sub") or claimed_peer_id or new_id("peer"))
        else:
            remote_peer_id = claimed_peer_id or new_id("ui")

        conn_id = new_id("ws")
        with self._lock:
            self._connections[conn_id] = {
                "ws": ws,
                "peerId": remote_peer_id,
                "role": role,
            }

        try:
            ws.send_json(
                make_ws_envelope(
                    MSG_WELCOME,
                    self.peer_id,
                    {
                        "peerId": self.peer_id,
                        "displayName": self.host_peer_name,
                        "status": self.p2p_status(),
                    },
                    lamport=self.crdt.lamport,
                )
            )
            ws.send_json(
                make_ws_envelope(
                    MSG_CRDT_SNAPSHOT,
                    self.peer_id,
                    {"snapshot": self.crdt.export_snapshot()},
                    lamport=self.crdt.lamport,
                )
            )

            while not self._stop_event.is_set() and not ws.closed:
                msg = ws.recv_json()
                if msg is None:
                    break
                self._handle_ws_message(conn_id, msg, ws)
        finally:
            with self._lock:
                self._connections.pop(conn_id, None)
            ws.close()

    def _handle_ws_message(
        self, conn_id: str, raw_msg: dict[str, Any], ws: WsConnection
    ) -> None:
        parsed = parse_ws_envelope(raw_msg)
        if parsed is None:
            return
        msg_type, sender_id, payload = parsed
        actor = sender_id or self.peer_id

        if msg_type == MSG_PING:
            ws.send_json(make_ws_envelope(MSG_PONG, self.peer_id, payload))
            return
        if msg_type == MSG_PONG:
            return

        if msg_type == MSG_HELLO:
            name = str(payload.get("displayName", "Pair Kinetik"))
            color = str(payload.get("color") or pick_peer_color(actor))
            collab = {
                "peerId": actor,
                "displayName": name,
                "color": color,
                "activeBlockId": None,
                "updatedAtIso": now_iso(),
            }
            with self._lock:
                self._collaborators[actor] = collab
            self._broadcast_envelope(
                MSG_PRESENCE, {"collaborator": collab}, exclude_conn_id=conn_id
            )
            return

        if msg_type == MSG_PRESENCE:
            collab_in = payload.get("collaborator")
            if isinstance(collab_in, dict):
                pid = str(collab_in.get("peerId") or actor)
                name = str(collab_in.get("displayName") or "Pair")
                color = str(collab_in.get("color") or pick_peer_color(pid))
                block_id = collab_in.get("activeBlockId")
            else:
                pid = str(payload.get("peerId") or actor)
                name = str(payload.get("displayName") or "Pair")
                color = str(payload.get("color") or pick_peer_color(pid))
                block_id = payload.get("activeBlockId")
            self.update_presence(pid, name, block_id, color=color, exclude_conn_id=conn_id)
            return

        if msg_type == MSG_CHAT:
            msg_in = payload.get("message")
            if isinstance(msg_in, dict):
                author = str(msg_in.get("author") or "Pair")
                text = str(msg_in.get("text") or "")
                color = str(msg_in.get("color") or pick_peer_color(actor))
            else:
                author = str(payload.get("author") or "Pair")
                text = str(payload.get("text") or "")
                color = str(payload.get("color") or pick_peer_color(actor))
            self.add_chat_message(author, text, color=color, exclude_conn_id=conn_id)
            return

        if msg_type == MSG_CRDT_SNAPSHOT_REQ:
            ws.send_json(
                make_ws_envelope(
                    MSG_CRDT_SNAPSHOT,
                    self.peer_id,
                    {"snapshot": self.crdt.export_snapshot()},
                    lamport=self.crdt.lamport,
                )
            )
            return

        if msg_type == MSG_CRDT_SNAPSHOT:
            snapshot = payload.get("snapshot")
            if isinstance(snapshot, dict) and self.crdt.apply_snapshot(snapshot):
                self._broadcast_envelope(
                    MSG_CRDT_SNAPSHOT,
                    {
                        "snapshot": self.crdt.export_snapshot(),
                        "document": self.crdt.materialize_document(),
                    },
                    exclude_conn_id=conn_id,
                )
            return

        if msg_type == MSG_CRDT_DELTA:
            ops = payload.get("ops")
            if isinstance(ops, list):
                applied = self.crdt.apply_delta(ops)
                if applied:
                    self._broadcast_envelope(
                        MSG_CRDT_DELTA,
                        {
                            "ops": applied,
                            "document": self.crdt.materialize_document(),
                        },
                        exclude_conn_id=conn_id,
                    )
            return

        if msg_type == MSG_CURSOR:
            x = max(0.0, min(1.0, float(payload.get("x", 0.5))))
            y = max(0.0, min(1.0, float(payload.get("y", 0.5))))
            cursor = {
                "peerId": str(payload.get("peerId") or actor),
                "displayName": str(payload.get("displayName") or "Ami"),
                "color": str(payload.get("color") or pick_peer_color(actor)),
                "x": x,
                "y": y,
                "clicking": bool(payload.get("clicking", False)),
                "activeBlockId": payload.get("activeBlockId"),
                "updatedAtIso": now_iso(),
            }
            with self._lock:
                self._cursors[cursor["peerId"]] = cursor
            self._broadcast_envelope(
                MSG_CURSOR, {"cursor": cursor}, exclude_conn_id=conn_id
            )
            return

        if msg_type == MSG_TYPING:
            self._broadcast_envelope(
                MSG_TYPING,
                {
                    "peerId": str(payload.get("peerId") or actor),
                    "displayName": str(payload.get("displayName") or "Ami"),
                    "typing": bool(payload.get("typing", False)),
                },
                exclude_conn_id=conn_id,
            )
            return

        if msg_type == MSG_CHAT_REACT:
            msg_id = str(payload.get("messageId") or "")
            emoji = str(payload.get("emoji") or "")[:8]
            if msg_id and emoji:
                updated_msg = self.react_to_chat_message(
                    msg_id, emoji, actor=str(payload.get("author") or actor)
                )
                if updated_msg is not None:
                    self._broadcast_envelope(
                        MSG_CHAT_REACT,
                        {"messageId": msg_id, "reactions": updated_msg.get("reactions", {})},
                        exclude_conn_id=conn_id,
                    )
            return

        if msg_type == MSG_FILE_ANNOUNCE:
            self._broadcast_envelope(MSG_FILE_ANNOUNCE, payload, exclude_conn_id=conn_id)
            return

        if msg_type == MSG_PEER_LIST:
            peers = payload.get("peers")
            if isinstance(peers, list):
                for p in peers:
                    if isinstance(p, dict) and p.get("peerId") and p.get("peerId") != self.peer_id:
                        self.discovery.register_peer(
                            peer_id=str(p["peerId"]),
                            display_name=str(p.get("displayName", "Pair Kinetik")),
                            host=str(p.get("host", "")),
                            port=int(p.get("port", 8765)),
                            platform_name=str(p.get("platform", "")),
                            color=p.get("color"),
                            source="gossip",
                        )

    def _broadcast_envelope(
        self,
        msg_type: str,
        payload: dict[str, Any],
        exclude_conn_id: str | None = None,
    ) -> int:
        envelope = make_ws_envelope(
            msg_type, self.peer_id, payload, lamport=self.crdt.lamport
        )
        with self._lock:
            targets = [
                (cid, entry["ws"])
                for cid, entry in self._connections.items()
                if cid != exclude_conn_id
            ]
        sent = 0
        dead: list[str] = []
        for cid, ws in targets:
            try:
                ws.send_json(envelope)
                sent += 1
            except (ConnectionError, OSError):
                dead.append(cid)
        if dead:
            with self._lock:
                for cid in dead:
                    entry = self._connections.pop(cid, None)
                    if entry:
                        entry["ws"].close()
        return sent

    def _heartbeat_loop(self) -> None:
        while not self._stop_event.wait(HEARTBEAT_INTERVAL_SECONDS):
            with self._lock:
                targets = [(cid, entry["ws"]) for cid, entry in self._connections.items()]
            dead: list[str] = []
            for cid, ws in targets:
                try:
                    ws.send_ping(b"kinetik")
                except (ConnectionError, OSError):
                    dead.append(cid)
            if dead:
                with self._lock:
                    for cid in dead:
                        entry = self._connections.pop(cid, None)
                        if entry:
                            entry["ws"].close()

    # --- Collaborateurs, Présence & Chat ---
    def simulate_aubin_duo(self, active_block_id: str | None = None) -> dict[str, Any]:
        aubin_id = "peer-aubin-mac"
        now = now_iso()
        self.discovery.register_peer(
            peer_id=aubin_id,
            display_name="Aubin (macOS)",
            host=self.local_ip,
            port=self.host_port,
            platform_name="macOS arm64",
            color="#C084FC",
            source="simulated",
            active_block_id=active_block_id or "blk-py-demo",
        )
        collab = {
            "peerId": aubin_id,
            "displayName": "Aubin",
            "color": "#C084FC",
            "activeBlockId": active_block_id or "blk-py-demo",
            "updatedAtIso": now,
        }
        msg = {
            "id": new_id("chat"),
            "author": "Aubin",
            "color": "#C084FC",
            "text": "Salut Gauthier ! Je suis connecté sur ton document et ton kernel Python ⚡",
            "createdAtIso": now,
        }
        with self._lock:
            self._collaborators[aubin_id] = collab
            self._append_chat_unlocked(msg)
        self._broadcast_envelope(MSG_PRESENCE, {"collaborator": collab})
        self._broadcast_envelope(MSG_CHAT, {"message": msg})
        return self.status()

    def update_presence(
        self,
        peer_id: str,
        display_name: str,
        active_block_id: str | None,
        color: str = "#38BDF8",
        exclude_conn_id: str | None = None,
    ) -> dict[str, Any]:
        with self._lock:
            existing = self._collaborators.get(peer_id)
            collab = {
                "peerId": peer_id,
                "displayName": existing["displayName"] if existing else display_name,
                "color": existing["color"] if existing else color,
                "activeBlockId": active_block_id,
                "updatedAtIso": now_iso(),
            }
            self._collaborators[peer_id] = collab
        self._broadcast_envelope(
            MSG_PRESENCE, {"collaborator": collab}, exclude_conn_id=exclude_conn_id
        )
        return self.status()

    def _append_chat_unlocked(self, msg: dict[str, Any]) -> None:
        self._chat_messages.append(msg)
        if len(self._chat_messages) > MAX_CHAT_HISTORY:
            self._chat_messages = self._chat_messages[-MAX_CHAT_HISTORY:]

    def add_chat_message(
        self,
        author: str,
        text: str,
        color: str = "#38BDF8",
        exclude_conn_id: str | None = None,
    ) -> dict[str, Any]:
        clean = text.strip()
        if not clean:
            return self.status()
        msg = {
            "id": new_id("chat"),
            "author": author.strip() or self.host_peer_name,
            "color": color,
            "text": clean[:MAX_CHAT_LENGTH],
            "createdAtIso": now_iso(),
        }
        with self._lock:
            self._append_chat_unlocked(msg)
        self._broadcast_envelope(
            MSG_CHAT, {"message": msg}, exclude_conn_id=exclude_conn_id
        )
        return self.status()

    def react_to_chat_message(
        self, message_id: str, emoji: str, actor: str = "Gauthier"
    ) -> dict[str, Any] | None:
        clean_emoji = emoji.strip()[:8]
        if not clean_emoji:
            return None
        with self._lock:
            for msg in self._chat_messages:
                if msg.get("id") == message_id:
                    reactions = dict(msg.get("reactions") or {})
                    users = list(reactions.get(clean_emoji) or [])
                    if actor in users:
                        users.remove(actor)
                    else:
                        users.append(actor)
                    if users:
                        reactions[clean_emoji] = users
                    else:
                        reactions.pop(clean_emoji, None)
                    msg["reactions"] = reactions
                    return dict(msg)
        return None

    def update_cursor(
        self,
        peer_id: str,
        display_name: str,
        x: float,
        y: float,
        color: str = "#38BDF8",
        clicking: bool = False,
        active_block_id: str | None = None,
    ) -> dict[str, Any]:
        cursor = {
            "peerId": peer_id,
            "displayName": display_name,
            "color": color,
            "x": max(0.0, min(1.0, float(x))),
            "y": max(0.0, min(1.0, float(y))),
            "clicking": bool(clicking),
            "activeBlockId": active_block_id,
            "updatedAtIso": now_iso(),
        }
        with self._lock:
            self._cursors[peer_id] = cursor
        self._broadcast_envelope(MSG_CURSOR, {"cursor": cursor})
        return cursor

    def get_cursors(self) -> list[dict[str, Any]]:
        with self._lock:
            return list(self._cursors.values())

    def broadcast_friend_event(self, event: str, friend: dict[str, Any]) -> None:
        self._broadcast_envelope(MSG_FRIEND_EVENT, {"event": event, "friend": friend})

    # --- Synchronisation CRDT ---
    def sync_document_crdt(
        self, incoming_doc: dict[str, Any], peer_id: str | None = None
    ) -> dict[str, Any]:
        merged, ops = self.crdt.sync_from_full_document(incoming_doc, peer_id=peer_id)
        if ops:
            self._broadcast_envelope(MSG_CRDT_DELTA, {"ops": ops, "document": merged})
        return merged

    def apply_crdt_delta(self, ops: list[dict[str, Any]]) -> dict[str, Any]:
        applied = self.crdt.apply_delta(ops)
        if applied:
            self._broadcast_envelope(
                MSG_CRDT_DELTA,
                {"ops": applied, "document": self.crdt.materialize_document()},
            )
        return {
            "appliedCount": len(applied),
            "lamport": self.crdt.lamport,
            "document": self.crdt.materialize_document(),
        }

    def get_shared_document(self) -> dict[str, Any] | None:
        return self.crdt.materialize_document()

    # --- AirDrop LAN Fichiers ---
    def upload_shared_file(
        self, filename: str, content_base64: str, sender: str = "Gauthier"
    ) -> dict[str, Any]:
        meta = self.files.upload_single_file(filename, content_base64, sender=sender)
        self._broadcast_envelope(MSG_FILE_ANNOUNCE, {"file": meta})
        return meta

    def finalize_chunked_file(self, upload_id: str) -> dict[str, Any]:
        res = self.files.finalize_upload(upload_id)
        if res.get("ok") and res.get("file"):
            self._broadcast_envelope(MSG_FILE_ANNOUNCE, {"file": res["file"]})
        return res

    def get_shared_file_bytes(self, file_id: str) -> tuple[str, bytes] | None:
        return self.files.get_file_bytes(file_id)

    def broadcast_ping(self) -> None:
        self.discovery.broadcast_ping()

    # --- Statuts ---
    def status(self) -> dict[str, Any]:
        with self._lock:
            collabs = list(self._collaborators.values())
            chats = list(self._chat_messages)
        return {
            "enabled": True,
            "peerId": self.peer_id,
            "hostPeerName": self.host_peer_name,
            "localIp": self.local_ip,
            "port": self.host_port,
            "pinCode": self.pin_code,
            "liveWebUrl": self.live_web_url,
            "discoveredPeers": self.discovery.list_peers(),
            "collaborators": collabs,
            "sharedFiles": self.files.list_files(),
            "chatMessages": chats,
            "documentRevision": self.crdt.lamport,
        }

    def p2p_status(self) -> dict[str, Any]:
        with self._lock:
            links = [link.public_info() for link in self._outbound_links.values()]
            active_ws = len(self._connections)
            peer_ws = sum(
                1 for entry in self._connections.values() if entry["role"] == "peer"
            )
            ui_ws = active_ws - peer_ws
        base = self.status()
        base.update(
            {
                "protocolVersion": PROTOCOL_VERSION,
                "wsEndpoint": f"ws://{self.local_ip}:{self.host_port}/api/v1/p2p/ws",
                "dropWebUrl": self.drop_web_url,
                "friendCode": self.friends.friend_code,
                "friends": self.friends.list_friends(),
                "cursors": self.get_cursors(),
                "activeWsConnections": active_ws,
                "activePeerConnections": peer_ws,
                "activeUiConnections": ui_ws,
                "trustedPeers": self.security.list_trusted_peers(),
                "outboundLinks": links,
                "lamportClock": self.crdt.lamport,
            }
        )
        return base

    def render_live_html(
        self, variables: dict[str, dict[str, Any]], slides_mode: bool = False
    ) -> str:
        """Génère la page Web locale temps réel (`http://<ip>:8765/live`)."""
        doc = self.get_shared_document() or {
            "title": "Kinetik Live — En attente d'un document",
            "subtitle": "Sauvegardez ou éditez dans Kinetik pour diffuser en direct sur le LAN.",
            "blocks": [],
        }
        title = html.escape(str(doc.get("title", "Kinetik Live")))
        subtitle = html.escape(str(doc.get("subtitle", "")))

        def interp(text: str) -> str:
            escaped = html.escape(text)

            def repl(m: re.Match[str]) -> str:
                vname = m.group(1).strip()
                if vname in variables:
                    val = html.escape(str(variables[vname].get("preview", "")))
                    return f'<span class="live-var">{val}</span>'
                return m.group(0)

            return re.sub(r"\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}", repl, escaped)

        blocks_html: list[str] = []
        for blk in doc.get("blocks", []):
            btype = blk.get("type")
            if btype == "heading":
                lvl = max(1, min(3, int(blk.get("level", 2))))
                cls = "slide-break" if slides_mode and lvl <= 2 else ""
                blocks_html.append(
                    f'<h{lvl} class="{cls}">{interp(str(blk.get("content", "")))}</h{lvl}>'
                )
            elif btype == "paragraph":
                blocks_html.append(f'<p>{interp(str(blk.get("content", "")))}</p>')
            elif btype == "callout":
                blocks_html.append(
                    f'<div class="callout"><strong>{html.escape(str(blk.get("title", "")))}</strong>'
                    f'<p>{interp(str(blk.get("content", "")))}</p></div>'
                )
            elif btype == "latex":
                blocks_html.append(
                    f'<div class="math-box">{html.escape(str(blk.get("expression", "")))}</div>'
                )
            elif btype == "python":
                code_html = ""
                if not blk.get("hideCodeInReport"):
                    code_html = f'<pre class="code">{html.escape(str(blk.get("code", "")))}</pre>'
                figs_html = ""
                for fig in blk.get("lastFigures") or []:
                    if fig.get("format") == "svg":
                        figs_html += f'<div class="fig">{fig.get("data", "")}</div>'
                    elif fig.get("format") == "png":
                        figs_html += (
                            f'<div class="fig"><img src="data:image/png;base64,{fig.get("data", "")}" '
                            f'alt="Figure Python" style="max-width:100%" /></div>'
                        )
                out_html = ""
                if blk.get("lastResult"):
                    out_html = f'<div class="out">Out: {html.escape(str(blk.get("lastResult")))}</div>'
                blocks_html.append(f'<div class="py-block">{code_html}{figs_html}{out_html}</div>')

        toggle_href = "/live" if slides_mode else "/live?mode=slides"
        toggle_label = "Mode Document" if slides_mode else "Mode Présentation Slides"

        return f"""<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="refresh" content="4" />
  <title>{title} — Kinetik LAN Live</title>
  <style>
    body {{
      margin: 0; padding: 2rem 1.25rem; background: #090b10; color: #f4f7fb;
      font-family: Inter, system-ui, sans-serif; line-height: 1.65;
    }}
    main {{ max-width: 820px; margin: 0 auto; }}
    .top {{ display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }}
    .badge {{ background: rgba(56,189,248,0.14); color: #38bdf8; padding: 0.3rem 0.75rem; border-radius: 999px; font-size: 0.8rem; font-weight: 600; }}
    a.btn {{ color: #06131f; background: #38bdf8; padding: 0.45rem 0.9rem; border-radius: 0.6rem; text-decoration: none; font-weight: 600; font-size: 0.82rem; }}
    h1 {{ font-size: 2.2rem; margin-bottom: 0.25rem; }}
    .sub {{ color: #b8c4d9; margin-bottom: 2rem; border-bottom: 1px solid #263048; padding-bottom: 1rem; }}
    .live-var {{ background: rgba(56,189,248,0.16); color: #38bdf8; padding: 0.1rem 0.45rem; border-radius: 0.35rem; font-family: monospace; }}
    .callout {{ background: rgba(56,189,248,0.1); border: 1px solid rgba(56,189,248,0.35); border-radius: 0.9rem; padding: 1rem 1.2rem; margin: 1rem 0; }}
    .code {{ background: #111520; border: 1px solid #263048; padding: 1rem; border-radius: 0.8rem; overflow-x: auto; font-size: 0.86rem; }}
    .math-box {{ background: #111520; border: 1px solid #263048; padding: 1.1rem; border-radius: 0.8rem; text-align: center; font-family: Georgia, serif; font-style: italic; font-size: 1.15rem; }}
    .fig {{ background: #111520; border: 1px solid #263048; border-radius: 0.8rem; padding: 0.8rem; margin-top: 0.6rem; }}
    .out {{ color: #38bdf8; font-family: monospace; font-size: 0.85rem; margin-top: 0.4rem; }}
    .slide-break {{ margin-top: 3.5rem; padding-top: 2rem; border-top: 2px solid #263048; }}
  </style>
</head>
<body>
  <main>
    <div class="top">
      <span class="badge">⚡ Kinetik LAN Live • Révision #{self.crdt.lamport}</span>
      <a class="btn" href="{toggle_href}">{toggle_label}</a>
    </div>
    <h1>{title}</h1>
    <p class="sub">{subtitle}</p>
    {"".join(blocks_html)}
  </main>
</body>
</html>"""

    def close(self) -> None:
        self._stop_event.set()
        self.discovery.stop()
        with self._lock:
            links = list(self._outbound_links.values())
            conns = [entry["ws"] for entry in self._connections.values()]
            self._outbound_links.clear()
            self._connections.clear()
        for link in links:
            link.stop_event.set()
            if link.ws:
                link.ws.close()
        for ws in conns:
            ws.close()
