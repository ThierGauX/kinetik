import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type {
  AsyncState,
  KinetikDocument,
  P2PChatMessageWithReactions,
  P2PChunkUploadProgress,
  P2PFriend,
  P2PSharedFileMeta,
  P2PStatus,
  P2PWsConnectionState,
} from "@kinetik/shared";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  LayoutGrid,
  Link2,
  MessageSquare,
  MousePointer2,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Unplug,
  Upload,
  UserPlus,
  Users,
  WifiOff,
} from "lucide-react";
import { defaultP2PClient, type KinetikP2PClient } from "../../services/p2pClient";
import { P2PPairModal } from "./P2PPairModal";
import { P2PPresenceBar } from "./P2PPresenceBar";

type P2PTab = "overview" | "friends" | "airdrop" | "chat";

const QUICK_REACTIONS = ["👍", "✦", "🔥", "❤️"] as const;

interface P2PNetworkPanelProps {
  readonly client?: KinetikP2PClient;
  readonly activeDoc?: KinetikDocument;
  readonly followingPeerId?: string | null;
  readonly demoCursorActive?: boolean;
  readonly onToggleDemoCursor?: () => void;
  readonly onFollowPeer?: (peerId: string | null, blockId?: string | null) => void;
}

function makeDemoStatus(): P2PStatus {
  const now = new Date().toISOString();
  return {
    enabled: true,
    protocolVersion: 1,
    peerId: "peer-demo-local",
    hostPeerName: "Gauthier",
    localIp: "192.168.1.24",
    port: 8765,
    pinCode: "482910",
    friendCode: "KNTK-7A4F-9C2E",
    liveWebUrl: "http://192.168.1.24:8765/live",
    dropWebUrl: "http://192.168.1.24:8765/drop",
    wsEndpoint: "ws://192.168.1.24:8765/api/v1/p2p/ws",
    activeWsConnections: 2,
    activePeerConnections: 1,
    activeUiConnections: 1,
    lamportClock: 7,
    documentRevision: 7,
    friends: [
      {
        id: "peer-aubin-demo",
        peerId: "peer-aubin-demo",
        displayName: "Aubin",
        friendCode: "KNTK-B31D-08AA",
        color: "#C084FC",
        host: "192.168.1.38",
        port: 8765,
        relation: "accepted",
        onlineStatus: "online",
        note: "Sur le TP d’optique",
        addedAtIso: now,
        lastSeenIso: now,
      },
      {
        id: "peer-chloe-demo",
        peerId: "peer-chloe-demo",
        displayName: "Chloé (iPad)",
        friendCode: "KNTK-4E09-12FA",
        color: "#34D399",
        host: "192.168.1.51",
        port: 8765,
        relation: "accepted",
        onlineStatus: "away",
        note: "Notes via AirDrop",
        addedAtIso: now,
        lastSeenIso: now,
      },
    ],
    discoveredPeers: [
      {
        peerId: "peer-aubin-demo",
        displayName: "Aubin (MacBook Pro)",
        color: "#C084FC",
        host: "192.168.1.38",
        port: 8765,
        platform: "macOS arm64",
        lastSeenIso: now,
        activeBlockId: "blk-py-demo",
      },
      {
        peerId: "peer-labo-demo",
        displayName: "iPad Pro (Safari)",
        color: "#34D399",
        host: "192.168.1.51",
        port: 8765,
        platform: "iPadOS",
        lastSeenIso: now,
      },
    ],
    collaborators: [
      {
        peerId: "peer-demo-local",
        displayName: "Gauthier",
        color: "#38BDF8",
        activeBlockId: null,
        updatedAtIso: now,
      },
      {
        peerId: "peer-aubin-demo",
        displayName: "Aubin",
        color: "#C084FC",
        activeBlockId: "blk-py-demo",
        updatedAtIso: now,
      },
    ],
    trustedPeers: [
      {
        peerId: "peer-aubin-demo",
        displayName: "Aubin (MacBook Pro)",
        color: "#C084FC",
        host: "192.168.1.38",
        port: 8765,
        platform: "macOS arm64",
        pairedAtIso: now,
        lastSeenIso: now,
        revoked: false,
        direction: "outbound",
      },
    ],
    outboundLinks: [
      {
        peerId: "peer-aubin-demo",
        host: "192.168.1.38",
        port: 8765,
        state: "connected",
        lastError: null,
        latencyMs: 3.4,
        reconnectAttempts: 0,
      },
    ],
    sharedFiles: [
      {
        id: "demo-file-1",
        filename: "mesures_tp_optique.csv",
        sizeBytes: 42_180,
        sender: "Aubin",
        sha256: "a3f19d0c88",
        verified: true,
        chunkCount: 1,
        uploadedAtIso: now,
      },
    ],
    chatMessages: [
      {
        id: "demo-chat-1",
        author: "Système P2P",
        color: "#38BDF8",
        text: "Mode aperçu interactif actif — lance `npm run dev:engine` pour passer en réseau réel.",
        createdAtIso: now,
      },
      {
        id: "demo-chat-2",
        author: "Aubin",
        color: "#C084FC",
        text: "Salut Gauthier ! J’ai envoyé les photos depuis mon iPhone via AirDrop /drop",
        createdAtIso: now,
        reactions: { "✦": ["Gauthier"] },
      },
    ],
  };
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function blipPosition(seed: string, idx: number): { left: string; top: string } {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 360;
  }
  const angle = ((hash + idx * 107) % 360) * (Math.PI / 180);
  const radius = 24 + ((hash + idx * 17) % 18);
  return {
    left: `${50 + Math.cos(angle) * radius}%`,
    top: `${50 + Math.sin(angle) * radius}%`,
  };
}

function randomPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function P2PNetworkPanel({
  client = defaultP2PClient,
  activeDoc,
  followingPeerId = null,
  demoCursorActive = false,
  onToggleDemoCursor,
  onFollowPeer = () => undefined,
}: P2PNetworkPanelProps) {
  const [state, setState] = useState<AsyncState<P2PStatus>>({ status: "loading" });
  const [demoMode, setDemoMode] = useState(false);
  const [activeTab, setActiveTab] = useState<P2PTab>("overview");
  const [wsState, setWsState] = useState<P2PWsConnectionState>("disconnected");
  const [pinEpoch, setPinEpoch] = useState(0);
  const [sonarKey, setSonarKey] = useState(0);
  const [chatInput, setChatInput] = useState("");
  const [typingPeer, setTypingPeer] = useState<string | null>(null);
  const [manualHost, setManualHost] = useState("");
  const [manualPort, setManualPort] = useState("8765");
  const [friendName, setFriendName] = useState("");
  const [friendCodeInput, setFriendCodeInput] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [pairModalTarget, setPairModalTarget] = useState<{ host: string; port: number } | null>(null);
  const [pairBusy, setPairBusy] = useState(false);
  const [pairError, setPairError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<P2PChunkUploadProgress | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);

  const chatLogRef = useRef<HTMLDivElement | null>(null);
  const prevChatLenRef = useRef(0);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatInputId = useId();
  const manualHostId = useId();
  const nativeFileInputRef = useRef<HTMLInputElement | null>(null);

  const flashNotice = (text: string) => {
    setInfoNotice(text);
    setTimeout(() => setInfoNotice(null), 2600);
  };

  const refresh = useCallback(
    async (silent = false) => {
      if (!silent) {
        setActionError(null);
        setRefreshing(true);
      }
      setSonarKey((k) => k + 1);
      try {
        const data = await client.getStatus();
        setDemoMode(false);
        setState({ status: "success", data });
      } catch (err) {
        if (!silent) {
          setState((prev) =>
            demoMode && prev.status === "success"
              ? prev
              : {
                  status: "error",
                  title: "Sidecar P2P hors ligne",
                  message:
                    err instanceof Error
                      ? err.message
                      : "Lance `npm run dev:engine` dans un terminal pour activer le réseau réel.",
                }
          );
        }
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [client, demoMode]
  );

  useEffect(() => {
    void refresh();
    const unsubState = client.onStateChange(setWsState);
    const unsubMsg = client.onMessage((env) => {
      if (env.type === "welcome" && env.payload?.status) {
        setDemoMode(false);
        setState({ status: "success", data: env.payload.status as P2PStatus });
        return;
      }
      if (env.type === "typing") {
        const who = String(env.payload?.displayName ?? "Un ami");
        setTypingPeer(env.payload?.typing ? who : null);
        return;
      }
      if (
        env.type === "presence" ||
        env.type === "chat" ||
        env.type === "chat_react" ||
        env.type === "friend_event" ||
        env.type === "crdt_delta" ||
        env.type === "file_announce"
      ) {
        void refresh(true);
      }
    });
    return () => {
      unsubState();
      unsubMsg();
    };
  }, [client, refresh]);

  useEffect(() => {
    if (state.status === "success" && !demoMode) {
      client.connectWebSocket();
    }
  }, [client, state.status, demoMode]);

  useEffect(() => {
    if (state.status !== "error" && !demoMode) return undefined;
    const timer = setInterval(() => {
      void client.isReachable().then((ok) => {
        if (ok) void refresh();
      });
    }, 4_000);
    return () => clearInterval(timer);
  }, [client, state.status, demoMode, refresh]);

  const chatLen = state.status === "success" ? state.data.chatMessages.length : 0;
  useEffect(() => {
    if (chatLen > prevChatLenRef.current) {
      if (activeTab !== "chat" && prevChatLenRef.current > 0) {
        setUnreadChat((n) => n + (chatLen - prevChatLenRef.current));
      }
      prevChatLenRef.current = chatLen;
    }
    if (activeTab === "chat") {
      chatLogRef.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [chatLen, activeTab]);

  const switchTab = (tab: P2PTab) => {
    setActiveTab(tab);
    if (tab === "chat") setUnreadChat(0);
  };

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1700);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleRegeneratePin = async () => {
    if (demoMode && state.status === "success") {
      setState({ status: "success", data: { ...state.data, pinCode: randomPin() } });
      setPinEpoch((e) => e + 1);
      return;
    }
    try {
      await client.regeneratePin();
      setPinEpoch((e) => e + 1);
      await refresh(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Impossible de régénérer le PIN.");
    }
  };

  const handleAddFriend = async () => {
    if (!friendName.trim() || state.status !== "success") return;
    setActionError(null);
    if (demoMode) {
      const f: P2PFriend = {
        id: `demo-friend-${Date.now()}`,
        peerId: `demo-friend-${Date.now()}`,
        displayName: friendName.trim(),
        friendCode: friendCodeInput.trim().toUpperCase() || "KNTK-NEW1-2026",
        color: "#FBBF24",
        host: "",
        port: 8765,
        relation: "accepted",
        onlineStatus: "online",
        addedAtIso: new Date().toISOString(),
        lastSeenIso: new Date().toISOString(),
      };
      setState({
        status: "success",
        data: { ...state.data, friends: [f, ...(state.data.friends ?? [])] },
      });
      setFriendName("");
      setFriendCodeInput("");
      flashNotice(`${f.displayName} ajouté aux amis !`);
      return;
    }
    try {
      const res = await client.addFriend({
        displayName: friendName.trim(),
        friendCode: friendCodeInput.trim() || undefined,
      });
      if (!res.ok) {
        setActionError(res.error ?? "Impossible d’ajouter cet ami.");
        return;
      }
      setState({ status: "success", data: { ...state.data, friends: res.friends } });
      setFriendName("");
      setFriendCodeInput("");
      flashNotice("Ami ajouté !");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Erreur d’ajout d’ami.");
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    if (state.status !== "success") return;
    if (demoMode) {
      setState({
        status: "success",
        data: { ...state.data, friends: (state.data.friends ?? []).filter((f) => f.id !== friendId) },
      });
      return;
    }
    try {
      const res = await client.removeFriend(friendId);
      setState({ status: "success", data: { ...state.data, friends: res.friends } });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  };

  const handlePushActiveDoc = async () => {
    if (!activeDoc || state.status !== "success") return;
    setActionError(null);
    if (demoMode) {
      const nextRev = state.data.lamportClock + 1;
      setState({
        status: "success",
        data: { ...state.data, lamportClock: nextRev, documentRevision: nextRev },
      });
      flashNotice(`Document diffusé · L#${nextRev}`);
      return;
    }
    try {
      const res = await client.sendCrdtDelta([
        {
          op: "set_meta",
          field: "title",
          value: activeDoc.title,
          actor: state.data.peerId,
          lamport: state.data.lamportClock + 1,
        },
        ...activeDoc.blocks.map((blk, idx) => ({
          op: "upsert_block" as const,
          blockId: blk.id,
          block: blk as unknown as Record<string, unknown>,
          orderKey: String(idx).padStart(8, "0"),
          actor: state.data.peerId,
          lamport: state.data.lamportClock + 1,
        })),
      ]);
      flashNotice(`Diffusé · L#${res.lamport}`);
      await refresh(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Échec de synchronisation CRDT.");
    }
  };

  const handleManualProbe = async () => {
    if (!manualHost.trim() || state.status !== "success") return;
    setActionError(null);
    if (demoMode) {
      const host = manualHost.trim();
      const port = Number.parseInt(manualPort, 10) || 8765;
      setState({
        status: "success",
        data: {
          ...state.data,
          discoveredPeers: [
            ...state.data.discoveredPeers,
            {
              peerId: `peer-manual-${Date.now()}`,
              displayName: `PC ${host}`,
              color: "#FBBF24",
              host,
              port,
              platform: "Kinetik LAN",
              lastSeenIso: new Date().toISOString(),
            },
          ],
        },
      });
      setManualHost("");
      return;
    }
    try {
      const res = await client.probeAndAddPeer(
        manualHost.trim(),
        Number.parseInt(manualPort, 10) || 8765
      );
      if (!res.ok) {
        setActionError(res.error ?? "Pair introuvable.");
        return;
      }
      setManualHost("");
      await refresh(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Erreur lors de la détection.");
    }
  };

  const handleConnectSubmit = async (params: {
    host: string;
    port: number;
    pin: string;
    displayName: string;
  }) => {
    setPairBusy(true);
    setPairError(null);
    if (demoMode) {
      setTimeout(() => {
        setPairBusy(false);
        setPairModalTarget(null);
        flashNotice(`Connecté à ${params.host}`);
      }, 450);
      return;
    }
    try {
      const res = await client.connectToPeer(params);
      if (!res.ok) {
        setPairError(res.error ?? "Appairage refusé.");
        return;
      }
      if (res.p2p) setState({ status: "success", data: res.p2p });
      else await refresh(true);
      setPairModalTarget(null);
      flashNotice(`Connecté à ${params.host}`);
    } catch (err) {
      setPairError(err instanceof Error ? err.message : "Erreur réseau.");
    } finally {
      setPairBusy(false);
    }
  };

  const handleUpload = async (file: File) => {
    if (state.status !== "success") return;
    setActionError(null);
    if (demoMode) {
      setUploadProgress({
        uploadId: "demo-upl",
        filename: file.name,
        receivedChunks: 1,
        totalChunks: 2,
        percent: 58,
        status: "uploading",
      });
      setTimeout(() => {
        const meta: P2PSharedFileMeta = {
          id: `demo-file-${Date.now()}`,
          filename: file.name,
          sizeBytes: file.size,
          sender: state.data.hostPeerName,
          verified: true,
          sha256: "e8a71b4f",
          uploadedAtIso: new Date().toISOString(),
        };
        setUploadProgress({
          uploadId: "demo-upl",
          filename: file.name,
          receivedChunks: 2,
          totalChunks: 2,
          percent: 100,
          status: "done",
        });
        setState({
          status: "success",
          data: { ...state.data, sharedFiles: [meta, ...state.data.sharedFiles] },
        });
        flashNotice(`${file.name} prêt sur /drop !`);
      }, 650);
      return;
    }
    try {
      const res = await client.uploadFileChunked(file, state.data.hostPeerName, setUploadProgress);
      if (!res.ok) {
        setActionError(res.error ?? "Échec du transfert.");
        return;
      }
      if (res.p2p) setState({ status: "success", data: res.p2p });
      else await refresh(true);
      flashNotice(`${file.name} partagé (SHA-256 ✓)`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Erreur d’upload.");
    }
  };

  const handleNativeAirDropFile = async (file: File) => {
    const shareRes = await client.shareViaNativeAirDrop(file);
    if (!shareRes.ok) {
      await handleUpload(file);
      flashNotice("Partage OS non dispo : fichier mis sur /drop (QR Apple) !");
    }
  };

  const handleSendChat = async () => {
    if (!chatInput.trim() || state.status !== "success") return;
    const text = chatInput.trim();
    setChatInput("");
    if (!demoMode) client.sendTyping(state.data.peerId, state.data.hostPeerName, false);
    if (demoMode) {
      setState({
        status: "success",
        data: {
          ...state.data,
          chatMessages: [
            ...state.data.chatMessages,
            {
              id: `demo-msg-${Date.now()}`,
              author: state.data.hostPeerName,
              color: "#38BDF8",
              text,
              createdAtIso: new Date().toISOString(),
            },
          ],
        },
      });
      return;
    }
    try {
      const updated = await client.sendChat(state.data.hostPeerName, text);
      setState({ status: "success", data: updated });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Message non envoyé.");
    }
  };

  const handleReact = async (msgId: string, emoji: string) => {
    if (state.status !== "success") return;
    const me = state.data.hostPeerName;
    if (demoMode) {
      const nextMsgs: P2PChatMessageWithReactions[] = state.data.chatMessages.map((m) => {
        if (m.id !== msgId) return m;
        const reactions: Record<string, string[]> = {};
        for (const [k, v] of Object.entries(m.reactions ?? {})) reactions[k] = [...v];
        const list = reactions[emoji] ?? [];
        if (list.includes(me)) {
          reactions[emoji] = list.filter((u) => u !== me);
          if (reactions[emoji].length === 0) delete reactions[emoji];
        } else {
          reactions[emoji] = [...list, me];
        }
        return { ...m, reactions };
      });
      setState({ status: "success", data: { ...state.data, chatMessages: nextMsgs } });
      return;
    }
    try {
      const res = await client.reactToChat(msgId, emoji, me);
      if (res.p2p) setState({ status: "success", data: res.p2p });
    } catch {
      // ignore
    }
  };

  const radarBlips = useMemo(() => {
    if (state.status !== "success") return [];
    return state.data.discoveredPeers.map((peer, idx) => ({
      id: peer.peerId,
      name: peer.displayName,
      host: peer.host,
      port: peer.port,
      pos: blipPosition(peer.peerId, idx),
    }));
  }, [state]);

  if (state.status === "loading" || state.status === "idle") {
    return (
      <div className="kp2p-body" aria-busy="true" aria-label="Chargement du réseau pair-à-pair">
        <div className="kp2p-tab-stage">
          <div className="kp2p-skeleton" style={{ height: 168 }} />
          <div className="kp2p-skeleton" style={{ height: 84 }} />
          <div className="kp2p-skeleton" style={{ height: 112 }} />
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="kp2p-body">
        <div className="kp2p-tab-stage">
          <section role="alert" className="kp2p-card kp2p-card-hero space-y-3">
            <div className="flex items-start gap-3">
              <span className="kp2p-header-badge" aria-hidden="true">
                <WifiOff size={16} />
              </span>
              <div className="min-w-0">
                <p className="m-0 text-sm font-bold tracking-[-0.02em] text-ink">{state.title}</p>
                <p className="mt-1 mb-0 text-[11px] leading-relaxed text-ink-muted">
                  {state.message}
                </p>
              </div>
            </div>

            <div className="kp2p-cmd">
              <code>npm run dev:engine</code>
              <button
                type="button"
                onClick={() => void copyText("npm run dev:engine", "cmd")}
                className="kp2p-chip kp2p-chip-volt cursor-pointer"
              >
                {copiedKey === "cmd" ? (
                  <>
                    <Check size={11} />
                    <span>Copié</span>
                  </>
                ) : (
                  <>
                    <Copy size={11} />
                    <span>Copier</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px] text-ink-muted">
              <RefreshCw size={11} className="kp2p-spin shrink-0" aria-hidden="true" />
              <span>Détection automatique sur {client.baseUrl}…</span>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={() => void refresh()} className="kp2p-btn kp2p-btn-ink flex-1">
                <RefreshCw size={13} />
                <span>Réessayer</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDemoMode(true);
                  setState({ status: "success", data: makeDemoStatus() });
                }}
                className="kp2p-btn kp2p-btn-volt flex-1"
              >
                <Sparkles size={13} />
                <span>Aperçu interactif</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  const p2p = state.data;
  const friends = p2p.friends ?? [];
  const dropUrl = p2p.dropWebUrl ?? client.getDropPageUrl();
  const isOnline = demoMode || wsState === "connected";

  return (
    <>
      <nav className="kp2p-tabs" role="tablist" aria-label="Sections du réseau P2P">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "overview"}
          onClick={() => switchTab("overview")}
          className={`kp2p-tab ${activeTab === "overview" ? "is-active" : ""}`}
        >
          <LayoutGrid size={12} aria-hidden="true" />
          <span>Aperçu</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "friends"}
          onClick={() => switchTab("friends")}
          className={`kp2p-tab ${activeTab === "friends" ? "is-active" : ""}`}
        >
          <Users size={12} aria-hidden="true" />
          <span>Amis</span>
          {friends.length + p2p.discoveredPeers.length > 0 && (
            <span className="kp2p-tab-badge">{friends.length}</span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "airdrop"}
          onClick={() => switchTab("airdrop")}
          className={`kp2p-tab ${activeTab === "airdrop" ? "is-active" : ""}`}
        >
          <Share2 size={12} aria-hidden="true" />
          <span>AirDrop</span>
          {p2p.sharedFiles.length > 0 && (
            <span className="kp2p-tab-badge">{p2p.sharedFiles.length}</span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "chat"}
          onClick={() => switchTab("chat")}
          className={`kp2p-tab ${activeTab === "chat" ? "is-active" : ""}`}
        >
          <MessageSquare size={12} aria-hidden="true" />
          <span>Chat</span>
          {unreadChat > 0 && <span className="kp2p-tab-badge">{unreadChat}</span>}
        </button>
      </nav>

      <div className="kp2p-body">
        {demoMode && (
          <div className="kp2p-card kp2p-card-demo mb-3 flex items-center justify-between gap-2 text-[11px]">
            <span className="flex items-center gap-1.5 font-medium text-ink">
              <Sparkles size={12} />
              <span>Aperçu interactif (sidecar arrêté)</span>
            </span>
            <button type="button" onClick={() => void refresh()} className="kp2p-chip cursor-pointer font-semibold">
              Reconnecter
            </button>
          </div>
        )}

        {infoNotice && (
          <div role="status" className="kp2p-card mb-3 flex items-center gap-2 py-2 text-[11px] font-semibold text-ink">
            <CheckCircle2 size={13} className="shrink-0 text-emerald-600" />
            <span>{infoNotice}</span>
          </div>
        )}

        {actionError && (
          <div role="alert" className="kp2p-error mb-3">
            {actionError}
          </div>
        )}

        {/* ========================== ONGLET 1 : APERÇU ========================== */}
        {activeTab === "overview" && (
          <div key="tab-overview" className="kp2p-tab-stage">
            <section className="kp2p-card kp2p-card-hero space-y-3">
              <div className="kp2p-section-head mb-0">
                <span className="kp2p-section-title">
                  <span
                    className={`kp2p-live-dot ${demoMode ? "is-demo" : isOnline ? "is-online" : ""}`}
                    aria-hidden="true"
                  />
                  <span>{demoMode ? "APERÇU DEMO" : isOnline ? "SESSION LIVE" : "EN ATTENTE"}</span>
                </span>
                <span className="kp2p-chip kp2p-chip-volt">L#{p2p.lamportClock}</span>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1 font-mono text-[10px] tracking-[0.07em] text-ink-muted uppercase">
                    <KeyRound size={11} />
                    <span>Code PIN d’appairage</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void copyText(p2p.pinCode, "pin")}
                      className="kp2p-icon-btn"
                      aria-label="Copier le code PIN"
                    >
                      {copiedKey === "pin" ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRegeneratePin()}
                      className="kp2p-icon-btn"
                      aria-label="Régénérer le code PIN"
                    >
                      <RefreshCw size={13} />
                    </button>
                  </div>
                </div>
                <div className="kp2p-pin-board" key={pinEpoch}>
                  {p2p.pinCode.split("").map((digit, idx) => (
                    <span
                      key={`${pinEpoch}-${idx}`}
                      className="kp2p-pin-tile"
                      style={{ animationDelay: `${idx * 45}ms` }}
                    >
                      {digit}
                    </span>
                  ))}
                </div>
              </div>

              <div className="kp2p-friend-code">
                <span className="truncate">{p2p.friendCode ?? "KNTK-LOCAL"}</span>
                <button
                  type="button"
                  onClick={() => void copyText(p2p.friendCode ?? "", "fcode")}
                  className="kp2p-chip cursor-pointer bg-paper"
                >
                  {copiedKey === "fcode" ? <Check size={10} /> : <Copy size={10} />}
                  <span>{copiedKey === "fcode" ? "Copié" : "Code ami"}</span>
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPairModalTarget({ host: "", port: 8765 })}
                  className="kp2p-btn kp2p-btn-volt flex-1"
                >
                  <Link2 size={13} />
                  <span>Joindre un PC</span>
                </button>
                <a href={p2p.liveWebUrl} target="_blank" rel="noreferrer" className="kp2p-btn flex-1">
                  <ExternalLink size={13} />
                  <span>Web Live</span>
                </a>
              </div>

              {onToggleDemoCursor && (
                <button
                  type="button"
                  aria-pressed={demoCursorActive}
                  onClick={onToggleDemoCursor}
                  className={`kp2p-btn w-full ${demoCursorActive ? "kp2p-btn-volt" : ""}`}
                >
                  <MousePointer2 size={13} />
                  <span>
                    {demoCursorActive
                      ? "Masquer la souris d’Aubin (démo)"
                      : "Voir la souris d’Aubin (démo live)"}
                  </span>
                </button>
              )}

              {activeDoc && (
                <button type="button" onClick={() => void handlePushActiveDoc()} className="kp2p-btn kp2p-btn-ink w-full">
                  <Radio size={13} />
                  <span>Diffuser ce document en direct</span>
                </button>
              )}
            </section>

            <div className="kp2p-stats">
              <button type="button" className="kp2p-stat" onClick={() => switchTab("friends")}>
                <strong>{friends.length}</strong>
                <span>Amis</span>
              </button>
              <button type="button" className="kp2p-stat" onClick={() => switchTab("airdrop")}>
                <strong>{p2p.sharedFiles.length}</strong>
                <span>Fichiers</span>
              </button>
              <button type="button" className="kp2p-stat" onClick={() => switchTab("chat")}>
                <strong>{p2p.chatMessages.length}</strong>
                <span>Messages</span>
              </button>
            </div>

            <section className="kp2p-card">
              <div className="kp2p-section-head">
                <h3 className="kp2p-section-title">Présence & souris en direct</h3>
              </div>
              <P2PPresenceBar
                localPeerId={p2p.peerId}
                collaborators={p2p.collaborators}
                followingPeerId={followingPeerId}
                onFollowPeer={onFollowPeer}
              />
            </section>
          </div>
        )}

        {/* ========================== ONGLET 2 : AMIS & RADAR ========================== */}
        {activeTab === "friends" && (
          <div key="tab-friends" className="kp2p-tab-stage">
            {/* Liste d'Amis */}
            <section className="kp2p-card space-y-2.5">
              <div className="kp2p-section-head mb-0">
                <h3 className="kp2p-section-title">
                  <Users size={12} />
                  <span>Mes amis ({friends.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => void copyText(p2p.friendCode ?? "", "fcode2")}
                  className="kp2p-chip kp2p-chip-volt cursor-pointer"
                >
                  {copiedKey === "fcode2" ? <Check size={9} /> : <Copy size={9} />}
                  <span>{p2p.friendCode ?? "KNTK"}</span>
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAddFriend();
                }}
                className="flex flex-col gap-1.5"
              >
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Prénom de l’ami (ex. Aubin)"
                    value={friendName}
                    onChange={(e) => setFriendName(e.target.value)}
                    className="kp2p-input flex-1"
                  />
                  <input
                    type="text"
                    placeholder="Code KNTK-…"
                    value={friendCodeInput}
                    onChange={(e) => setFriendCodeInput(e.target.value)}
                    className="kp2p-input w-32 font-mono"
                  />
                </div>
                <button type="submit" disabled={!friendName.trim()} className="kp2p-btn kp2p-btn-ink w-full">
                  <UserPlus size={13} />
                  <span>Ajouter un ami</span>
                </button>
              </form>

              {friends.length === 0 ? (
                <p className="kp2p-empty m-0">
                  Partage ton code <code>{p2p.friendCode}</code> pour ajouter tes amis !
                </p>
              ) : (
                <ul className="kp2p-list">
                  {friends.map((f, idx) => (
                    <li key={f.id} className="kp2p-item" style={{ animationDelay: `${idx * 40}ms` }}>
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="kp2p-avatar"
                          style={{ backgroundColor: f.color }}
                          aria-hidden="true"
                        >
                          {f.displayName.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="m-0 flex items-center gap-1.5 truncate font-semibold text-ink">
                            <span className="truncate">{f.displayName}</span>
                            <span
                              className={`kp2p-live-dot ${f.onlineStatus === "online" ? "is-online" : ""}`}
                              title={f.onlineStatus}
                            />
                          </p>
                          <p className="m-0 truncate font-mono text-[10px] text-ink-muted">
                            {f.note || f.friendCode}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {f.host && (
                          <button
                            type="button"
                            onClick={() => setPairModalTarget({ host: f.host, port: f.port || 8765 })}
                            className="kp2p-chip kp2p-chip-volt cursor-pointer"
                          >
                            Inviter
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Supprimer ${f.displayName}`}
                          onClick={() => void handleRemoveFriend(f.id)}
                          className="kp2p-icon-btn is-danger"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Radar LAN */}
            <section className="kp2p-radar-stage">
              <div className="kp2p-radar">
                <div className="kp2p-radar-ring-1" />
                <div className="kp2p-radar-ring-2" />
                <div className="kp2p-radar-sweep" />
                <span key={sonarKey} className="kp2p-radar-sonar" />
                <div className="kp2p-radar-core" />
                {radarBlips.map((blip) => (
                  <button
                    key={blip.id}
                    type="button"
                    title={`${blip.name} (${blip.host}:${blip.port})`}
                    aria-label={`Connecter ${blip.name}`}
                    className="kp2p-radar-blip"
                    style={blip.pos}
                    onClick={() => setPairModalTarget({ host: blip.host, port: blip.port })}
                  />
                ))}
              </div>
              <button type="button" onClick={() => void refresh()} className="kp2p-btn">
                <RefreshCw size={12} className={refreshing ? "kp2p-spin" : ""} />
                <span>Scan sonar ({p2p.discoveredPeers.length} détectés)</span>
              </button>
            </section>

            {/* Ajout IP manuelle */}
            <section className="kp2p-card space-y-2">
              <h3 className="kp2p-section-title">Connexion directe par IP</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleManualProbe();
                }}
                className="flex gap-1.5"
              >
                <label htmlFor={manualHostId} className="sr-only">
                  Adresse IP manuelle
                </label>
                <input
                  id={manualHostId}
                  type="text"
                  placeholder="192.168.1.42"
                  value={manualHost}
                  onChange={(e) => setManualHost(e.target.value)}
                  className="kp2p-input flex-1 font-mono"
                />
                <input
                  type="number"
                  aria-label="Port"
                  value={manualPort}
                  onChange={(e) => setManualPort(e.target.value)}
                  className="kp2p-input w-16 font-mono"
                />
                <button type="submit" aria-label="Ajouter ce PC" className="kp2p-btn kp2p-btn-ink px-3">
                  <Plus size={14} />
                </button>
              </form>

              {p2p.trustedPeers.length > 0 && (
                <ul className="kp2p-list pt-1">
                  {p2p.trustedPeers.map((tp) => {
                    const link = p2p.outboundLinks.find((l) => l.peerId === tp.peerId);
                    return (
                      <li key={tp.peerId} className="kp2p-item">
                        <div className="min-w-0">
                          <p className="m-0 flex items-center gap-1 truncate font-semibold text-ink">
                            <ShieldCheck size={11} className="text-emerald-600" />
                            <span className="truncate">{tp.displayName}</span>
                          </p>
                          <p className="m-0 font-mono text-[10px] text-ink-muted">
                            {link
                              ? `${link.state}${link.latencyMs != null ? ` · ${link.latencyMs} ms` : ""}`
                              : tp.direction}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {link && !demoMode && (
                            <button
                              type="button"
                              aria-label={`Déconnecter ${tp.displayName}`}
                              onClick={() => void client.disconnectPeer(tp.peerId).then(() => refresh(true))}
                              className="kp2p-icon-btn"
                            >
                              <Unplug size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Révoquer ${tp.displayName}`}
                            onClick={() => void client.revokeTrustedPeer(tp.peerId).then(() => refresh(true))}
                            className="kp2p-icon-btn is-danger"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* ========================== ONGLET 3 : AIRDROP (APPLE & TOUS) ========================== */}
        {activeTab === "airdrop" && (
          <div key="tab-airdrop" className="kp2p-tab-stage">
            {/* QR Code universel iPhone / iPad / Mac / Android */}
            <section className="kp2p-qr-card">
              <div className="kp2p-qr-frame">
                <img
                  src={client.getDropQrUrl(dropUrl)}
                  alt={`QR Code AirDrop ${dropUrl}`}
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="m-0 flex items-center gap-1 text-xs font-bold text-ink">
                  <Smartphone size={13} />
                  <span>iPhone · iPad · Mac · Android</span>
                </p>
                <p className="m-0 text-[10.5px] leading-snug text-ink-muted">
                  Scanne ce QR avec l’appareil photo Apple pour envoyer ou recevoir des photos et
                  fichiers sans rien installer.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => void copyText(dropUrl, "drop")}
                    className="kp2p-chip cursor-pointer"
                  >
                    {copiedKey === "drop" ? <Check size={10} /> : <Copy size={10} />}
                    <span>{copiedKey === "drop" ? "Copié" : "Lien /drop"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => nativeFileInputRef.current?.click()}
                    className="kp2p-chip kp2p-chip-volt cursor-pointer"
                  >
                    <Share2 size={10} />
                    <span>AirDrop Apple</span>
                  </button>
                  <input
                    ref={nativeFileInputRef}
                    type="file"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        void handleNativeAirDropFile(file);
                        e.target.value = "";
                      }
                    }}
                  />
                </div>
              </div>
            </section>

            {/* Dropzone magnétique chunkée SHA-256 */}
            <label
              className={`kp2p-dropzone ${isDragging ? "is-dragging" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleUpload(file);
              }}
            >
              <span className="kp2p-dropzone-icon" aria-hidden="true">
                <Upload size={17} />
              </span>
              <strong className="text-xs text-ink">Glisse un fichier ici</strong>
              <span className="font-mono text-[10px] text-ink-muted">
                Chunks 64 Ko · Intégrité SHA-256 vérifiée
              </span>
              <input
                type="file"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleUpload(file);
                    e.target.value = "";
                  }
                }}
              />
            </label>

            {uploadProgress && uploadProgress.status !== "done" && (
              <section className="kp2p-card space-y-2">
                <div className="flex justify-between font-mono text-[10px] text-ink-muted">
                  <span className="truncate pr-2 font-semibold text-ink">{uploadProgress.filename}</span>
                  <span>{uploadProgress.percent}%</span>
                </div>
                <div className="kp2p-progress-track">
                  <div className="kp2p-progress-fill" style={{ width: `${uploadProgress.percent}%` }} />
                </div>
              </section>
            )}

            <section className="kp2p-card">
              <div className="kp2p-section-head">
                <h3 className="kp2p-section-title">Fichiers partagés</h3>
                <span className="kp2p-chip">{p2p.sharedFiles.length}</span>
              </div>
              {p2p.sharedFiles.length === 0 ? (
                <p className="kp2p-empty m-0">
                  Envoie un <code>.csv</code>, une photo iPhone ou un <code>.ipynb</code>.
                </p>
              ) : (
                <ul className="kp2p-list">
                  {p2p.sharedFiles.map((file, idx) => (
                    <li key={file.id} className="kp2p-item" style={{ animationDelay: `${idx * 40}ms` }}>
                      <div className="min-w-0">
                        <p className="m-0 flex items-center gap-1.5 truncate font-semibold text-ink">
                          <span className="truncate">{file.filename}</span>
                          {file.verified && (
                            <span className="kp2p-chip kp2p-chip-emerald py-0 text-[9px]">
                              <CheckCircle2 size={9} />
                              SHA-256
                            </span>
                          )}
                        </p>
                        <p className="m-0 font-mono text-[10px] text-ink-muted">
                          {file.sender} · {(file.sizeBytes / 1024).toFixed(1)} Ko
                        </p>
                      </div>
                      {!demoMode && (
                        <a
                          href={client.getDownloadUrl(file.id)}
                          download={file.filename}
                          aria-label={`Télécharger ${file.filename}`}
                          className="kp2p-icon-btn"
                        >
                          <Download size={14} />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* ========================== ONGLET 4 : CHAT DUO ========================== */}
        {activeTab === "chat" && (
          <div key="tab-chat" className="kp2p-tab-stage">
            <div ref={chatLogRef} className="kp2p-chat-log" role="log" aria-live="polite">
              {p2p.chatMessages.map((msg) => {
                const isSelf = msg.author === p2p.hostPeerName;
                const reactionEntries = Object.entries(msg.reactions ?? {});
                return (
                  <div key={msg.id} className={`kp2p-msg-row ${isSelf ? "is-self" : ""}`}>
                    {!isSelf && (
                      <span
                        className="kp2p-avatar"
                        style={{ backgroundColor: msg.color }}
                        aria-hidden="true"
                      >
                        {msg.author.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="flex max-w-[82%] flex-col">
                      <div className={`kp2p-bubble max-w-full ${isSelf ? "is-self" : ""}`}>
                        <div className="kp2p-bubble-meta">
                          <span>{isSelf ? "Toi" : msg.author}</span>
                          <span>{formatTime(msg.createdAtIso)}</span>
                        </div>
                        <div>{msg.text}</div>
                      </div>
                      {reactionEntries.length > 0 && (
                        <div className={`kp2p-react-pills ${isSelf ? "justify-end" : ""}`}>
                          {reactionEntries.map(([emoji, users]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => void handleReact(msg.id, emoji)}
                              className="kp2p-react-pill"
                            >
                              <span>{emoji}</span>
                              <span>{users.length}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      <div className={`kp2p-react-bar ${isSelf ? "justify-end" : ""}`}>
                        {QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            aria-label={`Réagir avec ${emoji}`}
                            onClick={() => void handleReact(msg.id, emoji)}
                            className="kp2p-react-btn"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {typingPeer && (
              <div className="kp2p-typing" aria-live="polite">
                <span>{typingPeer} écrit</span>
                <i />
                <i />
                <i />
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendChat();
              }}
              className="flex gap-2"
            >
              <label htmlFor={chatInputId} className="sr-only">
                Message pour le chat P2P
              </label>
              <input
                id={chatInputId}
                type="text"
                value={chatInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setChatInput(val);
                  if (!demoMode && state.status === "success") {
                    client.sendTyping(state.data.peerId, state.data.hostPeerName, val.length > 0);
                    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
                    typingTimerRef.current = setTimeout(() => {
                      client.sendTyping(state.data.peerId, state.data.hostPeerName, false);
                    }, 1800);
                  }
                }}
                placeholder="Écrire aux amis connectés…"
                className="kp2p-input flex-1"
              />
              <button type="submit" aria-label="Envoyer le message" className="kp2p-btn kp2p-btn-volt px-3.5">
                <Send size={13} />
              </button>
            </form>
          </div>
        )}
      </div>

      <P2PPairModal
        open={pairModalTarget !== null}
        initialHost={pairModalTarget?.host ?? ""}
        initialPort={pairModalTarget?.port ?? 8765}
        busy={pairBusy}
        error={pairError}
        onClose={() => {
          setPairModalTarget(null);
          setPairError(null);
        }}
        onSubmit={(params) => void handleConnectSubmit(params)}
      />
    </>
  );
}
