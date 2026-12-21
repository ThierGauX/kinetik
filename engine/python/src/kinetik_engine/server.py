from __future__ import annotations

import json
import platform
import sys
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

from . import __version__
from .ai import HybridAiRouter
from .wikipedia import article as wikipedia_article
from .wikipedia import search as search_wikipedia
from .exports import render_standalone_html
from .ipynb import ipynb_to_kntk, kntk_to_ipynb
from .kernel import InProcessKernel, install_python_package
from .lan import LanCollaborationHub
from .p2p.routes import (
    dispatch_stdlib_get,
    dispatch_stdlib_post,
    register_fastapi_p2p_routes,
)
from .workspace import WorkspaceStore


class EngineService:
    """
    Service unifié du Sidecar Kinetik V1.0 (Phases 0 → 5) :
    - Phase 0 : Santé & télémétrie locale
    - Phase 1 : Stockage disque multi-documents `.kntk`
    - Phase 2 : Kernel Python/Jupyter, graphes SVG/Matplotlib, tables, packages & `.ipynb`
    - Phase 3 : Radar LAN UDP, code PIN, fusion CRDT, présence, chat, AirDrop & Web `/live`
    - Phase 4 : Routeur IA Hybride (Ollama + APIs Cloud + AST/RAG local), Ctrl+J, Débogueur Diff, Ghost Text
    - Phase 5 : Export HTML5 autonome haute qualité & impression PDF
    """

    def __init__(
        self,
        workspace_dir: Path | str | None = None,
        host_port: int = 8765,
        enable_udp_beacon: bool = True,
    ) -> None:
        self.started_at = time.monotonic()
        self.kernel = InProcessKernel()
        self.workspace = WorkspaceStore(workspace_dir)
        self.lan = LanCollaborationHub(
            host_port=host_port,
            host_peer_name="Gauthier",
            storage_dir=self.workspace.root_dir / "lan_shared",
            enable_udp_beacon=enable_udp_beacon,
        )
        self.ai = HybridAiRouter(self.workspace.root_dir)

    def health(self, backend_name: str = "stdlib-http") -> dict[str, Any]:
        variables = self.kernel.snapshot_variables()
        return {
            "status": "ok",
            "engine": f"kinetik-python ({backend_name})",
            "version": __version__,
            "pythonVersion": sys.version.split()[0],
            "platform": f"{platform.system()} {platform.machine()}",
            "activeVariablesCount": len(variables),
            "uptimeSeconds": round(time.monotonic() - self.started_at, 2),
            "localIp": self.lan.local_ip,
            "liveWebUrl": self.lan.live_web_url,
            "lanPinCode": self.lan.pin_code,
        }

    def variables(self) -> dict[str, Any]:
        return {"variables": self.kernel.snapshot_variables()}

    def execute(self, code: str) -> dict[str, Any]:
        return self.kernel.execute(code).to_dict()

    def reset(self) -> dict[str, Any]:
        self.kernel.reset()
        return {"ok": True, "variables": {}}

    def install_package(self, package_name: str) -> dict[str, Any]:
        return install_python_package(package_name)

    # --- Phase 1 : Workspace .kntk ---
    def list_documents(self) -> dict[str, Any]:
        return {"documents": self.workspace.list_documents()}

    def save_document(self, doc: dict[str, Any]) -> dict[str, Any]:
        saved = self.workspace.save_document(doc)
        self.lan.sync_document_crdt(saved)
        return {"ok": True, "document": saved}

    def load_document(self, doc_id: str) -> dict[str, Any] | None:
        return self.workspace.load_document(doc_id)

    # --- Phase 2 : Jupyter .ipynb ---
    def export_ipynb(self, doc: dict[str, Any]) -> dict[str, Any]:
        return {"notebook": kntk_to_ipynb(doc)}

    def import_ipynb(
        self, notebook: dict[str, Any], title_hint: str = "Notebook Jupyter"
    ) -> dict[str, Any]:
        doc = ipynb_to_kntk(notebook, title_hint=title_hint)
        return {"document": doc}

    # --- Phase 3 : LAN P2P ---
    def lan_status(self) -> dict[str, Any]:
        self.lan.broadcast_ping()
        return self.lan.status()

    # --- Phase 4 : Suite IA Hybride & RAG ---
    def ai_config(self) -> dict[str, Any]:
        return self.ai.get_config()

    def ai_update_config(self, payload: dict[str, Any]) -> dict[str, Any]:
        return self.ai.update_config(payload)

    def ai_transform(self, action: str, text: str) -> dict[str, Any]:
        return self.ai.transform_selection(action, text)

    def ai_debug(self, code: str, error_traceback: str) -> dict[str, Any]:
        return self.ai.debug_python_error(
            code=code,
            error_traceback=error_traceback,
            variables=self.kernel.snapshot_variables(),
        )

    def ai_ghost(self, prefix: str, block_type: str = "paragraph") -> dict[str, str]:
        return self.ai.complete_ghost_text(
            prefix=prefix,
            block_type=block_type,
            variables=self.kernel.snapshot_variables(),
        )

    def ai_chat(
        self,
        message: str,
        active_doc: dict[str, Any] | None = None,
        create_blocks: bool = False,
        local_model: str | None = None,
        history: str = "",
        wikipedia: str = "",
    ) -> dict[str, Any]:
        return self.ai.chat(
            message=message,
            active_doc=active_doc,
            variables=self.kernel.snapshot_variables(),
            create_blocks=create_blocks,
            local_model=local_model,
            history=history,
            wikipedia=wikipedia,
        )

    # --- Phase 5 : Export HTML5 autonome ---
    def export_standalone_html(
        self, doc: dict[str, Any], hide_code: bool = False
    ) -> dict[str, str]:
        html_out = render_standalone_html(
            doc=doc,
            variables=self.kernel.snapshot_variables(),
            hide_code=hide_code,
        )
        return {"html": html_out}


def create_fastapi_app(service: EngineService | None = None) -> Any:
    """Crée l'application FastAPI complète lorsque fastapi est installé."""
    from fastapi import FastAPI, HTTPException, Query
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import HTMLResponse, Response

    svc = service or EngineService()
    app = FastAPI(title="Kinetik Python Sidecar", version=__version__)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/v1/health")
    def get_health() -> dict[str, Any]:
        return svc.health(backend_name="fastapi")

    @app.get("/api/v1/variables")
    def get_variables() -> dict[str, Any]:
        return svc.variables()

    @app.post("/api/v1/execute")
    def post_execute(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.execute(str(payload.get("code", "")))

    @app.post("/api/v1/reset")
    def post_reset() -> dict[str, Any]:
        return svc.reset()

    @app.post("/api/v1/packages/install")
    def post_install_pkg(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.install_package(str(payload.get("package", "")))

    @app.get("/api/v1/workspace/documents")
    def get_docs() -> dict[str, Any]:
        return svc.list_documents()

    @app.post("/api/v1/workspace/documents")
    def post_doc(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.save_document(payload)

    @app.get("/api/v1/workspace/documents/{doc_id}")
    def get_doc_by_id(doc_id: str) -> dict[str, Any]:
        loaded = svc.load_document(doc_id)
        if loaded is None:
            raise HTTPException(status_code=404, detail="Document introuvable")
        return {"document": loaded}

    @app.delete("/api/v1/workspace/documents/{doc_id}")
    def delete_doc_by_id(doc_id: str) -> dict[str, Any]:
        deleted = svc.workspace.delete_document(doc_id)
        return {"ok": deleted, "id": doc_id}

    @app.post("/api/v1/ipynb/export")
    def post_export_ipynb(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.export_ipynb(payload)

    @app.post("/api/v1/ipynb/import")
    def post_import_ipynb(payload: dict[str, Any]) -> dict[str, Any]:
        nb = payload.get("notebook", payload)
        hint = str(payload.get("titleHint", "Notebook Jupyter"))
        return svc.import_ipynb(nb, title_hint=hint)

    @app.get("/api/v1/lan/status")
    def get_lan_status() -> dict[str, Any]:
        return svc.lan_status()

    @app.post("/api/v1/lan/regenerate-pin")
    def post_lan_pin() -> dict[str, Any]:
        return {"pinCode": svc.lan.regenerate_pin()}

    @app.post("/api/v1/lan/pair")
    def post_lan_pair(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.lan.pair_with_pin(
            pin=str(payload.get("pin", "")),
            display_name=str(payload.get("displayName", "Aubin")),
            color=str(payload.get("color", "#C084FC")),
        )

    @app.post("/api/v1/lan/simulate-aubin")
    def post_sim_aubin(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.lan.simulate_aubin_duo(payload.get("activeBlockId"))

    @app.post("/api/v1/lan/presence")
    def post_lan_presence(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.lan.update_presence(
            peer_id=str(payload.get("peerId", svc.lan.peer_id)),
            display_name=str(payload.get("displayName", "Gauthier")),
            active_block_id=payload.get("activeBlockId"),
            color=str(payload.get("color", "#38BDF8")),
        )

    @app.post("/api/v1/lan/chat")
    def post_lan_chat(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.lan.add_chat_message(
            author=str(payload.get("author", "Gauthier")),
            text=str(payload.get("text", "")),
            color=str(payload.get("color", "#38BDF8")),
        )

    @app.post("/api/v1/lan/sync")
    def post_lan_sync(payload: dict[str, Any]) -> dict[str, Any]:
        doc = payload.get("document", payload)
        merged = svc.lan.sync_document_crdt(doc, peer_id=payload.get("peerId"))
        return {"document": merged, "lan": svc.lan.status()}

    @app.get("/api/v1/lan/document")
    def get_lan_doc() -> dict[str, Any]:
        return {"document": svc.lan.get_shared_document()}

    @app.post("/api/v1/lan/files")
    def post_lan_file(payload: dict[str, Any]) -> dict[str, Any]:
        meta = svc.lan.upload_shared_file(
            filename=str(payload.get("filename", "fichier.txt")),
            content_base64=str(payload.get("contentBase64", "")),
            sender=str(payload.get("sender", "Gauthier")),
        )
        return {"ok": True, "file": meta, "lan": svc.lan.status()}

    @app.get("/api/v1/lan/files/{file_id}")
    def get_lan_file(file_id: str) -> Response:
        found = svc.lan.get_shared_file_bytes(file_id)
        if not found:
            raise HTTPException(status_code=404, detail="Fichier introuvable")
        fname, raw = found
        return Response(
            content=raw,
            media_type="application/octet-stream",
            headers={"Content-Disposition": f'attachment; filename="{fname}"'},
        )

    @app.get("/api/v1/ai/config")
    def get_ai_cfg() -> dict[str, Any]:
        return svc.ai_config()

    @app.post("/api/v1/ai/config")
    def post_ai_cfg(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.ai_update_config(payload)

    @app.post("/api/v1/ai/transform")
    def post_ai_transform(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.ai_transform(
            action=str(payload.get("action", "polish")),
            text=str(payload.get("text", "")),
        )

    @app.post("/api/v1/ai/debug")
    def post_ai_debug(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.ai_debug(
            code=str(payload.get("code", "")),
            error_traceback=str(payload.get("error", "")),
        )

    @app.post("/api/v1/ai/ghost")
    def post_ai_ghost(payload: dict[str, Any]) -> dict[str, str]:
        return svc.ai_ghost(
            prefix=str(payload.get("prefix", "")),
            block_type=str(payload.get("blockType", "paragraph")),
        )

    @app.post("/api/v1/ai/warmup")
    def warmup_ai():
        return svc.ai.warmup()

    @app.post("/api/v1/ai/wikipedia/article")
    def read_wikipedia_article(payload: dict[str, Any]):
        return wikipedia_article(payload.get("id"))

    @app.post("/api/v1/ai/wikipedia")
    def wikipedia_search(payload: dict[str, Any]):
        return search_wikipedia(str(payload.get("question", "")), direct=payload.get("direct") is True)

    @app.post("/api/v1/ai/chat")
    def post_ai_chat(payload: dict[str, Any]) -> dict[str, Any]:
        return svc.ai_chat(
            message=str(payload.get("message", "")),
            active_doc=payload.get("document"),
            create_blocks=bool(payload.get("createBlocks", False)),
            local_model=payload.get("localModel"),
            history=str(payload.get("history", "")),
            wikipedia=str(payload.get("wikipedia", "")),
        )

    @app.post("/api/v1/export/html")
    def post_export_html(payload: dict[str, Any]) -> dict[str, str]:
        doc = payload.get("document", payload)
        hide = bool(payload.get("hideCode", False))
        return svc.export_standalone_html(doc, hide_code=hide)

    @app.get("/live", response_class=HTMLResponse)
    def get_live_page(mode: str = Query(default="doc")) -> str:
        return svc.lan.render_live_html(
            svc.kernel.snapshot_variables(),
            slides_mode=(mode == "slides"),
        )

    register_fastapi_p2p_routes(app, svc.lan)

    return app


def create_stdlib_http_server(
    host: str = "0.0.0.0",
    port: int = 8765,
    service: EngineService | None = None,
) -> ThreadingHTTPServer:
    """Serveur HTTP multi-thread zéro-dépendance exposant 100 % des routes V1.0 (Phases 0 → 5)."""
    svc = service or EngineService(host_port=port)

    class KinetikRequestHandler(BaseHTTPRequestHandler):
        def _send_json(self, status: int, payload: dict[str, Any]) -> None:
            raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()
            self.wfile.write(raw)

        def _send_html(self, html_str: str) -> None:
            raw = html_str.encode("utf-8")
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_OPTIONS(self) -> None:  # noqa: N802
            self._send_json(HTTPStatus.OK, {"ok": True})

        def do_GET(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            route = parsed.path
            qs = parse_qs(parsed.query)

            if dispatch_stdlib_get(route, qs, self, svc.lan):
                return
            if route == "/api/v1/health":
                self._send_json(HTTPStatus.OK, svc.health(backend_name="stdlib-http"))
            elif route == "/api/v1/variables":
                self._send_json(HTTPStatus.OK, svc.variables())
            elif route == "/api/v1/workspace/documents":
                self._send_json(HTTPStatus.OK, svc.list_documents())
            elif route.startswith("/api/v1/workspace/documents/"):
                doc_id = route.rsplit("/", 1)[-1]
                loaded = svc.load_document(doc_id)
                if loaded is None:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Document introuvable"})
                else:
                    self._send_json(HTTPStatus.OK, {"document": loaded})
            elif route == "/api/v1/lan/status":
                self._send_json(HTTPStatus.OK, svc.lan_status())
            elif route == "/api/v1/lan/document":
                self._send_json(HTTPStatus.OK, {"document": svc.lan.get_shared_document()})
            elif route.startswith("/api/v1/lan/files/"):
                fid = route.rsplit("/", 1)[-1]
                found = svc.lan.get_shared_file_bytes(fid)
                if not found:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Fichier introuvable"})
                    return
                fname, raw = found
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", "application/octet-stream")
                self.send_header("Content-Disposition", f'attachment; filename="{fname}"')
                self.send_header("Content-Length", str(len(raw)))
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(raw)
            elif route == "/api/v1/ai/config":
                self._send_json(HTTPStatus.OK, svc.ai_config())
            elif route == "/live":
                slides = qs.get("mode", ["doc"])[0] == "slides"
                self._send_html(
                    svc.lan.render_live_html(svc.kernel.snapshot_variables(), slides_mode=slides)
                )
            else:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Route introuvable"})

        def do_POST(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            route = parsed.path
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length) if length > 0 else b"{}"
            try:
                body = json.loads(raw_body.decode("utf-8"))
            except json.JSONDecodeError:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "JSON invalide"})
                return

            if dispatch_stdlib_post(route, body, self, svc.lan):
                return
            if route == "/api/v1/execute":
                self._send_json(HTTPStatus.OK, svc.execute(str(body.get("code", ""))))
            elif route == "/api/v1/reset":
                self._send_json(HTTPStatus.OK, svc.reset())
            elif route == "/api/v1/packages/install":
                self._send_json(
                    HTTPStatus.OK, svc.install_package(str(body.get("package", "")))
                )
            elif route == "/api/v1/workspace/documents":
                self._send_json(HTTPStatus.OK, svc.save_document(body))
            elif route == "/api/v1/ipynb/export":
                self._send_json(HTTPStatus.OK, svc.export_ipynb(body))
            elif route == "/api/v1/ipynb/import":
                nb = body.get("notebook", body)
                hint = str(body.get("titleHint", "Notebook Jupyter"))
                self._send_json(HTTPStatus.OK, svc.import_ipynb(nb, title_hint=hint))
            elif route == "/api/v1/lan/regenerate-pin":
                self._send_json(HTTPStatus.OK, {"pinCode": svc.lan.regenerate_pin()})
            elif route == "/api/v1/lan/pair":
                self._send_json(
                    HTTPStatus.OK,
                    svc.lan.pair_with_pin(
                        pin=str(body.get("pin", "")),
                        display_name=str(body.get("displayName", "Aubin")),
                        color=str(body.get("color", "#C084FC")),
                    ),
                )
            elif route == "/api/v1/lan/simulate-aubin":
                self._send_json(
                    HTTPStatus.OK,
                    svc.lan.simulate_aubin_duo(body.get("activeBlockId")),
                )
            elif route == "/api/v1/lan/presence":
                self._send_json(
                    HTTPStatus.OK,
                    svc.lan.update_presence(
                        peer_id=str(body.get("peerId", svc.lan.peer_id)),
                        display_name=str(body.get("displayName", "Gauthier")),
                        active_block_id=body.get("activeBlockId"),
                        color=str(payload_color := body.get("color", "#38BDF8")),
                    ),
                )
            elif route == "/api/v1/lan/chat":
                self._send_json(
                    HTTPStatus.OK,
                    svc.lan.add_chat_message(
                        author=str(body.get("author", "Gauthier")),
                        text=str(body.get("text", "")),
                        color=str(body.get("color", "#38BDF8")),
                    ),
                )
            elif route == "/api/v1/lan/sync":
                doc = body.get("document", body)
                merged = svc.lan.sync_document_crdt(doc, peer_id=body.get("peerId"))
                self._send_json(
                    HTTPStatus.OK, {"document": merged, "lan": svc.lan.status()}
                )
            elif route == "/api/v1/lan/files":
                meta = svc.lan.upload_shared_file(
                    filename=str(body.get("filename", "fichier.txt")),
                    content_base64=str(body.get("contentBase64", "")),
                    sender=str(body.get("sender", "Gauthier")),
                )
                self._send_json(
                    HTTPStatus.OK, {"ok": True, "file": meta, "lan": svc.lan.status()}
                )
            elif route == "/api/v1/ai/config":
                self._send_json(HTTPStatus.OK, svc.ai_update_config(body))
            elif route == "/api/v1/ai/transform":
                self._send_json(
                    HTTPStatus.OK,
                    svc.ai_transform(
                        action=str(body.get("action", "polish")),
                        text=str(body.get("text", "")),
                    ),
                )
            elif route == "/api/v1/ai/debug":
                self._send_json(
                    HTTPStatus.OK,
                    svc.ai_debug(
                        code=str(body.get("code", "")),
                        error_traceback=str(body.get("error", "")),
                    ),
                )
            elif route == "/api/v1/ai/ghost":
                self._send_json(
                    HTTPStatus.OK,
                    svc.ai_ghost(
                        prefix=str(body.get("prefix", "")),
                        block_type=str(body.get("blockType", "paragraph")),
                    ),
                )
            elif route == "/api/v1/ai/warmup":
                self._send_json(HTTPStatus.OK, svc.ai.warmup())
            elif route == "/api/v1/ai/wikipedia/article":
                self._send_json(HTTPStatus.OK, wikipedia_article(body.get("id")))
            elif route == "/api/v1/ai/wikipedia":
                self._send_json(HTTPStatus.OK, search_wikipedia(str(body.get("question", "")), direct=body.get("direct") is True))
            elif route == "/api/v1/ai/chat":
                self._send_json(
                    HTTPStatus.OK,
                    svc.ai_chat(
                        message=str(body.get("message", "")),
                        active_doc=body.get("document"),
                        create_blocks=bool(body.get("createBlocks", False)),
                        local_model=body.get("localModel"),
                        history=str(body.get("history", "")),
                        wikipedia=str(body.get("wikipedia", "")),
                    ),
                )
            elif route == "/api/v1/export/html":
                doc = body.get("document", body)
                hide = bool(body.get("hideCode", False))
                self._send_json(HTTPStatus.OK, svc.export_standalone_html(doc, hide_code=hide))
            else:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Route introuvable"})

        def log_message(self, fmt: str, *args: Any) -> None:
            return

    return ThreadingHTTPServer((host, port), KinetikRequestHandler)
