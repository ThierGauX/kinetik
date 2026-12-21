import { useEffect, useRef, useState } from "react";
import type { P2PRemoteCursor } from "@kinetik/shared";
import { defaultP2PClient, type KinetikP2PClient } from "../../services/p2pClient";
import "../../styles/p2p.css";

interface P2PCursorOverlayProps {
  readonly client?: KinetikP2PClient;
  readonly localPeerId?: string;
  readonly displayName?: string;
  readonly color?: string;
  readonly demoActive?: boolean;
}

const CURSOR_THROTTLE_MS = 38; // ~26 FPS fluide et léger
const CURSOR_TTL_MS = 8_000;

export function P2PCursorOverlay({
  client = defaultP2PClient,
  localPeerId = "local-ui",
  displayName = "Gauthier",
  color = "#38BDF8",
  demoActive = false,
}: P2PCursorOverlayProps) {
  const [cursors, setCursors] = useState<Record<string, P2PRemoteCursor>>({});
  const lastSentRef = useRef(0);

  // Diffuse la position normalisée (0..1) de la souris locale quand le WebSocket est actif
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const now = performance.now();
      if (now - lastSentRef.current < CURSOR_THROTTLE_MS) return;
      lastSentRef.current = now;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      client.sendCursor({
        peerId: localPeerId,
        displayName,
        color,
        x: e.clientX / w,
        y: e.clientY / h,
        clicking: false,
      });
    };

    const onDown = (e: MouseEvent) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      client.sendCursor({
        peerId: localPeerId,
        displayName,
        color,
        x: e.clientX / w,
        y: e.clientY / h,
        clicking: true,
      });
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mousedown", onDown, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
    };
  }, [client, localPeerId, displayName, color]);

  // Reçoit les positions des curseurs distants via WebSocket
  useEffect(() => {
    const unsub = client.onMessage((env) => {
      if (env.type !== "cursor") return;
      const c = env.payload?.cursor as P2PRemoteCursor | undefined;
      if (!c || !c.peerId || c.peerId === localPeerId) return;
      setCursors((prev) => ({
        ...prev,
        [c.peerId]: { ...c, updatedAtIso: new Date().toISOString() },
      }));
    });
    return unsub;
  }, [client, localPeerId]);

  // Nettoie automatiquement les curseurs inactifs (> 8s)
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setCursors((prev) => {
        let changed = false;
        const next: Record<string, P2PRemoteCursor> = {};
        for (const [id, c] of Object.entries(prev)) {
          if (id === "cursor-demo-aubin" && demoActive) {
            next[id] = c;
            continue;
          }
          if (now - Date.parse(c.updatedAtIso) < CURSOR_TTL_MS) {
            next[id] = c;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 2_000);
    return () => clearInterval(timer);
  }, [demoActive]);

  // Curseur de démonstration « Aubin » pour visualiser la co-présence même en solo
  useEffect(() => {
    if (!demoActive) {
      setCursors((prev) => {
        if (!prev["cursor-demo-aubin"]) return prev;
        const next = { ...prev };
        delete next["cursor-demo-aubin"];
        return next;
      });
      return undefined;
    }
    let t = 0;
    const timer = setInterval(() => {
      t += 0.08;
      const x = 0.5 + Math.cos(t) * 0.2;
      const y = 0.45 + Math.sin(t * 1.4) * 0.14;
      const clicking = Math.floor(t * 10) % 35 === 0;
      setCursors((prev) => ({
        ...prev,
        "cursor-demo-aubin": {
          peerId: "cursor-demo-aubin",
          displayName: "Aubin",
          color: "#C084FC",
          x,
          y,
          clicking,
          updatedAtIso: new Date().toISOString(),
        },
      }));
    }, 65);
    return () => clearInterval(timer);
  }, [demoActive]);

  const entries = Object.values(cursors);
  if (entries.length === 0) return null;

  return (
    <div className="kp2p-cursor-layer" aria-hidden="true">
      {entries.map((c) => {
        const px = Math.round(c.x * window.innerWidth);
        const py = Math.round(c.y * window.innerHeight);
        return (
          <div
            key={c.peerId}
            className="kp2p-remote-cursor"
            style={{ transform: `translate3d(${px}px, ${py}px, 0)` }}
          >
            {c.clicking && (
              <span
                className="kp2p-cursor-ripple"
                style={{ borderColor: c.color }}
              />
            )}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 3L19.5 11.2L12.1 13.1L9.6 20.5L4 3Z"
                fill={c.color}
                stroke="#0d0d0d"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            <span className="kp2p-cursor-tag" style={{ backgroundColor: c.color }}>
              {c.displayName}
            </span>
          </div>
        );
      })}
    </div>
  );
}
