import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from kinetik_engine.workspace import WorkspaceStore


class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.store = WorkspaceStore(self.root)
        self.original = self.store.save_document({"id": "test", "title": "Études"})

    def test_list_skips_invalid_files(self):
        for i, data in enumerate([b"null", b"[]", b"{", b"\xff"]):
            (self.root / f"{i}.kntk").write_bytes(data)
        self.assertEqual([d["title"] for d in self.store.list_documents()], ["Études"])

    def test_failed_replace_preserves_previous_document(self):
        with patch.object(Path, "replace", side_effect=OSError("disk full")):
            with self.assertRaises(OSError):
                self.store.save_document({"id": "test", "title": "Nouveau"})
        self.assertEqual(self.store.load_document("test"), self.original)
        self.assertEqual(list(self.root.iterdir()), [self.root / "test.kntk"])

    def test_serialization_failure_leaves_no_temporary_file(self):
        with self.assertRaises(TypeError):
            self.store.save_document({"id": "test", "blocks": [object()]})
        self.assertEqual(self.store.load_document("test"), self.original)
        self.assertEqual(list(self.root.iterdir()), [self.root / "test.kntk"])
