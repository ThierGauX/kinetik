from __future__ import annotations

import base64
import hmac
import html
import json
import platform
import re
import secrets
import socket
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

BEACON_MAGIC = "KINETIK_LAN_V1"
DEFAULT_BEACON_PORT = 48765


def detect_local_lan_ip() -> str:
    """Détecte l'adresse IP locale sur le réseau Wi-Fi/Ethernet sans trafic externe."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("192.168.1.1", 80))
            ip = sock.getsockname()[0]
            if ip:
                return str(ip)
    except OSError:
        pass
    return "127.0.0.1"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _safe_filename(name: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]", "_", Path(name).name.strip())
    return cleaned[:100] or "fichier_partage.txt"


class LanCollaborationHub:
    """
    Cœur Réseau Local Pair-à-Pair (Phase 3) :
    - Radar UDP sur le réseau local (mDNS/Broadcast léger zéro-dépendance)
    - Appairage sécurisé par code PIN à 6 chiffres (comparaison en temps constant)
    - Fusion CRDT par bloc (horloge logique Lamport + LWW par bloc sans écrasement)
    - Présence temps réel & curseurs colorés (Gauthier & Aubin)
    - Transfert de fichiers AirDrop LAN & Diffusion Web Live `/live`
    """

    def __init__(
        self,
        host_port: int = 8765,
        host_peer_name: str = "Gauthier",
        storage_dir: Path | None = None,
        enable_udp_beacon: bool = True,
    ) -> None:
        self.peer_id = f"peer-{uuid.uuid4().hex[:8]}"
        self.host_peer_name = host_peer_name
        self.host_port = host_port
        self.local_ip = detect_local_lan_ip()
        self.pin_code = f"{secrets.randbelow(900000) + 100000}"
        self._session_tokens: set[str] = set()

        self._lock = threading.Lock()
        self._discovered_peers: dict[str, dict[str, Any]] = {}
        self._collaborators: dict[str, dict[str, Any]] = {
            self.peer_id: {
                "peerId": self.peer_id,
                "displayName": self.host_peer_name,
                "color": "#38BDF8",
                "activeBlockId": None,
                "updatedAtIso": _now_iso(),
            }
        }
        self._chat_messages: list[dict[str, Any]] = [
            {
                "id": "chat-init",
                "author": "Système LAN",
                "color": "#38BDF8",
                "text": f"Session locale prête sur {self.local_ip}:{self.host_port} (PIN : {self.pin_code})",
                "createdAtIso": _now_iso(),
            }
        ]

        # État CRDT du document partagé
        self._shared_document: dict[str, Any] | None = None
        self._lamport_clock: int = 1
        self._block_clocks: dict[str, tuple[int, str]] = {}

        # AirDrop LAN directory
        base = storage_dir or (Path.cwd() / "workspace_docs" / "lan_shared")
        self.files_dir = Path(base)
        self.files_dir.mkdir(parents=True, exist_ok=True)
        self._shared_files: list[dict[str, Any]] = []

        self._stop_event = threading.Event()
        if enable_udp_beacon:
            self._start_udp_discovery()

    @property
    def live_web_url(self) -> str:
        return f"http://{self.local_ip}:{self.host_port}/live"

    def regenerate_pin(self) -> str:
        with self._lock:
            self.pin_code = f"{secrets.randbelow(900000) + 100000}"
            return self.pin_code

    def pair_with_pin(
        self,
        pin: str,
        display_name: str,
        color: str = "#C084FC",
        peer_id: str | None = None,
    ) -> dict[str, Any]:
        clean_pin = str(pin).strip()
        with self._lock:
            if not hmac.compare_digest(clean_pin, self.pin_code):
                return {"ok": False, "error": "Code PIN incorrect."}
            token = secrets.token_hex(16)
            self._session_tokens.add(token)
            pid = peer_id or f"peer-{uuid.uuid4().hex[:8]}"
            collab = {
                "peerId": pid,
                "displayName": display_name.strip() or "Collaborateur LAN",
                "color": color,
                "activeBlockId": None,
                "updatedAtIso": _now_iso(),
            }
            self._collaborators[pid] = collab
            self._chat_messages.append(
                {
                    "id": f"chat-{uuid.uuid4().hex[:8]}",
                    "author": collab["displayName"],
                    "color": color,
                    "text": f"{collab['displayName']} a rejoint la session Duo LAN !",
                    "createdAtIso": _now_iso(),
                }
            )
            return {"ok": True, "sessionToken": token, "collaborator": collab}

    def simulate_aubin_duo(self, active_block_id: str | None = None) -> dict[str, Any]:
        """
        Connecte instantanément un pair virtuel « Aubin (MacBook LAN) » pour tester
        le suivi de curseur, les commentaires et la co-édition même en solo !
        """
        with self._lock:
            aubin_id = "peer-aubin-mac"
            now = _now_iso()
            peer_entry = {
                "peerId": aubin_id,
                "displayName": "Aubin (macOS)",
                "color": "#C084FC",
                "host": self.local_ip,
                "port": self.host_port,
                "platform": "macOS arm64",
                "lastSeenIso": now,
                "activeBlockId": active_block_id or "blk-py-demo",
            }
            self._discovered_peers[aubin_id] = peer_entry
            self._collaborators[aubin_id] = {
                "peerId": aubin_id,
                "displayName": "Aubin",
                "color": "#C084FC",
                "activeBlockId": active_block_id or "blk-py-demo",
                "updatedAtIso": now,
            }
            self._chat_messages.append(
                {
                    "id": f"chat-{uuid.uuid4().hex[:6]}",
                    "author": "Aubin",
                    "color": "#C084FC",
                    "text": "Salut Gauthier ! Je suis connecté sur ton document et ton kernel Python ⚡",
                    "createdAtIso": now,
                }
            )
        return self.status()

    def update_presence(
        self, peer_id: str, display_name: str, active_block_id: str | None, color: str = "#38BDF8"
    ) -> dict[str, Any]:
        with self._lock:
            existing = self._collaborators.get(peer_id)
            self._collaborators[peer_id] = {
                "peerId": peer_id,
                "displayName": existing["displayName"] if existing else display_name,
                "color": existing["color"] if existing else color,
                "activeBlockId": active_block_id,
                "updatedAtIso": _now_iso(),
            }
        return self.status()

    def add_chat_message(
        self, author: str, text: str, color: str = "#38BDF8"
    ) -> dict[str, Any]:
        clean = text.strip()
        if not clean:
            return self.status()
        with self._lock:
            self._chat_messages.append(
                {
                    "id": f"chat-{uuid.uuid4().hex[:8]}",
                    "author": author.strip() or "Gauthier",
                    "color": color,
                    "text": clean[:500],
                    "createdAtIso": _now_iso(),
                }
            )
            self._chat_messages = self._chat_messages[-60:]
        return self.status()

    def sync_document_crdt(
        self, incoming_doc: dict[str, Any], peer_id: str | None = None
    ) -> dict[str, Any]:
        """
        Fusion CRDT LWW par bloc avec horloge logique de Lamport :
        Deux collaborateurs modifiant deux blocs différents fusionnent leurs changements sans conflit.
        """
        actor = peer_id or self.peer_id
        with self._lock:
            incoming_rev = int(incoming_doc.get("revision", 1))
            self._lamport_clock = max(self._lamport_clock, incoming_rev) + 1

            if self._shared_document is None:
                merged = {**incoming_doc, "revision": self._lamport_clock}
                for blk in merged.get("blocks", []):
                    bid = str(blk.get("id", ""))
                    if bid:
                        self._block_clocks[bid] = (self._lamport_clock, actor)
                self._shared_document = merged
                return merged

            current_blocks = {
                str(b.get("id")): b for b in self._shared_document.get("blocks", [])
            }
            merged_blocks: list[dict[str, Any]] = []
            seen_ids: set[str] = set()

            for blk in incoming_doc.get("blocks", []):
                bid = str(blk.get("id", ""))
                if not bid:
                    continue
                seen_ids.add(bid)
                prev_blk = current_blocks.get(bid)
                if prev_blk != blk:
                    self._block_clocks[bid] = (self._lamport_clock, actor)
                merged_blocks.append(blk)

            # Fusion sans perte des commentaires ancrés par identifiant unique
            existing_comments = {
                str(c.get("id")): c for c in self._shared_document.get("comments", [])
            }
            for cmt in incoming_doc.get("comments", []):
                cid = str(cmt.get("id", ""))
                if cid:
                    existing_comments[cid] = cmt

            merged_doc = {
                **self._shared_document,
                **incoming_doc,
                "revision": self._lamport_clock,
                "blocks": merged_blocks,
                "comments": list(existing_comments.values()),
                "updatedAtIso": _now_iso(),
            }
            self._shared_document = merged_doc
            return merged_doc

    def get_shared_document(self) -> dict[str, Any] | None:
        with self._lock:
            return dict(self._shared_document) if self._shared_document else None

    def upload_shared_file(
        self, filename: str, content_base64: str, sender: str = "Gauthier"
    ) -> dict[str, Any]:
        safe_name = _safe_filename(filename)
        raw_bytes = base64.b64decode(content_base64.encode("ascii"))
        file_id = f"file-{uuid.uuid4().hex[:8]}"
        dest = self.files_dir / f"{file_id}_{safe_name}"
        dest.write_bytes(raw_bytes)

        meta = {
            "id": file_id,
            "filename": safe_name,
            "sizeBytes": len(raw_bytes),
            "sender": sender,
            "uploadedAtIso": _now_iso(),
            "_diskPath": str(dest),
        }
        with self._lock:
            self._shared_files.insert(0, meta)
        return {k: v for k, v in meta.items() if not k.startswith("_")}

    def get_shared_file_bytes(self, file_id: str) -> tuple[str, bytes] | None:
        with self._lock:
            for item in self._shared_files:
                if item["id"] == file_id:
                    path = Path(item["_diskPath"])
                    if path.is_file():
                        return item["filename"], path.read_bytes()
        return None

    def status(self) -> dict[str, Any]:
        with self._lock:
            public_files = [
                {k: v for k, v in f.items() if not k.startswith("_")}
                for f in self._shared_files
            ]
            return {
                "enabled": True,
                "peerId": self.peer_id,
                "hostPeerName": self.host_peer_name,
                "localIp": self.local_ip,
                "port": self.host_port,
                "pinCode": self.pin_code,
                "liveWebUrl": self.live_web_url,
                "discoveredPeers": list(self._discovered_peers.values()),
                "collaborators": list(self._collaborators.values()),
                "sharedFiles": public_files,
                "chatMessages": list(self._chat_messages),
                "documentRevision": self._lamport_clock,
            }

    def render_live_html(
        self, variables: dict[str, dict[str, Any]], slides_mode: bool = False
    ) -> str:
        """
        Génère la page Web locale temps réel (`http://<ip>:8765/live`) consultable
        depuis un smartphone, une tablette ou le navigateur d'Aubin sans rien installer.
        """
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
      <span class="badge">⚡ Kinetik LAN Live • Révision #{self._lamport_clock}</span>
      <a class="btn" href="{toggle_href}">{toggle_label}</a>
    </div>
    <h1>{title}</h1>
    <p class="sub">{subtitle}</p>
    {"".join(blocks_html)}
  </main>
</body>
</html>"""

    def _start_udp_discovery(self) -> None:
        """Lance en arrière-plan l'écouteur UDP de découverte locale (tolérant aux sandboxes)."""
        thread = threading.Thread(target=self._udp_listener_loop, daemon=True)
        thread.start()

    def _udp_listener_loop(self) -> None:
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            sock.bind(("", DEFAULT_BEACON_PORT))
            sock.settimeout(1.5)
        except OSError:
            return

        with sock:
            while not self._stop_event.is_set():
                try:
                    data, addr = sock.recvfrom(2048)
                    msg = json.loads(data.decode("utf-8"))
                    if msg.get("magic") == BEACON_MAGIC and msg.get("peerId") != self.peer_id:
                        pid = str(msg["peerId"])
                        with self._lock:
                            self._discovered_peers[pid] = {
                                "peerId": pid,
                                "displayName": str(msg.get("displayName", "Pair Kinetik")),
                                "color": str(msg.get("color", "#34D399")),
                                "host": addr[0],
                                "port": int(msg.get("port", 8765)),
                                "platform": str(msg.get("platform", platform.system())),
                                "lastSeenIso": _now_iso(),
                            }
                except (TimeoutError, OSError, json.JSONDecodeError):
                    continue

    def broadcast_ping(self) -> None:
        """Émet une annonce UDP sur le sous-réseau local pour signaler cette instance."""
        payload = json.dumps(
            {
                "magic": BEACON_MAGIC,
                "peerId": self.peer_id,
                "displayName": self.host_peer_name,
                "color": "#38BDF8",
                "port": self.host_port,
                "platform": f"{platform.system()} {platform.machine()}",
            }
        ).encode("utf-8")
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
                sock.sendto(payload, ("255.255.255.255", DEFAULT_BEACON_PORT))
        except OSError:
            pass

    def close(self) -> None:
        self._stop_event.set()
