export interface LanPeer {
  readonly peerId: string;
  readonly displayName: string;
  readonly color: string;
  readonly host: string;
  readonly port: number;
  readonly platform: string;
  readonly lastSeenIso: string;
  readonly activeBlockId?: string | null;
}

export interface LanCollaboratorPresence {
  readonly peerId: string;
  readonly displayName: string;
  readonly color: string;
  readonly activeBlockId: string | null;
  readonly updatedAtIso: string;
}

export interface LanSharedFile {
  readonly id: string;
  readonly filename: string;
  readonly sizeBytes: number;
  readonly sender: string;
  readonly uploadedAtIso: string;
}

export interface LanChatMessage {
  readonly id: string;
  readonly author: string;
  readonly color: string;
  readonly text: string;
  readonly createdAtIso: string;
}

export interface LanSessionStatus {
  readonly enabled: boolean;
  readonly peerId: string;
  readonly hostPeerName: string;
  readonly localIp: string;
  readonly port: number;
  readonly pinCode: string;
  readonly liveWebUrl: string;
  readonly discoveredPeers: readonly LanPeer[];
  readonly collaborators: readonly LanCollaboratorPresence[];
  readonly sharedFiles: readonly LanSharedFile[];
  readonly chatMessages: readonly LanChatMessage[];
  readonly documentRevision: number;
}
