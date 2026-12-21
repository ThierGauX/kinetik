from __future__ import annotations

import base64
import hashlib
import json
import threading
from pathlib import Path
from typing import Any, Iterator

from .protocol import (
    DEFAULT_CHUNK_SIZE,
    MAX_FILE_SIZE_BYTES,
    new_id,
    now_iso,
    safe_filename,
)


class FileTransferStore:
    """
    Stockage & transfert AirDrop LAN fiable :
    - Upload en une fois (rétrocompatible `/api/v1/lan/files`)
    - Upload chunké en streaming avec vérification SHA-256 à l'assemblage
    - Écriture atomique sur disque + index persistant (`files_index.json`)
    - Lecture en chunks pour redistribution P2P
    """

    def __init__(self, files_dir: Path) -> None:
        self.files_dir = Path(files_dir)
        self.files_dir.mkdir(parents=True, exist_ok=True)
        self._staging_dir = self.files_dir / ".staging"
        self._staging_dir.mkdir(parents=True, exist_ok=True)
        self._index_path = self.files_dir / "files_index.json"

        self._lock = threading.Lock()
        self._files: list[dict[str, Any]] = self._load_index()
        self._uploads: dict[str, dict[str, Any]] = {}

    def _load_index(self) -> list[dict[str, Any]]:
        if not self._index_path.is_file():
            return []
        try:
            raw = json.loads(self._index_path.read_text(encoding="utf-8"))
            if isinstance(raw, list):
                valid: list[dict[str, Any]] = []
                for item in raw:
                    if isinstance(item, dict) and item.get("_diskPath"):
                        if Path(item["_diskPath"]).is_file():
                            valid.append(item)
                return valid
        except (OSError, json.JSONDecodeError):
            pass
        return []

    def _save_index_unlocked(self) -> None:
        try:
            tmp = self._index_path.with_suffix(".tmp")
            tmp.write_text(
                json.dumps(self._files, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )
            tmp.replace(self._index_path)
        except OSError:
            pass

    @staticmethod
    def _public_meta(item: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in item.items() if not k.startswith("_")}

    def list_files(self) -> list[dict[str, Any]]:
        with self._lock:
            return [self._public_meta(f) for f in self._files]

    def get_file_meta(self, file_id: str) -> dict[str, Any] | None:
        with self._lock:
            for item in self._files:
                if item["id"] == file_id:
                    return self._public_meta(item)
        return None

    def get_file_bytes(self, file_id: str) -> tuple[str, bytes] | None:
        with self._lock:
            for item in self._files:
                if item["id"] == file_id:
                    path = Path(item["_diskPath"])
                    if path.is_file():
                        return str(item["filename"]), path.read_bytes()
        return None

    def iter_file_chunks(
        self, file_id: str, chunk_size: int = DEFAULT_CHUNK_SIZE
    ) -> Iterator[bytes]:
        path: Path | None = None
        with self._lock:
            for item in self._files:
                if item["id"] == file_id:
                    candidate = Path(item["_diskPath"])
                    if candidate.is_file():
                        path = candidate
                    break
        if path is None:
            return
        with path.open("rb") as fh:
            while True:
                chunk = fh.read(chunk_size)
                if not chunk:
                    break
                yield chunk

    def upload_single_file(
        self, filename: str, content_base64: str, sender: str = "Gauthier"
    ) -> dict[str, Any]:
        safe_name = safe_filename(filename)
        raw_bytes = base64.b64decode(content_base64.encode("ascii"))
        if len(raw_bytes) > MAX_FILE_SIZE_BYTES:
            raise ValueError("Fichier trop volumineux (limite : 50 Mo).")
        sha256 = hashlib.sha256(raw_bytes).hexdigest()
        file_id = new_id("file")
        dest = self.files_dir / f"{file_id}_{safe_name}"
        tmp = dest.with_suffix(".tmp")
        tmp.write_bytes(raw_bytes)
        tmp.replace(dest)

        meta = {
            "id": file_id,
            "filename": safe_name,
            "sizeBytes": len(raw_bytes),
            "sender": sender,
            "sha256": sha256,
            "verified": True,
            "uploadedAtIso": now_iso(),
            "_diskPath": str(dest),
        }
        with self._lock:
            self._files.insert(0, meta)
            self._save_index_unlocked()
        return self._public_meta(meta)

    def init_chunked_upload(
        self,
        filename: str,
        total_size: int,
        total_chunks: int,
        sender: str = "Gauthier",
        expected_sha256: str | None = None,
    ) -> dict[str, Any]:
        if total_size < 0 or total_size > MAX_FILE_SIZE_BYTES:
            return {"ok": False, "error": "Taille de fichier invalide (max 50 Mo)."}
        if total_chunks < 1:
            return {"ok": False, "error": "Nombre de chunks invalide."}
        upload_id = new_id("upl")
        safe_name = safe_filename(filename)
        upload_dir = self._staging_dir / upload_id
        upload_dir.mkdir(parents=True, exist_ok=True)
        with self._lock:
            self._uploads[upload_id] = {
                "uploadId": upload_id,
                "filename": safe_name,
                "totalSize": int(total_size),
                "totalChunks": int(total_chunks),
                "sender": sender.strip() or "Gauthier",
                "expectedSha256": (expected_sha256 or "").strip().lower() or None,
                "receivedChunks": set(),
                "stagingDir": str(upload_dir),
                "createdAtIso": now_iso(),
            }
        return {
            "ok": True,
            "uploadId": upload_id,
            "filename": safe_name,
            "chunkSize": DEFAULT_CHUNK_SIZE,
            "totalChunks": int(total_chunks),
        }

    def write_chunk(
        self, upload_id: str, chunk_index: int, content_base64: str
    ) -> dict[str, Any]:
        with self._lock:
            session = self._uploads.get(upload_id)
            if session is None:
                return {"ok": False, "error": "Session d'upload introuvable."}
            if chunk_index < 0 or chunk_index >= session["totalChunks"]:
                return {"ok": False, "error": "Index de chunk hors limites."}
            staging_dir = Path(session["stagingDir"])

        raw = base64.b64decode(content_base64.encode("ascii"))
        chunk_path = staging_dir / f"{chunk_index:06d}.part"
        chunk_path.write_bytes(raw)

        with self._lock:
            session = self._uploads.get(upload_id)
            if session is None:
                return {"ok": False, "error": "Session d'upload expirée."}
            session["receivedChunks"].add(int(chunk_index))
            received = len(session["receivedChunks"])
            total = session["totalChunks"]
        return {
            "ok": True,
            "uploadId": upload_id,
            "chunkIndex": int(chunk_index),
            "receivedChunks": received,
            "totalChunks": total,
        }

    def finalize_upload(self, upload_id: str) -> dict[str, Any]:
        with self._lock:
            session = self._uploads.get(upload_id)
            if session is None:
                return {"ok": False, "error": "Session d'upload introuvable."}
            expected_count = session["totalChunks"]
            received_count = len(session["receivedChunks"])
            if received_count != expected_count:
                return {
                    "ok": False,
                    "error": f"Chunks incomplets ({received_count}/{expected_count}).",
                }
            staging_dir = Path(session["stagingDir"])
            safe_name = session["filename"]
            sender = session["sender"]
            expected_sha = session["expectedSha256"]

        file_id = new_id("file")
        dest = self.files_dir / f"{file_id}_{safe_name}"
        tmp = dest.with_suffix(".tmp")
        hasher = hashlib.sha256()
        total_written = 0

        try:
            with tmp.open("wb") as out:
                for idx in range(expected_count):
                    chunk_path = staging_dir / f"{idx:06d}.part"
                    data = chunk_path.read_bytes()
                    hasher.update(data)
                    out.write(data)
                    total_written += len(data)
        except OSError as exc:
            tmp.unlink(missing_ok=True)
            return {"ok": False, "error": f"Erreur d'assemblage : {exc}"}

        actual_sha = hasher.hexdigest()
        if expected_sha and actual_sha != expected_sha:
            tmp.unlink(missing_ok=True)
            self._cleanup_staging(staging_dir)
            with self._lock:
                self._uploads.pop(upload_id, None)
            return {
                "ok": False,
                "error": "Échec de vérification d'intégrité SHA-256.",
                "expectedSha256": expected_sha,
                "actualSha256": actual_sha,
            }

        tmp.replace(dest)
        self._cleanup_staging(staging_dir)

        meta = {
            "id": file_id,
            "filename": safe_name,
            "sizeBytes": total_written,
            "sender": sender,
            "sha256": actual_sha,
            "verified": True,
            "chunkCount": expected_count,
            "uploadedAtIso": now_iso(),
            "_diskPath": str(dest),
        }
        with self._lock:
            self._uploads.pop(upload_id, None)
            self._files.insert(0, meta)
            self._save_index_unlocked()
        return {"ok": True, "file": self._public_meta(meta)}

    @staticmethod
    def _cleanup_staging(staging_dir: Path) -> None:
        if not staging_dir.exists():
            return
        for child in staging_dir.iterdir():
            try:
                child.unlink()
            except OSError:
                pass
        try:
            staging_dir.rmdir()
        except OSError:
            pass
