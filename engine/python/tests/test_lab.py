import importlib.util
import sys
import unittest
from pathlib import Path

from kinetik_engine.exports import render_standalone_html
from kinetik_engine.ipynb import kntk_to_ipynb

path = Path(__file__).resolve().parents[3] / "apps/desktop/public/lab.py"
spec = importlib.util.spec_from_file_location("desktop_lab", path)
lab = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lab)


class LaboratoryTests(unittest.TestCase):
    def test_trace_captures_values_and_restores_tracer(self):
        previous = sys.gettrace()
        result = lab.trace_cell("a = 3\nb = a * 2\nprint(b)", {})
        self.assertEqual(result["text"], "6\n")
        self.assertEqual(result["frames"][-1]["variables"]["b"], "6")
        self.assertIs(sys.gettrace(), previous)

    def test_trace_limit_and_exception(self):
        result = lab.trace_cell("for i in range(600):\n    pass\nprint(i)", {})
        self.assertEqual(len(result["frames"]), 500)
        self.assertEqual(result["text"], "599\n")
        error = lab.trace_cell("1 / 0", {})
        self.assertIn("ZeroDivisionError", error["text"])

    def test_sql(self):
        result = lab.query("WITH xs(x) AS (VALUES (3), (9)) SELECT avg(x) FROM xs")
        self.assertIn("6.0", result["text"])

    def test_export_preserves_sliders(self):
        doc = {"blocks": [{"id": "p1", "type": "python", "code": "print(texte, a)",
                           "controls": {"a": 2.5, "texte": 'a"b'}}]}
        notebook = kntk_to_ipynb(doc)
        cell = notebook["cells"][-1]
        self.assertEqual("".join(cell["source"]), 'a = 2.5\ntexte = "a\\"b"\nprint(texte, a)')
        self.assertIn("a = 2.5", render_standalone_html(doc, {}))
