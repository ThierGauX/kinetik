from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import threading
import time
import uuid
from pathlib import Path
from typing import Any

from .protocol import now_iso, pick_peer_color

MAX_FAILED_PIN_ATTEMPTS = 5
PIN_LOCKOUT_SECONDS = 30.0
DEFAULT_TOKEN_TTL_SECONDS = 7 * 24 * 3600  # 7 jours


def _b64u_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64u_decode(text: str) -> bytes:
    padding = "=" * ((4 - len(text) % 4) % 4)
    return base64.urlsafe_b64decode((text + padding).encode("ascii"))


class SecurityManager:
    """
    Gère la sécurité locale P2P :
    - Identité persistante du PC (`peerId` + clé secrète HMAC locale)
    - Appairage sécurisé par code PIN à 6 chiffres (`hmac.compare_digest` + anti-brute-force)
    - Tokens de session signés HMAC-SHA256 avec expiration
    - Registre persistant des pairs de confiance (`trusted_peers.json`) avec révocation
    """

    def __init__(self, state_dir: Path, initial_peer_name: str = "Gauthier") -> None:
        self._state_dir = Path(state_dir)
        self._state_dir.mkdir(parents=True, exist_ok=True)
        self._identity_path = self._state_dir / "p2p_identity.json"
        self._trusted_path = self._state_dir / "trusted_peers.json"
        self._lock = threading.Lock()

        identity = self._load_or_create_identity(initial_peer_name)
        self.peer_id: str = identity["peerId"]
        self._secret: bytes = bytes.fromhex(identity["secretHex"])
        self.display_name: str = identity.get("displayName", initial_peer_name)

        self.pin_code: str = self._generate_pin()
        self._failed_attempts: int = 0
        self._lockout_until: float = 0.0

        self._trusted_peers: dict[str, dict[str, Any]] = self._load_trusted_peers()
        self._revoked_tokens: set[str] = set()

    @staticmethod
    def _generate_pin() -> str:
        return f"{secrets.randbelow(900000) + 100000}"

    def _load_or_create_identity(self, default_name: str) -> dict[str, Any]:
        if self._identity_path.is_file():
            try:
                data = json.loads(self._identity_path.read_text(encoding="utf-8"))
                if (
                    isinstance(data, dict)
                    and isinstance(data.get("peerId"), str)
                    and isinstance(data.get("secretHex"), str)
                    and len(data["secretHex"]) >= 32
                ):
                    return data
            except (OSError, json.JSONDecodeError, ValueError):
                pass
        identity = {
            "peerId": f"peer-{uuid.uuid4().hex[:10]}",
            "secretHex": secrets.token_hex(32),
            "displayName": default_name,
            "createdAtIso": now_iso(),
        }
        try:
            self._identity_path.write_text(
                json.dumps(identity, indent=2, ensure_ascii=False), encoding="utf-8"
            )
        except OSError:
            pass
        return identity

    def _load_trusted_peers(self) -> dict[str, dict[str, Any]]:
        if not self._trusted_path.is_file():
            return {}
        try:
            data = json.loads(self._trusted_path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return {str(k): dict(v) for k, v in data.items() if isinstance(v, dict)}
        except (OSError, json.JSONDecodeError):
            pass
        return {}

    def _save_trusted_peers_unlocked(self) -> None:
        try:
            tmp = self._trusted_path.with_suffix(".tmp")
            tmp.write_text(
                json.dumps(self._trusted_peers, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )
            tmp.replace(self._trusted_path)
        except OSError:
            pass

    def regenerate_pin(self) -> str:
        with self._lock:
            self.pin_code = self._generate_pin()
            self._failed_attempts = 0
            self._lockout_until = 0.0
            return self.pin_code

    def issue_token(
        self,
        peer_id: str,
        display_name: str,
        ttl_seconds: int = DEFAULT_TOKEN_TTL_SECONDS,
    ) -> str:
        now_ts = int(time.time())
        payload = {
            "sub": peer_id,
            "name": display_name,
            "iss": self.peer_id,
            "iat": now_ts,
            "exp": now_ts + ttl_seconds,
            "jti": secrets.token_hex(8),
        }
        payload_bytes = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
        encoded_payload = _b64u_encode(payload_bytes)
        sig = hmac.new(self._secret, encoded_payload.encode("ascii"), hashlib.sha256).digest()
        return f"{encoded_payload}.{_b64u_encode(sig)}"

    def verify_token(self, token: str | None) -> dict[str, Any] | None:
        if not token or not isinstance(token, str) or "." not in token:
            return None
        parts = token.split(".", 1)
        if len(parts) != 2:
            return None
        encoded_payload, encoded_sig = parts
        expected_sig = hmac.new(
            self._secret, encoded_payload.encode("ascii"), hashlib.sha256
        ).digest()
        try:
            given_sig = _b64u_decode(encoded_sig)
        except ValueError:
            return None
        if not hmac.compare_digest(expected_sig, given_sig):
            return None
        try:
            payload = json.loads(_b64u_decode(encoded_payload).decode("utf-8"))
        except (ValueError, json.JSONDecodeError):
            return None
        if not isinstance(payload, dict):
            return None
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        with self._lock:
            jti = str(payload.get("jti", ""))
            sub = str(payload.get("sub", ""))
            if jti in self._revoked_tokens:
                return None
            if sub in self._trusted_peers and self._trusted_peers[sub].get("revoked"):
                return None
        return payload

    def verify_pin_and_pair(
        self,
        pin: str,
        display_name: str,
        color: str | None = None,
        peer_id: str | None = None,
        host: str | None = None,
        port: int | None = None,
        platform_name: str | None = None,
    ) -> dict[str, Any]:
        clean_pin = str(pin).strip()
        with self._lock:
            now_mono = time.monotonic()
            if now_mono < self._lockout_until:
                wait_s = max(1, int(self._lockout_until - now_mono))
                return {
                    "ok": False,
                    "error": f"Trop de tentatives. Réessaie dans {wait_s} s.",
                }

            if not hmac.compare_digest(clean_pin, self.pin_code):
                self._failed_attempts += 1
                if self._failed_attempts >= MAX_FAILED_PIN_ATTEMPTS:
                    self._lockout_until = now_mono + PIN_LOCKOUT_SECONDS
                    self._failed_attempts = 0
                return {"ok": False, "error": "Code PIN incorrect."}

            self._failed_attempts = 0
            self._lockout_until = 0.0

            pid = peer_id or f"peer-{uuid.uuid4().hex[:8]}"
            clean_name = display_name.strip() or "Collaborateur LAN"
            chosen_color = color or pick_peer_color(pid)
            token = self.issue_token(pid, clean_name)

            trusted_entry = {
                "peerId": pid,
                "displayName": clean_name,
                "color": chosen_color,
                "host": host or "",
                "port": int(port) if port else 0,
                "platform": platform_name or "",
                "pairedAtIso": now_iso(),
                "lastSeenIso": now_iso(),
                "revoked": False,
                "direction": "inbound",
            }
            self._trusted_peers[pid] = trusted_entry
            self._save_trusted_peers_unlocked()

            return {
                "ok": True,
                "sessionToken": token,
                "hostPeerId": self.peer_id,
                "hostDisplayName": self.display_name,
                "trustedPeer": dict(trusted_entry),
                "collaborator": {
                    "peerId": pid,
                    "displayName": clean_name,
                    "color": chosen_color,
                    "activeBlockId": None,
                    "updatedAtIso": now_iso(),
                },
            }

    def record_outbound_trust(
        self,
        peer_id: str,
        display_name: str,
        host: str,
        port: int,
        session_token: str,
        color: str | None = None,
    ) -> dict[str, Any]:
        with self._lock:
            entry = {
                "peerId": peer_id,
                "displayName": display_name or "Pair Kinetik",
                "color": color or pick_peer_color(peer_id),
                "host": host,
                "port": int(port),
                "pairedAtIso": now_iso(),
                "lastSeenIso": now_iso(),
                "revoked": False,
                "direction": "outbound",
                "outboundToken": session_token,
            }
            self._trusted_peers[peer_id] = entry
            self._save_trusted_peers_unlocked()
            return self._public_peer(entry)

    def get_outbound_token(self, peer_id: str) -> str | None:
        with self._lock:
            entry = self._trusted_peers.get(peer_id)
            if not entry or entry.get("revoked"):
                return None
            tok = entry.get("outboundToken")
            return str(tok) if tok else None

    def revoke_peer(self, peer_id: str) -> bool:
        with self._lock:
            if peer_id not in self._trusted_peers:
                return False
            self._trusted_peers[peer_id]["revoked"] = True
            self._trusted_peers[peer_id].pop("outboundToken", None)
            self._save_trusted_peers_unlocked()
            return True

    def list_trusted_peers(self) -> list[dict[str, Any]]:
        with self._lock:
            return [
                self._public_peer(entry)
                for entry in self._trusted_peers.values()
                if not entry.get("revoked")
            ]

    def get_trusted_peer(self, peer_id: str) -> dict[str, Any] | None:
        with self._lock:
            entry = self._trusted_peers.get(peer_id)
            if not entry or entry.get("revoked"):
                return None
            return dict(entry)

    @staticmethod
    def _public_peer(entry: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in entry.items() if k != "outboundToken"}
