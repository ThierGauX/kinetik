import { useCallback, useEffect, useState } from "react";
import {
  createEmptyDocument,
  SAMPLE_WELCOME_DOCUMENT,
  type AsyncState,
  type EngineHealthStatus,
  type KinetikBlock,
  type KinetikDocument,
  type VariableSummary,
} from "@kinetik/shared";
import { DocumentSheet } from "./components/DocumentSheet";
import { HiGauthierSplash } from "./components/HiGauthierSplash";
import { TopBar } from "./components/TopBar";
import { engineClient } from "./services/engineClient";

function makeBlockId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function App() {
  /* Écran d'accueil architectural "Hi Gauthier." au lancement */
  const [showGreetingSplash, setShowGreetingSplash] = useState(true);
  const [readMode, setReadMode] = useState(false);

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

  useEffect(() => {
    void refreshEngine();
  }, [refreshEngine]);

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

  /* Édition fluide du texte et conversion naturelle (#, ##, /py) */
  const handleChangeTextBlock = useCallback(
    (
      blockId: string,
      nextContent: string,
      convertTo?: { type: "heading"; level: 1 | 2 } | { type: "python" }
    ) => {
      mutateDocument((doc) => ({
        ...doc,
        blocks: doc.blocks.map((blk): KinetikBlock => {
          if (blk.id !== blockId) return blk;
          if (convertTo?.type === "heading") {
            return {
              id: blk.id,
              type: "heading",
              level: convertTo.level,
              content: nextContent,
            };
          }
          if (convertTo?.type === "python") {
            return {
              id: blk.id,
              type: "python",
              code: "",
            };
          }
          if (blk.type === "python") {
            return { ...blk, code: nextContent };
          }
          if (blk.type === "heading") {
            return { ...blk, content: nextContent };
          }
          return { id: blk.id, type: "paragraph", content: nextContent };
        }),
      }));
    },
    [mutateDocument]
  );

  /* Entrée au milieu d'un paragraphe : découpe proprement comme un vrai document */
  const handleSplitParagraph = useCallback(
    (blockId: string, beforeText: string, afterText: string) => {
      const newId = makeBlockId("blk-p");
      mutateDocument((doc) => {
        const idx = doc.blocks.findIndex((b) => b.id === blockId);
        if (idx < 0) return doc;
        const current = doc.blocks[idx]!;
        const updatedCurrent: KinetikBlock =
          current.type === "heading"
            ? { ...current, content: beforeText }
            : { id: current.id, type: "paragraph", content: beforeText };
        const inserted: KinetikBlock = {
          id: newId,
          type: "paragraph",
          content: afterText,
        };
        const nextBlocks = [...doc.blocks];
        nextBlocks.splice(idx, 1, updatedCurrent, inserted);
        return { ...doc, blocks: nextBlocks };
      });
      setActiveBlockId(newId);
    },
    [mutateDocument]
  );

  /* Backspace en début de bloc : fusionne avec le paragraphe précédent */
  const handleMergeWithPrevious = useCallback(
    (blockId: string) => {
      let targetFocusId: string | null = null;
      mutateDocument((doc) => {
        const idx = doc.blocks.findIndex((b) => b.id === blockId);
        if (idx < 0) return doc;
        const current = doc.blocks[idx]!;
        const currentText = "content" in current ? current.content : "";

        // Si un titre est en début de ligne, Backspace le transforme d'abord en paragraphe simple
        if (current.type === "heading") {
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
        if (prev.type === "paragraph" || prev.type === "heading") {
          targetFocusId = prev.id;
          const mergedContent = prev.content + currentText;
          const copy = [...doc.blocks];
          copy.splice(idx - 1, 2, { ...prev, content: mergedContent });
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
      kind: "paragraph" | "python" | "heading"
    ) => {
      const newId = makeBlockId(`blk-${kind}`);
      const newBlock: KinetikBlock =
        kind === "python"
          ? { id: newId, type: "python", code: "" }
          : kind === "heading"
            ? { id: newId, type: "heading", level: 2, content: "" }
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
        onDismiss={() => setShowGreetingSplash(false)}
      />

      <TopBar
        readMode={readMode}
        onSetReadMode={(read) => {
          setReadMode(read);
          if (read) setActiveBlockId(null);
        }}
        onAddParagraph={() => handleInsertBlockAfter(insertTargetId, "paragraph")}
        onAddPythonCell={() => handleInsertBlockAfter(insertTargetId, "python")}
        onNewBlankDocument={() => {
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
        onRunAllCells={() => {
          void handleRunAllCells();
        }}
        onReplayGreeting={() => setShowGreetingSplash(true)}
        engineState={engineState}
        onRetryEngine={() => {
          void refreshEngine();
        }}
      />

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
    </div>
  );
}
