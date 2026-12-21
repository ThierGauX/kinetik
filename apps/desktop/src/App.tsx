import { WikipediaDrawer } from "./components/WikipediaDrawer";
import { AiActionModal } from "./components/AiActionModal";
import { CaptureBox } from "./components/Cockpit";
import { written, record } from "./services/productivity";
import { Desk } from "./components/Desk";
import { controlledSource } from "./services/cellSource";
import { pictureFile } from "./components/DataBlocks";
import { expandPath, hiddenBlocks, normalizeTables } from "./services/cells";
import { createBlockByType } from "@kinetik/shared";
import { EditorTools, type Tool } from "./components/EditorTools";
import { useEditHistory, versions } from "./services/history";
import { organize, library } from "./services/library";
import { savedCaret } from "./services/useDocumentCaret";
import { computeJS } from "./services/javascript";
import { runCell, runLab } from "./services/pythonRuntime";
import { useDocumentCaret } from "./services/useDocumentCaret";
import {
  BlockPicker,
  labels,
  type BlockAction,
  type PickerTarget,
} from "./components/BlockPicker";
import { FocusSession } from "./components/FocusSession";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import {
  createEmptyDocument,
  SAMPLE_WELCOME_DOCUMENT,
  type AsyncState,
  type BlockConversion,
  type KinetikBlock,
  type KinetikDocument,
  type VariableSummary,
  type WorkspaceDocumentMeta,
} from "@kinetik/shared";
import { DocumentHub, readTemplates } from "./components/DocumentHub";
import { DocumentSheet } from "./components/DocumentSheet";
import { workspaceStorage as storage } from "./services/workspaceStorage";
import { typingFeedback } from "./services/typing";
import { preference, remember, reducedMotion } from "./services/preferences";
import { HiGauthierSplash } from "./components/HiGauthierSplash";
import { FloatingToc } from "./components/FloatingToc";
import { importMarkdownToDocument } from "./services/markdownImport";
import {
  exportWorkspaceBackup,
  importWorkspaceBackup,
} from "./services/backup";
import {
  TopBar,
  type ExportFormat,
  type SaveStatus,
} from "./components/TopBar";
import { P2PCursorOverlay } from "./components/p2p";
import { applySavedA11yPreferences } from "./components/brand";
import {
  downloadTextFile,
  exportSnapshot,
  serializeDocumentToMarkdown,
  slugifyFilename,
} from "./services/documentExport";
import { engineClient } from "./services/engineClient";

const DocumentationModal = lazy(() =>
  import("./components/DocumentationModal").then((module) => ({
    default: module.DocumentationModal,
  })),
);
const WhatsNewModal = lazy(() =>
  import("./components/WhatsNewModal").then((module) => ({
    default: module.WhatsNewModal,
  })),
);
const PresentationSlidesModal = lazy(() =>
  import("./components/PresentationSlidesModal").then((module) => ({
    default: module.PresentationSlidesModal,
  })),
);

function makeElement(
  id: string,
  kind: BlockConversion,
  content = "",
): KinetikBlock {
  switch (kind.type) {
    case "image":
    case "chart":
    case "kanban":
    case "flashcard":
      return { ...createBlockByType(kind.type), id };
    case "paragraph":
    case "quote":
    case "heading":
      return { ...kind, id, content };
    case "listitem":
      return {
        ...kind,
        id,
        content,
        ...(kind.listKind === "todo" ? { checked: false } : {}),
      };
    case "checklist":
      return {
        id,
        type: "listitem",
        listKind: "todo",
        checked: false,
        content,
      };
    case "javascript":
    case "sql":
      return { id, type: kind.type, code: "" };
    case "python":
      return { id, type: "python", code: "" };
    case "table":
      return {
        id,
        type: "table",
        headers: ["A", "B", "C"],
        rows: [
          ["", "", ""],
          ["", "", ""],
        ],
      };
    case "callout":
      return { id, type: "callout", tone: "tip", title: "À retenir", content };
    case "latex":
      return { id, type: "latex", expression: "E = mc^2" };
    case "mermaid":
      return {
        id,
        type: "mermaid",
        diagram: "flowchart LR\n  A[Départ] --> B[Arrivée]",
      };
    case "divider":
      return { id, type: "divider" };
  }
}

function makeBlockId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function App() {
  const [selection, setSelection] = useState<{
    doc: string;
    block: string;
    text: string;
    start: number;
    end: number;
  } | null>(null);
  const [tool, setTool] = useState<Tool | null>(null);
  const [demoCursor, setDemoCursor] = useState(false);

  useEffect(() => {
    applySavedA11yPreferences();
  }, []);
  const [picker, setPicker] = useState<PickerTarget | null>(null);
  const [removed, setRemoved] = useState<
    { block: KinetikBlock; index: number; next?: string; docId: string }[]
  >([]);
  const [focus, setFocus] = useState(false);
  const [sound, setSound] = useState(() => preference("sound") !== "off");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timeout);
  }, [notice]);
  const [unlock, setUnlock] = useState<{
    pin: string;
    proceed: () => void;
  } | null>(null);
  const [printId, setPrintId] = useState("");
  const pending = useRef<KinetikDocument | null>(null);
  const editingId = useRef("");
  const saveNumber = useRef(0);
  const [showGreetingSplash, setShowGreetingSplash] = useState(true);
  const [showDocumentHub, setShowDocumentHub] = useState(true);
  const [showDocsModal, setShowDocsModal] = useState(false);
  const [showNewsModal, setShowNewsModal] = useState(false);
  const [showPresentModal, setShowPresentModal] = useState(false);

  const runViewTransition = useCallback(
    (kind: "intro-exit" | "to-sheet" | "to-hub", update: () => void) => {
      if (!document.startViewTransition || reducedMotion()) {
        update();
        return;
      }
      document.documentElement.dataset.vt = kind;
      const transition = document.startViewTransition(() => {
        flushSync(update);
      });
      void transition.finished.finally(() => {
        delete document.documentElement.dataset.vt;
      });
    },
    [],
  );
  const [readMode, setReadMode] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [workspaceDocsState, setWorkspaceDocsState] = useState<
    AsyncState<readonly WorkspaceDocumentMeta[]>
  >({ status: "idle" });

  const [documentState, setDocumentState] = useState<
    AsyncState<KinetikDocument>
  >(() => {
    const lastId = preference("last") ?? "";
    const last = library().items[lastId]?.trashed
      ? null
      : storage.cached(lastId);
    return {
      status: "success",
      data: last?.pinCode
        ? createEmptyDocument("editorial-paper")
        : (last ?? createEmptyDocument("editorial-paper")),
    };
  });

  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [executingBlockId, setExecutingBlockId] = useState<string | null>(null);
  const [variables, setVariables] = useState<Record<string, VariableSummary>>(
    {},
  );

  const refreshWorkspaceDocs = useCallback(async () => {
    setWorkspaceDocsState({ status: "loading" });
    try {
      const docs = await storage.listDocuments();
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
    void refreshWorkspaceDocs();
  }, [refreshWorkspaceDocs]);

  const saveDocumentNow = useCallback(async (doc: KinetikDocument) => {
    if (pending.current === doc) pending.current = null;
    const number = ++saveNumber.current;
    setSaveStatus("saving");
    try {
      void versions(doc.id, doc).catch(() =>
        setNotice("Impossible de conserver une version locale."),
      );
      const old = storage.cached(doc.id);
      const result = await storage.saveDocument(doc);
      if (old) {
        const delta = written(doc) - written(old);
        if (delta > 0) record({ words: delta });
      }
      if (number === saveNumber.current)
        setSaveStatus(result.syncedRemote ? "saved" : "local");
    } catch {
      setSaveStatus("idle");
      setNotice(
        "Échec de l’enregistrement. Exporte une copie avant de fermer.",
      );
    }
  }, []);

  const currentDoc =
    documentState.status === "success" ? documentState.data : null;
  const { sheet, position } = useDocumentCaret(
    currentDoc,
    activeBlockId,
    !showDocumentHub && !readMode && !showGreetingSplash && !picker && !tool,
    setActiveBlockId,
  );

  useEffect(() => {
    const flush = () => {
      if (pending.current) void saveDocumentNow(pending.current);
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [showDocumentHub, currentDoc?.id, saveDocumentNow]);

  useEffect(() => {
    if (showDocumentHub || !currentDoc) {
      editingId.current = "";
      return;
    }
    if (editingId.current !== currentDoc.id) {
      editingId.current = currentDoc.id;
      remember("last", currentDoc.id);
      if (storage.cached(currentDoc.id))
        void versions(currentDoc.id, currentDoc).catch(() =>
          setNotice("Historique local indisponible."),
        );
      if (storage.cached(currentDoc.id)?.revision === currentDoc.revision)
        return;
    }
    pending.current = currentDoc;
    setSaveStatus("idle");
    const timer = setTimeout(() => {
      if (pending.current === currentDoc) void saveDocumentNow(currentDoc);
    }, 550);
    return () => clearTimeout(timer);
  }, [currentDoc, showDocumentHub, saveDocumentNow]);

  useEffect(() => {
    if (!printId || currentDoc?.id !== printId || showDocumentHub) return;
    const timer = setTimeout(() => {
      window.print();
      setPrintId("");
    }, 150);
    return () => clearTimeout(timer);
  }, [printId, currentDoc, showDocumentHub]);

  // Raccourci Cmd/Ctrl+S pour enregistrer immédiatement
  useEffect(() => {
    const handleSaveShortcut = (event: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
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
        setPrintId(doc.id);
        return;
      }
      if (format === "markdown") {
        const md = serializeDocumentToMarkdown(doc);
        downloadTextFile(`${baseName}.md`, md, "text/markdown;charset=utf-8");
        return;
      }
      if (format === "html") {
        const { htmlDocument } = await import("./services/htmlDocument");
        downloadTextFile(
          baseName + ".html",
          htmlDocument(doc),
          "text/html;charset=utf-8",
        );
        return;
      }
      if (format === "ipynb") {
        try {
          const nb = await engineClient.exportIpynb(exportSnapshot(doc));
          downloadTextFile(
            `${baseName}.ipynb`,
            JSON.stringify(nb, null, 2),
            "application/x-ipynb+json;charset=utf-8",
          );
        } catch {
          setNotice("Export impossible. Vérifie le moteur Python.");
        }
      }
    },
    [documentState],
  );

  const handleImportIpynb = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const notebook = JSON.parse(text) as Record<string, unknown>;
      const titleHint = file.name.replace(/\.ipynb$/i, "");
      const imported = await engineClient.importIpynb(notebook, titleHint);
      runViewTransition("to-sheet", () => {
        setDocumentState({ status: "success", data: imported });
        setReadMode(false);
        setActiveBlockId(imported.blocks[0]?.id ?? null);
        setShowDocumentHub(false);
      });
    } catch {
      setNotice("Import impossible. Vérifie le fichier et le moteur Python.");
    }
  }, []);

  const handleImportMarkdown = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const imported = importMarkdownToDocument(text, file.name);
        runViewTransition("to-sheet", () => {
          setDocumentState({ status: "success", data: imported });
          setReadMode(false);
          setSaveStatus("idle");
          setActiveBlockId(imported.blocks[0]?.id ?? null);
          setShowDocumentHub(false);
        });
      } catch {
        setNotice("Import Markdown impossible.");
      }
    },
    [runViewTransition],
  );

  useEffect(() => {
    const onVoiceKey = (event: KeyboardEvent) => {
      if (
        event.altKey &&
        event.key.toLowerCase() === "v" &&
        !showDocumentHub &&
        !readMode
      ) {
        event.preventDefault();
        setTool("Dictée");
      }
    };
    window.addEventListener("keydown", onVoiceKey);
    return () => window.removeEventListener("keydown", onVoiceKey);
  }, [showDocumentHub, readMode]);

  async function withDocument(
    id: string,
    action: (doc: KinetikDocument) => Promise<void> | void,
  ) {
    const doc = await storage.loadDocument(id);
    if (!doc) {
      setNotice(
        "Document indisponible. Vérifie le moteur ou choisis un autre document.",
      );
      return;
    }
    const proceed = async () => {
      try {
        await action(doc);
      } catch {
        setNotice("Opération impossible. Vérifie l’espace disponible.");
      }
    };
    if (doc.pinCode) setUnlock({ pin: doc.pinCode, proceed });
    else await proceed();
  }

  function handleOpenWorkspaceDoc(id: string, print = false, target?: string) {
    if (library().items[id]?.trashed) return;
    void withDocument(id, (doc) => {
      if (target)
        doc = {
          ...doc,
          blocks: expandPath(doc.blocks, target),
        };
      runViewTransition(showGreetingSplash ? "intro-exit" : "to-sheet", () => {
        setDocumentState({ status: "success", data: doc });
        setSaveStatus("idle");
        setReadMode(print);
        const point = savedCaret(doc.id);
        setActiveBlockId(
          print
            ? null
            : (target ??
                doc.blocks.find((b) => b.id === point?.block)?.id ??
                doc.blocks[0]?.id ??
                null),
        );
        setShowGreetingSplash(false);
        setShowDocumentHub(false);
        if (print) setPrintId(id);
        if (target) revealBlock(target);
      });
    });
  }

  function manage(id: string, operation: () => Promise<unknown>) {
    void withDocument(id, async () => {
      await operation();
      if (currentDoc?.id === id) {
        const updated = storage.cached(id);
        setDocumentState({
          status: "success",
          data:
            updated && !updated.pinCode && !library().items[id]?.trashed
              ? updated
              : createEmptyDocument("editorial-paper"),
        });
        setActiveBlockId(null);
      }
      await refreshWorkspaceDocs();
    });
  }

  const mutateDocument = useCallback(
    (mutator: (doc: KinetikDocument) => KinetikDocument) => {
      setDocumentState((prev) => {
        if (prev.status !== "success") return prev;
        const next = normalizeTables(mutator(prev.data), prev.data);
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
    [],
  );

  /* Édition fluide du texte et conversion naturelle (#, ##, ###, -, 1., [], >, ---, /py) */
  const handleChangeTextBlock = useCallback(
    (blockId: string, nextContent: string, convertTo?: BlockConversion) => {
      const postFocusId =
        convertTo?.type === "divider" ? makeBlockId("blk-p") : null;
      mutateDocument((doc) => {
        if (postFocusId) {
          const idx = doc.blocks.findIndex((b) => b.id === blockId);
          if (idx < 0) return doc;
          const nextParaId = postFocusId;
          const copy = [...doc.blocks];
          copy.splice(
            idx,
            1,
            { id: blockId, type: "divider" },
            { id: nextParaId, type: "paragraph", content: "" },
          );
          return { ...doc, blocks: copy };
        }

        return {
          ...doc,
          blocks: doc.blocks.map((blk): KinetikBlock => {
            if (blk.id !== blockId) return blk;
            if (convertTo) {
              return makeElement(blk.id, convertTo, nextContent);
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
    [mutateDocument],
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
    [mutateDocument],
  );

  /* Entrée au milieu d'un bloc : découpe ou sort d'une liste/citation vide */
  const handleSplitParagraph = useCallback(
    (blockId: string, beforeText: string, afterText: string) => {
      const source = currentDoc?.blocks.find((b) => b.id === blockId);
      const exitsList =
        (source?.type === "listitem" || source?.type === "quote") &&
        !beforeText.trim() &&
        !afterText.trim();
      const nextFocusId = exitsList ? blockId : makeBlockId("blk-p");
      if (!exitsList) position.current = 0;
      mutateDocument((doc) => {
        const idx = doc.blocks.findIndex((b) => b.id === blockId);
        if (idx < 0) return doc;
        const current = doc.blocks[idx]!;

        if (
          (current.type === "listitem" || current.type === "quote") &&
          beforeText.trim() === "" &&
          afterText.trim() === ""
        ) {
          const copy = [...doc.blocks];
          copy[idx] = { id: current.id, type: "paragraph", content: "" };
          return { ...doc, blocks: copy };
        }

        const updatedCurrent: KinetikBlock =
          current.type === "heading" ||
          current.type === "listitem" ||
          current.type === "quote"
            ? {
                ...current,
                ...(current.type === "heading" ? { folded: false } : {}),
                content: beforeText,
              }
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
    [mutateDocument, currentDoc, position],
  );

  /* Backspace en début de bloc : rétrograde d'abord le format ou fusionne avec le précédent */
  const handleMergeWithPrevious = useCallback(
    (blockId: string) => {
      const index = currentDoc?.blocks.findIndex((b) => b.id === blockId) ?? -1;
      const previous = currentDoc?.blocks[index - 1],
        source = currentDoc?.blocks[index];
      const merge =
        source?.type === "paragraph" &&
        previous &&
        ["paragraph", "heading", "listitem", "quote"].includes(previous.type);
      if (merge && "content" in previous)
        position.current = previous.content.length;
      const removeEmpty =
        source?.type === "paragraph" &&
        !source.content &&
        previous?.type !== "divider";
      const targetFocusId = merge || removeEmpty ? previous?.id : blockId;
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
          const mergedContent = prev.content + currentText;
          const copy = [...doc.blocks];
          copy.splice(idx - 1, 2, { ...prev, content: mergedContent });
          return { ...doc, blocks: copy };
        }

        if (prev.type === "divider") {
          const copy = [...doc.blocks];
          copy.splice(idx - 1, 1);
          return { ...doc, blocks: copy };
        }

        // Retirer le paragraphe vide sans modifier le bloc précédent.
        if (currentText.length === 0) {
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
    [mutateDocument, currentDoc, position],
  );

  const handleFocusAdjacentBlock = useCallback(
    (blockId: string, delta: -1 | 1) => {
      if (documentState.status !== "success") return;
      const blocks = documentState.data.blocks;
      const idx = blocks.findIndex((b) => b.id === blockId);
      const hidden = hiddenBlocks(blocks);
      for (let i = idx + delta; i >= 0 && i < blocks.length; i += delta) {
        const next = blocks[i]!;
        if (
          hidden.has(next.id) ||
          next.type === "divider" ||
          next.type === "checklist"
        )
          continue;
        position.current = delta === 1 ? 0 : 2147483647;
        setActiveBlockId(next.id);
        return;
      }
    },
    [documentState, position],
  );

  function revealBlock(id: string) {
    setReadMode(false);
    setActiveBlockId(id);
    requestAnimationFrame(() => {
      const row = document.querySelector<HTMLElement>(
        `[data-element="${CSS.escape(id)}"]`,
      );
      row?.scrollIntoView({ block: "nearest", behavior: "instant" });
      if (!row || reducedMotion()) return;
      row.animate(
        [
          { backgroundColor: "var(--accent)", opacity: 0.4 },
          { backgroundColor: "transparent", opacity: 1 },
        ],
        { duration: 420 },
      );
    });
  }

  function insertBlock(
    target: string | null,
    conversion: BlockConversion,
    before = false,
  ) {
    const block = makeElement(makeBlockId("blk"), conversion);
    const following =
      conversion.type === "divider"
        ? makeElement(makeBlockId("blk"), { type: "paragraph" })
        : null;
    mutateDocument((doc) => {
      const blocks = [...doc.blocks];
      const index = blocks.findIndex((b) => b.id === target);
      const parent = blocks[index];
      if (!before && parent?.type === "heading" && parent.folded)
        blocks[index] = { ...parent, folded: false };
      blocks.splice(
        index < 0 ? blocks.length : index + (before ? 0 : 1),
        0,
        block,
        ...(following ? [following] : []),
      );
      return { ...doc, blocks };
    });
    revealBlock(following?.id ?? block.id);
  }

  function handleInsertBlockAfter(
    id: string | null,
    kind:
      | "paragraph"
      | "python"
      | "heading"
      | "listitem"
      | "quote"
      | "divider"
      | "table",
  ) {
    insertBlock(
      id,
      kind === "heading"
        ? { type: kind, level: 2 }
        : kind === "listitem"
          ? { type: kind, listKind: "bullet" }
          : { type: kind },
    );
  }

  function handleDeleteBlock(id: string) {
    if (!currentDoc) return;
    const index = currentDoc.blocks.findIndex((b) => b.id === id);
    const block = currentDoc.blocks[index];
    if (!block) return;
    setRemoved((history) => [
      ...history.slice(-19),
      {
        block,
        index,
        next: currentDoc.blocks[index + 1]?.id,
        docId: currentDoc.id,
      },
    ]);
    mutateDocument((doc) => ({
      ...doc,
      blocks: doc.blocks.filter((b) => b.id !== id),
    }));
    const remaining = currentDoc.blocks.filter((b) => b.id !== id);
    const editable = (b: KinetikBlock) =>
      b.type !== "divider" && b.type !== "checklist";
    setActiveBlockId(
      remaining.slice(index).find(editable)?.id ??
        remaining.slice(0, index).reverse().find(editable)?.id ??
        null,
    );
  }

  function undoRemoval() {
    const entry = removed.at(-1);
    if (!entry || currentDoc?.id !== entry.docId) return;
    setRemoved((history) => history.slice(0, -1));
    mutateDocument((doc) => {
      const blocks = [...doc.blocks];
      const next = blocks.findIndex((b) => b.id === entry.next);
      blocks.splice(next < 0 ? entry.index : next, 0, entry.block);
      return { ...doc, blocks };
    });
    revealBlock(entry.block.id);
  }

  function moveBlock(id: string, targetId: string, before: boolean) {
    if (id === targetId) return;
    mutateDocument((doc) => {
      const source = doc.blocks.find((b) => b.id === id);
      const blocks = doc.blocks.filter((b) => b.id !== id);
      const to = blocks.findIndex((b) => b.id === targetId);
      if (!source || to < 0) return doc;
      blocks.splice(to + (before ? 0 : 1), 0, source);
      return { ...doc, blocks };
    });
    revealBlock(id);
  }

  function actOnBlock(id: string, kind: BlockAction) {
    if (kind === "delete") return handleDeleteBlock(id);
    if (!currentDoc) return;
    const index = currentDoc.blocks.findIndex((b) => b.id === id);
    const block = currentDoc.blocks[index];
    if (!block) return;
    if (kind === "card") {
      if (block.type !== "paragraph") return;
      const split = block.content.search(/[?\n]/);
      const end = split < 0 ? block.content.length : split + 1;
      const card: KinetikBlock = {
        type: "flashcard",
        id,
        question: block.content.slice(0, end).trim(),
        answer: block.content.slice(end).trim(),
      };
      mutateDocument((doc) => ({
        ...doc,
        blocks: doc.blocks.map((b) => (b.id === id ? card : b)),
      }));
      revealBlock(id);
      return;
    }
    if (kind === "copy") {
      const copy = { ...block, id: makeBlockId("copy") };
      mutateDocument((doc) => {
        const blocks = [...doc.blocks];
        blocks.splice(index + 1, 0, copy);
        return { ...doc, blocks };
      });
      revealBlock(copy.id);
      return;
    }
    const adjacent = currentDoc.blocks[index + (kind === "up" ? -1 : 1)];
    if (adjacent) moveBlock(id, adjacent.id, kind === "up");
  }

  /* Exécution Python sur le kernel local */
  const handleRunPythonBlock = useCallback(
    async (blockId: string, code: string) => {
      const documentId = editingId.current;
      setExecutingBlockId(blockId);
      const cell = currentDoc?.blocks.find((b) => b.id === blockId);
      try {
        if (cell?.type === "sql" || cell?.type === "javascript") {
          const result = await (cell.type === "sql"
            ? runLab(documentId, { mode: "sql", code })
            : computeJS(code));
          if (documentId !== editingId.current) return;
          mutateDocument((d) => ({
            ...d,
            blocks: d.blocks.map((b) =>
              b.id === blockId && b.type === cell.type && b.code === code
                ? { ...b, lastStdout: result.text, lastError: undefined }
                : b,
            ),
          }));
          return;
        }
        const source =
          cell?.type === "python" ? controlledSource({ ...cell, code }) : code;
        const res = await runCell(documentId, source);
        if (documentId !== editingId.current) return;
        setVariables(res.variables);
        mutateDocument((doc) => ({
          ...doc,
          blocks: doc.blocks.map((blk): KinetikBlock => {
            if (
              blk.id !== blockId ||
              blk.type !== "python" ||
              blk.code !== code ||
              controlledSource(blk) !== source
            )
              return blk;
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
        if (documentId !== editingId.current) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Impossible de joindre le kernel Python.";
        mutateDocument((doc) => ({
          ...doc,
          blocks: doc.blocks.map((blk): KinetikBlock => {
            if (
              blk.id !== blockId ||
              (blk.type !== "python" &&
                blk.type !== "sql" &&
                blk.type !== "javascript") ||
              blk.code !== code
            )
              return blk;
            return { ...blk, lastError: msg };
          }),
        }));
      } finally {
        setExecutingBlockId(null);
      }
    },
    [mutateDocument, currentDoc],
  );

  const handleRunAllCells = useCallback(async () => {
    if (documentState.status !== "success") return;
    for (const blk of documentState.data.blocks) {
      if (editingId.current !== documentState.data.id) break;
      if (
        blk.type === "python" ||
        blk.type === "javascript" ||
        blk.type === "sql"
      ) {
        await handleRunPythonBlock(blk.id, blk.code);
      }
    }
  }, [documentState, handleRunPythonBlock]);

  function newBlankDocument() {
    const empty = createEmptyDocument("editorial-paper");
    const firstParaId = makeBlockId("blk-p");
    if (pending.current) void saveDocumentNow(pending.current);
    runViewTransition(showGreetingSplash ? "intro-exit" : "to-sheet", () => {
      setShowGreetingSplash(false);
      setSaveStatus("idle");
      setShowDocumentHub(false);
      setReadMode(false);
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
    });
  }

  function openHub() {
    if (pending.current) void saveDocumentNow(pending.current);
    runViewTransition(showGreetingSplash ? "intro-exit" : "to-hub", () => {
      if (currentDoc?.pinCode) {
        setDocumentState({
          status: "success",
          data: createEmptyDocument("editorial-paper"),
        });
        setActiveBlockId(null);
      }
      setShowGreetingSplash(false);
      setShowDocumentHub(true);
    });
    void refreshWorkspaceDocs();
  }

  useEffect(() => {
    setVariables({});
  }, [currentDoc?.id]);
  const lastRemoved = removed.at(-1);
  const insertTargetId =
    activeBlockId ??
    (documentState.status === "success"
      ? (documentState.data.blocks[documentState.data.blocks.length - 1]?.id ??
        null)
      : null);

  useEffect(() => {
    setRemoved([]);
    setPicker(null);
    setTool(null);
    if (showDocumentHub || !currentDoc || !savedCaret(currentDoc.id))
      window.scrollTo({ top: 0, behavior: "instant" });
  }, [showDocumentHub, currentDoc?.id]);
  useEffect(() => {
    function openPicker(e: KeyboardEvent) {
      if (
        showDocumentHub ||
        document.querySelector("dialog[open]") ||
        readMode ||
        !(
          ((e.ctrlKey || e.metaKey) && e.key === "/") ||
          (e.shiftKey && e.key === "F10")
        )
      )
        return;
      e.preventDefault();
      const id = (e.target as HTMLElement)?.closest?.<HTMLElement>(
        "[data-element]",
      )?.dataset.element;
      setPicker({ id: id ?? insertTargetId, manage: e.key === "F10" });
    }
    window.addEventListener("keydown", openPicker);
    return () => window.removeEventListener("keydown", openPicker);
  }, [showDocumentHub, insertTargetId, readMode]);
  const travel = useEditHistory(
    showDocumentHub ? null : currentDoc,
    (snapshot) => {
      setRemoved([]);
      mutateDocument((doc) => ({
        ...snapshot,
        pinCode: doc.pinCode,
        revision: doc.revision,
      }));
      if (!snapshot.blocks.some((b) => b.id === activeBlockId))
        setActiveBlockId(snapshot.blocks[0]?.id ?? null);
    },
  );
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        showDocumentHub ||
        readMode ||
        e.isComposing ||
        document.querySelector("dialog[open]")
      )
        return;
      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === "j" && currentDoc && e.target instanceof HTMLTextAreaElement &&
            e.target.id.startsWith("prose-") && e.target.selectionStart !== e.target.selectionEnd) {
          e.preventDefault();
          setSelection({
            doc: currentDoc.id,
            block: e.target.id.slice(6),
            text: e.target.value,
            start: e.target.selectionStart,
            end: e.target.selectionEnd,
          });
          return;
        }
        if (["k", "f", "z", "y"].includes(key)) {
          e.preventDefault();
          if (key === "k") setTool("Commandes");
          else if (key === "f") setTool("Rechercher");
          else travel(key === "y" || e.shiftKey);
        }
      } else if (
        e.key === "[" &&
        e.target instanceof HTMLTextAreaElement &&
        e.target.id.startsWith("prose-") &&
        e.target.value[e.target.selectionStart - 1] === "["
      ) {
        e.preventDefault();
        const field = e.target;
        const pos = field.selectionStart;
        handleChangeTextBlock(
          field.id.slice(6),
          field.value.slice(0, pos - 1) + field.value.slice(pos),
        );
        setTool("Liens");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [showDocumentHub, readMode, travel, handleChangeTextBlock, currentDoc]);
  return (
    <div className="min-h-screen bg-desk text-ink" data-focus={focus}>
      <CaptureBox />
      {selection && currentDoc?.id === selection.doc && (
        <AiActionModal
          isOpen
          initialText={selection.text.slice(selection.start, selection.end)}
          isPythonBlock={false}
          onClose={() => setSelection(null)}
          onTransform={async (action, text) =>
            (await engineClient.transformSelection(action, text)).result
          }
          onApplyToBlock={(replacement) => {
            const block = currentDoc.blocks.find((b) => b.id === selection.block);
            if (!block || !("content" in block) || block.content !== selection.text) {
              setNotice("Le texte a changé. Sélectionnez à nouveau le passage.");
              return;
            }
            handleChangeTextBlock(
              selection.block,
              selection.text.slice(0, selection.start) + replacement + selection.text.slice(selection.end),
            );
          }}
        />
      )}
      {tool === "Wikipédia" && <WikipediaDrawer close={() => setTool(null)} />}
      {tool && tool !== "Wikipédia" && currentDoc && (
        <EditorTools
          key={tool}
          source={(id, block) => {
            setTool(null);
            if (id === currentDoc.id) {
              if (hiddenBlocks(currentDoc.blocks).has(block))
                mutateDocument((d) => ({
                  ...d,
                  blocks: expandPath(d.blocks, block),
                }));
              revealBlock(block);
            } else {
              if (pending.current) void saveDocumentNow(pending.current);
              handleOpenWorkspaceDoc(id, false, block);
            }
          }}
          insertSpeech={(text) => {
            const saved = savedCaret(currentDoc.id);
            const block = currentDoc.blocks.find(
              (b) => b.id === (activeBlockId ?? saved?.block),
            );
            setTool(null);
            if (block && "content" in block) {
              const at =
                saved?.block === block.id ? saved.offset : block.content.length;
              position.current = at + text.length;
              mutateDocument((d) => ({
                ...d,
                blocks: d.blocks.map((b) =>
                  b.id === block.id
                    ? {
                        ...block,
                        content:
                          block.content.slice(0, at) +
                          text +
                          block.content.slice(at),
                      }
                    : b,
                ),
              }));
              revealBlock(block.id);
            } else {
              const id = makeBlockId("dictation");
              mutateDocument((d) => ({
                ...d,
                blocks: [...d.blocks, { id, type: "paragraph", content: text }],
              }));
              revealBlock(id);
            }
          }}
          doc={currentDoc}
          tool={tool}
          setTool={setTool}
          demoCursorActive={demoCursor}
          onToggleDemoCursor={() => setDemoCursor((v) => !v)}
          change={(patch) => {
            mutateDocument((doc) => ({
              ...doc,
              ...patch,
              revision: doc.revision,
            }));
            if (
              patch.blocks &&
              !patch.blocks.some((b) => b.id === activeBlockId)
            )
              setActiveBlockId(patch.blocks[0]?.id ?? null);
          }}
          open={(id) => {
            setTool(null);
            if (pending.current) void saveDocumentNow(pending.current);
            handleOpenWorkspaceDoc(id);
          }}
          commands={{
            "Insérer un élément": () => {
              setTool(null);
              setPicker({ id: insertTargetId, manage: false });
            },
            Annuler: () => {
              setTool(null);
              travel();
            },
            Rétablir: () => {
              setTool(null);
              travel(true);
            },
            "Mode Focus": () => {
              setTool(null);
              setFocus(true);
            },
            "Mode Présentation": () => {
              setTool(null);
              setShowPresentModal(true);
            },
            "Saisie vocale": () => {
              setTool("Dictée");
            },
            Documentation: () => {
              setTool(null);
              setShowDocsModal(true);
            },
            Nouveautés: () => {
              setTool(null);
              setShowNewsModal(true);
            },
            "Exporter en PDF": () => {
              setTool(null);
              setPrintId(currentDoc.id);
            },
            "Exporter en Markdown": () => {
              setTool(null);
              void handleExport("markdown");
            },
            "Exécuter les cellules Python": () => {
              setTool(null);
              void handleRunAllCells();
            },
            "Mes documents": () => {
              setTool(null);
              openHub();
            },
          }}
        />
      )}
      {picker && currentDoc && (
        <BlockPicker
          target={picker}
          blocks={currentDoc.blocks}
          close={() => setPicker(null)}
          insert={(kind, before) => {
            setPicker(null);
            insertBlock(picker.id, kind, before);
          }}
          action={(kind) => {
            setPicker(null);
            if (picker.id) actOnBlock(picker.id, kind);
          }}
        />
      )}
      {lastRemoved &&
        lastRemoved.docId === currentDoc?.id &&
        !showDocumentHub &&
        !readMode && (
          <div className="restore-element kinetik-no-print" role="status">
            <span>Suppression · {labels[lastRemoved.block.type]}</span>
            <button onClick={undoRemoval}>
              Annuler{removed.length > 1 ? " (" + removed.length + ")" : ""}
            </button>
            <button
              aria-label="Fermer la notification"
              onClick={() => setRemoved([])}
            >
              ×
            </button>
          </div>
        )}
      {focus && currentDoc && (
        <FocusSession doc={currentDoc} exit={() => setFocus(false)} />
      )}
      <Suspense
        fallback={
          <div role="status" className="save-badge">
            …
          </div>
        }
      >
        {showPresentModal && currentDoc && (
          <PresentationSlidesModal
            isOpen={showPresentModal}
            onClose={() => setShowPresentModal(false)}
            document={currentDoc}
            variables={variables}
            executingBlockId={executingBlockId}
            onRunPythonBlock={(blockId, code) => {
              void handleRunPythonBlock(blockId, code);
            }}
          />
        )}
        {showDocsModal && (
          <DocumentationModal
            isOpen={showDocsModal}
            onClose={() => setShowDocsModal(false)}
          />
        )}
        {showNewsModal && (
          <WhatsNewModal
            isOpen={showNewsModal}
            onClose={() => setShowNewsModal(false)}
            onOpenDocs={() => setShowDocsModal(true)}
          />
        )}
      </Suspense>
      {showGreetingSplash && (
        <HiGauthierSplash
          onNew={newBlankDocument}
          last={
            showDocumentHub
              ? storage.cached(preference("last") ?? "")
              : currentDoc
          }
          onDismiss={() =>
            runViewTransition("intro-exit", () => setShowGreetingSplash(false))
          }
          onDocuments={() => openHub()}
          onResume={(id) => {
            if (showDocumentHub || id !== currentDoc?.id) {
              handleOpenWorkspaceDoc(id);
            } else {
              runViewTransition("intro-exit", () =>
                setShowGreetingSplash(false),
              );
            }
          }}
        />
      )}
      {notice && (
        <button
          role="alert"
          className="fixed bottom-6 left-6 z-[999] bg-ink text-paper p-4"
          onClick={() => setNotice("")}
        >
          {notice} ×
        </button>
      )}
      {unlock && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          className="m-auto p-6 backdrop:bg-black/50"
          onCancel={() => setUnlock(null)}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const field = event.currentTarget.elements.namedItem(
                "pin",
              ) as HTMLInputElement;
              if (field.value !== unlock.pin) {
                field.setCustomValidity("Code incorrect");
                field.reportValidity();
                return;
              }
              setUnlock(null);
              unlock.proceed();
            }}
          >
            <label>
              Code PIN
              <input
                autoFocus
                required
                name="pin"
                type="password"
                className="block border p-2 my-4"
                onInput={(e) => e.currentTarget.setCustomValidity("")}
              />
            </label>
            <button type="button" onClick={() => setUnlock(null)}>
              Annuler
            </button>
            <button className="ml-6 bg-volt p-2">Valider</button>
          </form>
        </dialog>
      )}
      <P2PCursorOverlay demoActive={demoCursor} />
      <TopBar
        onAssistant={() => setTool("Assistant")}
        onWikipedia={() => setTool("Wikipédia")}
        onP2P={() => setTool("Réseau P2P")}
        onBrandStudio={() => setTool("Studio Marque")}
        onCommands={() => setTool("Commandes")}
        onPresent={() => setShowPresentModal(true)}
        onVoice={() => setTool("Dictée")}
        onOpenDocs={() => setShowDocsModal(true)}
        onOpenNews={() => setShowNewsModal(true)}
        onFocusMode={() => {
          setReadMode(false);
          setFocus(true);
        }}
        onSaveTemplate={() => {
          if (!currentDoc) return;
          if (currentDoc.pinCode) {
            setNotice("Retire le code PIN avant de créer un modèle.");
            return;
          }
          const copy = {
            ...currentDoc,
            id: makeBlockId("template"),
            title: currentDoc.title || "Sans titre",
          };
          setNotice(
            remember("templates", JSON.stringify([copy, ...readTemplates()]))
              ? "Modèle ajouté à la galerie."
              : "Stockage indisponible.",
          );
        }}
        sound={sound}
        toggleSound={() => {
          remember("sound", sound ? "off" : "on");
          setSound(!sound);
        }}
        readMode={readMode}
        showHub={showDocumentHub}
        saveStatus={saveStatus}
        onSetReadMode={(read) => {
          setShowDocumentHub(false);
          setReadMode(read);
        }}
        onInsert={() => {
          const selected =
            document.activeElement?.closest<HTMLElement>("[data-element]");
          setPicker({
            id: selected?.dataset.element ?? insertTargetId,
            manage: false,
          });
        }}
        onNewBlankDocument={newBlankDocument}
        onOpenHub={openHub}
        onRunAllCells={() => {
          setShowDocumentHub(false);
          void handleRunAllCells();
        }}
        onExport={(format) => {
          void handleExport(format);
        }}
        onReplayGreeting={() => {
          if (pending.current) void saveDocumentNow(pending.current);
          setShowGreetingSplash(true);
        }}
      />

      {showDocumentHub ? (
        <div
          key={showGreetingSplash ? "hub-behind" : "hub-stage"}
          className="view-stage view-stage-hub"
        >
          <DocumentHub
            isOpen={showDocumentHub}
            workspaceDocsState={workspaceDocsState}
            onExportDocPdf={(id) => handleOpenWorkspaceDoc(id, true)}
            onRenameDoc={(id, title) =>
              manage(id, () => storage.renameDocument(id, title))
            }
            onDeleteDoc={(id) =>
              manage(id, async () => {
                organize(id, { trashed: true });
                if (preference("last") === id) remember("last", "");
              })
            }
            onDuplicateDoc={(id) =>
              manage(id, () => storage.duplicateDocument(id))
            }
            onSetDocPin={(id, pin) =>
              manage(id, () => storage.setDocumentPin(id, pin))
            }
            onSelectWorkspaceDoc={(docId) => {
              void handleOpenWorkspaceDoc(docId);
            }}
            onSelectTemplate={(tplDoc) => {
              runViewTransition("to-sheet", () => {
                setDocumentState({ status: "success", data: tplDoc });
                setReadMode(false);
                setSaveStatus("idle");
                setActiveBlockId(tplDoc.blocks[0]?.id ?? null);
                setShowDocumentHub(false);
              });
            }}
            onImportIpynb={(file) => {
              void handleImportIpynb(file);
            }}
            onImportMarkdown={(file) => {
              void handleImportMarkdown(file);
            }}
            onBackupExport={() => {
              const count = exportWorkspaceBackup();
              setNotice(`Sauvegarde exportée (${count} entrées).`);
            }}
            onBackupImport={(file) => {
              void importWorkspaceBackup(file)
                .then((count) => {
                  setNotice(`Sauvegarde restaurée (${count} entrées).`);
                  void refreshWorkspaceDocs();
                })
                .catch((err) => setNotice(String(err)));
            }}
            onRefreshDocs={() => {
              void refreshWorkspaceDocs();
            }}
            onClose={() =>
              runViewTransition("to-sheet", () => setShowDocumentHub(false))
            }
          />
        </div>
      ) : (
        <div
          ref={sheet}
          onPaste={(e) => {
            const file = Array.from(e.clipboardData.files).find((f) =>
              f.type.startsWith("image/"),
            );
            if (!file || readMode || !currentDoc) return;
            e.preventDefault();
            const parent =
              e.target instanceof Element
                ? e.target.closest<HTMLElement>("[data-element]")?.dataset
                    .element
                : activeBlockId;
            void pictureFile(file)
              .then((src) => {
                if (editingId.current !== currentDoc.id) return;
                const existing = currentDoc.blocks.find((b) => b.id === parent);
                const id =
                  existing?.type === "image"
                    ? existing.id
                    : makeBlockId("image");
                mutateDocument((doc) => {
                  const blocks = [...doc.blocks];
                  const idx = blocks.findIndex((b) => b.id === parent);
                  if (existing?.type === "image" && idx >= 0)
                    blocks[idx] = { ...existing, src };
                  else
                    blocks.splice(idx < 0 ? blocks.length : idx + 1, 0, {
                      id,
                      type: "image",
                      src,
                      caption: "",
                      width: 85,
                    });
                  return { ...doc, blocks };
                });
                revealBlock(id);
              })
              .catch((error) => setNotice(String(error)));
          }}
          className="sheet-enter view-stage view-stage-sheet"
          key={currentDoc?.id ?? "sheet-stage"}
          onInputCapture={(event) => typingFeedback(event, sound)}
          onKeyDownCapture={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing)
              typingFeedback(event, sound);
          }}
        >
          {!!currentDoc?.links?.length && (
            <div className="tools linked-pages kinetik-no-print">
              <button onClick={() => setTool("Liens")}>
                Liens ({currentDoc.links.length}) ↗
              </button>
            </div>
          )}
          {currentDoc && (
            <FloatingToc
              blocks={currentDoc.blocks}
              activeBlockId={activeBlockId}
              onJump={(id) => {
                setActiveBlockId(id);
                revealBlock(id);
              }}
            />
          )}
          {currentDoc && !readMode && !printId && (
            <Desk
              docs={
                workspaceDocsState.status === "success"
                  ? workspaceDocsState.data
                  : []
              }
              doc={currentDoc}
              mutate={mutateDocument}
            />
          )}
          <DocumentSheet
            key={currentDoc?.id}
            onUpdateBlock={(id, updated) =>
              mutateDocument((doc) => ({
                ...doc,
                blocks: doc.blocks.map((block) =>
                  block.id === id ? updated : block,
                ),
              }))
            }
            documentState={documentState}
            variables={variables}
            activeBlockId={activeBlockId}
            executingBlockId={executingBlockId}
            readMode={readMode || !!printId}
            onFocusBlock={setActiveBlockId}
            onStartWriting={(content) => {
              const block = makeElement(
                makeBlockId("blk"),
                { type: "paragraph" },
                content,
              );
              mutateDocument((doc) => ({
                ...doc,
                blocks: [...doc.blocks, block],
              }));
              setActiveBlockId(block.id);
            }}
            onUpdateTitle={(title) =>
              mutateDocument((doc) => ({ ...doc, title }))
            }
            onUpdateSubtitle={(subtitle) =>
              mutateDocument((doc) => ({ ...doc, subtitle }))
            }
            onChangeTextBlock={handleChangeTextBlock}
            onToggleTodo={handleToggleTodo}
            onSplitParagraphAtCursor={handleSplitParagraph}
            onMergeWithPreviousBlock={handleMergeWithPrevious}
            onFocusAdjacentBlock={handleFocusAdjacentBlock}
            onInsertBlockAfter={handleInsertBlockAfter}
            onMoveBlock={moveBlock}
            onOpenPicker={setPicker}
            onDeleteBlock={handleDeleteBlock}
            onRunPythonBlock={(blockId, code) => {
              void handleRunPythonBlock(blockId, code);
            }}
            onLoadStarterDocument={() => {
              setDocumentState({
                status: "success",
                data: SAMPLE_WELCOME_DOCUMENT,
              });
            }}
          />
        </div>
      )}
    </div>
  );
}
