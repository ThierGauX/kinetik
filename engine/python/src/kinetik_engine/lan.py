from __future__ import annotations

from .p2p import P2PHub, detect_local_lan_ip
from .p2p.protocol import BEACON_MAGIC, DEFAULT_BEACON_PORT


class LanCollaborationHub(P2PHub):
    """
    Façade rétrocompatible autour de `P2PHub`.
    Toutes les routes `/api/v1/lan/*` continuent de fonctionner à l'identique
    tout en bénéficiant du moteur P2P modulaire (WebSockets RFC 6455, CRDT avec
    tombstones, sécurité HMAC-SHA256 et transferts de fichiers chunkés).
    """


__all__ = [
    "BEACON_MAGIC",
    "DEFAULT_BEACON_PORT",
    "LanCollaborationHub",
    "detect_local_lan_ip",
]
