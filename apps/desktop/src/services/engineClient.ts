import type {
  AiDebugFixResult,
  AiProviderConfig,
  AiProviderId,
  AiTransformAction,
  EngineHealthStatus,
  KinetikBlock,
  KinetikDocument,
  LanCollaboratorPresence,
  LanSessionStatus,
  LanSharedFile,
  PythonExecutionResult,
  RagCitation,
  VariableSummary,
  WorkspaceDocumentMeta,
} from "@kinetik/shared";

const DEFAULT_ENGINE_URL =
  import.meta.env.VITE_KINETIK_ENGINE_URL ?? "http://127.0.0.1:8765";

export class EngineConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineConnectionError";
  }
}

async function fetchJson<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 6000
): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${DEFAULT_ENGINE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
    if (!response.ok) {
      throw new EngineConnectionError(
        `Le sidecar Python a répondu avec le code HTTP ${response.status}.`
      );
    }
    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof EngineConnectionError) {
      throw err;
    }
    throw new EngineConnectionError(
      "Sidecar Python non démarré sur 127.0.0.1:8765. Lancez `npm run dev:engine` dans un terminal."
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

export type WikiResult = {
  pages: { id: number; title: string; extract: string }[];
  unavailable?: boolean;
};

export const engineClient = {
  warmup() {
    return fetchJson<{ ready: boolean }>("/api/v1/ai/warmup", {
      method: "POST", body: "{}",
    }, 65000);
  },

  wikipediaArticle(id: number) {
    return fetchJson<{ title: string; text: string } | { unavailable: true }>(
      "/api/v1/ai/wikipedia/article",
      { method: "POST", body: JSON.stringify({ id }) },
      15000,
    );
  },

  wikipedia(question: string, direct = false) {
    return fetchJson<WikiResult>("/api/v1/ai/wikipedia", {
      method: "POST", body: JSON.stringify({ question, direct }),
    }, 8500);
  },

  baseUrl: DEFAULT_ENGINE_URL,

  checkHealth(): Promise<EngineHealthStatus> {
    return fetchJson<EngineHealthStatus>("/api/v1/health");
  },

  executePython(code: string): Promise<PythonExecutionResult> {
    return fetchJson<PythonExecutionResult>(
      "/api/v1/execute",
      {
        method: "POST",
        body: JSON.stringify({ code }),
      },
      15000
    );
  },

  async fetchVariables(): Promise<Record<string, VariableSummary>> {
    const res = await fetchJson<{ variables: Record<string, VariableSummary> }>(
      "/api/v1/variables"
    );
    return res.variables;
  },

  resetKernel(): Promise<{ ok: boolean; variables: Record<string, VariableSummary> }> {
    return fetchJson<{ ok: boolean; variables: Record<string, VariableSummary> }>(
      "/api/v1/reset",
      { method: "POST", body: "{}" }
    );
  },

  installPackage(
    packageName: string
  ): Promise<{ ok: boolean; package: string; output: string }> {
    return fetchJson<{ ok: boolean; package: string; output: string }>(
      "/api/v1/packages/install",
      {
        method: "POST",
        body: JSON.stringify({ package: packageName }),
      },
      115000
    );
  },

  /* === Phase 1 : Workspace Local (.kntk) === */
  async listWorkspaceDocs(): Promise<WorkspaceDocumentMeta[]> {
    const res = await fetchJson<{ documents: WorkspaceDocumentMeta[] }>(
      "/api/v1/workspace/documents"
    );
    return res.documents;
  },

  async saveWorkspaceDoc(doc: KinetikDocument): Promise<KinetikDocument> {
    const res = await fetchJson<{ ok: boolean; document: KinetikDocument }>(
      "/api/v1/workspace/documents",
      {
        method: "POST",
        body: JSON.stringify(doc),
      }
    );
    return res.document;
  },

  async loadWorkspaceDoc(docId: string): Promise<KinetikDocument> {
    const res = await fetchJson<{ document: KinetikDocument }>(
      `/api/v1/workspace/documents/${encodeURIComponent(docId)}`
    );
    return res.document;
  },

  async deleteWorkspaceDoc(docId: string): Promise<boolean> {
    const res = await fetchJson<{ ok: boolean }>(
      `/api/v1/workspace/documents/${encodeURIComponent(docId)}`,
      { method: "DELETE" }
    );
    return res.ok;
  },

  /* === Phase 2 : Jupyter (.ipynb) === */
  async exportIpynb(doc: KinetikDocument): Promise<Record<string, unknown>> {
    const res = await fetchJson<{ notebook: Record<string, unknown> }>(
      "/api/v1/ipynb/export",
      {
        method: "POST",
        body: JSON.stringify(doc),
      }
    );
    return res.notebook;
  },

  async importIpynb(
    notebook: Record<string, unknown>,
    titleHint?: string
  ): Promise<KinetikDocument> {
    const res = await fetchJson<{ document: KinetikDocument }>(
      "/api/v1/ipynb/import",
      {
        method: "POST",
        body: JSON.stringify({ notebook, titleHint }),
      }
    );
    return res.document;
  },

  /* === Phase 3 : Duo LAN Gauthier & Aubin === */
  getLanStatus(): Promise<LanSessionStatus> {
    return fetchJson<LanSessionStatus>("/api/v1/lan/status");
  },

  regenerateLanPin(): Promise<{ pinCode: string }> {
    return fetchJson<{ pinCode: string }>("/api/v1/lan/regenerate-pin", {
      method: "POST",
      body: "{}",
    });
  },

  pairLanWithPin(
    pin: string,
    displayName: string
  ): Promise<{
    ok: boolean;
    error?: string;
    sessionToken?: string;
    collaborator?: LanCollaboratorPresence;
  }> {
    return fetchJson("/api/v1/lan/pair", {
      method: "POST",
      body: JSON.stringify({ pin, displayName }),
    });
  },

  simulateAubinDuo(activeBlockId?: string | null): Promise<LanSessionStatus> {
    return fetchJson<LanSessionStatus>("/api/v1/lan/simulate-aubin", {
      method: "POST",
      body: JSON.stringify({ activeBlockId }),
    });
  },

  updateLanPresence(
    activeBlockId: string | null,
    displayName = "Gauthier"
  ): Promise<LanSessionStatus> {
    return fetchJson<LanSessionStatus>("/api/v1/lan/presence", {
      method: "POST",
      body: JSON.stringify({ activeBlockId, displayName }),
    });
  },

  sendLanChat(text: string, author = "Gauthier"): Promise<LanSessionStatus> {
    return fetchJson<LanSessionStatus>("/api/v1/lan/chat", {
      method: "POST",
      body: JSON.stringify({ author, text }),
    });
  },

  syncLanDocument(
    document: KinetikDocument
  ): Promise<{ document: KinetikDocument; lan: LanSessionStatus }> {
    return fetchJson<{ document: KinetikDocument; lan: LanSessionStatus }>(
      "/api/v1/lan/sync",
      {
        method: "POST",
        body: JSON.stringify({ document }),
      }
    );
  },

  uploadLanFile(
    filename: string,
    contentBase64: string,
    sender = "Gauthier"
  ): Promise<{ ok: boolean; file: LanSharedFile; lan: LanSessionStatus }> {
    return fetchJson<{ ok: boolean; file: LanSharedFile; lan: LanSessionStatus }>(
      "/api/v1/lan/files",
      {
        method: "POST",
        body: JSON.stringify({ filename, contentBase64, sender }),
      }
    );
  },

  getLanFileDownloadUrl(fileId: string): string {
    return `${DEFAULT_ENGINE_URL}/api/v1/lan/files/${encodeURIComponent(fileId)}`;
  },

  /* === Phase 4 : IA Hybride, Ctrl+J, Débogueur Diff, Ghost Text & RAG === */
  getAiConfig(): Promise<AiProviderConfig> {
    return fetchJson<AiProviderConfig>("/api/v1/ai/config");
  },

  updateAiConfig(payload: {
    provider?: AiProviderId;
    model?: string;
    ollamaUrl?: string;
    apiKey?: string;
    mentorMode?: boolean;
    lanShareEnabled?: boolean;
  }): Promise<AiProviderConfig> {
    return fetchJson<AiProviderConfig>("/api/v1/ai/config", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  transformSelection(
    action: AiTransformAction,
    text: string
  ): Promise<{ result: string; providerUsed: AiProviderId }> {
    return fetchJson<{ result: string; providerUsed: AiProviderId }>(
      "/api/v1/ai/transform",
      {
        method: "POST",
        body: JSON.stringify({ action, text }),
      },
      28000
    );
  },

  debugPythonError(
    code: string,
    errorTraceback: string
  ): Promise<AiDebugFixResult> {
    return fetchJson<AiDebugFixResult>(
      "/api/v1/ai/debug",
      {
        method: "POST",
        body: JSON.stringify({ code, error: errorTraceback }),
      },
      28000
    );
  },

  async fetchGhostText(prefix: string, blockType: string): Promise<string> {
    const res = await fetchJson<{ suggestion: string }>(
      "/api/v1/ai/ghost",
      {
        method: "POST",
        body: JSON.stringify({ prefix, blockType }),
      },
      2500
    );
    return res.suggestion;
  },

  chatWithAi(
    message: string,
    document: KinetikDocument | null,
    createBlocks: boolean,
    history = "",
    wikipedia = ""
  ): Promise<{
    reply: string;
    providerUnavailable?: boolean;
    providerUsed: AiProviderId;
    citations: readonly RagCitation[];
    generatedBlocks: readonly KinetikBlock[];
  }> {
    return fetchJson(
      "/api/v1/ai/chat",
      {
        method: "POST",
        body: JSON.stringify({
          message,
          document: document && {
            id: document.id,
            title: document.title,
            blocks: document.blocks.map((block) => ({
              id: block.id,
              type: block.type,
              content: "content" in block ? block.content : undefined,
              code: "code" in block ? block.code : undefined,
              expression: "expression" in block ? block.expression : undefined,
              diagram: "diagram" in block ? block.diagram : undefined,
            })),
          },
          createBlocks,
          localModel: "qwen2.5:3b",
          history,
          wikipedia,
        }),
      },
      115000
    );
  },

  /* === Phase 5 : Export HTML5 Autonome === */
  async exportStandaloneHtml(
    document: KinetikDocument,
    hideCode: boolean
  ): Promise<string> {
    const res = await fetchJson<{ html: string }>("/api/v1/export/html", {
      method: "POST",
      body: JSON.stringify({ document, hideCode }),
    });
    return res.html;
  },
};
