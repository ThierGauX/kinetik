import type { KinetikBlock, WorkspaceDocumentMeta } from "@kinetik/shared";
import {
  Download,
  FileCode2,
  FilePlus,
  FileText,
  FolderOpen,
  Globe,
  ListTree,
  Presentation,
  Printer,
  Save,
  Upload,
} from "lucide-react";

interface FloatingTocProps {
  readonly blocks: readonly KinetikBlock[];
  readonly activeDocId: string;
  readonly workspaceDocs: readonly WorkspaceDocumentMeta[];
  readonly onSelectWorkspaceDoc: (docId: string) => void;
  readonly onNewDocument: () => void;
  readonly onSaveToDisk: () => void;
  readonly onExportKntk: () => void;
  readonly onExportIpynb: () => void;
  readonly onExportHtml: () => void;
  readonly onExportPdf: () => void;
  readonly onOpenSlides: () => void;
  readonly onImportFile: (file: File) => void;
}

export function FloatingToc({
  blocks,
  activeDocId,
  workspaceDocs,
  onSelectWorkspaceDoc,
  onNewDocument,
  onSaveToDisk,
  onExportKntk,
  onExportIpynb,
  onExportHtml,
  onExportPdf,
  onOpenSlides,
  onImportFile,
}: FloatingTocProps) {
  const headings = blocks.filter(
    (b): b is Extract<KinetikBlock, { type: "heading" }> => b.type === "heading"
  );

  const scrollToBlock = (blockId: string) => {
    const el = document.getElementById(`kinetik-block-${blockId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <aside
      aria-label="Dossier local .kntk, exports et sommaire"
      className="hidden w-64 shrink-0 border-r border-border-subtle bg-panel/65 p-4 lg:block"
    >
      <div className="sticky top-20 space-y-6">
        {/* Gestionnaire de Dossier Local (.kntk) */}
        <section aria-labelledby="workspace-files-heading" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2
              id="workspace-files-heading"
              className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-text-secondary uppercase"
            >
              <FolderOpen className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Dossier Local</span>
            </h2>
            <button
              type="button"
              onClick={onNewDocument}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-accent transition hover:bg-elevated"
            >
              <FilePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Nouveau</span>
            </button>
          </div>

          {workspaceDocs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border-subtle p-2.5 text-[11px] text-text-muted">
              Cliquez sur <strong>Sauver</strong> pour écrire votre fichier{" "}
              <code>.kntk</code> sur le disque.
            </p>
          ) : (
            <ul className="max-h-40 space-y-1 overflow-y-auto">
              {workspaceDocs.map((docMeta) => {
                const isCurrent = docMeta.id === activeDocId;
                return (
                  <li key={docMeta.id}>
                    <button
                      type="button"
                      onClick={() => onSelectWorkspaceDoc(docMeta.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition ${
                        isCurrent
                          ? "bg-accent-soft font-semibold text-text-primary ring-1 ring-accent/40"
                          : "text-text-secondary hover:bg-elevated"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <FileText
                          className="h-3.5 w-3.5 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                        <span className="truncate">{docMeta.title}</span>
                      </span>
                      <span className="ml-1 shrink-0 font-mono text-[10px] text-text-muted">
                        {docMeta.blockCount}b
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Actions Fichiers & Exports Pro (Phases 1, 2 & 5) */}
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              onClick={onSaveToDisk}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-accent-fg transition hover:opacity-90"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sauver</span>
            </button>

            <label className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2 py-1.5 text-xs text-text-primary transition hover:border-accent">
              <Upload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Ouvrir</span>
              <input
                type="file"
                accept=".kntk,.ipynb,.json,.md"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportFile(file);
                    e.target.value = "";
                  }
                }}
              />
            </label>

            <button
              type="button"
              onClick={onExportKntk}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2 py-1.5 text-xs text-text-primary transition hover:border-accent"
            >
              <Download className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>.kntk</span>
            </button>

            <button
              type="button"
              onClick={onExportIpynb}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2 py-1.5 text-xs text-text-primary transition hover:border-accent"
            >
              <FileCode2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>.ipynb</span>
            </button>

            <button
              type="button"
              onClick={onExportHtml}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2 py-1.5 text-xs text-text-primary transition hover:border-accent"
              title="Exporter une page Web HTML5 autonome"
            >
              <Globe className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>HTML</span>
            </button>

            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2 py-1.5 text-xs text-text-primary transition hover:border-accent"
              title="Imprimer ou exporter en PDF éditorial propre"
            >
              <Printer className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>PDF</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSlides}
            className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-accent/45 bg-accent-soft px-3 py-2 text-xs font-semibold text-accent transition hover:bg-accent hover:text-accent-fg"
          >
            <Presentation className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mode Présentation (Slides)</span>
          </button>
        </section>

        {/* Sommaire Flottant Auto-généré */}
        <nav aria-labelledby="toc-heading" className="space-y-2">
          <h2
            id="toc-heading"
            className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-text-secondary uppercase"
          >
            <ListTree className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Sommaire ({headings.length})</span>
          </h2>

          {headings.length === 0 ? (
            <p className="text-xs text-text-muted">
              Ajoutez un titre (<code>/h1</code>, <code>/h2</code>) pour structurer
              le sommaire.
            </p>
          ) : (
            <ul className="space-y-1">
              {headings.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => scrollToBlock(h.id)}
                    style={{ paddingLeft: `${(h.level - 1) * 10 + 8}px` }}
                    className="w-full truncate rounded-lg py-1 pr-2 text-left text-xs text-text-secondary transition hover:bg-elevated hover:text-text-primary"
                  >
                    {h.content}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </div>
    </aside>
  );
}
