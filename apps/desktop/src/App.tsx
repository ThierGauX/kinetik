import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BUILTIN_KINETIK_PLUGINS,
  createBlockByType,
  createEmptyDocument,
  getThemeById,
  KEYMAP_PRESETS,
  KINETIK_THEMES,
  SAMPLE_WELCOME_DOCUMENT,
  themeToCssVariables,
  type AiChatMessage,
  type AiProviderConfig,
  type AiProviderId,
  type AiTransformAction,
  type AsyncState,
  type EngineHealthStatus,
  type KeymapPresetId,
  type KinetikBlock,
  type KinetikBlockType,
  type KinetikDocument,
  type KinetikPluginManifest,
  type KinetikTheme,
  type LanSessionStatus,
  type ShortcutBinding,
  type SlashMenuItem,
  type ThemeId,
  type VariableSummary,
  type WorkspaceDocumentMeta,
  type WorkspaceProfile,
} from "@kinetik/shared";
import { AiActionModal } from "./components/AiActionModal";
import { BlockCanvas } from "./components/BlockCanvas";
import {
  CommandPalette,
  type ExecutableCommand,
} from "./components/CommandPalette";
import { CustomizationStudioModal } from "./components/CustomizationStudioModal";
import { FloatingToc } from "./components/FloatingToc";
import { HiGauthierSplash } from "./components/HiGauthierSplash";
import {
  InspectorSidebar,
  type InspectorTab,
} from "./components/InspectorSidebar";
import { PresentationSlidesModal } from "./components/PresentationSlidesModal";
import { TopBar } from "./components/TopBar";
import { engineClient } from "./services/engineClient";

function downloadTextBlob(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadJsonBlob(filename: string, payload: unknown) {
  downloadTextBlob(
    filename,
    JSON.stringify(payload, null, 2),
    "application/json;charset=utf-8"
  );
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result ?? "");
      const comma = res.indexOf(",");
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error("Erreur de lecture du fichier"));
    reader.readAsDataURL(file);
  });
}

function matchesShortcut(event: KeyboardEvent, combo: string): boolean {
  const parts = combo
    .toLowerCase()
    .split("+")
    .map((p) => p.trim());
  const needsCtrl = parts.includes("ctrl") || parts.includes("cmd");
  const needsShift = parts.includes("shift");
  const needsAlt = parts.includes("alt");
  const key = parts[parts.length - 1] ?? "";

  const ctrlOk = needsCtrl ? event.ctrlKey || event.metaKey : !event.ctrlKey && !event.metaKey;
  const shiftOk = needsShift ? event.shiftKey : !event.shiftKey;
  const altOk = needsAlt ? event.altKey : !event.altKey;
  return ctrlOk && shiftOk && altOk && event.key.toLowerCase() === key;
}

export function App() {
  /* Phase 0 : Animation Cinétique Géante au Lancement "Hi Gauthier." */
  const [showGreetingSplash, setShowGreetingSplash] = useState(true);

  /* Phase 0 & 5 : Thèmes, Custom CSS, Raccourcis, Profils & Plugins */
  const [activeThemeId, setActiveThemeId] = useState<string>("obsidian-oled");
  const [customThemes, setCustomThemes] = useState<readonly KinetikTheme[]>([]);
  const [customCss, setCustomCss] = useState("");
  const [shortcuts, setShortcuts] = useState<readonly ShortcutBinding[]>(
    KEYMAP_PRESETS.kinetik
  );
  const [plugins, setPlugins] = useState<readonly KinetikPluginManifest[]>(
    BUILTIN_KINETIK_PLUGINS
  );
  const [profile, setProfile] = useState<WorkspaceProfile>("python-lab");
  const [focusMode, setFocusMode] = useState(false);
  const [reportMode, setReportMode] = useState(false);

  /* Modales */
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [slidesOpen, setSlidesOpen] = useState(false);
  const [aiModalBlockId, setAiModalBlockId] = useState<string | null>(null);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(
    SAMPLE_WELCOME_DOCUMENT.blocks[0]?.id ?? null
  );

  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("python");

  /* Document & Dossier Local .kntk */
  const [documentState, setDocumentState] = useState<AsyncState<KinetikDocument>>({
    status: "success",
    data: SAMPLE_WELCOME_DOCUMENT,
  });
  const [workspaceDocs, setWorkspaceDocs] = useState<readonly WorkspaceDocumentMeta[]>(
    []
  );

  /* Moteur Python (Phase 2) & LAN (Phase 3) */
  const [engineState, setEngineState] = useState<AsyncState<EngineHealthStatus>>({
    status: "loading",
    label: "Connexion au sidecar Python…",
  });
  const [lanState, setLanState] = useState<AsyncState<LanSessionStatus>>({
    status: "loading",
    label: "Initialisation du radar LAN…",
  });
  const [followingPeerId, setFollowingPeerId] = useState<string | null>(null);
  const [variables, setVariables] = useState<Record<string, VariableSummary>>({});
  const [executingBlockId, setExecutingBlockId] = useState<string | null>(null);
  const [installingPackage, setInstallingPackage] = useState<string | null>(null);

  /* IA Hybride (Phase 4) */
  const [aiConfig, setAiConfig] = useState<AiProviderConfig>({
    provider: "kinetik-builtin",
    model: "llama3.2",
    ollamaUrl: "http://127.0.0.1:11434",
    apiKeySet: false,
    mentorMode: false,
    lanShareEnabled: true,
    availableOllamaModels: [],
  });
  const [aiMessages, setAiMessages] = useState<readonly AiChatMessage[]>([]);
  const [aiSending, setAiSending] = useState(false);
  const [ghostSuggestions, setGhostSuggestions] = useState<Record<string, string>>(
    {}
  );

  const [toastNotice, setToastNotice] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToastNotice(msg);
    window.setTimeout(() => {
      setToastNotice((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const activeTheme = useMemo(
    () => getThemeById(activeThemeId, customThemes),
    [activeThemeId, customThemes]
  );

  /* Injection dynamique des jetons CSS du thème + Custom CSS */
  useEffect(() => {
    const root = document.documentElement;
    const cssVars = themeToCssVariables(activeTheme);
    for (const [prop, val] of Object.entries(cssVars)) {
      root.style.setProperty(prop, val);
    }
    root.style.colorScheme = activeTheme.colorScheme;
  }, [activeTheme]);

  useEffect(() => {
    let styleEl = document.getElementById(
      "kinetik-custom-css"
    ) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "kinetik-custom-css";
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = customCss;
  }, [customCss]);

  /* Synchronisation Sidecar Python + Workspace + LAN + IA */
  const refreshEngineAndLan = useCallback(async () => {
    setEngineState({ status: "loading", label: "Connexion au sidecar Python…" });
    try {
      const [health, vars, docs, lan, aiCfg] = await Promise.all([
        engineClient.checkHealth(),
        engineClient.fetchVariables(),
        engineClient.listWorkspaceDocs(),
        engineClient.getLanStatus(),
        engineClient.getAiConfig(),
      ]);
      setEngineState({ status: "success", data: health });
      setVariables(vars);
      setWorkspaceDocs(docs);
      setLanState({ status: "success", data: lan });
      setAiConfig(aiCfg);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Sidecar Python injoignable sur 127.0.0.1:8765.";
      setEngineState({
        status: "error",
        title: "Sidecar Python hors-ligne",
        message,
        actionLabel: "Réessayer",
      });
      setLanState({
        status: "error",
        title: "Service LAN en attente du sidecar",
        message,
      });
    }
  }, []);

  useEffect(() => {
    void refreshEngineAndLan();
  }, [refreshEngineAndLan]);

  /* Mutations de document */
  const mutateDocument = useCallback(
    (mutator: (doc: KinetikDocument) => KinetikDocument) => {
      setDocumentState((prev) => {
        if (prev.status !== "success") return prev;
        const updated = mutator(prev.data);
        return {
          status: "success",
          data: {
            ...updated,
            revision: updated.revision + 1,
            updatedAtIso: new Date().toISOString(),
          },
        };
      });
    },
    []
  );

  const handleSaveToDisk = useCallback(async () => {
    if (documentState.status !== "success") return;
    try {
      const saved = await engineClient.saveWorkspaceDoc(documentState.data);
      const docs = await engineClient.listWorkspaceDocs();
      setDocumentState({ status: "success", data: saved });
      setWorkspaceDocs(docs);
      const lan = await engineClient.getLanStatus();
      setLanState({ status: "success", data: lan });
      notify(`Document sauvegardé (${saved.id}.kntk) & synchronisé LAN`);
    } catch {
      downloadJsonBlob(`${documentState.data.id}.kntk`, documentState.data);
      notify("Sidecar hors-ligne : fichier .kntk téléchargé directement");
    }
  }, [documentState, notify]);

  /* Raccourcis clavier globaux remappables (Phase 5) */
  useEffect(() => {
    const getCombo = (id: string, fallback: string) =>
      shortcuts.find((s) => s.id === id)?.combo ?? fallback;

    const onKeyDown = (event: KeyboardEvent) => {
      if (matchesShortcut(event, getCombo("openPalette", "Ctrl+K"))) {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (matchesShortcut(event, getCombo("aiTransform", "Ctrl+J"))) {
        event.preventDefault();
        if (documentState.status === "success") {
          const targetId =
            focusedBlockId ?? documentState.data.blocks[0]?.id ?? null;
          setAiModalBlockId(targetId);
        }
      } else if (matchesShortcut(event, getCombo("toggleFocus", "Ctrl+Shift+F"))) {
        event.preventDefault();
        setFocusMode((prev) => !prev);
      } else if (matchesShortcut(event, getCombo("saveDocument", "Ctrl+S"))) {
        event.preventDefault();
        void handleSaveToDisk();
      } else if (matchesShortcut(event, getCombo("startSlides", "Ctrl+Shift+P"))) {
        event.preventDefault();
        setSlidesOpen((s) => !s);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [documentState, focusedBlockId, handleSaveToDisk, shortcuts]);

  /* Profils de Workspace (Phase 5) */
  const handleSelectProfile = useCallback((nextProfile: WorkspaceProfile) => {
    setProfile(nextProfile);
    if (nextProfile === "writing") {
      setReportMode(true);
      setFocusMode(false);
    } else if (nextProfile === "python-lab") {
      setReportMode(false);
      setFocusMode(false);
      setInspectorTab("python");
    } else if (nextProfile === "lan-duo") {
      setReportMode(false);
      setFocusMode(false);
      setInspectorTab("lan");
    }
  }, []);

  /* Ouverture / Exports Phase 1, 2 & 5 */
  const handleSelectWorkspaceDoc = useCallback(
    async (docId: string) => {
      try {
        const loaded = await engineClient.loadWorkspaceDoc(docId);
        setDocumentState({ status: "success", data: loaded });
        notify(`Document « ${loaded.title} » ouvert`);
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Impossible de charger ce document"
        );
      }
    },
    [notify]
  );

  const handleExportKntk = useCallback(() => {
    if (documentState.status !== "success") return;
    downloadJsonBlob(`${documentState.data.id}.kntk`, documentState.data);
    notify("Fichier .kntk exporté");
  }, [documentState, notify]);

  const handleExportIpynb = useCallback(async () => {
    if (documentState.status !== "success") return;
    const doc = documentState.data;
    try {
      const nb = await engineClient.exportIpynb(doc);
      downloadJsonBlob(`${doc.id}.ipynb`, nb);
      notify("Notebook Jupyter (.ipynb) exporté");
    } catch {
      const fallbackNb = {
        nbformat: 4,
        nbformat_minor: 5,
        metadata: { kernelspec: { name: "python3", display_name: "Python 3" } },
        cells: doc.blocks.map((b) =>
          b.type === "python"
            ? {
                cell_type: "code",
                execution_count: b.executionCount ?? null,
                metadata: {},
                source: b.code.split("\n").map((l) => `${l}\n`),
                outputs: [],
              }
            : {
                cell_type: "markdown",
                metadata: {},
                source: ["content" in b ? b.content : "---"],
              }
        ),
      };
      downloadJsonBlob(`${doc.id}.ipynb`, fallbackNb);
      notify("Notebook Jupyter (.ipynb) exporté (mode hors-ligne)");
    }
  }, [documentState, notify]);

  const handleExportHtml = useCallback(async () => {
    if (documentState.status !== "success") return;
    const doc = documentState.data;
    try {
      const htmlStr = await engineClient.exportStandaloneHtml(doc, reportMode);
      downloadTextBlob(`${doc.id}.html`, htmlStr, "text/html;charset=utf-8");
      notify("Page Web HTML5 autonome exportée !");
    } catch {
      const fallbackHtml = `<!doctype html><html lang="fr"><head><meta charset="utf-8"/><title>${doc.title}</title></head><body><h1>${doc.title}</h1><p>${doc.subtitle}</p></body></html>`;
      downloadTextBlob(`${doc.id}.html`, fallbackHtml, "text/html;charset=utf-8");
      notify("Page HTML autonome exportée (mode hors-ligne)");
    }
  }, [documentState, notify, reportMode]);

  const handleExportPdf = useCallback(() => {
    window.print();
  }, []);

  const handleImportFile = useCallback(
    async (file: File) => {
      try {
        const raw = await file.text();
        if (file.name.endsWith(".ipynb")) {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          const converted = await engineClient.importIpynb(
            parsed,
            file.name.replace(/\.ipynb$/, "")
          );
          setDocumentState({ status: "success", data: converted });
          notify(`Notebook Jupyter « ${file.name} » converti en document Kinetik !`);
          return;
        }
        if (file.name.endsWith(".kntk") || file.name.endsWith(".json")) {
          const parsed = JSON.parse(raw) as KinetikDocument;
          setDocumentState({ status: "success", data: parsed });
          notify(`Document « ${parsed.title} » ouvert`);
          return;
        }
        const lines = raw.split("\n").filter((l) => l.trim().length > 0);
        const blocks: KinetikBlock[] = lines.map((line, idx) =>
          line.startsWith("# ")
            ? { id: `md-${idx}`, type: "heading", level: 1, content: line.slice(2) }
            : line.startsWith("## ")
              ? {
                  id: `md-${idx}`,
                  type: "heading",
                  level: 2,
                  content: line.slice(3),
                }
              : { id: `md-${idx}`, type: "paragraph", content: line }
        );
        setDocumentState({
          status: "success",
          data: {
            ...createEmptyDocument("obsidian-oled"),
            title: file.name.replace(/\.md$/, ""),
            blocks,
          },
        });
        notify(`Fichier Markdown « ${file.name} » importé`);
      } catch (err) {
        notify(
          err instanceof Error
            ? `Import impossible : ${err.message}`
            : "Fichier invalide"
        );
      }
    },
    [notify]
  );

  /* Actions de blocs + Ghost Text IA (Phase 4) */
  const requestGhostSuggestion = useCallback(
    (blockId: string, prefix: string, blockType: string) => {
      if (prefix.trim().length < 2) {
        setGhostSuggestions((prev) => ({ ...prev, [blockId]: "" }));
        return;
      }
      void engineClient
        .fetchGhostText(prefix, blockType)
        .then((sug) => {
          setGhostSuggestions((prev) => ({ ...prev, [blockId]: sug }));
        })
        .catch(() => {
          // Fallback Ghost Text local instantané hors-ligne
          let localSug = "";
          if (blockType === "python" && prefix.endsWith("kinetik_plot(")) {
            localSug = "[1, 2, 3], [10, 20, 30], title='Courbe', color='#38BDF8')";
          } else if (prefix.endsWith("{{")) {
            const firstVar = Object.keys(variables)[0] ?? "moyenne";
            localSug = `${firstVar}}}}}`;
          }
          setGhostSuggestions((prev) => ({ ...prev, [blockId]: localSug }));
        });
    },
    [variables]
  );

  const addBlock = useCallback(
    (kind: KinetikBlockType, headingLevel: 1 | 2 | 3 = 2) => {
      const block = createBlockByType(kind, headingLevel);
      mutateDocument((doc) => ({ ...doc, blocks: [...doc.blocks, block] }));
    },
    [mutateDocument]
  );

  const updateBlock = useCallback(
    (blockId: string, updater: (prev: KinetikBlock) => KinetikBlock) => {
      mutateDocument((doc) => ({
        ...doc,
        blocks: doc.blocks.map((b) => {
          if (b.id !== blockId) return b;
          const next = updater(b);
          if (next.type === "paragraph") {
            requestGhostSuggestion(blockId, next.content, "paragraph");
          } else if (next.type === "python") {
            requestGhostSuggestion(blockId, next.code, "python");
          }
          return next;
        }),
      }));
    },
    [mutateDocument, requestGhostSuggestion]
  );

  const replaceBlockWithSlash = useCallback(
    (blockId: string, item: SlashMenuItem) => {
      const replacement = createBlockByType(
        item.blockType,
        item.headingLevel ?? 2
      );
      mutateDocument((doc) => ({
        ...doc,
        blocks: doc.blocks.map((b) =>
          b.id === blockId ? { ...replacement, id: blockId } : b
        ),
      }));
    },
    [mutateDocument]
  );

  const moveBlock = useCallback(
    (blockId: string, direction: -1 | 1) => {
      mutateDocument((doc) => {
        const idx = doc.blocks.findIndex((b) => b.id === blockId);
        const targetIdx = idx + direction;
        if (idx < 0 || targetIdx < 0 || targetIdx >= doc.blocks.length) {
          return doc;
        }
        const copy = [...doc.blocks];
        const current = copy[idx]!;
        copy[idx] = copy[targetIdx]!;
        copy[targetIdx] = current;
        return { ...doc, blocks: copy };
      });
    },
    [mutateDocument]
  );

  const duplicateBlock = useCallback(
    (blockId: string) => {
      mutateDocument((doc) => {
        const idx = doc.blocks.findIndex((b) => b.id === blockId);
        if (idx < 0) return doc;
        const orig = doc.blocks[idx]!;
        const cloned: KinetikBlock = {
          ...orig,
          id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        };
        const copy = [...doc.blocks];
        copy.splice(idx + 1, 0, cloned);
        return { ...doc, blocks: copy };
      });
    },
    [mutateDocument]
  );

  const deleteBlock = useCallback(
    (blockId: string) => {
      mutateDocument((doc) => ({
        ...doc,
        blocks: doc.blocks.filter((b) => b.id !== blockId),
      }));
    },
    [mutateDocument]
  );

  /* Exécution Python Phase 2 */
  const runPythonBlock = useCallback(async (blockId: string, code: string) => {
    setExecutingBlockId(blockId);
    try {
      const result = await engineClient.executePython(code);
      setVariables(result.variables);
      setEngineState((prev) =>
        prev.status === "success"
          ? {
              status: "success",
              data: {
                ...prev.data,
                activeVariablesCount: Object.keys(result.variables).length,
              },
            }
          : prev
      );

      setDocumentState((prev) => {
        if (prev.status !== "success") return prev;
        const nextBlocks = prev.data.blocks.map((blk): KinetikBlock => {
          if (blk.id !== blockId || blk.type !== "python") return blk;
          return {
            ...blk,
            executionCount: result.executionCount,
            lastStdout: result.stdout,
            lastResult: result.resultRepr,
            lastError: result.error,
            missingModule: result.missingModule,
            lastFigures: result.figures,
            lastTable: result.table,
            lastDurationMs: result.durationMs,
          };
        });
        const nextDoc = { ...prev.data, blocks: nextBlocks };
        void engineClient.syncLanDocument(nextDoc).catch(() => undefined);
        return { status: "success", data: nextDoc };
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Impossible d'exécuter la cellule Python.";
      setDocumentState((prev) => {
        if (prev.status !== "success") return prev;
        const nextBlocks = prev.data.blocks.map((blk): KinetikBlock => {
          if (blk.id !== blockId || blk.type !== "python") return blk;
          return { ...blk, lastError: msg };
        });
        return { status: "success", data: { ...prev.data, blocks: nextBlocks } };
      });
      setEngineState({
        status: "error",
        title: "Sidecar Python hors-ligne",
        message: msg,
        actionLabel: "Réessayer",
      });
    } finally {
      setExecutingBlockId(null);
    }
  }, []);

  const runAllPythonBlocks = useCallback(async () => {
    if (documentState.status !== "success") return;
    for (const blk of documentState.data.blocks) {
      if (blk.type === "python") {
        await runPythonBlock(blk.id, blk.code);
      }
    }
  }, [documentState, runPythonBlock]);

  const handleInstallMissingPackage = useCallback(
    async (pkg: string) => {
      setInstallingPackage(pkg);
      try {
        const res = await engineClient.installPackage(pkg);
        notify(
          res.ok
            ? `Package '${pkg}' installé ! Relancez la cellule.`
            : `Échec installation '${pkg}' : ${res.output.slice(0, 110)}`
        );
      } catch (err) {
        notify(err instanceof Error ? err.message : "Erreur d'installation");
      } finally {
        setInstallingPackage(null);
      }
    },
    [notify]
  );

  const resetKernel = useCallback(async () => {
    try {
      await engineClient.resetKernel();
      setVariables({});
      notify("Mémoire du kernel Python réinitialisée");
    } catch {
      void refreshEngineAndLan();
    }
  }, [notify, refreshEngineAndLan]);

  /* Actions IA Phase 4 */
  const handleAiTransform = useCallback(
    async (action: AiTransformAction, text: string): Promise<string> => {
      try {
        const res = await engineClient.transformSelection(action, text);
        return res.result;
      } catch {
        // Fallback client hors-ligne
        if (action === "to_bullets") {
          return text
            .split(/[.\n]+/)
            .filter((s) => s.trim())
            .map((s) => `• ${s.trim()}`)
            .join("\n");
        }
        return text.trim();
      }
    },
    []
  );

  const handleUpdateAiConfig = useCallback(
    async (patch: {
      provider?: AiProviderId;
      model?: string;
      apiKey?: string;
      mentorMode?: boolean;
      lanShareEnabled?: boolean;
    }) => {
      try {
        const next = await engineClient.updateAiConfig(patch);
        setAiConfig(next);
        notify("Configuration IA mise à jour");
      } catch {
        setAiConfig((prev) => ({
          ...prev,
          provider: patch.provider ?? prev.provider,
          model: patch.model ?? prev.model,
          mentorMode: patch.mentorMode ?? prev.mentorMode,
          lanShareEnabled: patch.lanShareEnabled ?? prev.lanShareEnabled,
        }));
      }
    },
    [notify]
  );

  const handleSendAiMessage = useCallback(
    async (prompt: string, createBlocks: boolean) => {
      const userMsg: AiChatMessage = {
        id: `ai-u-${Date.now()}`,
        role: "user",
        content: prompt,
        createdAtIso: new Date().toISOString(),
      };
      setAiMessages((prev) => [...prev, userMsg]);
      setAiSending(true);
      try {
        const activeDoc =
          documentState.status === "success" ? documentState.data : null;
        const res = await engineClient.chatWithAi(prompt, activeDoc, createBlocks);
        const botMsg: AiChatMessage = {
          id: `ai-b-${Date.now()}`,
          role: "assistant",
          content: res.reply,
          providerUsed: res.providerUsed,
          citations: res.citations,
          generatedBlocks: res.generatedBlocks,
          createdAtIso: new Date().toISOString(),
        };
        setAiMessages((prev) => [...prev, botMsg]);
      } catch (err) {
        const botMsg: AiChatMessage = {
          id: `ai-err-${Date.now()}`,
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Démarrez le sidecar Python (`npm run dev:engine`) pour activer le routeur IA & RAG.",
          createdAtIso: new Date().toISOString(),
        };
        setAiMessages((prev) => [...prev, botMsg]);
      } finally {
        setAiSending(false);
      }
    },
    [documentState]
  );

  const handleInsertGeneratedBlocks = useCallback(
    (newBlocks: readonly KinetikBlock[]) => {
      mutateDocument((doc) => ({
        ...doc,
        blocks: [
          ...doc.blocks,
          ...newBlocks.map((b, i) => ({
            ...b,
            id: `blk-gen-${Date.now()}-${i}`,
          })),
        ],
      }));
      notify(`${newBlocks.length} bloc(s) généré(s) par l'IA inséré(s) !`);
    },
    [mutateDocument, notify]
  );

  /* Actions Duo LAN Phase 3 */
  const handleFocusBlock = useCallback((blockId: string) => {
    setFocusedBlockId(blockId);
    void engineClient
      .updateLanPresence(blockId, "Gauthier")
      .then((lan) => setLanState({ status: "success", data: lan }))
      .catch(() => undefined);
  }, []);

  const handleAddComment = useCallback(
    (blockId: string, text: string) => {
      mutateDocument((doc) => {
        const nextComments = [
          ...(doc.comments ?? []),
          {
            id: `cmt-${Date.now()}`,
            blockId,
            author: "Gauthier",
            authorColor: "#38BDF8",
            text,
            createdAtIso: new Date().toISOString(),
          },
        ];
        const updated = { ...doc, comments: nextComments };
        void engineClient
          .syncLanDocument(updated)
          .then((res) => setLanState({ status: "success", data: res.lan }))
          .catch(() => undefined);
        return updated;
      });
    },
    [mutateDocument]
  );

  const handleSimulateAubin = useCallback(async () => {
    const firstBlockId =
      documentState.status === "success"
        ? (documentState.data.blocks[2]?.id ?? documentState.data.blocks[0]?.id)
        : null;
    try {
      const lan = await engineClient.simulateAubinDuo(firstBlockId);
      setLanState({ status: "success", data: lan });
      setInspectorTab("lan");
      notify("Aubin a rejoint la session Duo LAN !");
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : "Démarrez le sidecar Python pour activer le Duo LAN"
      );
    }
  }, [documentState, notify]);

  const handleFollowPeer = useCallback(
    (peerId: string | null, blockId?: string | null) => {
      setFollowingPeerId(peerId);
      if (peerId && blockId) {
        const el = document.getElementById(`kinetik-block-${blockId}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    },
    []
  );

  const handleUploadLanFile = useCallback(
    async (file: File) => {
      try {
        const b64 = await fileToBase64(file);
        const res = await engineClient.uploadLanFile(file.name, b64, "Gauthier");
        setLanState({ status: "success", data: res.lan });
        notify(`Fichier « ${file.name} » envoyé via AirDrop LAN`);
      } catch (err) {
        notify(err instanceof Error ? err.message : "Échec de l'envoi LAN");
      }
    },
    [notify]
  );

  /* Exécution d'un Plugin Phase 5 */
  const handleRunPlugin = useCallback(
    (plugin: KinetikPluginManifest) => {
      handleInsertGeneratedBlocks(plugin.insertBlocks);
      notify(`Plugin « ${plugin.name} » exécuté !`);
    },
    [handleInsertGeneratedBlocks, notify]
  );

  /* Palette Ctrl+K Complète V1.0 (Phases 0 → 5 + Plugins actifs) */
  const commands: readonly ExecutableCommand[] = useMemo(() => {
    const themeCommands: ExecutableCommand[] = [
      ...KINETIK_THEMES,
      ...customThemes,
    ].map((theme) => ({
      id: `cmd-theme-${theme.id}-${theme.name}`,
      label: `Activer le thème ${theme.name}`,
      description: theme.tagline,
      category: "Thèmes & Design",
      keywords: ["theme", "couleur", "design", theme.id, theme.name],
      action: () => setActiveThemeId(theme.id),
    }));

    const pluginCommands: ExecutableCommand[] = plugins
      .filter((p) => p.enabled)
      .map((plg) => ({
        id: `cmd-plg-${plg.id}`,
        label: plg.commandLabel,
        description: plg.description,
        category: "Document",
        keywords: ["plugin", "extension", plg.name.toLowerCase()],
        action: () => handleRunPlugin(plg),
      }));

    return [
      {
        id: "cmd-replay-hi-gauthier",
        label: "Rejouer l'animation « Hi Gauthier. »",
        description: "Affiche l'écran d'accueil cinétique plein écran",
        category: "Thèmes & Design",
        keywords: ["hi", "gauthier", "intro", "splash", "animation"],
        action: () => setShowGreetingSplash(true),
      },
      {
        id: "cmd-open-slides",
        label: "Lancer le Mode Présentation (Slides 16:9)",
        description: "Transforme chaque section H1/H2 en diapositive plein écran",
        category: "Document",
        shortcut: "Ctrl+Shift+P",
        keywords: ["slides", "presentation", "diaporama", "plein ecran"],
        action: () => setSlidesOpen(true),
      },
      {
        id: "cmd-open-studio",
        label: "Ouvrir le Studio Thèmes, Custom CSS, Raccourcis & Plugins",
        description: "Personnalisez l'apparence WCAG AA, les touches et vos extensions",
        category: "Thèmes & Design",
        keywords: ["studio", "css", "raccourcis", "plugins", "personnaliser"],
        action: () => setStudioOpen(true),
      },
      {
        id: "cmd-open-ai-bar",
        label: "Ouvrir la barre d'actions IA sur le bloc actif",
        description: "Reformuler, résumer, passer en LaTeX, documenter ou tester Python",
        category: "Intelligence Artificielle",
        shortcut: "Ctrl+J",
        keywords: ["ia", "ai", "reformuler", "docstring", "tests"],
        action: () => {
          if (documentState.status === "success") {
            setAiModalBlockId(
              focusedBlockId ?? documentState.data.blocks[0]?.id ?? null
            );
          }
        },
      },
      {
        id: "cmd-open-ai-chat",
        label: "Ouvrir le Chat IA & RAG Local",
        description: "Discuter avec Ollama / Cloud en citant vos fichiers locaux",
        category: "Intelligence Artificielle",
        keywords: ["ia", "chat", "ollama", "rag", "gemini", "claude"],
        action: () => {
          setFocusMode(false);
          setInspectorTab("ai");
        },
      },
      {
        id: "cmd-run-all-python",
        label: "Exécuter toutes les cellules Python",
        description: "Évalue le document, trace les courbes SVG et actualise {{variables}}",
        category: "Python & Jupyter",
        shortcut: "Shift+Enter",
        keywords: ["python", "run", "jupyter", "executer", "kernel"],
        action: () => {
          void runAllPythonBlocks();
        },
      },
      {
        id: "cmd-save-disk",
        label: "Sauvegarder dans le dossier local (.kntk)",
        description: "Écrit le fichier .kntk sur disque et synchronise la session LAN",
        category: "Document",
        shortcut: "Ctrl+S",
        keywords: ["save", "sauver", "disque", "kntk"],
        action: () => {
          void handleSaveToDisk();
        },
      },
      {
        id: "cmd-export-html",
        label: "Exporter en page Web HTML5 autonome",
        description: "Génère un fichier .html partageable avec variables et graphiques",
        category: "Document",
        keywords: ["html", "web", "export"],
        action: () => {
          void handleExportHtml();
        },
      },
      {
        id: "cmd-export-pdf",
        label: "Exporter / Imprimer en PDF éditorial",
        description: "Mise en page A4 épurée prête pour l'impression ou l'archivage",
        category: "Document",
        keywords: ["pdf", "print", "imprimer", "export"],
        action: handleExportPdf,
      },
      {
        id: "cmd-export-ipynb",
        label: "Exporter en Notebook Jupyter (.ipynb)",
        description: "Génère un fichier .ipynb compatible JupyterLab / VS Code",
        category: "Python & Jupyter",
        keywords: ["ipynb", "jupyter", "export", "notebook"],
        action: () => {
          void handleExportIpynb();
        },
      },
      {
        id: "cmd-lan-aubin",
        label: "Connecter Aubin en Mode Duo LAN",
        description: "Active le panneau Réseau Local et la présence temps réel d'Aubin",
        category: "Réseau Local (LAN)",
        keywords: ["lan", "aubin", "duo", "reseau", "collab"],
        action: () => {
          void handleSimulateAubin();
        },
      },
      ...pluginCommands,
      ...themeCommands,
    ];
  }, [
    customThemes,
    documentState,
    focusedBlockId,
    handleExportHtml,
    handleExportIpynb,
    handleExportPdf,
    handleRunPlugin,
    handleSaveToDisk,
    handleSimulateAubin,
    plugins,
    runAllPythonBlocks,
  ]);

  const activeCollaborators =
    lanState.status === "success" ? lanState.data.collaborators : [];
  const selfPeerId =
    lanState.status === "success" ? lanState.data.peerId : undefined;

  const aiTargetBlock =
    documentState.status === "success" && aiModalBlockId
      ? documentState.data.blocks.find((b) => b.id === aiModalBlockId) ?? null
      : null;

  const aiTargetText = aiTargetBlock
    ? aiTargetBlock.type === "python"
      ? aiTargetBlock.code
      : "content" in aiTargetBlock
        ? aiTargetBlock.content
        : aiTargetBlock.type === "latex"
          ? aiTargetBlock.expression
          : ""
    : "";

  return (
    <div className="flex min-h-screen flex-col bg-surface text-text-primary">
      {/* Écran d'accueil cinétique géant : "Hi Gauthier." */}
      <HiGauthierSplash
        isOpen={showGreetingSplash}
        onDismiss={() => setShowGreetingSplash(false)}
      />

      <TopBar
        activeTheme={activeTheme}
        profile={profile}
        onSelectProfile={handleSelectProfile}
        focusMode={focusMode}
        onToggleFocusMode={() => setFocusMode((prev) => !prev)}
        reportMode={reportMode}
        onToggleReportMode={() => setReportMode((prev) => !prev)}
        onRunAllPython={() => {
          void runAllPythonBlocks();
        }}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onOpenAiModal={() => {
          if (documentState.status === "success") {
            setAiModalBlockId(
              focusedBlockId ?? documentState.data.blocks[0]?.id ?? null
            );
          }
        }}
        onOpenStudio={() => setStudioOpen(true)}
        onReplayGreeting={() => setShowGreetingSplash(true)}
        onOpenLanTab={() => {
          setFocusMode(false);
          setInspectorTab("lan");
        }}
        lanCollaboratorCount={Math.max(1, activeCollaborators.length)}
        engineState={engineState}
        onRetryEngine={() => {
          void refreshEngineAndLan();
        }}
      />

      <div className="flex flex-1">
        {!focusMode && documentState.status === "success" && (
          <FloatingToc
            blocks={documentState.data.blocks}
            activeDocId={documentState.data.id}
            workspaceDocs={workspaceDocs}
            onSelectWorkspaceDoc={(docId) => {
              void handleSelectWorkspaceDoc(docId);
            }}
            onNewDocument={() =>
              setDocumentState({
                status: "success",
                data: createEmptyDocument("obsidian-oled"),
              })
            }
            onSaveToDisk={() => {
              void handleSaveToDisk();
            }}
            onExportKntk={handleExportKntk}
            onExportIpynb={() => {
              void handleExportIpynb();
            }}
            onExportHtml={() => {
              void handleExportHtml();
            }}
            onExportPdf={handleExportPdf}
            onOpenSlides={() => setSlidesOpen(true)}
            onImportFile={(file) => {
              void handleImportFile(file);
            }}
          />
        )}

        <BlockCanvas
          documentState={documentState}
          variables={variables}
          collaborators={activeCollaborators}
          selfPeerId={selfPeerId}
          executingBlockId={executingBlockId}
          installingPackage={installingPackage}
          focusMode={focusMode}
          reportMode={reportMode}
          ghostSuggestions={ghostSuggestions}
          onFocusBlock={handleFocusBlock}
          onUpdateTitle={(title) =>
            mutateDocument((doc) => ({ ...doc, title }))
          }
          onUpdateBlock={updateBlock}
          onReplaceBlockWithSlash={replaceBlockWithSlash}
          onMoveBlock={moveBlock}
          onDuplicateBlock={duplicateBlock}
          onDeleteBlock={deleteBlock}
          onAddBlock={addBlock}
          onRunPythonBlock={(blockId, code) => {
            void runPythonBlock(blockId, code);
          }}
          onInstallMissingPackage={(pkg) => {
            void handleInstallMissingPackage(pkg);
          }}
          onOpenAiForBlock={(blockId) => setAiModalBlockId(blockId)}
          onRequestAiDebugFix={(code, err) =>
            engineClient.debugPythonError(code, err)
          }
          onApplyAiFixedCode={(blockId, fixedCode) => {
            updateBlock(blockId, (b) =>
              b.type === "python" ? { ...b, code: fixedCode } : b
            );
            void runPythonBlock(blockId, fixedCode);
          }}
          onAddComment={handleAddComment}
          onLoadWelcomeSample={() =>
            setDocumentState({ status: "success", data: SAMPLE_WELCOME_DOCUMENT })
          }
          onClearDocument={() =>
            setDocumentState({
              status: "success",
              data: createEmptyDocument("obsidian-oled"),
            })
          }
        />

        {!focusMode && (
          <InspectorSidebar
            activeTab={inspectorTab}
            onChangeTab={setInspectorTab}
            activeThemeId={activeThemeId}
            onSelectTheme={(id: ThemeId) => setActiveThemeId(id)}
            onOpenStudio={() => setStudioOpen(true)}
            engineState={engineState}
            variables={variables}
            onRetryEngine={() => {
              void refreshEngineAndLan();
            }}
            onResetKernel={() => {
              void resetKernel();
            }}
            lanState={lanState}
            followingPeerId={followingPeerId}
            onFollowPeer={handleFollowPeer}
            onRefreshLan={() => {
              void refreshEngineAndLan();
            }}
            onRegeneratePin={() => {
              void engineClient
                .regenerateLanPin()
                .then(() => refreshEngineAndLan())
                .catch(() => undefined);
            }}
            onSimulateAubin={() => {
              void handleSimulateAubin();
            }}
            onPairWithPin={(pin, name) => {
              void engineClient.pairLanWithPin(pin, name).then((res) => {
                if (res.ok) {
                  notify(`${name} appairé avec succès sur le LAN !`);
                  void refreshEngineAndLan();
                } else {
                  notify(res.error ?? "Code PIN invalide");
                }
              });
            }}
            onSendChat={(text) => {
              void engineClient
                .sendLanChat(text, "Gauthier")
                .then((lan) => setLanState({ status: "success", data: lan }))
                .catch(() => undefined);
            }}
            onUploadSharedFile={(file) => {
              void handleUploadLanFile(file);
            }}
            getDownloadUrl={(fid) => engineClient.getLanFileDownloadUrl(fid)}
            aiConfig={aiConfig}
            aiMessages={aiMessages}
            aiSending={aiSending}
            onUpdateAiConfig={(patch) => {
              void handleUpdateAiConfig(patch);
            }}
            onSendAiMessage={(prompt, createBlocks) => {
              void handleSendAiMessage(prompt, createBlocks);
            }}
            onInsertAiBlocks={handleInsertGeneratedBlocks}
          />
        )}
      </div>

      {/* Barre d'actions IA Ctrl+J (Phase 4) */}
      <AiActionModal
        isOpen={aiModalBlockId !== null}
        onClose={() => setAiModalBlockId(null)}
        initialText={aiTargetText}
        isPythonBlock={aiTargetBlock?.type === "python"}
        onTransform={handleAiTransform}
        onApplyToBlock={(newText) => {
          if (!aiModalBlockId) return;
          updateBlock(aiModalBlockId, (b) => {
            if (b.type === "python") return { ...b, code: newText };
            if (b.type === "latex") return { ...b, expression: newText };
            if ("content" in b) return { ...b, content: newText };
            return b;
          });
          notify("Transformation IA appliquée au bloc !");
        }}
      />

      {/* Studio Thèmes, Custom CSS, Raccourcis & Plugins (Phase 5) */}
      <CustomizationStudioModal
        isOpen={studioOpen}
        onClose={() => setStudioOpen(false)}
        activeTheme={activeTheme}
        onSaveCustomTheme={(custom) => {
          const customId = `custom-${Date.now()}` as ThemeId;
          const saved = { ...custom, id: customId };
          setCustomThemes((prev) => [...prev, saved]);
          setActiveThemeId(customId);
          notify(`Thème « ${saved.name} » activé !`);
        }}
        customCss={customCss}
        onChangeCustomCss={setCustomCss}
        shortcuts={shortcuts}
        onApplyKeymapPreset={(preset: KeymapPresetId) => {
          setShortcuts(KEYMAP_PRESETS[preset]);
          notify(`Preset clavier « ${preset.toUpperCase()} » activé`);
        }}
        onUpdateShortcut={(id, combo) =>
          setShortcuts((prev) =>
            prev.map((s) => (s.id === id ? { ...s, combo } : s))
          )
        }
        plugins={plugins}
        onTogglePlugin={(pid) =>
          setPlugins((prev) =>
            prev.map((p) => (p.id === pid ? { ...p, enabled: !p.enabled } : p))
          )
        }
        onRunPlugin={handleRunPlugin}
        onRegisterPlugin={(newPlg) => {
          setPlugins((prev) => [...prev, newPlg]);
          notify(`Plugin « ${newPlg.name} » enregistré dans Ctrl+K !`);
        }}
      />

      {/* Mode Présentation Diaporama Slides 16:9 (Phase 5) */}
      {documentState.status === "success" && (
        <PresentationSlidesModal
          isOpen={slidesOpen}
          onClose={() => setSlidesOpen(false)}
          document={documentState.data}
          variables={variables}
        />
      )}

      {/* Toast discret */}
      {toastNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-40 rounded-xl border border-accent/50 bg-panel px-4 py-2.5 text-xs font-medium text-text-primary shadow-2xl"
        >
          ⚡ {toastNotice}
        </div>
      )}

      <CommandPalette
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={commands}
      />
    </div>
  );
}
