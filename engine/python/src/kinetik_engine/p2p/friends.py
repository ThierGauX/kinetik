from __future__ import annotations

import hashlib
import json
import threading
from pathlib import Path
from typing import Any

from .protocol import new_id, now_iso, pick_peer_color


def make_friend_code(peer_id: str) -> str:
    digest = hashlib.sha1(peer_id.encode("utf-8")).hexdigest().upper()
    return f"KNTK-{digest[:4]}-{digest[4:8]}"


class FriendsStore:
    """
    Système d'amis P2P persistant (`friends.json`) :
    - Code d'ami unique déterministe (`KNTK-XXXX-XXXX`)
    - Ajout par code d'ami, nom ou IP:port
    - Acceptation, statut en ligne/absent/hors ligne, note de statut & suppression
    """

    def __init__(self, state_dir: Path, local_peer_id: str) -> None:
        self._path = Path(state_dir) / "friends.json"
        self.local_peer_id = local_peer_id
        self.friend_code = make_friend_code(local_peer_id)
        self._lock = threading.Lock()
        self._friends: dict[str, dict[str, Any]] = self._load()

    def _load(self) -> dict[str, dict[str, Any]]:
        if not self._path.is_file():
            return {}
        try:
            raw = json.loads(self._path.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                return {str(k): dict(v) for k, v in raw.items() if isinstance(v, dict)}
        except (OSError, json.JSONDecodeError):
            pass
        return {}

    def _save_unlocked(self) -> None:
        try:
            self._path.parent.mkdir(parents=True, exist_ok=True)
            tmp = self._path.with_suffix(".tmp")
            tmp.write_text(
                json.dumps(self._friends, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )
            tmp.replace(self._path)
        except OSError:
            pass

    def list_friends(self) -> list[dict[str, Any]]:
        with self._lock:
            items = [dict(f) for f in self._friends.values()]
        items.sort(key=lambda f: (f.get("status") != "online", f.get("displayName", "").lower()))
        return items

    def add_friend(
        self,
        display_name: str,
        friend_code: str | None = None,
        peer_id: str | None = None,
        host: str = "",
        port: int = 8765,
        color: str | None = None,
        status: str = "accepted",
        note: str = "",
    ) -> dict[str, Any]:
        clean_name = display_name.strip() or "Ami Kinetik"
        clean_code = (friend_code or "").strip().upper()
        if clean_code and clean_code == self.friend_code:
            return {"ok": False, "error": "Tu ne peux pas t'ajouter toi-même en ami."}

        fid = (peer_id or "").strip() or (
            f"friend-{hashlib.sha1((clean_code or clean_name).encode('utf-8')).hexdigest()[:8]}"
        )
        now = now_iso()
        with self._lock:
            existing = self._friends.get(fid)
            entry = {
                "id": fid,
                "peerId": fid,
                "displayName": clean_name,
                "friendCode": clean_code or make_friend_code(fid),
                "color": color or (existing["color"] if existing else pick_peer_color(fid)),
                "host": host.strip() or (existing.get("host", "") if existing else ""),
                "port": int(port or (existing.get("port", 8765) if existing else 8765)),
                "relation": status if status in ("accepted", "pending", "blocked") else "accepted",
                "onlineStatus": existing.get("onlineStatus", "offline") if existing else "offline",
                "note": note.strip()[:80] if note else (existing.get("note", "") if existing else ""),
                "addedAtIso": existing.get("addedAtIso", now) if existing else now,
                "lastSeenIso": now,
            }
            self._friends[fid] = entry
            self._save_unlocked()
        return {"ok": True, "friend": dict(entry)}

    def update_friend(self, friend_id: str, **updates: Any) -> dict[str, Any] | None:
        with self._lock:
            entry = self._friends.get(friend_id)
            if entry is None:
                return None
            for key in ("displayName", "relation", "onlineStatus", "note", "host", "port", "color"):
                if key in updates and updates[key] is not None:
                    entry[key] = updates[key]
            entry["lastSeenIso"] = now_iso()
            self._save_unlocked()
            return dict(entry)

    def remove_friend(self, friend_id: str) -> bool:
        with self._lock:
            removed = self._friends.pop(friend_id, None) is not None
            if removed:
                self._save_unlocked()
            return removed

    def mark_online(self, peer_id: str, online: bool = True) -> None:
        with self._lock:
            if peer_id in self._friends:
                self._friends[peer_id]["onlineStatus"] = "online" if online else "offline"
                self._friends[peer_id]["lastSeenIso"] = now_iso()
                self._save_unlocked()

    def invite_payload(self, doc_title: str, host: str, port: int, pin: str) -> dict[str, Any]:
        return {
            "id": new_id("inv"),
            "fromPeerId": self.local_peer_id,
            "fromCode": self.friend_code,
            "docTitle": doc_title,
            "host": host,
            "port": port,
            "pin": pin,
            "createdAtIso": now_iso(),
        }
