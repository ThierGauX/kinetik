from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PROTOCOL_VERSION = 1
BEACON_MAGIC = "KINETIK_LAN_V1"
DEFAULT_BEACON_PORT = 48765
DEFAULT_CHUNK_SIZE = 64 * 1024  # 64 Ko
MAX_CHAT_LENGTH = 500
MAX_CHAT_HISTORY = 100
MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024  # 50 Mo
PEER_STALE_SECONDS = 45.0

# Types de messages multiplexés sur WebSocket P2P
MSG_HELLO = "hello"
MSG_WELCOME = "welcome"
MSG_PING = "ping"
MSG_PONG = "pong"
MSG_PRESENCE = "presence"
MSG_CHAT = "chat"
MSG_CRDT_SNAPSHOT_REQ = "crdt_snapshot_req"
MSG_CRDT_SNAPSHOT = "crdt_snapshot"
MSG_CRDT_DELTA = "crdt_delta"
MSG_FILE_ANNOUNCE = "file_announce"
MSG_PEER_LIST = "peer_list"
MSG_CURSOR = "cursor"
MSG_TYPING = "typing"
MSG_FRIEND_EVENT = "friend_event"
MSG_CHAT_REACT = "chat_react"
MSG_ERROR = "error"

PEER_COLORS = (
    "#38BDF8",
    "#C084FC",
    "#34D399",
    "#FBBF24",
    "#F472B6",
    "#60A5FA",
    "#FB923C",
)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}"


def safe_filename(name: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]", "_", Path(name).name.strip())
    return cleaned[:100] or "fichier_partage.txt"


def pick_peer_color(peer_id: str) -> str:
    idx = sum(ord(ch) for ch in peer_id) % len(PEER_COLORS)
    return PEER_COLORS[idx]


def make_ws_envelope(
    msg_type: str,
    sender_peer_id: str,
    payload: dict[str, Any] | None = None,
    lamport: int | None = None,
) -> dict[str, Any]:
    env: dict[str, Any] = {
        "v": PROTOCOL_VERSION,
        "type": msg_type,
        "senderId": sender_peer_id,
        "ts": now_iso(),
        "payload": payload or {},
    }
    if lamport is not None:
        env["lamport"] = lamport
    return env


def parse_ws_envelope(data: dict[str, Any]) -> tuple[str, str, dict[str, Any]] | None:
    if not isinstance(data, dict):
        return None
    msg_type = data.get("type")
    if not isinstance(msg_type, str) or not msg_type:
        return None
    sender_id = str(data.get("senderId", ""))
    payload = data.get("payload")
    if not isinstance(payload, dict):
        payload = {}
    return msg_type, sender_id, payload
