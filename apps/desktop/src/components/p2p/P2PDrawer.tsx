import { useEffect, useRef, useState } from "react";
import type { KinetikDocument } from "@kinetik/shared";
import { FileText, Radio, X } from "lucide-react";
import { P2PNetworkPanel } from "./P2PNetworkPanel";
import "../../styles/p2p.css";

interface P2PDrawerProps {
  readonly doc: KinetikDocument;
  readonly close: () => void;
  readonly demoCursorActive?: boolean;
  readonly onToggleDemoCursor?: () => void;
}

export function P2PDrawer({
  doc,
  close,
  demoCursorActive = false,
  onToggleDemoCursor,
}: P2PDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [followingPeerId, setFollowingPeerId] = useState<string | null>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (!el.open) {
      el.showModal();
    }
    return () => {
      if (el.open) {
        el.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="kp2p"
      aria-label="Réseau pair-à-pair Kinetik"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialogRef.current) close();
      }}
    >
      <div className="kp2p-shell">
        <header className="kp2p-header">
          <div className="kp2p-header-title">
            <span className="kp2p-header-badge" aria-hidden="true">
              <Radio size={16} />
            </span>
            <div className="min-w-0">
              <h2>Réseau P2P</h2>
              <small>AirDrop Apple · Amis · Souris Live · Chat</small>
            </div>
          </div>
          <button
            type="button"
            className="kp2p-close-btn"
            aria-label="Fermer le panneau Réseau P2P"
            onClick={close}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </header>

        <div className="kp2p-doc-pill">
          <span className="flex min-w-0 items-center gap-1.5">
            <FileText size={13} className="shrink-0" aria-hidden="true" />
            <span className="truncate font-semibold text-ink">{doc.title || "Sans titre"}</span>
          </span>
          <span className="kp2p-chip shrink-0">{doc.blocks.length} blocs</span>
        </div>

        <P2PNetworkPanel
          activeDoc={doc}
          followingPeerId={followingPeerId}
          demoCursorActive={demoCursorActive}
          onToggleDemoCursor={onToggleDemoCursor}
          onFollowPeer={(peerId) => setFollowingPeerId(peerId)}
        />
      </div>
    </dialog>
  );
}
