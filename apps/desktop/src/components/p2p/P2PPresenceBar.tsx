import type { LanCollaboratorPresence } from "@kinetik/shared";
import { Eye } from "lucide-react";

interface P2PPresenceBarProps {
  readonly localPeerId: string;
  readonly collaborators: readonly LanCollaboratorPresence[];
  readonly followingPeerId: string | null;
  readonly onFollowPeer: (peerId: string | null, blockId?: string | null) => void;
}

export function P2PPresenceBar({
  localPeerId,
  collaborators,
  followingPeerId,
  onFollowPeer,
}: P2PPresenceBarProps) {
  if (collaborators.length === 0) {
    return null;
  }

  return (
    <div
      role="group"
      aria-label="Collaborateurs présents"
      className="kp2p-presence-list"
    >
      {collaborators.map((collab, idx) => {
        const isSelf = collab.peerId === localPeerId;
        const isFollowed = followingPeerId === collab.peerId;
        return (
          <div
            key={collab.peerId}
            className="kp2p-presence-pill"
            style={{ animationDelay: `${idx * 45}ms` }}
          >
            <span
              className="kp2p-live-dot is-online"
              style={{ backgroundColor: collab.color }}
              aria-hidden="true"
            />
            <span className="font-semibold">
              {collab.displayName}
              {isSelf ? " (toi)" : ""}
            </span>
            {!isSelf && (
              <button
                type="button"
                aria-pressed={isFollowed}
                aria-label={`${isFollowed ? "Ne plus suivre" : "Suivre"} ${collab.displayName}`}
                onClick={() =>
                  onFollowPeer(isFollowed ? null : collab.peerId, collab.activeBlockId)
                }
                className={`kp2p-chip cursor-pointer transition ${
                  isFollowed ? "kp2p-chip-volt" : ""
                }`}
              >
                <Eye size={10} aria-hidden="true" />
                <span>{isFollowed ? "Suivi" : "Suivre"}</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
