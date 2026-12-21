from __future__ import annotations

import base64
import hashlib
import json
import os
import socket
import struct
import threading
from typing import Any

WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0C85B111"

OPCODE_CONT = 0x0
OPCODE_TEXT = 0x1
OPCODE_BINARY = 0x2
OPCODE_CLOSE = 0x8
OPCODE_PING = 0x9
OPCODE_PONG = 0xA


def compute_accept_key(sec_websocket_key: str) -> str:
    digest = hashlib.sha1((sec_websocket_key.strip() + WS_GUID).encode("ascii")).digest()
    return base64.b64encode(digest).decode("ascii")


def _recv_exact(sock: socket.socket, n: int) -> bytes:
    buf = bytearray()
    while len(buf) < n:
        chunk = sock.recv(n - len(buf))
        if not chunk:
            raise ConnectionError("Connexion WebSocket fermée par le pair.")
        buf.extend(chunk)
    return bytes(buf)


def _encode_frame(payload: bytes, opcode: int = OPCODE_TEXT, mask: bool = False) -> bytes:
    length = len(payload)
    header = bytearray()
    header.append(0x80 | (opcode & 0x0F))
    mask_bit = 0x80 if mask else 0x00

    if length < 126:
        header.append(mask_bit | length)
    elif length < 65536:
        header.append(mask_bit | 126)
        header.extend(struct.pack("!H", length))
    else:
        header.append(mask_bit | 127)
        header.extend(struct.pack("!Q", length))

    if mask:
        mask_key = os.urandom(4)
        header.extend(mask_key)
        masked = bytes(b ^ mask_key[i % 4] for i, b in enumerate(payload))
        return bytes(header) + masked
    return bytes(header) + payload


class WsConnection:
    """
    Connexion WebSocket RFC 6455 thread-safe zéro-dépendance.
    Utilisée aussi bien côté serveur (non masqué) que côté client P2P (masqué).
    """

    def __init__(self, sock: socket.socket, is_client: bool = False, initial_buffer: bytes = b"") -> None:
        self._sock = sock
        self._is_client = is_client
        self._send_lock = threading.Lock()
        self._closed = False
        self._read_buf = bytearray(initial_buffer)

    def _recv_exact(self, n: int) -> bytes:
        while len(self._read_buf) < n:
            chunk = self._sock.recv(max(4096, n - len(self._read_buf)))
            if not chunk:
                raise ConnectionError("Connexion WebSocket fermée par le pair.")
            self._read_buf.extend(chunk)
        out = bytes(self._read_buf[:n])
        del self._read_buf[:n]
        return out

    @property
    def closed(self) -> bool:
        return self._closed

    def send_text(self, text: str) -> None:
        self._send_raw(text.encode("utf-8"), OPCODE_TEXT)

    def send_json(self, obj: dict[str, Any]) -> None:
        self.send_text(json.dumps(obj, ensure_ascii=False))

    def send_ping(self, data: bytes = b"") -> None:
        self._send_raw(data[:125], OPCODE_PING)

    def send_pong(self, data: bytes = b"") -> None:
        self._send_raw(data[:125], OPCODE_PONG)

    def _send_raw(self, payload: bytes, opcode: int) -> None:
        if self._closed:
            raise ConnectionError("WebSocket déjà fermé.")
        frame = _encode_frame(payload, opcode=opcode, mask=self._is_client)
        with self._send_lock:
            self._sock.sendall(frame)

    def recv_message(self) -> tuple[int, bytes] | None:
        """
        Lit un message WebSocket complet (gère PING→PONG, CLOSE et fragmentation).
        Retourne `(opcode, payload)` ou `None` si la connexion est fermée proprement.
        """
        fragments = bytearray()
        msg_opcode: int | None = None

        while not self._closed:
            try:
                head = self._recv_exact(2)
            except (ConnectionError, OSError):
                self.close()
                return None

            b1, b2 = head[0], head[1]
            fin = bool(b1 & 0x80)
            opcode = b1 & 0x0F
            masked = bool(b2 & 0x80)
            length = b2 & 0x7F

            try:
                if length == 126:
                    length = struct.unpack("!H", self._recv_exact(2))[0]
                elif length == 127:
                    length = struct.unpack("!Q", self._recv_exact(8))[0]

                if length > 16 * 1024 * 1024:  # garde-fou 16 Mo par message WS
                    self.close()
                    return None

                mask_key = self._recv_exact(4) if masked else b""
                payload = self._recv_exact(length) if length > 0 else b""
            except (ConnectionError, OSError):
                self.close()
                return None

            if masked:
                payload = bytes(b ^ mask_key[i % 4] for i, b in enumerate(payload))

            if opcode == OPCODE_CLOSE:
                try:
                    self._send_raw(b"", OPCODE_CLOSE)
                except OSError:
                    pass
                self.close()
                return None
            if opcode == OPCODE_PING:
                try:
                    self.send_pong(payload)
                except (ConnectionError, OSError):
                    self.close()
                    return None
                continue
            if opcode == OPCODE_PONG:
                return OPCODE_PONG, payload

            if opcode == OPCODE_CONT:
                fragments.extend(payload)
            else:
                msg_opcode = opcode
                fragments = bytearray(payload)

            if fin and msg_opcode is not None:
                return msg_opcode, bytes(fragments)

        return None

    def recv_json(self) -> dict[str, Any] | None:
        while not self._closed:
            res = self.recv_message()
            if res is None:
                return None
            opcode, payload = res
            if opcode == OPCODE_PONG:
                continue
            if opcode == OPCODE_TEXT:
                try:
                    parsed = json.loads(payload.decode("utf-8"))
                    if isinstance(parsed, dict):
                        return parsed
                except (UnicodeDecodeError, json.JSONDecodeError):
                    continue
        return None

    def close(self) -> None:
        if self._closed:
            return
        self._closed = True
        try:
            self._sock.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass
        try:
            self._sock.close()
        except OSError:
            pass


def server_upgrade_handshake(handler: Any) -> WsConnection | None:
    """
    Effectue l'upgrade HTTP -> WebSocket RFC 6455 sur un `BaseHTTPRequestHandler`.
    Retourne une `WsConnection` prête à l'emploi, ou `None` si la requête est invalide.
    """
    ws_key = handler.headers.get("Sec-WebSocket-Key")
    upgrade = (handler.headers.get("Upgrade") or "").lower()
    if not ws_key or upgrade != "websocket":
        handler.send_response(400)
        handler.end_headers()
        return None

    accept_val = compute_accept_key(ws_key)
    response = (
        "HTTP/1.1 101 Switching Protocols\r\n"
        "Upgrade: websocket\r\n"
        "Connection: Upgrade\r\n"
        f"Sec-WebSocket-Accept: {accept_val}\r\n"
        "\r\n"
    ).encode("ascii")
    handler.connection.sendall(response)
    handler.connection.settimeout(None)
    return WsConnection(handler.connection, is_client=False)


def connect_ws_client(
    host: str,
    port: int,
    path: str = "/api/v1/p2p/ws",
    timeout: float = 5.0,
) -> WsConnection:
    """
    Ouvre une connexion WebSocket RFC 6455 cliente vers un autre pair Kinetik.
    Zéro dépendance externe (socket TCP stdlib pure).
    """
    sock = socket.create_connection((host, int(port)), timeout=timeout)
    ws_key = base64.b64encode(os.urandom(16)).decode("ascii")
    expected_accept = compute_accept_key(ws_key)
    req = (
        f"GET {path} HTTP/1.1\r\n"
        f"Host: {host}:{port}\r\n"
        "Upgrade: websocket\r\n"
        "Connection: Upgrade\r\n"
        f"Sec-WebSocket-Key: {ws_key}\r\n"
        "Sec-WebSocket-Version: 13\r\n"
        "\r\n"
    ).encode("ascii")
    sock.sendall(req)

    header_buf = bytearray()
    while b"\r\n\r\n" not in header_buf:
        chunk = sock.recv(1024)
        if not chunk:
            sock.close()
            raise ConnectionError("Handshake WebSocket interrompu.")
        header_buf.extend(chunk)
        if len(header_buf) > 16384:
            sock.close()
            raise ConnectionError("En-têtes HTTP WebSocket trop volumineux.")

    header_raw, leftover = header_buf.split(b"\r\n\r\n", 1)
    header_text = header_raw.decode("ascii", errors="replace")
    lines = header_text.split("\r\n")
    if not lines or "101" not in lines[0]:
        sock.close()
        raise ConnectionError(f"Upgrade WebSocket refusé : {lines[0] if lines else 'vide'}")

    headers: dict[str, str] = {}
    for line in lines[1:]:
        if ":" in line:
            k, v = line.split(":", 1)
            headers[k.strip().lower()] = v.strip()

    if headers.get("sec-websocket-accept") != expected_accept:
        sock.close()
        raise ConnectionError("Clé Sec-WebSocket-Accept invalide.")

    sock.settimeout(None)
    return WsConnection(sock, is_client=True, initial_buffer=bytes(leftover))
