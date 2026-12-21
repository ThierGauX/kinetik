import type {
  P2PChunkUploadProgress,
  P2PCrdtOp,
  P2PCrdtSnapshot,
  P2PFriend,
  P2PInfo,
  P2PRemoteCursor,
  P2PSharedFileMeta,
  P2PStatus,
  P2PWsConnectionState,
  P2PWsEnvelope,
} from "@kinetik/shared";

const DEFAULT_ENGINE_HTTP_URL =
  import.meta.env?.VITE_KINETIK_ENGINE_URL ?? "http://127.0.0.1:8765";
const DEFAULT_CHUNK_SIZE = 64 * 1024; // 64 Ko
const MAX_BACKOFF_MS = 20_000;

async function fetchJson<T>(
  baseUrl: string,
  path: string,
  init?: RequestInit,
  timeoutMs = 6_000
): Promise<T> {
  const hasBody = init?.body !== undefined && init?.body !== null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal: init?.signal ?? controller.signal,
      headers: {
        ...(hasBody ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(`Délai dépassé sur ${baseUrl}${path}. Vérifie que le moteur Python répond.`);
    }
    throw new Error(
      `Sidecar Python non démarré sur ${baseUrl}. Lance \`npm run dev:engine\` dans un terminal.`
    );
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    if (res.status === 404 && path.startsWith("/api/v1/p2p/")) {
      throw new Error(
        `Ancienne version du serveur détectée (404 sur ${path}). Redémarre \`npm run dev:engine\`.`
      );
    }
    throw new Error(`HTTP ${res.status} sur ${path}`);
  }
  return (await res.json()) as T;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string | undefined> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return undefined;
  }
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export class KinetikP2PClient {
  readonly baseUrl: string;
  private ws: WebSocket | null = null;
  private wsState: P2PWsConnectionState = "disconnected";
  private manualClose = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private readonly messageListeners = new Set<(env: P2PWsEnvelope) => void>();
  private readonly stateListeners = new Set<(state: P2PWsConnectionState) => void>();

  constructor(baseUrl: string = DEFAULT_ENGINE_HTTP_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  get connectionState(): P2PWsConnectionState {
    return this.wsState;
  }

  private setWsState(next: P2PWsConnectionState): void {
    if (this.wsState === next) return;
    this.wsState = next;
    for (const cb of this.stateListeners) {
      cb(next);
    }
  }

  onMessage(listener: (env: P2PWsEnvelope) => void): () => void {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  }

  onStateChange(listener: (state: P2PWsConnectionState) => void): () => void {
    this.stateListeners.add(listener);
    listener(this.wsState);
    return () => this.stateListeners.delete(listener);
  }

  private get wsUrl(): string {
    const proto = this.baseUrl.startsWith("https://") ? "wss://" : "ws://";
    const host = this.baseUrl.replace(/^https?:\/\//, "");
    return `${proto}${host}/api/v1/p2p/ws?role=ui`;
  }

  connectWebSocket(): void {
    this.manualClose = false;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    this.setWsState(this.reconnectAttempts > 0 ? "reconnecting" : "connecting");

    try {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;

      ws.addEventListener("open", () => {
        this.reconnectAttempts = 0;
        this.setWsState("connected");
        this.startHeartbeat();
      });

      ws.addEventListener("message", (event) => {
        if (typeof event.data !== "string") return;
        try {
          const parsed = JSON.parse(event.data) as P2PWsEnvelope;
          if (parsed && typeof parsed.type === "string") {
            for (const listener of this.messageListeners) {
              listener(parsed);
            }
          }
        } catch {
          // Ignore les trames malformées
        }
      });

      ws.addEventListener("close", () => {
        this.stopHeartbeat();
        this.ws = null;
        if (!this.manualClose) {
          this.scheduleReconnect();
        } else {
          this.setWsState("disconnected");
        }
      });

      ws.addEventListener("error", () => {
        // La reconnexion est gérée par l'événement `close`
      });
    } catch {
      this.scheduleReconnect();
    }
  }

  disconnectWebSocket(): void {
    this.manualClose = true;
    this.stopHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setWsState("disconnected");
  }

  sendEnvelope(
    type: P2PWsEnvelope["type"],
    payload: Record<string, unknown>,
    senderId = "local-ui"
  ): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.ws.send(
      JSON.stringify({
        v: 1,
        type,
        senderId,
        ts: new Date().toISOString(),
        payload,
      })
    );
    return true;
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      this.sendEnvelope("ping", { t: Date.now() });
    }, 15_000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.setWsState("reconnecting");
    const delay = Math.min(1200 * 2 ** this.reconnectAttempts, MAX_BACKOFF_MS);
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualClose) {
        this.connectWebSocket();
      }
    }, delay);
  }

  // --- Vérification rapide ---
  async isReachable(): Promise<boolean> {
    try {
      await fetchJson<P2PInfo>(this.baseUrl, "/api/v1/p2p/info", undefined, 1_500);
      return true;
    } catch {
      return false;
    }
  }

  // --- API REST /api/v1/p2p/* ---
  getInfo(): Promise<P2PInfo> {
    return fetchJson<P2PInfo>(this.baseUrl, "/api/v1/p2p/info");
  }

  getStatus(): Promise<P2PStatus> {
    return fetchJson<P2PStatus>(this.baseUrl, "/api/v1/p2p/status");
  }

  regeneratePin(): Promise<{ pinCode: string }> {
    return fetchJson<{ pinCode: string }>(this.baseUrl, "/api/v1/lan/regenerate-pin", {
      method: "POST",
      body: "{}",
    });
  }

  simulateAubin(activeBlockId?: string): Promise<P2PStatus> {
    return fetchJson<P2PStatus>(this.baseUrl, "/api/v1/lan/simulate-aubin", {
      method: "POST",
      body: JSON.stringify({ activeBlockId }),
    }).then(() => this.getStatus());
  }

  probeAndAddPeer(host: string, port: number): Promise<{ ok: boolean; error?: string }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/discover/add", {
      method: "POST",
      body: JSON.stringify({ host, port }),
    });
  }

  connectToPeer(params: {
    host: string;
    port: number;
    pin: string;
    displayName?: string;
  }): Promise<{ ok: boolean; error?: string; p2p?: P2PStatus }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/connect", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  disconnectPeer(peerId: string): Promise<{ ok: boolean; p2p: P2PStatus }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/disconnect", {
      method: "POST",
      body: JSON.stringify({ peerId }),
    });
  }

  revokeTrustedPeer(peerId: string): Promise<{ ok: boolean; p2p: P2PStatus }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/trusted/revoke", {
      method: "POST",
      body: JSON.stringify({ peerId }),
    });
  }

  getCrdtSnapshot(): Promise<{
    snapshot: P2PCrdtSnapshot;
    document: Record<string, unknown> | null;
    lamport: number;
  }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/crdt/snapshot");
  }

  sendCrdtDelta(ops: readonly P2PCrdtOp[]): Promise<{
    appliedCount: number;
    lamport: number;
    document: Record<string, unknown> | null;
  }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/crdt/delta", {
      method: "POST",
      body: JSON.stringify({ ops }),
    });
  }

  deleteCrdtBlock(blockId: string, peerId?: string): Promise<{ ok: boolean; lamport: number }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/crdt/delete-block", {
      method: "POST",
      body: JSON.stringify({ blockId, peerId }),
    });
  }

  sendChat(author: string, text: string, color = "#38BDF8"): Promise<P2PStatus> {
    return fetchJson(this.baseUrl, "/api/v1/lan/chat", {
      method: "POST",
      body: JSON.stringify({ author, text, color }),
    }).then(() => this.getStatus());
  }

  getDownloadUrl(fileId: string): string {
    return `${this.baseUrl}/api/v1/lan/files/${encodeURIComponent(fileId)}`;
  }

  getDropQrUrl(targetUrl?: string): string {
    const q = targetUrl ? `?url=${encodeURIComponent(targetUrl)}` : "";
    return `${this.baseUrl}/api/v1/p2p/drop/qr.svg${q}`;
  }

  getDropPageUrl(): string {
    return `${this.baseUrl}/drop`;
  }

  // --- Amis ---
  addFriend(params: {
    displayName: string;
    friendCode?: string;
    peerId?: string;
    host?: string;
    port?: number;
    note?: string;
  }): Promise<{ ok: boolean; error?: string; friend?: P2PFriend; friends: readonly P2PFriend[] }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/friends/add", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  updateFriend(params: {
    friendId: string;
    displayName?: string;
    relation?: "accepted" | "pending" | "blocked";
    onlineStatus?: "online" | "away" | "offline";
    note?: string;
  }): Promise<{ ok: boolean; friend?: P2PFriend; friends: readonly P2PFriend[] }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/friends/update", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  removeFriend(friendId: string): Promise<{ ok: boolean; friends: readonly P2PFriend[] }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/friends/remove", {
      method: "POST",
      body: JSON.stringify({ friendId }),
    });
  }

  // --- Chat réactions & indicateur d'écriture ---
  reactToChat(messageId: string, emoji: string, author: string): Promise<{ ok: boolean; p2p: P2PStatus }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/chat/react", {
      method: "POST",
      body: JSON.stringify({ messageId, emoji, author }),
    });
  }

  sendTyping(peerId: string, displayName: string, typing: boolean): boolean {
    return this.sendEnvelope("typing", { peerId, displayName, typing }, peerId);
  }

  // --- Curseur temps réel ---
  sendCursor(cursor: {
    peerId: string;
    displayName: string;
    color: string;
    x: number;
    y: number;
    clicking?: boolean;
    activeBlockId?: string | null;
  }): boolean {
    if (this.sendEnvelope("cursor", cursor, cursor.peerId)) {
      return true;
    }
    return false;
  }

  getCursors(): Promise<{ cursors: readonly P2PRemoteCursor[] }> {
    return fetchJson(this.baseUrl, "/api/v1/p2p/cursors");
  }

  /**
   * Ouvre la feuille de partage native OS (AirDrop sur macOS / iPhone / iPad,
   * Nearby Share sur Android) lorsqu'elle est supportée par le navigateur/WebView.
   */
  async shareViaNativeAirDrop(file: File): Promise<{ ok: boolean; method: "native" | "unsupported"; error?: string }> {
    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
      share?: (data?: ShareData) => Promise<void>;
    };
    if (typeof nav.share !== "function") {
      return { ok: false, method: "unsupported" };
    }
    try {
      const shareData: ShareData = { title: file.name, files: [file] };
      if (typeof nav.canShare === "function" && !nav.canShare(shareData)) {
        return { ok: false, method: "unsupported" };
      }
      await nav.share(shareData);
      return { ok: true, method: "native" };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return { ok: true, method: "native" };
      }
      return {
        ok: false,
        method: "unsupported",
        error: err instanceof Error ? err.message : "Partage natif indisponible.",
      };
    }
  }

  async uploadFileChunked(
    file: File,
    sender: string,
    onProgress?: (progress: P2PChunkUploadProgress) => void
  ): Promise<{ ok: boolean; file?: P2PSharedFileMeta; p2p?: P2PStatus; error?: string }> {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const totalChunks = Math.max(1, Math.ceil(bytes.length / DEFAULT_CHUNK_SIZE));
    const expectedSha256 = await computeSha256Hex(buffer);

    const init = await fetchJson<{
      ok: boolean;
      uploadId?: string;
      chunkSize?: number;
      error?: string;
    }>(this.baseUrl, "/api/v1/p2p/files/init", {
      method: "POST",
      body: JSON.stringify({
        filename: file.name,
        totalSize: bytes.length,
        totalChunks,
        sender,
        expectedSha256,
      }),
    });

    if (!init.ok || !init.uploadId) {
      return { ok: false, error: init.error ?? "Échec d'initialisation de l'upload." };
    }

    const uploadId = init.uploadId;
    const chunkSize = init.chunkSize ?? DEFAULT_CHUNK_SIZE;

    for (let idx = 0; idx < totalChunks; idx += 1) {
      const start = idx * chunkSize;
      const slice = bytes.subarray(start, Math.min(bytes.length, start + chunkSize));
      const chunkRes = await fetchJson<{ ok: boolean; error?: string }>(
        this.baseUrl,
        "/api/v1/p2p/files/chunk",
        {
          method: "POST",
          body: JSON.stringify({
            uploadId,
            chunkIndex: idx,
            contentBase64: bytesToBase64(slice),
          }),
        }
      );
      if (!chunkRes.ok) {
        onProgress?.({
          uploadId,
          filename: file.name,
          receivedChunks: idx,
          totalChunks,
          percent: Math.round((idx / totalChunks) * 100),
          status: "error",
          error: chunkRes.error,
        });
        return { ok: false, error: chunkRes.error ?? `Échec du chunk ${idx}.` };
      }
      onProgress?.({
        uploadId,
        filename: file.name,
        receivedChunks: idx + 1,
        totalChunks,
        percent: Math.round(((idx + 1) / totalChunks) * 100),
        status: idx + 1 === totalChunks ? "verifying" : "uploading",
      });
    }

    const fin = await fetchJson<{
      ok: boolean;
      file?: P2PSharedFileMeta;
      p2p?: P2PStatus;
      error?: string;
    }>(this.baseUrl, "/api/v1/p2p/files/finalize", {
      method: "POST",
      body: JSON.stringify({ uploadId }),
    });

    onProgress?.({
      uploadId,
      filename: file.name,
      receivedChunks: totalChunks,
      totalChunks,
      percent: 100,
      status: fin.ok ? "done" : "error",
      error: fin.error,
    });
    return fin;
  }
}

export const defaultP2PClient = new KinetikP2PClient();
