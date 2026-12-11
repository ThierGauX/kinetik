from __future__ import annotations

import ast
import base64
import contextlib
import html
import io
import os
import re
import subprocess
import sys
import tempfile
import time
import traceback
from dataclasses import dataclass, field
from typing import Any

# Assure un dossier cache accessible pour Matplotlib même en système de fichiers restreint
os.environ.setdefault("MPLCONFIGDIR", os.path.join(tempfile.gettempdir(), "kinetik-mpl"))


@dataclass(frozen=True)
class VariableInfo:
    name: str
    type_name: str
    preview: str
    shape: str | None = None

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "name": self.name,
            "typeName": self.type_name,
            "preview": self.preview,
        }
        if self.shape:
            payload["shape"] = self.shape
        return payload


@dataclass(frozen=True)
class ExecutionResult:
    ok: bool
    execution_count: int
    stdout: str
    result_repr: str | None
    error: str | None
    missing_module: str | None
    figures: list[dict[str, str]] = field(default_factory=list)
    table: dict[str, Any] | None = None
    variables: dict[str, dict[str, Any]] = field(default_factory=dict)
    duration_ms: float = 0.0

    def to_dict(self) -> dict[str, Any]:
        return {
            "ok": self.ok,
            "executionCount": self.execution_count,
            "stdout": self.stdout,
            "resultRepr": self.result_repr,
            "error": self.error,
            "missingModule": self.missing_module,
            "figures": self.figures,
            "table": self.table,
            "variables": self.variables,
            "durationMs": round(self.duration_ms, 2),
        }


def build_svg_chart(
    x_vals: list[float | int | str],
    y_vals: list[float | int],
    title: str = "Graphique Kinetik",
    color: str = "#38BDF8",
    kind: str = "line",
) -> str:
    """
    Générateur vectoriel SVG natif haute précision pour tracer des courbes et histogrammes
    sans nécessiter de dépendance externe.
    """
    width, height = 640, 280
    pad_l, pad_r, pad_t, pad_b = 54, 24, 42, 40
    plot_w = width - pad_l - pad_r
    plot_h = height - pad_t - pad_b

    if not y_vals:
        y_vals = [0]
    if not x_vals:
        x_vals = list(range(len(y_vals)))

    n = min(len(x_vals), len(y_vals))
    xs = x_vals[:n]
    ys = [float(v) for v in y_vals[:n]]

    y_min = min(0.0, min(ys))
    y_max = max(ys)
    if y_max == y_min:
        y_max = y_min + 1.0

    def map_y(val: float) -> float:
        ratio = (val - y_min) / (y_max - y_min)
        return pad_t + plot_h * (1.0 - ratio)

    def map_x(idx: int) -> float:
        if n <= 1:
            return pad_l + plot_w / 2.0
        return pad_l + (idx / (n - 1)) * plot_w

    safe_title = html.escape(str(title))
    safe_color = re.sub(r"[^#a-zA-Z0-9(),.% -]", "", str(color)) or "#38BDF8"

    grid_lines: list[str] = []
    for step in range(5):
        gy = pad_t + (step / 4.0) * plot_h
        gval = y_max - (step / 4.0) * (y_max - y_min)
        grid_lines.append(
            f'<line x1="{pad_l}" y1="{gy:.1f}" x2="{width - pad_r}" y2="{gy:.1f}" '
            f'stroke="rgba(148,163,184,0.18)" stroke-dasharray="4 4" />'
            f'<text x="{pad_l - 8}" y="{gy + 4:.1f}" text-anchor="end" '
            f'fill="rgba(184,196,217,0.85)" font-size="10.5" font-family="monospace">{gval:.1f}</text>'
        )

    x_labels: list[str] = []
    stride = max(1, n // 8)
    for idx in range(0, n, stride):
        lx = map_x(idx) if kind != "bar" else pad_l + ((idx + 0.5) / n) * plot_w
        x_labels.append(
            f'<text x="{lx:.1f}" y="{height - 14}" text-anchor="middle" '
            f'fill="rgba(184,196,217,0.85)" font-size="10.5" font-family="monospace">'
            f"{html.escape(str(xs[idx]))}</text>"
        )

    body_svg = ""
    if kind == "bar":
        bar_w = max(8.0, (plot_w / max(1, n)) * 0.62)
        bars: list[str] = []
        base_y = map_y(0.0)
        for idx, val in enumerate(ys):
            cx = pad_l + ((idx + 0.5) / n) * plot_w
            top_y = map_y(val)
            bh = abs(base_y - top_y)
            by = min(base_y, top_y)
            bars.append(
                f'<rect x="{cx - bar_w / 2:.1f}" y="{by:.1f}" width="{bar_w:.1f}" '
                f'height="{max(2.0, bh):.1f}" rx="5" fill="{safe_color}" opacity="0.88" />'
            )
        body_svg = "".join(bars)
    else:
        pts = [(map_x(i), map_y(v)) for i, v in enumerate(ys)]
        poly = " ".join(f"{px:.1f},{py:.1f}" for px, py in pts)
        area_pts = (
            f"{pts[0][0]:.1f},{map_y(y_min):.1f} "
            + poly
            + f" {pts[-1][0]:.1f},{map_y(y_min):.1f}"
        )
        dots = "".join(
            f'<circle cx="{px:.1f}" cy="{py:.1f}" r="4" fill="{safe_color}" stroke="#090B10" stroke-width="1.5" />'
            for px, py in pts
        )
        body_svg = (
            f'<polygon points="{area_pts}" fill="{safe_color}" opacity="0.14" />'
            f'<polyline points="{poly}" fill="none" stroke="{safe_color}" stroke-width="2.6" '
            f'stroke-linecap="round" stroke-linejoin="round" />'
            f"{dots}"
        )

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="100%">'
        f'<text x="{pad_l}" y="24" fill="currentColor" font-size="13.5" font-weight="600">{safe_title}</text>'
        f'{"".join(grid_lines)}'
        f'{"".join(x_labels)}'
        f"{body_svg}"
        f"</svg>"
    )


def _extract_table_output(value: Any) -> dict[str, Any] | None:
    """
    Convertit automatiquement un DataFrame Pandas/Polars ou une liste de dictionnaires
    en structure tabulaire interactive pour l'interface Kinetik.
    """
    if value is None:
        return None

    # Liste de dictionnaires homogènes : [{'a': 1, 'b': 2}, ...]
    if (
        isinstance(value, list)
        and len(value) > 0
        and all(isinstance(row, dict) for row in value[:50])
    ):
        cols: list[str] = []
        for row in value[:20]:
            for k in row.keys():
                ks = str(k)
                if ks not in cols:
                    cols.append(ks)
        if not cols:
            return None
        rows_out: list[list[Any]] = []
        for row in value[:200]:
            rows_out.append([_to_cell_scalar(row.get(c)) for c in cols])
        return {"columns": cols, "rows": rows_out, "totalRows": len(value)}

    # Duck-typing Pandas / Polars DataFrame
    if hasattr(value, "columns") and hasattr(value, "to_dict"):
        try:
            records = value.to_dict(orient="records")
            if isinstance(records, list):
                return _extract_table_output(records)
        except Exception:
            return None

    return None


def _to_cell_scalar(val: Any) -> str | int | float | bool | None:
    if val is None or isinstance(val, (str, int, float, bool)):
        return val
    return repr(val)[:80]


class InProcessKernel:
    """
    Noyau Python/Jupyter persistant enrichi (Phase 2) :
    - Compteur d'exécution `[1]`, `[2]`
    - Capture automatique des graphiques vectoriels `kinetik_plot(...)` et figures `matplotlib`
    - Extraction de tableaux interactifs (listes de dicts & DataFrames Pandas)
    - Détection intelligente des `ModuleNotFoundError` pour installation en 1 clic
    """

    def __init__(self) -> None:
        self._execution_count = 0
        self._pending_figures: list[dict[str, str]] = []
        self._namespace: dict[str, Any] = {}
        self.reset()

    def reset(self) -> None:
        self._execution_count = 0
        self._pending_figures = []
        self._namespace = {
            "__name__": "__kinetik_cell__",
            "kinetik_plot": self._kinetik_plot_helper,
        }

    def _kinetik_plot_helper(
        self,
        x: list[Any],
        y: list[float | int],
        title: str = "Graphique Kinetik",
        color: str = "#38BDF8",
        kind: str = "line",
    ) -> None:
        svg = build_svg_chart(list(x), list(y), title=title, color=color, kind=kind)
        self._pending_figures.append({"format": "svg", "data": svg, "caption": title})

    def _capture_matplotlib_figures(self) -> list[dict[str, str]]:
        if "matplotlib.pyplot" not in sys.modules:
            return []
        figures_out: list[dict[str, str]] = []
        try:
            import matplotlib.pyplot as plt

            fignums = plt.get_fignums()
            for num in fignums:
                fig = plt.figure(num)
                buf = io.BytesIO()
                fig.savefig(buf, format="png", dpi=160, bbox_inches="tight")
                b64 = base64.b64encode(buf.getvalue()).decode("ascii")
                figures_out.append(
                    {"format": "png", "data": b64, "caption": f"Figure Matplotlib #{num}"}
                )
            if fignums:
                plt.close("all")
        except Exception:
            return figures_out
        return figures_out

    def snapshot_variables(self) -> dict[str, dict[str, Any]]:
        summary: dict[str, dict[str, Any]] = {}
        module_type = type(ast)
        for key, value in sorted(self._namespace.items()):
            if key.startswith("_") or key == "kinetik_plot":
                continue
            if callable(value) or isinstance(value, type) or isinstance(value, module_type):
                continue
            preview = (
                str(value) if isinstance(value, (str, int, float, bool)) else repr(value)
            )
            if len(preview) > 96:
                preview = preview[:93] + "..."
            shape: str | None = None
            if hasattr(value, "shape"):
                shape = str(getattr(value, "shape"))
            elif isinstance(value, (list, tuple, set, dict)):
                shape = f"len={len(value)}"

            info = VariableInfo(
                name=key,
                type_name=type(value).__name__,
                preview=preview,
                shape=shape,
            )
            summary[key] = info.to_dict()
        return summary

    def execute(self, code: str) -> ExecutionResult:
        started = time.perf_counter()
        self._execution_count += 1
        self._pending_figures = []
        buffer = io.StringIO()
        result_repr: str | None = None
        table_out: dict[str, Any] | None = None
        error_text: str | None = None
        missing_module: str | None = None
        ok = True

        try:
            parsed = ast.parse(code, filename="<kinetik-cell>", mode="exec")
            with contextlib.redirect_stdout(buffer):
                if parsed.body and isinstance(parsed.body[-1], ast.Expr):
                    last_expr = parsed.body.pop()
                    if parsed.body:
                        exec(compile(parsed, "<kinetik-cell>", "exec"), self._namespace)  # noqa: S102
                    eval_node = ast.Expression(body=last_expr.value)
                    ast.fix_missing_locations(eval_node)
                    value = eval(
                        compile(eval_node, "<kinetik-cell>", "eval"), self._namespace
                    )  # noqa: S307
                    if value is not None:
                        table_out = _extract_table_output(value)
                        result_repr = repr(value)
                        if len(result_repr) > 400 and table_out is not None:
                            result_repr = f"Tableau ({table_out['totalRows']} lignes)"
                else:
                    exec(compile(parsed, "<kinetik-cell>", "exec"), self._namespace)  # noqa: S102
        except ModuleNotFoundError as exc:
            ok = False
            missing_module = getattr(exc, "name", None)
            if not missing_module:
                m = re.search(r"No module named '([^']+)'", str(exc))
                missing_module = m.group(1) if m else None
            error_text = "".join(traceback.format_exception(*sys.exc_info())).strip()
        except Exception:
            ok = False
            error_text = "".join(traceback.format_exception(*sys.exc_info())).strip()

        figures = [*self._pending_figures, *self._capture_matplotlib_figures()]
        elapsed_ms = (time.perf_counter() - started) * 1000.0

        return ExecutionResult(
            ok=ok,
            execution_count=self._execution_count,
            stdout=buffer.getvalue(),
            result_repr=result_repr,
            error=error_text,
            missing_module=missing_module,
            figures=figures,
            table=table_out,
            variables=self.snapshot_variables(),
            duration_ms=elapsed_ms,
        )


_VALID_PACKAGE_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$")


def install_python_package(package_name: str) -> dict[str, Any]:
    """
    Installation sécurisée d'un package Python via `uv` (si présent) ou `pip`.
    Valide strictement le nom du package pour empêcher toute injection d'arguments.
    """
    clean = package_name.strip()
    if not _VALID_PACKAGE_RE.match(clean):
        return {
            "ok": False,
            "package": clean,
            "output": "Nom de package Python invalide.",
        }

    cmd = [sys.executable, "-m", "pip", "install", clean]
    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
        )
        return {
            "ok": proc.returncode == 0,
            "package": clean,
            "output": (proc.stdout + "\n" + proc.stderr).strip()[-1500:],
        }
    except Exception as exc:
        return {"ok": False, "package": clean, "output": str(exc)}
