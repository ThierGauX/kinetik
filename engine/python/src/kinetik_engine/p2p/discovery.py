from __future__ import annotations

import json
import platform
import socket
import threading
import time
import urllib.error
import urllib.request
from typing import Any

from .protocol import (
    BEACON_MAGIC,
    DEFAULT_BEACON_PORT,
    PEER_STALE_SECONDS,
    now_iso,
    pick_peer_color,
)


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
    try:
        hostname_ip = socket.gethostbyname(socket.gethostname())
        if hostname_ip and not hostname_ip.startswith("127."):
            return hostname_ip
    except OSError:
        pass
    return "127.0.0.1"


class LanDiscovery:
    """
    Découverte multi-mécanisme des PC Kinetik :
    - Radar UDP broadcast sur le réseau local (tolérant aux sandboxes et pare-feux)
    - Ajout et vérification manuelle par `host:port` (fallback VPN / pare-feu strict)
    - Expiration douce (TTL) des pairs inactifs tout en gardant les pairs épinglés
    """

    def __init__(
        self,
        peer_id: str,
        display_name: str,
        host_port: int,
        beacon_port: int = DEFAULT_BEACON_PORT,
        enable_udp_beacon: bool = True,
    ) -> None:
        self.peer_id = peer_id
        self.display_name = display_name
        self.host_port = host_port
        self.beacon_port = beacon_port
        self.local_ip = detect_local_lan_ip()

        self._lock = threading.Lock()
        self._peers: dict[str, dict[str, Any]] = {}
        self._last_seen_mono: dict[str, float] = {}
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None

        if enable_udp_beacon:
            self.start()

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(
            target=self._udp_listener_loop,
            name="kinetik-p2p-udp",
            daemon=True,
        )
        self._thread.start()

    def stop(self) -> None:
        self._stop_event.set()

    def register_peer(
        self,
        peer_id: str,
        display_name: str,
        host: str,
        port: int,
        platform_name: str = "",
        color: str | None = None,
        pinned: bool = False,
        source: str = "udp",
        active_block_id: str | None = None,
    ) -> dict[str, Any]:
        entry: dict[str, Any] = {
            "peerId": peer_id,
            "displayName": display_name or "Pair Kinetik",
            "color": color or pick_peer_color(peer_id),
            "host": host,
            "port": int(port),
            "platform": platform_name or platform.system(),
            "lastSeenIso": now_iso(),
            "source": source,
            "pinned": pinned,
        }
        if active_block_id is not None:
            entry["activeBlockId"] = active_block_id
        with self._lock:
            existing = self._peers.get(peer_id)
            if existing and existing.get("pinned"):
                entry["pinned"] = True
            self._peers[peer_id] = entry
            self._last_seen_mono[peer_id] = time.monotonic()
            return dict(entry)

    def remove_peer(self, peer_id: str) -> bool:
        with self._lock:
            self._last_seen_mono.pop(peer_id, None)
            return self._peers.pop(peer_id, None) is not None

    def list_peers(self, prune_stale: bool = True) -> list[dict[str, Any]]:
        now_mono = time.monotonic()
        with self._lock:
            if prune_stale:
                stale_ids = [
                    pid
                    for pid, p in self._peers.items()
                    if not p.get("pinned")
                    and p.get("source") != "simulated"
                    and (now_mono - self._last_seen_mono.get(pid, now_mono)) > PEER_STALE_SECONDS
                ]
                for pid in stale_ids:
                    self._peers.pop(pid, None)
                    self._last_seen_mono.pop(pid, None)
            return [dict(p) for p in self._peers.values()]

    def probe_peer(self, host: str, port: int, timeout: float = 3.0) -> dict[str, Any]:
        """
        Interroge directement un PC par `host:port` (fallback quand UDP broadcast est bloqué).
        Appelle `/api/v1/p2p/info` puis retombe sur `/api/v1/health`.
        """
        clean_host = host.strip()
        clean_port = int(port)
        if not clean_host or not (1 <= clean_port <= 65535):
            return {"ok": False, "error": "Adresse IP ou port invalide."}

        urls = (
            f"http://{clean_host}:{clean_port}/api/v1/p2p/info",
            f"http://{clean_host}:{clean_port}/api/v1/health",
        )
        last_err = "Impossible de joindre le pair."
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        for url in urls:
            try:
                req = urllib.request.Request(url, method="GET")
                with opener.open(req, timeout=timeout) as resp:
                    if resp.status != 200:
                        continue
                    data = json.loads(resp.read().decode("utf-8"))
                    pid = str(
                        data.get("peerId")
                        or f"peer-{clean_host.replace('.', '-')}-{clean_port}"
                    )
                    if pid == self.peer_id:
                        return {"ok": False, "error": "Tu ne peux pas t'ajouter toi-même."}
                    name = str(
                        data.get("displayName")
                        or data.get("hostPeerName")
                        or f"PC {clean_host}:{clean_port}"
                    )
                    plat = str(data.get("platform") or "Kinetik")
                    peer = self.register_peer(
                        peer_id=pid,
                        display_name=name,
                        host=clean_host,
                        port=clean_port,
                        platform_name=plat,
                        color=data.get("color"),
                        pinned=True,
                        source="manual",
                    )
                    return {"ok": True, "peer": peer}
            except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError) as exc:
                last_err = str(exc)
        return {"ok": False, "error": f"Pair injoignable ({clean_host}:{clean_port}) : {last_err}"}

    def broadcast_ping(self) -> None:
        """Émet une annonce UDP sur le sous-réseau local pour signaler cette instance."""
        payload = json.dumps(
            {
                "magic": BEACON_MAGIC,
                "peerId": self.peer_id,
                "displayName": self.display_name,
                "color": pick_peer_color(self.peer_id),
                "port": self.host_port,
                "platform": f"{platform.system()} {platform.machine()}",
            }
        ).encode("utf-8")
        targets = ["255.255.255.255"]
        if self.local_ip and "." in self.local_ip and not self.local_ip.startswith("127."):
            parts = self.local_ip.split(".")
            if len(parts) == 4:
                targets.append(".".join(parts[:3] + ["255"]))
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
                for target in dict.fromkeys(targets):
                    try:
                        sock.sendto(payload, (target, self.beacon_port))
                    except OSError:
                        continue
        except OSError:
            pass

    def _udp_listener_loop(self) -> None:
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            sock.bind(("", self.beacon_port))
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
                        self.register_peer(
                            peer_id=pid,
                            display_name=str(msg.get("displayName", "Pair Kinetik")),
                            host=addr[0],
                            port=int(msg.get("port", 8765)),
                            platform_name=str(msg.get("platform", platform.system())),
                            color=str(msg.get("color") or pick_peer_color(pid)),
                            source="udp",
                        )
                except (TimeoutError, OSError, json.JSONDecodeError, ValueError):
                    continue
