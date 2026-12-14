from __future__ import annotations

import html
import re
from typing import Any
from .cell_source import cell_source


def render_standalone_html(
    doc: dict[str, Any],
    variables: dict[str, dict[str, Any]],
    hide_code: bool = False,
) -> str:
    """
    Exporte un document `.kntk` en fichier HTML5 100 % autonome (Phase 5) :
    - Feuille de style intégrée (écran + `@media print` optimisé PDF A4)
    - Variables Python vivantes `{{var}}` résolues
    - Graphiques vectoriels SVG & images PNG Matplotlib embarqués
    - Tableaux de données et équations mis en page proprement
    """
    title = html.escape(str(doc.get("title", "Document Kinetik")))
    subtitle = html.escape(str(doc.get("subtitle", "")))

    def format_inline(raw_text: str) -> str:
        esc = html.escape(raw_text)

        def repl_var(m: re.Match[str]) -> str:
            vname = m.group(1).strip()
            if vname in variables:
                val = html.escape(str(variables[vname].get("preview", "")))
                return f'<span class="var-pill">{val}</span>'
            return m.group(0)

        esc = re.sub(r"\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}", repl_var, esc)
        esc = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", esc)
        esc = re.sub(r"`([^`]+)`", r"<code>\1</code>", esc)
        esc = re.sub(r"\$([^$]+)\$", r'<span class="inline-math">\1</span>', esc)
        return esc

    sections: list[str] = []
    for blk in doc.get("blocks", []):
        btype = blk.get("type")
        if btype == "heading":
            lvl = max(1, min(3, int(blk.get("level", 2))))
            sections.append(f"<h{lvl}>{format_inline(str(blk.get('content', '')))}</h{lvl}>")
        elif btype == "paragraph":
            sections.append(f"<p>{format_inline(str(blk.get('content', '')))}</p>")
        elif btype == "listitem":
            kind = blk.get("listKind", "bullet")
            text = format_inline(str(blk.get("content", "")))
            if kind == "todo":
                mark = "☑" if blk.get("checked") else "☐"
                sections.append(f'<p class="list-todo">{mark} {text}</p>')
            elif kind == "number":
                sections.append(f'<ol><li>{text}</li></ol>')
            else:
                sections.append(f'<ul><li>{text}</li></ul>')
        elif btype == "callout":
            sections.append(
                f'<aside class="callout">'
                f"<strong>{html.escape(str(blk.get('title', 'Note')))}</strong>"
                f"<p>{format_inline(str(blk.get('content', '')))}</p>"
                f"</aside>"
            )
        elif btype == "quote":
            author = blk.get("author")
            cite = f"<footer>— {html.escape(str(author))}</footer>" if author else ""
            sections.append(
                f"<blockquote>{format_inline(str(blk.get('content', '')))}{cite}</blockquote>"
            )
        elif btype == "latex":
            cap = (
                f'<div class="caption">{html.escape(str(blk.get("caption")))}</div>'
                if blk.get("caption")
                else ""
            )
            sections.append(
                f'<div class="math-block">{html.escape(str(blk.get("expression", "")))}{cap}</div>'
            )
        elif btype == "checklist":
            items_html = "".join(
                f'<li>{"☑" if it.get("checked") else "☐"} {format_inline(str(it.get("text", "")))}</li>'
                for it in blk.get("items", [])
            )
            sections.append(f'<ul class="checklist">{items_html}</ul>')
        elif btype == "table":
            headers = "".join(f"<th>{html.escape(str(h))}</th>" for h in blk.get("headers", []))
            rows = "".join(
                "<tr>" + "".join(f"<td>{html.escape(str(c))}</td>" for c in r) + "</tr>"
                for r in blk.get("rows", [])
            )
            sections.append(f"<table><thead><tr>{headers}</tr></thead><tbody>{rows}</tbody></table>")
        elif btype == "divider":
            sections.append("<hr />")
        elif btype in ("python", "javascript", "sql"):
            parts: list[str] = []
            should_hide = hide_code or bool(blk.get("hideCodeInReport"))
            if not should_hide:
                parts.append(f'<pre class="code">{html.escape(cell_source(blk))}</pre>')
            if blk.get("lastStdout"):
                parts.append(f'<pre class="stdout">{html.escape(str(blk.get("lastStdout")))}</pre>')
            for fig in blk.get("lastFigures") or []:
                if fig.get("format") == "svg":
                    parts.append(f'<div class="figure">{fig.get("data", "")}</div>')
                elif fig.get("format") == "png":
                    parts.append(
                        f'<div class="figure"><img src="data:image/png;base64,{fig.get("data", "")}" alt="Figure" /></div>'
                    )
            tbl = blk.get("lastTable")
            if isinstance(tbl, dict) and tbl.get("columns"):
                ths = "".join(f"<th>{html.escape(str(c))}</th>" for c in tbl["columns"])
                trs = "".join(
                    "<tr>" + "".join(f"<td>{html.escape(str(v))}</td>" for v in row) + "</tr>"
                    for row in tbl.get("rows", [])[:50]
                )
                parts.append(f"<table><thead><tr>{ths}</tr></thead><tbody>{trs}</tbody></table>")
            elif blk.get("lastResult"):
                parts.append(f'<div class="result">Out: {html.escape(str(blk.get("lastResult")))}</div>')
            if parts:
                sections.append(f'<section class="py-cell">{"".join(parts)}</section>')

    return f"""<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{title}</title>
  <style>
    :root {{
      --bg: #090b10; --panel: #111520; --border: #263048;
      --text: #f4f7fb; --muted: #b8c4d9; --accent: #38bdf8;
    }}
    body {{
      margin: 0; padding: 3rem 1.5rem; background: var(--bg); color: var(--text);
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      line-height: 1.7;
    }}
    article {{ max-width: 820px; margin: 0 auto; }}
    header {{ border-bottom: 1px solid var(--border); padding-bottom: 1.5rem; margin-bottom: 2rem; }}
    h1 {{ font-size: 2.3rem; margin: 0 0 0.4rem 0; line-height: 1.2; }}
    h2 {{ font-size: 1.55rem; margin-top: 2.2rem; }}
    h3 {{ font-size: 1.25rem; margin-top: 1.6rem; }}
    .subtitle {{ color: var(--muted); margin: 0; }}
    code {{ background: var(--panel); color: var(--accent); padding: 0.15rem 0.4rem; border-radius: 0.3rem; font-family: monospace; }}
    .var-pill {{ background: rgba(56,189,248,0.16); color: var(--accent); padding: 0.1rem 0.45rem; border-radius: 0.35rem; font-family: monospace; font-weight: 600; }}
    .inline-math {{ font-family: Georgia, serif; font-style: italic; }}
    .callout {{ background: rgba(56,189,248,0.09); border: 1px solid rgba(56,189,248,0.35); border-radius: 0.9rem; padding: 1rem 1.25rem; margin: 1.25rem 0; page-break-inside: avoid; }}
    blockquote {{ border-left: 4px solid var(--accent); margin: 1.25rem 0; padding-left: 1rem; font-family: Georgia, serif; font-style: italic; font-size: 1.15rem; }}
    .math-block {{ background: var(--panel); border: 1px solid var(--border); border-radius: 0.9rem; padding: 1.25rem; text-align: center; font-family: Georgia, serif; font-style: italic; font-size: 1.2rem; margin: 1.25rem 0; page-break-inside: avoid; }}
    .caption {{ font-size: 0.8rem; color: var(--muted); font-style: normal; margin-top: 0.4rem; font-family: sans-serif; }}
    .code, .stdout {{ background: var(--panel); border: 1px solid var(--border); border-radius: 0.8rem; padding: 1rem; overflow-x: auto; font-size: 0.85rem; }}
    .figure {{ background: var(--panel); border: 1px solid var(--border); border-radius: 0.8rem; padding: 1rem; margin: 0.8rem 0; text-align: center; page-break-inside: avoid; }}
    .figure img {{ max-width: 100%; border-radius: 0.5rem; }}
    .result {{ color: var(--accent); font-family: monospace; font-size: 0.85rem; margin-top: 0.4rem; }}
    table {{ width: 100%; border-collapse: collapse; margin: 1rem 0; font-size: 0.88rem; page-break-inside: avoid; }}
    th, td {{ border: 1px solid var(--border); padding: 0.55rem 0.75rem; text-align: left; }}
    th {{ background: var(--panel); }}
    ul.checklist {{ list-style: none; padding-left: 0.25rem; }}
    @media print {{
      :root {{ --bg: #ffffff; --panel: #f8fafc; --border: #cbd5e1; --text: #0f172a; --muted: #475569; --accent: #0284c7; }}
      body {{ padding: 0; }}
    }}
  </style>
</head>
<body>
  <article>
    <header>
      <h1>{title}</h1>
      <p class="subtitle">{subtitle}</p>
    </header>
    {"".join(sections)}
  </article>
</body>
</html>"""
