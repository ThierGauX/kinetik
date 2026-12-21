from __future__ import annotations

import json
from typing import Any

from .peer_hub import P2PHub
from .ws_stdlib import WsConnection, server_upgrade_handshake


def dispatch_stdlib_get(
    route: str,
    qs: dict[str, list[str]],
    handler: Any,
    hub: P2PHub,
) -> bool:
    """
    Gère les routes GET `/api/v1/p2p/*` et l'upgrade WebSocket `/api/v1/p2p/ws`
    pour le serveur HTTP stdlib. Retourne True si la route a été traitée.
    """
    if route == "/api/v1/p2p/ws":
        ws = server_upgrade_handshake(handler)
        if ws is not None:
            hub.handle_incoming_ws(ws, qs)
        return True

    if route == "/api/v1/p2p/info":
        handler._send_json(200, hub.public_info())
        return True
    if route == "/api/v1/p2p/status":
        hub.broadcast_ping()
        handler._send_json(200, hub.p2p_status())
        return True
    if route == "/api/v1/p2p/trusted":
        handler._send_json(200, {"trustedPeers": hub.security.list_trusted_peers()})
        return True
    if route == "/api/v1/p2p/crdt/snapshot":
        handler._send_json(
            200,
            {
                "snapshot": hub.crdt.export_snapshot(),
                "document": hub.crdt.materialize_document(),
                "lamport": hub.crdt.lamport,
            },
        )
        return True
    if route == "/drop":
        handler._send_html(hub.render_drop_html())
        return True
    if route == "/api/v1/p2p/drop/qr.svg":
        target = qs.get("url", [None])[0]
        svg = hub.render_drop_qr_svg(target).encode("utf-8")
        handler.send_response(200)
        handler.send_header("Content-Type", "image/svg+xml; charset=utf-8")
        handler.send_header("Content-Length", str(len(svg)))
        handler.send_header("Access-Control-Allow-Origin", "*")
        handler.end_headers()
        handler.wfile.write(svg)
        return True
    if route == "/api/v1/p2p/friends":
        handler._send_json(
            200,
            {"friendCode": hub.friends.friend_code, "friends": hub.friends.list_friends()},
        )
        return True
    if route == "/api/v1/p2p/cursors":
        handler._send_json(200, {"cursors": hub.get_cursors()})
        return True
    if route == "/api/v1/p2p/files":
        handler._send_json(200, {"files": hub.files.list_files()})
        return True
    return False


def dispatch_stdlib_post(
    route: str,
    body: dict[str, Any],
    handler: Any,
    hub: P2PHub,
) -> bool:
    """
    Gère les routes POST `/api/v1/p2p/*` pour le serveur HTTP stdlib.
    Retourne True si la route a été traitée.
    """
    if route == "/api/v1/p2p/pair":
        res = hub.pair_with_pin(
            pin=str(body.get("pin", "")),
            display_name=str(body.get("displayName", "Pair Kinetik")),
            color=str(body.get("color", "#C084FC")),
            peer_id=body.get("peerId"),
            host=body.get("host"),
            port=body.get("port"),
            platform_name=body.get("platform"),
        )
        handler._send_json(200, res)
        return True

    if route == "/api/v1/p2p/discover/add":
        res = hub.discovery.probe_peer(
            host=str(body.get("host", "")),
            port=int(body.get("port", 8765)),
        )
        handler._send_json(200, res)
        return True

    if route == "/api/v1/p2p/connect":
        res = hub.connect_to_peer(
            host=str(body.get("host", "")),
            port=int(body.get("port", 8765)),
            pin=str(body.get("pin", "")),
            display_name=body.get("displayName"),
        )
        handler._send_json(200, res)
        return True

    if route == "/api/v1/p2p/disconnect":
        ok = hub.disconnect_peer(str(body.get("peerId", "")))
        handler._send_json(200, {"ok": ok, "p2p": hub.p2p_status()})
        return True

    if route == "/api/v1/p2p/trusted/revoke":
        ok = hub.revoke_peer(str(body.get("peerId", "")))
        handler._send_json(200, {"ok": ok, "p2p": hub.p2p_status()})
        return True

    if route == "/api/v1/p2p/crdt/delta":
        ops = body.get("ops", [])
        if not isinstance(ops, list):
            handler._send_json(400, {"error": "Champ 'ops' invalide."})
            return True
        handler._send_json(200, hub.apply_crdt_delta(ops))
        return True

    if route == "/api/v1/p2p/crdt/delete-block":
        bid = str(body.get("blockId", ""))
        if not bid:
            handler._send_json(400, {"error": "Champ 'blockId' requis."})
            return True
        op = hub.crdt.delete_block_local(bid, actor=body.get("peerId"))
        hub._broadcast_envelope("crdt_delta", {"ops": [op], "document": hub.crdt.materialize_document()})
        handler._send_json(200, {"ok": True, "op": op, "lamport": hub.crdt.lamport})
        return True

    if route == "/api/v1/p2p/files/init":
        res = hub.files.init_chunked_upload(
            filename=str(body.get("filename", "fichier.bin")),
            total_size=int(body.get("totalSize", 0)),
            total_chunks=int(body.get("totalChunks", 1)),
            sender=str(body.get("sender", hub.host_peer_name)),
            expected_sha256=body.get("expectedSha256"),
        )
        handler._send_json(200, res)
        return True

    if route == "/api/v1/p2p/files/chunk":
        res = hub.files.write_chunk(
            upload_id=str(body.get("uploadId", "")),
            chunk_index=int(body.get("chunkIndex", 0)),
            content_base64=str(body.get("contentBase64", "")),
        )
        handler._send_json(200, res)
        return True

    if route == "/api/v1/p2p/friends/add":
        res = hub.friends.add_friend(
            display_name=str(body.get("displayName", "Ami Kinetik")),
            friend_code=body.get("friendCode"),
            peer_id=body.get("peerId"),
            host=str(body.get("host", "")),
            port=int(body.get("port", 8765) or 8765),
            color=body.get("color"),
            note=str(body.get("note", "")),
        )
        if res.get("ok") and res.get("friend"):
            hub.broadcast_friend_event("added", res["friend"])
        handler._send_json(200, {**res, "friends": hub.friends.list_friends()})
        return True

    if route == "/api/v1/p2p/friends/update":
        updated = hub.friends.update_friend(
            str(body.get("friendId", "")),
            displayName=body.get("displayName"),
            relation=body.get("relation"),
            onlineStatus=body.get("onlineStatus"),
            note=body.get("note"),
            host=body.get("host"),
            port=body.get("port"),
        )
        if updated:
            hub.broadcast_friend_event("updated", updated)
        handler._send_json(200, {"ok": updated is not None, "friend": updated, "friends": hub.friends.list_friends()})
        return True

    if route == "/api/v1/p2p/friends/remove":
        ok = hub.friends.remove_friend(str(body.get("friendId", "")))
        handler._send_json(200, {"ok": ok, "friends": hub.friends.list_friends()})
        return True

    if route == "/api/v1/p2p/chat/react":
        updated = hub.react_to_chat_message(
            message_id=str(body.get("messageId", "")),
            emoji=str(body.get("emoji", "")),
            actor=str(body.get("author", hub.host_peer_name)),
        )
        handler._send_json(200, {"ok": updated is not None, "message": updated, "p2p": hub.p2p_status()})
        return True

    if route == "/api/v1/p2p/cursor":
        cursor = hub.update_cursor(
            peer_id=str(body.get("peerId", hub.peer_id)),
            display_name=str(body.get("displayName", hub.host_peer_name)),
            x=float(body.get("x", 0.5)),
            y=float(body.get("y", 0.5)),
            color=str(body.get("color", "#38BDF8")),
            clicking=bool(body.get("clicking", False)),
            active_block_id=body.get("activeBlockId"),
        )
        handler._send_json(200, {"ok": True, "cursor": cursor})
        return True

    if route == "/api/v1/p2p/files/finalize":
        res = hub.finalize_chunked_file(str(body.get("uploadId", "")))
        handler._send_json(200, {**res, "p2p": hub.p2p_status()})
        return True

    return False


class _FastApiWsAdapter(WsConnection):
    """Adaptateur léger permettant à `P2PHub` de dialoguer via un WebSocket FastAPI."""

    def __init__(self, ws: Any, loop: Any) -> None:
        self._fa_ws = ws
        self._loop = loop
        self._closed = False

    def send_json(self, obj: dict[str, Any]) -> None:
        import asyncio

        if self._closed:
            raise ConnectionError("WebSocket FastAPI fermé.")
        fut = asyncio.run_coroutine_threadsafe(
            self._fa_ws.send_text(json.dumps(obj, ensure_ascii=False)), self._loop
        )
        fut.result(timeout=5.0)

    def send_ping(self, data: bytes = b"") -> None:
        return

    def close(self) -> None:
        self._closed = True


def register_fastapi_p2p_routes(app: Any, hub: P2PHub) -> None:
    """Enregistre les routes `/api/v1/p2p/*` et `/api/v1/p2p/ws` sur une app FastAPI."""
    import asyncio

    from fastapi import Query, WebSocket, WebSocketDisconnect
    from fastapi.responses import HTMLResponse, Response

    @app.get("/drop", response_class=HTMLResponse)
    def p2p_drop_page() -> str:
        return hub.render_drop_html()

    @app.get("/api/v1/p2p/drop/qr.svg")
    def p2p_drop_qr(url: str | None = Query(default=None)) -> Response:
        return Response(content=hub.render_drop_qr_svg(url), media_type="image/svg+xml")

    @app.get("/api/v1/p2p/friends")
    def p2p_friends_list() -> dict[str, Any]:
        return {"friendCode": hub.friends.friend_code, "friends": hub.friends.list_friends()}

    @app.post("/api/v1/p2p/friends/add")
    def p2p_friends_add(payload: dict[str, Any]) -> dict[str, Any]:
        res = hub.friends.add_friend(
            display_name=str(payload.get("displayName", "Ami Kinetik")),
            friend_code=payload.get("friendCode"),
            peer_id=payload.get("peerId"),
            host=str(payload.get("host", "")),
            port=int(payload.get("port", 8765) or 8765),
            color=payload.get("color"),
            note=str(payload.get("note", "")),
        )
        if res.get("ok") and res.get("friend"):
            hub.broadcast_friend_event("added", res["friend"])
        return {**res, "friends": hub.friends.list_friends()}

    @app.post("/api/v1/p2p/friends/update")
    def p2p_friends_update(payload: dict[str, Any]) -> dict[str, Any]:
        updated = hub.friends.update_friend(
            str(payload.get("friendId", "")),
            displayName=payload.get("displayName"),
            relation=payload.get("relation"),
            onlineStatus=payload.get("onlineStatus"),
            note=payload.get("note"),
            host=payload.get("host"),
            port=payload.get("port"),
        )
        if updated:
            hub.broadcast_friend_event("updated", updated)
        return {"ok": updated is not None, "friend": updated, "friends": hub.friends.list_friends()}

    @app.post("/api/v1/p2p/friends/remove")
    def p2p_friends_remove(payload: dict[str, Any]) -> dict[str, Any]:
        ok = hub.friends.remove_friend(str(payload.get("friendId", "")))
        return {"ok": ok, "friends": hub.friends.list_friends()}

    @app.post("/api/v1/p2p/chat/react")
    def p2p_chat_react(payload: dict[str, Any]) -> dict[str, Any]:
        updated = hub.react_to_chat_message(
            message_id=str(payload.get("messageId", "")),
            emoji=str(payload.get("emoji", "")),
            actor=str(payload.get("author", hub.host_peer_name)),
        )
        return {"ok": updated is not None, "message": updated, "p2p": hub.p2p_status()}

    @app.get("/api/v1/p2p/cursors")
    def p2p_cursors_get() -> dict[str, Any]:
        return {"cursors": hub.get_cursors()}

    @app.post("/api/v1/p2p/cursor")
    def p2p_cursor_post(payload: dict[str, Any]) -> dict[str, Any]:
        cursor = hub.update_cursor(
            peer_id=str(payload.get("peerId", hub.peer_id)),
            display_name=str(payload.get("displayName", hub.host_peer_name)),
            x=float(payload.get("x", 0.5)),
            y=float(payload.get("y", 0.5)),
            color=str(payload.get("color", "#38BDF8")),
            clicking=bool(payload.get("clicking", False)),
            active_block_id=payload.get("activeBlockId"),
        )
        return {"ok": True, "cursor": cursor}

    @app.get("/api/v1/p2p/info")
    def p2p_info() -> dict[str, Any]:
        return hub.public_info()

    @app.get("/api/v1/p2p/status")
    def p2p_status() -> dict[str, Any]:
        hub.broadcast_ping()
        return hub.p2p_status()

    @app.get("/api/v1/p2p/trusted")
    def p2p_trusted() -> dict[str, Any]:
        return {"trustedPeers": hub.security.list_trusted_peers()}

    @app.post("/api/v1/p2p/pair")
    def p2p_pair(payload: dict[str, Any]) -> dict[str, Any]:
        return hub.pair_with_pin(
            pin=str(payload.get("pin", "")),
            display_name=str(payload.get("displayName", "Pair Kinetik")),
            color=str(payload.get("color", "#C084FC")),
            peer_id=payload.get("peerId"),
            host=payload.get("host"),
            port=payload.get("port"),
            platform_name=payload.get("platform"),
        )

    @app.post("/api/v1/p2p/discover/add")
    def p2p_discover_add(payload: dict[str, Any]) -> dict[str, Any]:
        return hub.discovery.probe_peer(
            host=str(payload.get("host", "")),
            port=int(payload.get("port", 8765)),
        )

    @app.post("/api/v1/p2p/connect")
    def p2p_connect(payload: dict[str, Any]) -> dict[str, Any]:
        return hub.connect_to_peer(
            host=str(payload.get("host", "")),
            port=int(payload.get("port", 8765)),
            pin=str(payload.get("pin", "")),
            display_name=payload.get("displayName"),
        )

    @app.post("/api/v1/p2p/disconnect")
    def p2p_disconnect(payload: dict[str, Any]) -> dict[str, Any]:
        ok = hub.disconnect_peer(str(payload.get("peerId", "")))
        return {"ok": ok, "p2p": hub.p2p_status()}

    @app.post("/api/v1/p2p/trusted/revoke")
    def p2p_revoke(payload: dict[str, Any]) -> dict[str, Any]:
        ok = hub.revoke_peer(str(payload.get("peerId", "")))
        return {"ok": ok, "p2p": hub.p2p_status()}

    @app.get("/api/v1/p2p/crdt/snapshot")
    def p2p_crdt_snapshot() -> dict[str, Any]:
        return {
            "snapshot": hub.crdt.export_snapshot(),
            "document": hub.crdt.materialize_document(),
            "lamport": hub.crdt.lamport,
        }

    @app.post("/api/v1/p2p/crdt/delta")
    def p2p_crdt_delta(payload: dict[str, Any]) -> dict[str, Any]:
        ops = payload.get("ops", [])
        return hub.apply_crdt_delta(ops if isinstance(ops, list) else [])

    @app.post("/api/v1/p2p/crdt/delete-block")
    def p2p_crdt_delete_block(payload: dict[str, Any]) -> dict[str, Any]:
        bid = str(payload.get("blockId", ""))
        op = hub.crdt.delete_block_local(bid, actor=payload.get("peerId"))
        hub._broadcast_envelope("crdt_delta", {"ops": [op], "document": hub.crdt.materialize_document()})
        return {"ok": True, "op": op, "lamport": hub.crdt.lamport}

    @app.get("/api/v1/p2p/files")
    def p2p_files_list() -> dict[str, Any]:
        return {"files": hub.files.list_files()}

    @app.post("/api/v1/p2p/files/init")
    def p2p_files_init(payload: dict[str, Any]) -> dict[str, Any]:
        return hub.files.init_chunked_upload(
            filename=str(payload.get("filename", "fichier.bin")),
            total_size=int(payload.get("totalSize", 0)),
            total_chunks=int(payload.get("totalChunks", 1)),
            sender=str(payload.get("sender", hub.host_peer_name)),
            expected_sha256=payload.get("expectedSha256"),
        )

    @app.post("/api/v1/p2p/files/chunk")
    def p2p_files_chunk(payload: dict[str, Any]) -> dict[str, Any]:
        return hub.files.write_chunk(
            upload_id=str(payload.get("uploadId", "")),
            chunk_index=int(payload.get("chunkIndex", 0)),
            content_base64=str(payload.get("contentBase64", "")),
        )

    @app.post("/api/v1/p2p/files/finalize")
    def p2p_files_finalize(payload: dict[str, Any]) -> dict[str, Any]:
        res = hub.finalize_chunked_file(str(payload.get("uploadId", "")))
        return {**res, "p2p": hub.p2p_status()}

    @app.websocket("/api/v1/p2p/ws")
    async def p2p_ws_endpoint(websocket: WebSocket) -> None:
        await websocket.accept()
        loop = asyncio.get_running_loop()
        adapter = _FastApiWsAdapter(websocket, loop)
        qs = {k: [v] for k, v in websocket.query_params.items()}
        role = (qs.get("role", ["ui"])[0] or "ui").lower()
        token = qs.get("token", [None])[0]
        if role == "peer" and not hub.security.verify_token(token):
            await websocket.close(code=4401)
            return
        conn_id = f"fa-{id(websocket)}"
        peer_id = str(qs.get("peerId", [conn_id])[0])
        with hub._lock:
            hub._connections[conn_id] = {"ws": adapter, "peerId": peer_id, "role": role}
        try:
            adapter.send_json(
                {
                    "v": 1,
                    "type": "welcome",
                    "senderId": hub.peer_id,
                    "payload": {"peerId": hub.peer_id, "status": hub.p2p_status()},
                }
            )
            while True:
                raw = await websocket.receive_text()
                try:
                    msg = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                if isinstance(msg, dict):
                    hub._handle_ws_message(conn_id, msg, adapter)
        except WebSocketDisconnect:
            pass
        finally:
            adapter.close()
            with hub._lock:
                hub._connections.pop(conn_id, None)
