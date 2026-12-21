from __future__ import annotations

import copy
import threading
from typing import Any

from .protocol import now_iso

# Opérations CRDT supportées :
# - upsert_block   : insère ou remplace un bloc si (lamport, actor) >= clock existant
# - delete_block   : marque un bloc comme supprimé (tombstone)
# - move_block     : met à jour la position (orderKey) d'un bloc
# - set_meta       : met à jour un champ de métadonnée (title, subtitle, etc.)
# - upsert_comment : insère ou met à jour un commentaire ancré

META_FIELDS = ("title", "subtitle", "tags", "category")


def _clock_gt(a: tuple[int, str], b: tuple[int, str]) -> bool:
    return (a[0], a[1]) > (b[0], b[1])


class BlockCrdtDocument:
    """
    CRDT LWW-Element-Set + Ordre déterministe par bloc avec horloge logique de Lamport :
    - Convergence garantie (commutativité, associativité, idempotence)
    - Tombstones pour propager correctement les suppressions sans résurrection
    - Tie-breaker déterministe `(lamport, peer_id)`
    - Snapshot complet + deltas incrémentaux
    """

    def __init__(self, local_peer_id: str) -> None:
        self.local_peer_id = local_peer_id
        self._lock = threading.Lock()
        self._lamport: int = 1

        # id -> {"block": dict, "clock": (lamport, actor), "deleted": bool, "order": str, "orderClock": (int, str)}
        self._blocks: dict[str, dict[str, Any]] = {}
        # field -> {"value": Any, "clock": (lamport, actor)}
        self._meta: dict[str, dict[str, Any]] = {}
        # commentId -> {"comment": dict, "clock": (lamport, actor)}
        self._comments: dict[str, dict[str, Any]] = {}
        self._base_doc_fields: dict[str, Any] = {}
        self._version_vector: dict[str, int] = {local_peer_id: 1}

    @property
    def lamport(self) -> int:
        with self._lock:
            return self._lamport

    def _tick_unlocked(self, actor: str, incoming_lamport: int | None = None) -> int:
        if incoming_lamport is not None:
            self._lamport = max(self._lamport, int(incoming_lamport)) + 1
        else:
            self._lamport += 1
        self._version_vector[actor] = max(self._version_vector.get(actor, 0), self._lamport)
        return self._lamport

    @staticmethod
    def _order_key_for_index(index: int) -> str:
        # Clé lexicographique simple avec padding fixe pour tri déterministe
        return f"{index:08d}"

    def _apply_op_unlocked(self, op: dict[str, Any]) -> bool:
        """Applique une opération CRDT de manière idempotente. Retourne True si l'état a changé."""
        op_type = op.get("op")
        actor = str(op.get("actor") or self.local_peer_id)
        lamport = int(op.get("lamport", 0))
        if lamport <= 0:
            return False

        self._lamport = max(self._lamport, lamport)
        self._version_vector[actor] = max(self._version_vector.get(actor, 0), lamport)
        incoming_clock = (lamport, actor)

        if op_type == "upsert_block":
            bid = str(op.get("blockId") or "")
            blk = op.get("block")
            if not bid or not isinstance(blk, dict):
                return False
            order_key = str(op.get("orderKey") or self._order_key_for_index(len(self._blocks)))
            existing = self._blocks.get(bid)
            if existing is None:
                self._blocks[bid] = {
                    "block": copy.deepcopy(blk),
                    "clock": incoming_clock,
                    "deleted": False,
                    "order": order_key,
                    "orderClock": incoming_clock,
                }
                return True
            changed = False
            if _clock_gt(incoming_clock, existing["clock"]):
                existing["block"] = copy.deepcopy(blk)
                existing["clock"] = incoming_clock
                existing["deleted"] = False
                changed = True
            if op.get("orderKey") and _clock_gt(incoming_clock, existing["orderClock"]):
                existing["order"] = order_key
                existing["orderClock"] = incoming_clock
                changed = True
            return changed

        if op_type == "delete_block":
            bid = str(op.get("blockId") or "")
            if not bid:
                return False
            existing = self._blocks.get(bid)
            if existing is None:
                self._blocks[bid] = {
                    "block": {"id": bid},
                    "clock": incoming_clock,
                    "deleted": True,
                    "order": self._order_key_for_index(999999),
                    "orderClock": incoming_clock,
                }
                return True
            if _clock_gt(incoming_clock, existing["clock"]):
                existing["deleted"] = True
                existing["clock"] = incoming_clock
                return True
            return False

        if op_type == "move_block":
            bid = str(op.get("blockId") or "")
            order_key = str(op.get("orderKey") or "")
            if not bid or not order_key:
                return False
            existing = self._blocks.get(bid)
            if existing is None:
                return False
            if _clock_gt(incoming_clock, existing["orderClock"]):
                existing["order"] = order_key
                existing["orderClock"] = incoming_clock
                return True
            return False

        if op_type == "set_meta":
            field = str(op.get("field") or "")
            if not field:
                return False
            existing = self._meta.get(field)
            if existing is None or _clock_gt(incoming_clock, existing["clock"]):
                self._meta[field] = {
                    "value": copy.deepcopy(op.get("value")),
                    "clock": incoming_clock,
                }
                return True
            return False

        if op_type == "upsert_comment":
            cid = str(op.get("commentId") or "")
            comment = op.get("comment")
            if not cid or not isinstance(comment, dict):
                return False
            existing = self._comments.get(cid)
            if existing is None or _clock_gt(incoming_clock, existing["clock"]):
                self._comments[cid] = {
                    "comment": copy.deepcopy(comment),
                    "clock": incoming_clock,
                }
                return True
            return False

        return False

    def apply_delta(self, ops: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Applique une liste d'opérations CRDT et retourne celles qui ont modifié l'état."""
        applied: list[dict[str, Any]] = []
        with self._lock:
            for op in ops:
                if isinstance(op, dict) and self._apply_op_unlocked(op):
                    applied.append(op)
        return applied

    def apply_snapshot(self, snapshot: dict[str, Any]) -> bool:
        """Fusionne un snapshot CRDT distant avec l'état local (convergence complète)."""
        if not isinstance(snapshot, dict):
            return False
        changed = False
        with self._lock:
            snap_lamport = int(snapshot.get("lamport", 0))
            if snap_lamport > self._lamport:
                self._lamport = snap_lamport

            base = snapshot.get("baseFields")
            if isinstance(base, dict):
                for k, v in base.items():
                    if k not in self._base_doc_fields:
                        self._base_doc_fields[k] = copy.deepcopy(v)

            for bid, entry in (snapshot.get("blocks") or {}).items():
                if not isinstance(entry, dict):
                    continue
                clk_raw = entry.get("clock") or [0, ""]
                oclk_raw = entry.get("orderClock") or clk_raw
                clock = (int(clk_raw[0]), str(clk_raw[1]))
                order_clock = (int(oclk_raw[0]), str(oclk_raw[1]))
                existing = self._blocks.get(bid)
                if existing is None:
                    self._blocks[bid] = {
                        "block": copy.deepcopy(entry.get("block") or {"id": bid}),
                        "clock": clock,
                        "deleted": bool(entry.get("deleted", False)),
                        "order": str(entry.get("order", "00000000")),
                        "orderClock": order_clock,
                    }
                    changed = True
                else:
                    if _clock_gt(clock, existing["clock"]):
                        existing["block"] = copy.deepcopy(entry.get("block") or {"id": bid})
                        existing["clock"] = clock
                        existing["deleted"] = bool(entry.get("deleted", False))
                        changed = True
                    if _clock_gt(order_clock, existing["orderClock"]):
                        existing["order"] = str(entry.get("order", existing["order"]))
                        existing["orderClock"] = order_clock
                        changed = True

            for field, entry in (snapshot.get("meta") or {}).items():
                if not isinstance(entry, dict):
                    continue
                clk_raw = entry.get("clock") or [0, ""]
                clock = (int(clk_raw[0]), str(clk_raw[1]))
                existing = self._meta.get(field)
                if existing is None or _clock_gt(clock, existing["clock"]):
                    self._meta[field] = {
                        "value": copy.deepcopy(entry.get("value")),
                        "clock": clock,
                    }
                    changed = True

            for cid, entry in (snapshot.get("comments") or {}).items():
                if not isinstance(entry, dict):
                    continue
                clk_raw = entry.get("clock") or [0, ""]
                clock = (int(clk_raw[0]), str(clk_raw[1]))
                existing = self._comments.get(cid)
                if existing is None or _clock_gt(clock, existing["clock"]):
                    self._comments[cid] = {
                        "comment": copy.deepcopy(entry.get("comment") or {}),
                        "clock": clock,
                    }
                    changed = True

            for peer, clk in (snapshot.get("versionVector") or {}).items():
                self._version_vector[str(peer)] = max(
                    self._version_vector.get(str(peer), 0), int(clk)
                )
        return changed

    def export_snapshot(self) -> dict[str, Any]:
        with self._lock:
            return {
                "lamport": self._lamport,
                "versionVector": dict(self._version_vector),
                "baseFields": copy.deepcopy(self._base_doc_fields),
                "blocks": {
                    bid: {
                        "block": copy.deepcopy(entry["block"]),
                        "clock": list(entry["clock"]),
                        "deleted": entry["deleted"],
                        "order": entry["order"],
                        "orderClock": list(entry["orderClock"]),
                    }
                    for bid, entry in self._blocks.items()
                },
                "meta": {
                    field: {
                        "value": copy.deepcopy(entry["value"]),
                        "clock": list(entry["clock"]),
                    }
                    for field, entry in self._meta.items()
                },
                "comments": {
                    cid: {
                        "comment": copy.deepcopy(entry["comment"]),
                        "clock": list(entry["clock"]),
                    }
                    for cid, entry in self._comments.items()
                },
            }

    def materialize_document(self) -> dict[str, Any] | None:
        with self._lock:
            if not self._blocks and not self._meta and not self._base_doc_fields:
                return None
            doc = copy.deepcopy(self._base_doc_fields)
            for field, entry in self._meta.items():
                doc[field] = copy.deepcopy(entry["value"])

            live_entries = [
                entry for entry in self._blocks.values() if not entry["deleted"]
            ]
            live_entries.sort(
                key=lambda e: (e["order"], e["orderClock"][0], e["orderClock"][1])
            )
            doc["blocks"] = [copy.deepcopy(e["block"]) for e in live_entries]
            doc["comments"] = [
                copy.deepcopy(e["comment"]) for e in self._comments.values()
            ]
            doc["revision"] = self._lamport
            doc["updatedAtIso"] = doc.get("updatedAtIso") or now_iso()
            return doc

    def sync_from_full_document(
        self, incoming_doc: dict[str, Any], peer_id: str | None = None
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        """
        Convertit un document complet (ex. save/sync REST) en opérations CRDT LWW,
        les applique localement et retourne `(document_fusionné, ops_émises)`.
        """
        actor = peer_id or self.local_peer_id
        emitted_ops: list[dict[str, Any]] = []

        with self._lock:
            incoming_rev = int(incoming_doc.get("revision", 0) or 0)
            tick = self._tick_unlocked(actor, incoming_rev if incoming_rev > 0 else None)

            # Conserver les champs non-CRDT de base (ex: id, formatVersion, theme)
            for k, v in incoming_doc.items():
                if k not in ("blocks", "comments", "revision", *META_FIELDS):
                    self._base_doc_fields[k] = copy.deepcopy(v)

            # Métadonnées
            for field in META_FIELDS:
                if field in incoming_doc:
                    val = incoming_doc[field]
                    prev = self._meta.get(field)
                    if prev is None or prev["value"] != val:
                        op = {
                            "op": "set_meta",
                            "field": field,
                            "value": copy.deepcopy(val),
                            "actor": actor,
                            "lamport": tick,
                        }
                        self._apply_op_unlocked(op)
                        emitted_ops.append(op)

            # Blocs (upsert + détection d'ordre)
            incoming_ids: set[str] = set()
            for idx, blk in enumerate(incoming_doc.get("blocks", [])):
                if not isinstance(blk, dict):
                    continue
                bid = str(blk.get("id") or "")
                if not bid:
                    continue
                incoming_ids.add(bid)
                order_key = self._order_key_for_index(idx)
                existing = self._blocks.get(bid)
                if (
                    existing is None
                    or existing["deleted"]
                    or existing["block"] != blk
                    or existing["order"] != order_key
                ):
                    op = {
                        "op": "upsert_block",
                        "blockId": bid,
                        "block": copy.deepcopy(blk),
                        "orderKey": order_key,
                        "actor": actor,
                        "lamport": tick,
                    }
                    self._apply_op_unlocked(op)
                    emitted_ops.append(op)

            # Commentaires
            for cmt in incoming_doc.get("comments", []):
                if not isinstance(cmt, dict):
                    continue
                cid = str(cmt.get("id") or "")
                if not cid:
                    continue
                existing = self._comments.get(cid)
                if existing is None or existing["comment"] != cmt:
                    op = {
                        "op": "upsert_comment",
                        "commentId": cid,
                        "comment": copy.deepcopy(cmt),
                        "actor": actor,
                        "lamport": tick,
                    }
                    self._apply_op_unlocked(op)
                    emitted_ops.append(op)

        merged = self.materialize_document() or {
            **incoming_doc,
            "revision": self.lamport,
        }
        return merged, emitted_ops

    def delete_block_local(self, block_id: str, actor: str | None = None) -> dict[str, Any]:
        who = actor or self.local_peer_id
        with self._lock:
            tick = self._tick_unlocked(who)
            op = {
                "op": "delete_block",
                "blockId": block_id,
                "actor": who,
                "lamport": tick,
            }
            self._apply_op_unlocked(op)
            return op

    def prune_tombstones(self, min_age_lamport: int = 1000) -> int:
        with self._lock:
            cutoff = self._lamport - min_age_lamport
            if cutoff <= 0:
                return 0
            to_drop = [
                bid
                for bid, entry in self._blocks.items()
                if entry["deleted"] and entry["clock"][0] < cutoff
            ]
            for bid in to_drop:
                del self._blocks[bid]
            return len(to_drop)
