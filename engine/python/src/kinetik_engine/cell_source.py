"""Preserve interactive values when exporting cells to static formats."""
import json
from typing import Any


def cell_source(block: dict[str, Any]) -> str:
    source = str(block.get("code", ""))
    controls = block.get("controls")
    if not isinstance(controls, dict):
        return source
    number = controls.get("a")
    text = controls.get("texte")
    if type(number) not in (int, float) or not isinstance(text, str):
        return source
    return f"a = {number!r}\ntexte = {json.dumps(text, ensure_ascii=False)}\n{source}"
