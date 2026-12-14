import { profileKey, spaceId } from "./profile";
import {
  type KinetikDocument,
  type WorkspaceDocumentMeta,
} from "@kinetik/shared";
import { engineClient } from "./engineClient";

const STORAGE_KEY = profileKey("kinetik.workspace.docs.v1");

function readLocalMap(): Record<string, KinetikDocument> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, KinetikDocument>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalMap(map: Record<string, KinetikDocument>): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

function toMeta(doc: KinetikDocument): WorkspaceDocumentMeta {
  return {
    id: doc.id,
    filename: `${doc.id}.kntk`,
    title: doc.title,
    updatedAtIso: doc.updatedAtIso,
    blockCount: doc.blocks.length,
    hasPin: Boolean(doc.pinCode && doc.pinCode.length > 0),
  };
}

export const workspaceStorage = {
  localDocuments() {
    return Object.values(readLocalMap());
  },
  referringTo(id: string) {
    return new Set(
      Object.values(readLocalMap())
        .filter((d) => d.links?.includes(id))
        .map((d) => d.id),
    );
  },
  cached(id: string) {
    return readLocalMap()[id] ?? null;
  },

  async listDocuments(): Promise<WorkspaceDocumentMeta[]> {
    const localMap = readLocalMap();
    try {
      const remote = spaceId ? [] : await engineClient.listWorkspaceDocs();
      const merged = new Map<string, WorkspaceDocumentMeta>();
      for (const doc of Object.values(localMap)) {
        merged.set(doc.id, toMeta(doc));
      }
      for (const item of remote) {
        const existing = merged.get(item.id);
        if (
          !existing ||
          Date.parse(item.updatedAtIso) > Date.parse(existing.updatedAtIso)
        ) {
          merged.set(item.id, {
            ...item,
            hasPin: item.hasPin ?? existing?.hasPin,
          });
        }
      }
      return [...merged.values()].sort((a, b) =>
        b.updatedAtIso.localeCompare(a.updatedAtIso),
      );
    } catch {
      return Object.values(localMap)
        .map(toMeta)
        .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
    }
  },

  async saveDocument(
    doc: KinetikDocument,
  ): Promise<{ syncedRemote: boolean; document: KinetikDocument }> {
    const map = readLocalMap();
    const updated: KinetikDocument = {
      ...doc,
      updatedAtIso: new Date().toISOString(),
    };
    map[updated.id] = updated;
    let cached = false;
    try {
      writeLocalMap(map);
      cached = true;
    } catch {
      /* tenter le moteur */
    }
    if (spaceId) {
      if (!cached) throw Error("Stockage indisponible");
      return { syncedRemote: false, document: updated };
    }
    try {
      await engineClient.saveWorkspaceDoc(updated);
      return { syncedRemote: true, document: updated };
    } catch {
      if (!cached) throw new Error("Stockage indisponible");
      return { syncedRemote: false, document: updated };
    }
  },

  async loadDocument(docId: string): Promise<KinetikDocument | null> {
    const map = readLocalMap();
    const local = map[docId];
    if (spaceId) return local ?? null;
    try {
      const remote = await engineClient.loadWorkspaceDoc(docId);
      const chosen =
        local &&
        Date.parse(local.updatedAtIso) > Date.parse(remote.updatedAtIso)
          ? local
          : remote;
      map[docId] = chosen;
      try {
        writeLocalMap(map);
      } catch {
        /* lecture seule */
      }
      return chosen;
    } catch {
      return local ?? null;
    }
  },

  async renameDocument(docId: string, newTitle: string): Promise<void> {
    const doc = await this.loadDocument(docId);
    if (!doc) return;
    await this.saveDocument({
      ...doc,
      title: newTitle.trim() || "Sans titre",
      revision: doc.revision + 1,
    });
  },

  async setDocumentPin(docId: string, pinCode?: string): Promise<void> {
    const doc = await this.loadDocument(docId);
    if (!doc) return;
    const cleanPin = pinCode?.trim();
    const next: KinetikDocument = {
      ...doc,
      pinCode: cleanPin ? cleanPin : undefined,
      revision: doc.revision + 1,
    };
    await this.saveDocument(next);
  },

  async duplicateDocument(docId: string): Promise<KinetikDocument | null> {
    const doc = await this.loadDocument(docId);
    if (!doc) return null;
    const copyId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const copy: KinetikDocument = {
      ...doc,
      id: copyId,
      title: `${doc.title || "Sans titre"} (copie)`,
      revision: 1,
      updatedAtIso: new Date().toISOString(),
    };
    await this.saveDocument(copy);
    return copy;
  },

  async deleteDocument(docId: string): Promise<void> {
    const map = readLocalMap();
    delete map[docId];
    writeLocalMap(map);
    if (spaceId) return;
    try {
      await engineClient.deleteWorkspaceDoc(docId);
    } catch {
      // Ignore if sidecar offline
    }
  },
};
