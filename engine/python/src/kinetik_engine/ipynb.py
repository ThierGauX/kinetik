from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any
from .cell_source import cell_source


def _split_lines_for_ipynb(text: str) -> list[str]:
    lines = text.splitlines(keepends=True)
    return lines if lines else [""]


def kntk_to_ipynb(doc: dict[str, Any]) -> dict[str, Any]:
    """
    Convertit un document Kinetik `.kntk` en Notebook Jupyter officiel (nbformat v4.5).
    """
    cells: list[dict[str, Any]] = []
    title = str(doc.get("title", "Document Kinetik"))
    subtitle = str(doc.get("subtitle", ""))

    header_md = f"# {title}\n\n*{subtitle}*" if subtitle else f"# {title}"
    cells.append(
        {
            "id": f"kntk-title-{uuid.uuid4().hex[:8]}",
            "cell_type": "markdown",
            "metadata": {"kinetik_role": "header"},
            "source": _split_lines_for_ipynb(header_md),
        }
    )

    for block in doc.get("blocks", []):
        btype = block.get("type")
        bid = str(block.get("id", uuid.uuid4().hex[:8]))

        if btype == "python":
            outputs: list[dict[str, Any]] = []
            stdout = block.get("lastStdout")
            if stdout:
                outputs.append(
                    {
                        "output_type": "stream",
                        "name": "stdout",
                        "text": _split_lines_for_ipynb(str(stdout)),
                    }
                )
            for fig in block.get("lastFigures") or []:
                fmt = fig.get("format")
                data_val = fig.get("data", "")
                if fmt == "svg":
                    outputs.append(
                        {
                            "output_type": "display_data",
                            "data": {"image/svg+xml": _split_lines_for_ipynb(data_val)},
                            "metadata": {},
                        }
                    )
                elif fmt == "png":
                    outputs.append(
                        {
                            "output_type": "display_data",
                            "data": {"image/png": data_val},
                            "metadata": {},
                        }
                    )
            last_res = block.get("lastResult")
            if last_res is not None:
                outputs.append(
                    {
                        "output_type": "execute_result",
                        "execution_count": block.get("executionCount") or 1,
                        "data": {"text/plain": _split_lines_for_ipynb(str(last_res))},
                        "metadata": {},
                    }
                )
            last_err = block.get("lastError")
            if last_err:
                outputs.append(
                    {
                        "output_type": "error",
                        "ename": "PythonError",
                        "evalue": str(last_err).splitlines()[-1] if str(last_err) else "",
                        "traceback": str(last_err).splitlines(),
                    }
                )

            cells.append(
                {
                    "id": bid,
                    "cell_type": "code",
                    "execution_count": block.get("executionCount"),
                    "metadata": {
                        "kinetik_hide_code": bool(block.get("hideCodeInReport", False))
                    },
                    "source": _split_lines_for_ipynb(cell_source(block)),
                    "outputs": outputs,
                }
            )
            continue

        # Conversion des blocs riches en Markdown propre
        md = ""
        if btype in ("javascript", "sql"):
            md = f"```{btype}\n{block.get('code', '')}\n```"
        elif btype == "heading":
            lvl = int(block.get("level", 2))
            md = f"{'#' * max(1, min(3, lvl))} {block.get('content', '')}"
        elif btype == "paragraph":
            md = str(block.get("content", ""))
        elif btype == "listitem":
            kind = block.get("listKind", "bullet")
            text = str(block.get("content", ""))
            if kind == "number":
                md = f"1. {text}"
            elif kind == "todo":
                mark = "x" if block.get("checked") else " "
                md = f"- [{mark}] {text}"
            else:
                md = f"- {text}"
        elif btype == "callout":
            md = f"> **{block.get('title', 'Note')}**\n> {block.get('content', '')}"
        elif btype == "quote":
            author = block.get("author")
            suffix = f"\n> — *{author}*" if author else ""
            md = f"> {block.get('content', '')}{suffix}"
        elif btype == "latex":
            md = f"$$\n{block.get('expression', '')}\n$$"
        elif btype == "mermaid":
            md = f"```mermaid\n{block.get('diagram', '')}\n```"
        elif btype == "checklist":
            lines = []
            for item in block.get("items", []):
                mark = "x" if item.get("checked") else " "
                lines.append(f"- [{mark}] {item.get('text', '')}")
            md = "\n".join(lines)
        elif btype == "table":
            headers = [str(h) for h in block.get("headers", [])]
            if headers:
                sep = ["---" for _ in headers]
                rows = [
                    "| " + " | ".join(str(c) for c in r) + " |"
                    for r in block.get("rows", [])
                ]
                md = "\n".join(
                    [
                        "| " + " | ".join(headers) + " |",
                        "| " + " | ".join(sep) + " |",
                        *rows,
                    ]
                )
        elif btype == "divider":
            md = "---"

        cells.append(
            {
                "id": bid,
                "cell_type": "markdown",
                "metadata": {"kinetik_block_type": btype},
                "source": _split_lines_for_ipynb(md),
            }
        )

    return {
        "nbformat": 4,
        "nbformat_minor": 5,
        "metadata": {
            "kernelspec": {
                "display_name": "Python 3 (Kinetik)",
                "language": "python",
                "name": "python3",
            },
            "language_info": {"name": "python", "version": "3.12"},
            "kinetik": {
                "title": title,
                "themeId": doc.get("themeId", "obsidian-oled"),
            },
        },
        "cells": cells,
    }


def ipynb_to_kntk(
    nb: dict[str, Any], title_hint: str = "Notebook Jupyter Importé"
) -> dict[str, Any]:
    """
    Convertit un fichier `.ipynb` (Jupyter) en document vivant Kinetik `.kntk`.
    """
    meta_kinetik = nb.get("metadata", {}).get("kinetik", {})
    title = str(meta_kinetik.get("title") or title_hint)
    blocks: list[dict[str, Any]] = []

    for idx, cell in enumerate(nb.get("cells", [])):
        ctype = cell.get("cell_type")
        raw_source = cell.get("source", "")
        text = (
            "".join(raw_source) if isinstance(raw_source, list) else str(raw_source)
        ).strip()
        cid = str(cell.get("id") or f"blk-ipynb-{idx}")

        if cell.get("metadata", {}).get("kinetik_role") == "header" and idx == 0:
            first_line = text.splitlines()[0] if text else ""
            if first_line.startswith("# "):
                title = first_line[2:].strip()
            continue

        if ctype == "code":
            stdout_parts: list[str] = []
            result_repr: str | None = None
            err_text: str | None = None
            figures: list[dict[str, str]] = []

            for out in cell.get("outputs", []):
                otype = out.get("output_type")
                if otype == "stream":
                    t = out.get("text", "")
                    stdout_parts.append("".join(t) if isinstance(t, list) else str(t))
                elif otype == "execute_result":
                    plain = out.get("data", {}).get("text/plain", "")
                    result_repr = (
                        "".join(plain) if isinstance(plain, list) else str(plain)
                    )
                elif otype == "display_data":
                    data = out.get("data", {})
                    if "image/svg+xml" in data:
                        svg = data["image/svg+xml"]
                        figures.append(
                            {
                                "format": "svg",
                                "data": "".join(svg) if isinstance(svg, list) else str(svg),
                            }
                        )
                    elif "image/png" in data:
                        figures.append(
                            {"format": "png", "data": str(data["image/png"]).strip()}
                        )
                elif otype == "error":
                    tb = out.get("traceback", [])
                    err_text = "\n".join(str(line) for line in tb)

            blocks.append(
                {
                    "id": cid,
                    "type": "python",
                    "code": text,
                    "executionCount": cell.get("execution_count"),
                    "lastStdout": "".join(stdout_parts) if stdout_parts else None,
                    "lastResult": result_repr,
                    "lastError": err_text,
                    "lastFigures": figures,
                }
            )
        elif ctype == "markdown" and text:
            if text.startswith("$$") and text.endswith("$$") and len(text) > 4:
                blocks.append(
                    {
                        "id": cid,
                        "type": "latex",
                        "expression": text[2:-2].strip(),
                    }
                )
            elif text.startswith("```mermaid") and text.endswith("```"):
                inner = text[len("```mermaid") : -3].strip()
                blocks.append({"id": cid, "type": "mermaid", "diagram": inner})
            elif text.startswith("### "):
                blocks.append(
                    {"id": cid, "type": "heading", "level": 3, "content": text[4:].strip()}
                )
            elif text.startswith("## "):
                blocks.append(
                    {"id": cid, "type": "heading", "level": 2, "content": text[3:].strip()}
                )
            elif text.startswith("# "):
                blocks.append(
                    {"id": cid, "type": "heading", "level": 1, "content": text[2:].strip()}
                )
            elif text == "---":
                blocks.append({"id": cid, "type": "divider"})
            else:
                blocks.append({"id": cid, "type": "paragraph", "content": text})

    return {
        "schemaVersion": "0.3.0",
        "id": f"doc-ipynb-{uuid.uuid4().hex[:8]}",
        "title": title,
        "subtitle": "Importé depuis un Notebook Jupyter (.ipynb)",
        "updatedAtIso": datetime.now(timezone.utc).isoformat(),
        "themeId": str(meta_kinetik.get("themeId", "obsidian-oled")),
        "profile": "python-lab",
        "revision": 1,
        "blocks": blocks,
        "comments": [],
    }
