import type {
  LanChatMessage,
  LanCollaboratorPresence,
  LanPeer,
  LanSessionStatus,
  LanSharedFile,
} from "./lan";

export type P2PLinkState = "connecting" | "connected" | "reconnecting" | "closed";

export type P2PWsConnectionState = "disconnected" | "connecting" | "connected" | "reconnecting";

export interface P2PTrustedPeer {
  readonly peerId: string;
  readonly displayName: string;
  readonly color: string;
  readonly host: string;
  readonly port: number;
  readonly platform?: string;
  readonly pairedAtIso: string;
  readonly lastSeenIso: string;
  readonly revoked: boolean;
  readonly direction: "inbound" | "outbound";
}

export interface P2POutboundLink {
  readonly peerId: string;
  readonly host: string;
  readonly port: number;
  readonly state: P2PLinkState;
  readonly lastError: string | null;
  readonly latencyMs: number | null;
  readonly reconnectAttempts: number;
}

export interface P2PSharedFileMeta extends LanSharedFile {
  readonly sha256?: string;
  readonly verified?: boolean;
  readonly chunkCount?: number;
}

export interface P2PFriend {
  readonly id: string;
  readonly peerId: string;
  readonly displayName: string;
  readonly friendCode: string;
  readonly color: string;
  readonly host: string;
  readonly port: number;
  readonly relation: "accepted" | "pending" | "blocked";
  readonly onlineStatus: "online" | "away" | "offline";
  readonly note?: string;
  readonly addedAtIso: string;
  readonly lastSeenIso: string;
}

export interface P2PRemoteCursor {
  readonly peerId: string;
  readonly displayName: string;
  readonly color: string;
  readonly x: number; // normalisé 0..1
  readonly y: number; // normalisé 0..1
  readonly clicking?: boolean;
  readonly activeBlockId?: string | null;
  readonly updatedAtIso: string;
}

export interface P2PChatMessageWithReactions extends LanChatMessage {
  readonly reactions?: Record<string, readonly string[]>;
}

export interface P2PStatus extends LanSessionStatus {
  readonly protocolVersion: number;
  readonly wsEndpoint: string;
  readonly dropWebUrl?: string;
  readonly friendCode?: string;
  readonly friends?: readonly P2PFriend[];
  readonly cursors?: readonly P2PRemoteCursor[];
  readonly activeWsConnections: number;
  readonly activePeerConnections: number;
  readonly activeUiConnections: number;
  readonly trustedPeers: readonly P2PTrustedPeer[];
  readonly outboundLinks: readonly P2POutboundLink[];
  readonly lamportClock: number;
  readonly sharedFiles: readonly P2PSharedFileMeta[];
  readonly chatMessages: readonly P2PChatMessageWithReactions[];
}

export interface P2PInfo {
  readonly protocolVersion: number;
  readonly peerId: string;
  readonly displayName: string;
  readonly color: string;
  readonly host: string;
  readonly port: number;
  readonly platform: string;
  readonly wsPath: string;
}

export type P2PCrdtOp =
  | {
      readonly op: "upsert_block";
      readonly blockId: string;
      readonly block: Record<string, unknown>;
      readonly orderKey?: string;
      readonly actor: string;
      readonly lamport: number;
    }
  | {
      readonly op: "delete_block";
      readonly blockId: string;
      readonly actor: string;
      readonly lamport: number;
    }
  | {
      readonly op: "move_block";
      readonly blockId: string;
      readonly orderKey: string;
      readonly actor: string;
      readonly lamport: number;
    }
  | {
      readonly op: "set_meta";
      readonly field: string;
      readonly value: unknown;
      readonly actor: string;
      readonly lamport: number;
    }
  | {
      readonly op: "upsert_comment";
      readonly commentId: string;
      readonly comment: Record<string, unknown>;
      readonly actor: string;
      readonly lamport: number;
    };

export interface P2PCrdtSnapshot {
  readonly lamport: number;
  readonly versionVector: Record<string, number>;
  readonly baseFields: Record<string, unknown>;
  readonly blocks: Record<string, unknown>;
  readonly meta: Record<string, unknown>;
  readonly comments: Record<string, unknown>;
}

export interface P2PWsEnvelope {
  readonly v: number;
  readonly type:
    | "hello"
    | "welcome"
    | "ping"
    | "pong"
    | "presence"
    | "chat"
    | "crdt_snapshot_req"
    | "crdt_snapshot"
    | "crdt_delta"
    | "file_announce"
    | "peer_list"
    | "cursor"
    | "typing"
    | "friend_event"
    | "chat_react"
    | "error";
  readonly senderId: string;
  readonly ts?: string;
  readonly lamport?: number;
  readonly payload: Record<string, unknown>;
}

export interface P2PChunkUploadProgress {
  readonly uploadId: string;
  readonly filename: string;
  readonly receivedChunks: number;
  readonly totalChunks: number;
  readonly percent: number;
  readonly status: "uploading" | "verifying" | "done" | "error";
  readonly error?: string;
}

export type P2PChatEvent = LanChatMessage;
export type P2PPresenceEvent = LanCollaboratorPresence;
export type P2PDiscoveredPeer = LanPeer;
