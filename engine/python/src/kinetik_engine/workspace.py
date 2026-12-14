from __future__ import annotations

import json
import re
from tempfile import NamedTemporaryFile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def _safe_doc_id(raw_id: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]", "-", raw_id.strip())
    return cleaned[:80] or "doc-untitled"


class WorkspaceStore:
    """
    Gestionnaire Local-First de fichiers `.kntk` sur le disque (Phase 1).
    Stocke chaque document dans un fichier JSON indenté propre et lisible par Git.
    """

    def __init__(self, root_dir: Path | str | None = None) -> None:
        if root_dir is None:
            default_path = Path.cwd() / "workspace_docs"
            self.root_dir = default_path
        else:
            self.root_dir = Path(root_dir)
        self.root_dir.mkdir(parents=True, exist_ok=True)

    def list_documents(self) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for path in sorted(self.root_dir.glob("*.kntk")):
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
                if not isinstance(data, dict):
                    continue
                blocks = data.get("blocks", [])
                items.append(
                    {
                        "id": str(data.get("id", path.stem)),
                        "filename": path.name,
                        "hasPin": bool(data.get("pinCode")),
                        "title": str(data.get("title", path.stem)),
                        "updatedAtIso": str(
                            data.get(
                                "updatedAtIso",
                                datetime.now(timezone.utc).isoformat(),
                            )
                        ),
                        "blockCount": len(blocks) if isinstance(blocks, list) else 0,
                    }
                )
            except (OSError, UnicodeDecodeError, json.JSONDecodeError):
                continue
        items.sort(key=lambda d: d["updatedAtIso"], reverse=True)
        return items

    def save_document(self, doc: dict[str, Any]) -> dict[str, Any]:
        doc_id = _safe_doc_id(str(doc.get("id", "doc-kinetik")))
        now_iso = datetime.now(timezone.utc).isoformat()
        normalized = {
            **doc,
            "id": doc_id,
            "schemaVersion": "0.3.0",
            "updatedAtIso": now_iso,
            "revision": int(doc.get("revision", 1)),
        }
        target = self.root_dir / f"{doc_id}.kntk"
        # Même volume pour que le remplacement soit atomique.
        with NamedTemporaryFile(
            mode="w", encoding="utf-8", dir=self.root_dir, delete=False
        ) as stream:
            temporary = Path(stream.name)
            try:
                json.dump(normalized, stream, ensure_ascii=False, indent=2)
                stream.write("\n")
                stream.close()
                temporary.replace(target)
            finally:
                temporary.unlink(missing_ok=True)
        return normalized

    def load_document(self, doc_id: str) -> dict[str, Any] | None:
        safe_id = _safe_doc_id(doc_id)
        target = self.root_dir / f"{safe_id}.kntk"
        if not target.is_file():
            return None
        return json.loads(target.read_text(encoding="utf-8"))

    def delete_document(self, doc_id: str) -> bool:
        safe_id = _safe_doc_id(doc_id)
        target = self.root_dir / f"{safe_id}.kntk"
        if target.is_file():
            target.unlink()
            return True
        return False
