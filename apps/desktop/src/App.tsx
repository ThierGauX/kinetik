import { useCallback, useEffect, useState } from "react";
import {
  createEmptyDocument,
  SAMPLE_WELCOME_DOCUMENT,
  type AsyncState,
  type BlockConversion,
  type EngineHealthStatus,
  type KinetikBlock,
  type KinetikDocument,
  type VariableSummary,
  type WorkspaceDocumentMeta,
} from "@kinetik/shared";
import { DocumentHub } from "./components/DocumentHub";
import { DocumentSheet } from "./components/DocumentSheet";
import { HiGauthierSplash } from "./components/HiGauthierSplash";
import {
  TopBar,
  type ExportFormat,
  type SaveStatus,
} from "./components/TopBar";
import {
  downloadTextFile,
  serializeDocumentToMarkdown,
  slugifyFilename,
} from "./services/documentExport";
import { engineClient } from "./services/engineClient";

function makeBlockId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function App() {
  /* Écran d'accueil architectural "Hi Gauthier." au lancement -> révèle directement le Hub Documents & Templates */
  const [showGreetingSplash, setShowGreetingSplash] = useState(true);
  const [showDocumentHub, setShowDocumentHub] = useState(true);
  const [readMode, setReadMode] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [workspaceDocsState, setWorkspaceDocsState] = useState<
    AsyncState<readonly WorkspaceDocumentMeta[]>
  >({ status: "idle" });

  const [documentState, setDocumentState] = useState<AsyncState<KinetikDocument>>({
    status: "success",
    data: SAMPLE_WELCOME_DOCUMENT,
  });

  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [executingBlockId, setExecutingBlockId] = useState<string | null>(null);
  const [variables, setVariables] = useState<Record<string, VariableSummary>>({});

  const [engineState, setEngineState] = useState<AsyncState<EngineHealthStatus>>({
    status: "loading",
  });

  /* Vérification discrète du kernel Python local */
  const refreshEngine = useCallback(async () => {
    setEngineState({ status: "loading" });
    try {
      const [health, vars] = await Promise.all([
        engineClient.checkHealth(),
        engineClient.fetchVariables(),
      ]);
      setEngineState({ status: "success", data: health });
      setVariables(vars);
    } catch (err) {
      setEngineState({
        status: "error",
        title: "Kernel Python hors-ligne",
        message:
          err instanceof Error
            ? err.message
            : "Lancez npm run dev:engine pour activer l'exécution Python.",
      });
    }
  }, []);

  const refreshWorkspaceDocs = useCallback(async () => {
    setWorkspaceDocsState({ status: "loading" });
    try {
      const docs = await engineClient.listWorkspaceDocs();
      setWorkspaceDocsState({ status: "success", data: docs });
    } catch (err) {
      setWorkspaceDocsState({
        status: "error",
        title: "Documents indisponibles",
        message:
          err instanceof Error
            ? err.message
            : "Impossible de lister les documents.",
      });
    }
  }, []);

  useEffect(() => {
    void refreshEngine();
    void refreshWorkspaceDocs();
  }, [refreshEngine, refreshWorkspaceDocs]);

  const saveDocumentNow = useCallback(async (doc: KinetikDocument) => {
    setSaveStatus("saving");
    try {
      await engineClient.saveWorkspaceDoc(doc);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("local");
    }
  }, []);

  // Auto-save discret après 1.2s d'inactivité quand un document est ouvert
  const currentDoc =
    documentState.status === "success" ? documentState.data : null;
  const currentRevision = currentDoc?.revision ?? 0;

  useEffect(() => {
    if (showDocumentHub || !currentDoc || currentRevision === 0) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      void saveDocumentNow(currentDoc);
    }, 1200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentRevision, showDocumentHub, saveDocumentNow]);

  // Raccourci Cmd/Ctrl+S pour enregistrer immédiatement
  useEffect(() => {
    const handleSaveShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (currentDoc && !showDocumentHub) {
          void saveDocumentNow(currentDoc);
        }
      }
    };
    window.addEventListener("keydown", handleSaveShortcut);
    return () => window.removeEventListener("keydown", handleSaveShortcut);
  }, [currentDoc, showDocumentHub, saveDocumentNow]);

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      if (documentState.status !== "success") return;
      const doc = documentState.data;
      const baseName = slugifyFilename(doc.title);

      if (format === "pdf") {
        window.print();
        return;
      }
      if (format === "markdown") {
        const md = serializeDocumentToMarkdown(doc);
        downloadTextFile(`${baseName}.md`, md, "text/markdown;charset=utf-8");
        return;
      }
      if (format === "html") {
        try {
          const html = await engineClient.exportStandaloneHtml(doc, false);
          downloadTextFile(`${baseName}.html`, html, "text/html;charset=utf-8");
        } catch {
          const md = serializeDocumentToMarkdown(doc);
          const fallbackHtml = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${doc.title || "Kinetik"}</title></head><body><pre>${md.replace(/</g, "&lt;")}</pre></body></html>`;
          downloadTextFile(
            `${baseName}.html`,
            fallbackHtml,
            "text/html;charset=utf-8"
          );
        }
        return;
      }
      if (format === "ipynb") {
        try {
          const nb = await engineClient.exportIpynb(doc);
          downloadTextFile(
            `${baseName}.ipynb`,
            JSON.stringify(nb, null, 2),
            "application/x-ipynb+json;charset=utf-8"
          );
        } catch {
          // Sidecar requis pour l'export .ipynb complet
        }
      }
    },
    [documentState]
  );

  const handleImportIpynb = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const notebook = JSON.parse(text) as Record<string, unknown>;
      const titleHint = file.name.replace(/\.ipynb$/i, "");
      const imported = await engineClient.importIpynb(notebook, titleHint);
      setDocumentState({ status: "success", data: imported });
      setReadMode(false);
      setActiveBlockId(imported.blocks[0]?.id ?? null);
      setShowDocumentHub(false);
    } catch {
      // Ignore si fichier invalide ou sidecar indisponible
    }
  }, []);

  const handleOpenWorkspaceDoc = useCallback(async (docId: string) => {
    try {
      const loaded = await engineClient.loadWorkspaceDoc(docId);
      setDocumentState({ status: "success", data: loaded });
      setReadMode(false);
      setActiveBlockId(loaded.blocks[0]?.id ?? null);
      setShowDocumentHub(false);
    } catch {
      setShowDocumentHub(false);
    }
  }, []);

  const mutateDocument = useCallback(
    (mutator: (doc: KinetikDocument) => KinetikDocument) => {
      setDocumentState((prev) => {
        if (prev.status !== "success") return prev;
        const next = mutator(prev.data);
        return {
          status: "success",
          data: {
            ...next,
            revision: next.revision + 1,
            updatedAtIso: new Date().toISOString(),
          },
        };
      });
    },
    []
  );

  /* Édition fluide du texte et conversion naturelle (#, ##, ###, -, 1., [], >, ---, /py) */
  const handleChangeTextBlock = useCallback(
    (blockId: string, nextContent: string, convertTo?: BlockConversion) => {
      let postFocusId: string | null = null;
      mutateDocument((doc) => {
        if (convertTo?.type === "divider") {
          const idx = doc.blocks.findIndex((b) => b.id === blockId);
          if (idx < 0) return doc;
          const nextParaId = makeBlockId("blk-p");
          postFocusId = nextParaId;
          const copy = [...doc.blocks];
          copy.splice(
            idx,
            1,
            { id: blockId, type: "divider" },
            { id: nextParaId, type: "paragraph", content: "" }
          );
          return { ...doc, blocks: copy };
        }

        return {
          ...doc,
          blocks: doc.blocks.map((blk): KinetikBlock => {
            if (blk.id !== blockId) return blk;
            if (convertTo) {
              switch (convertTo.type) {
                case "paragraph":
                  return { id: blk.id, type: "paragraph", content: nextContent };
                case "heading":
                  return {
                    id: blk.id,
                    type: "heading",
                    level: convertTo.level,
                    content: nextContent,
                  };
                case "listitem":
                  return {
                    id: blk.id,
                    type: "listitem",
                    listKind: convertTo.listKind,
                    ...(convertTo.listKind === "todo" ? { checked: false } : {}),
                    content: nextContent,
                  };
                case "quote":
                  return { id: blk.id, type: "quote", content: nextContent };
                case "python":
                  return { id: blk.id, type: "python", code: "" };
              }
            }
            if (blk.type === "python") {
              return { ...blk, code: nextContent };
            }
            if (
              blk.type === "heading" ||
              blk.type === "listitem" ||
              blk.type === "quote"
            ) {
              return { ...blk, content: nextContent };
            }
            return { id: blk.id, type: "paragraph", content: nextContent };
          }),
        };
      });
      if (postFocusId) {
        setActiveBlockId(postFocusId);
      }
    },
    [mutateDocument]
  );

  const handleToggleTodo = useCallback(
    (blockId: string) => {
      mutateDocument((doc) => ({
        ...doc,
        blocks: doc.blocks.map((blk): KinetikBlock => {
          if (
            blk.id !== blockId ||
            blk.type !== "listitem" ||
            blk.listKind !== "todo"
          ) {
            return blk;
          }
          return { ...blk, checked: !blk.checked };
        }),
      }));
    },
    [mutateDocument]
  );

  /* Entrée au milieu d'un bloc : découpe ou sort d'une liste/citation vide */
  const handleSplitParagraph = useCallback(
    (blockId: string, beforeText: string, afterText: string) => {
      let nextFocusId = makeBlockId("blk-p");
      mutateDocument((doc) => {
        const idx = doc.blocks.findIndex((b) => b.id === blockId);
        if (idx < 0) return doc;
        const current = doc.blocks[idx]!;

        if (
          (current.type === "listitem" || current.type === "quote") &&
          beforeText.trim() === "" &&
          afterText.trim() === ""
        ) {
          nextFocusId = current.id;
          const copy = [...doc.blocks];
          copy[idx] = { id: current.id, type: "paragraph", content: "" };
          return { ...doc, blocks: copy };
        }

        const updatedCurrent: KinetikBlock =
          current.type === "heading" ||
          current.type === "listitem" ||
          current.type === "quote"
            ? { ...current, content: beforeText }
            : { id: current.id, type: "paragraph", content: beforeText };

        const inserted: KinetikBlock =
          current.type === "listitem"
            ? {
                id: nextFocusId,
                type: "listitem",
                listKind: current.listKind,
                ...(current.listKind === "todo" ? { checked: false } : {}),
                content: afterText,
              }
            : {
                id: nextFocusId,
                type: "paragraph",
                content: afterText,
              };

        const nextBlocks = [...doc.blocks];
        nextBlocks.splice(idx, 1, updatedCurrent, inserted);
        return { ...doc, blocks: nextBlocks };
      });
      setActiveBlockId(nextFocusId);
    },
    [mutateDocument]
  );

  /* Backspace en début de bloc : rétrograde d'abord le format ou fusionne avec le précédent */
  const handleMergeWithPrevious = useCallback(
    (blockId: string) => {
      let targetFocusId: string | null = null;
      mutateDocument((doc) => {
        const idx = doc.blocks.findIndex((b) => b.id === blockId);
        if (idx < 0) return doc;
        const current = doc.blocks[idx]!;
        const currentText = "content" in current ? current.content : "";

        if (
          current.type === "heading" ||
          current.type === "listitem" ||
          current.type === "quote"
        ) {
          targetFocusId = current.id;
          const copy = [...doc.blocks];
          copy[idx] = {
            id: current.id,
            type: "paragraph",
            content: current.content,
          };
          return { ...doc, blocks: copy };
        }

        if (idx === 0) {
          return doc;
        }

        const prev = doc.blocks[idx - 1]!;
        if (
          prev.type === "paragraph" ||
          prev.type === "heading" ||
          prev.type === "listitem" ||
          prev.type === "quote"
        ) {
          targetFocusId = prev.id;
          const mergedContent = prev.content + currentText;
          const copy = [...doc.blocks];
          copy.splice(idx - 1, 2, { ...prev, content: mergedContent });
          return { ...doc, blocks: copy };
        }

        if (prev.type === "divider") {
          targetFocusId = current.id;
          const copy = [...doc.blocks];
          copy.splice(idx - 1, 1);
          return { ...doc, blocks: copy };
        }

        // Si le bloc précédent est une cellule Python et que ce paragraphe est vide
        if (currentText.length === 0) {
          targetFocusId = prev.id;
          return {
            ...doc,
            blocks: doc.blocks.filter((b) => b.id !== blockId),
          };
        }
        return doc;
      });
      if (targetFocusId) {
        setActiveBlockId(targetFocusId);
      }
    },
    [mutateDocument]
  );

  const handleFocusAdjacentBlock = useCallback(
    (blockId: string, delta: -1 | 1) => {
      if (documentState.status !== "success") return;
      const blocks = documentState.data.blocks;
      const idx = blocks.findIndex((b) => b.id === blockId);
      const next = blocks[idx + delta];
      if (next) {
        setActiveBlockId(next.id);
      }
    },
    [documentState]
  );

  const handleInsertBlockAfter = useCallback(
    (
      afterBlockId: string | null,
      kind: "paragraph" | "python" | "heading" | "listitem" | "quote" | "divider"
    ) => {
      const newId = makeBlockId(`blk-${kind}`);
      const newBlock: KinetikBlock =
        kind === "python"
          ? { id: newId, type: "python", code: "" }
          : kind === "heading"
            ? { id: newId, type: "heading", level: 2, content: "" }
            : kind === "listitem"
              ? { id: newId, type: "listitem", listKind: "bullet", content: "" }
              : kind === "quote"
                ? { id: newId, type: "quote", content: "" }
                : kind === "divider"
                  ? { id: newId, type: "divider" }
                  : { id: newId, type: "paragraph", content: "" };

      mutateDocument((doc) => {
        if (!afterBlockId) {
          return { ...doc, blocks: [...doc.blocks, newBlock] };
        }
        const idx = doc.blocks.findIndex((b) => b.id === afterBlockId);
        if (idx < 0) {
          return { ...doc, blocks: [...doc.blocks, newBlock] };
        }
        const copy = [...doc.blocks];
        copy.splice(idx + 1, 0, newBlock);
        return { ...doc, blocks: copy };
      });
      setReadMode(false);
      setActiveBlockId(newId);
    },
    [mutateDocument]
  );

  const handleDeleteBlock = useCallback(
    (blockId: string) => {
      let fallbackFocus: string | null = null;
      mutateDocument((doc) => {
        const idx = doc.blocks.findIndex((b) => b.id === blockId);
        const prev = idx > 0 ? doc.blocks[idx - 1] : doc.blocks[idx + 1];
        fallbackFocus = prev?.id ?? null;
        return {
          ...doc,
          blocks: doc.blocks.filter((b) => b.id !== blockId),
        };
      });
      setActiveBlockId(fallbackFocus);
    },
    [mutateDocument]
  );

  /* Exécution Python sur le kernel local */
  const handleRunPythonBlock = useCallback(
    async (blockId: string, code: string) => {
      setExecutingBlockId(blockId);
      try {
        const res = await engineClient.executePython(code);
        setVariables(res.variables);
        setEngineState((prev) =>
          prev.status === "success"
            ? prev
            : {
                status: "success",
                data: {
                  status: "ok",
                  engine: "kinetik-python",
                  version: "1.0.0",
                  pythonVersion: "3.12+",
                  platform: "local",
                  activeVariablesCount: Object.keys(res.variables).length,
                  uptimeSeconds: 0,
                },
              }
        );

        mutateDocument((doc) => ({
          ...doc,
          blocks: doc.blocks.map((blk): KinetikBlock => {
            if (blk.id !== blockId || blk.type !== "python") return blk;
            return {
              ...blk,
              executionCount: res.executionCount,
              lastStdout: res.stdout,
              lastResult: res.resultRepr,
              lastError: res.error,
              lastFigures: res.figures,
              lastTable: res.table,
              lastDurationMs: res.durationMs,
            };
          }),
        }));
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Impossible de joindre le kernel Python.";
        mutateDocument((doc) => ({
          ...doc,
          blocks: doc.blocks.map((blk): KinetikBlock => {
            if (blk.id !== blockId || blk.type !== "python") return blk;
            return { ...blk, lastError: msg };
          }),
        }));
        setEngineState({
          status: "error",
          title: "Kernel Python hors-ligne",
          message: msg,
        });
      } finally {
        setExecutingBlockId(null);
      }
    },
    [mutateDocument]
  );

  const handleRunAllCells = useCallback(async () => {
    if (documentState.status !== "success") return;
    for (const blk of documentState.data.blocks) {
      if (blk.type === "python") {
        await handleRunPythonBlock(blk.id, blk.code);
      }
    }
  }, [documentState, handleRunPythonBlock]);

  const insertTargetId =
    activeBlockId ??
    (documentState.status === "success"
      ? (documentState.data.blocks[documentState.data.blocks.length - 1]?.id ??
        null)
      : null);

  return (
    <div className="min-h-screen bg-desk text-ink">
      <HiGauthierSplash
        isOpen={showGreetingSplash}
        onDismiss={() => {
          setShowGreetingSplash(false);
        }}
      />

      <TopBar
        readMode={readMode}
        showHub={showDocumentHub}
        saveStatus={saveStatus}
        onSetReadMode={(read) => {
          setShowDocumentHub(false);
          setReadMode(read);
          if (read) setActiveBlockId(null);
        }}
        onAddParagraph={() => {
          setShowDocumentHub(false);
          handleInsertBlockAfter(insertTargetId, "paragraph");
        }}
        onAddPythonCell={() => {
          setShowDocumentHub(false);
          handleInsertBlockAfter(insertTargetId, "python");
        }}
        onNewBlankDocument={() => {
          setShowDocumentHub(false);
          setReadMode(false);
          const empty = createEmptyDocument("editorial-paper");
          const firstParaId = makeBlockId("blk-p");
          setDocumentState({
            status: "success",
            data: {
              ...empty,
              title: "",
              subtitle: "",
              blocks: [{ id: firstParaId, type: "paragraph", content: "" }],
            },
          });
          setActiveBlockId(firstParaId);
        }}
        onOpenHub={() => {
          setShowDocumentHub(true);
          void refreshWorkspaceDocs();
        }}
        onRunAllCells={() => {
          setShowDocumentHub(false);
          void handleRunAllCells();
        }}
        onExport={(format) => {
          void handleExport(format);
        }}
        onReplayGreeting={() => setShowGreetingSplash(true)}
        engineState={engineState}
        onRetryEngine={() => {
          void refreshEngine();
        }}
      />

      {showDocumentHub ? (
        <DocumentHub
          isOpen={showDocumentHub}
          workspaceDocsState={workspaceDocsState}
          onSelectWorkspaceDoc={(docId) => {
            void handleOpenWorkspaceDoc(docId);
          }}
          onSelectTemplate={(tplDoc) => {
            setDocumentState({ status: "success", data: tplDoc });
            setReadMode(false);
            setSaveStatus("idle");
            setActiveBlockId(tplDoc.blocks[0]?.id ?? null);
            setShowDocumentHub(false);
          }}
          onImportIpynb={(file) => {
            void handleImportIpynb(file);
          }}
          onRefreshDocs={() => {
            void refreshWorkspaceDocs();
          }}
          onClose={() => setShowDocumentHub(false)}
        />
      ) : (
        <DocumentSheet
        documentState={documentState}
        engineState={engineState}
        variables={variables}
        activeBlockId={activeBlockId}
        executingBlockId={executingBlockId}
        readMode={readMode}
        onFocusBlock={setActiveBlockId}
        onUpdateTitle={(title) => mutateDocument((doc) => ({ ...doc, title }))}
        onUpdateSubtitle={(subtitle) =>
          mutateDocument((doc) => ({ ...doc, subtitle }))
        }
        onChangeTextBlock={handleChangeTextBlock}
        onToggleTodo={handleToggleTodo}
        onSplitParagraphAtCursor={handleSplitParagraph}
        onMergeWithPreviousBlock={handleMergeWithPrevious}
        onFocusAdjacentBlock={handleFocusAdjacentBlock}
        onInsertBlockAfter={handleInsertBlockAfter}
        onDeleteBlock={handleDeleteBlock}
        onRunPythonBlock={(blockId, code) => {
          void handleRunPythonBlock(blockId, code);
        }}
        onRetryEngine={() => {
          void refreshEngine();
        }}
        onLoadStarterDocument={() => {
          setDocumentState({ status: "success", data: SAMPLE_WELCOME_DOCUMENT });
        }}
      />
      )}
    </div>
  );
}
