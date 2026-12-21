import { useId, useState } from "react";
import type { AiTransformAction } from "@kinetik/shared";
import { Check, Sparkles, Wand2, X } from "lucide-react";


interface AiActionModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly initialText: string;
  readonly isPythonBlock: boolean;
  readonly onTransform: (
    action: AiTransformAction,
    sourceText: string
  ) => Promise<string>;
  readonly onApplyToBlock: (newText: string) => void;
}

const TEXT_ACTIONS: readonly { id: AiTransformAction; label: string }[] = [
  { id: "polish", label: "Polir & Corriger" },
  { id: "summarize", label: "Résumer" },
  { id: "to_bullets", label: "Structurer en puces" },
  { id: "to_latex", label: "Convertir en LaTeX" },
];

const PYTHON_ACTIONS: readonly { id: AiTransformAction; label: string }[] = [
  { id: "add_docstring", label: "Générer Docstring Python" },
  { id: "generate_tests", label: "Générer des tests unitaires" },
  { id: "explain_code", label: "Expliquer le code" },
];

export function AiActionModal({
  isOpen,
  onClose,
  initialText,
  isPythonBlock,
  onTransform,
  onApplyToBlock,
}: AiActionModalProps) {
  const [sourceText, setSourceText] = useState(initialText);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const textareaId = useId();

  const actions = isPythonBlock ? PYTHON_ACTIONS : TEXT_ACTIONS;

  const runAction = async (action: AiTransformAction) => {
    setLoading(true);
    setError("");
    setPreviewText(null);
    try {
      const target = sourceText || initialText;
      const out = await onTransform(action, target);
      setPreviewText(out);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Action indisponible.");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setPreviewText(null);
    setSourceText("");
    onClose();
  };

  return (
    <dialog
        ref={(el) => { if (isOpen && el && !el.open) el.showModal(); }}
        onCancel={handleClose}
        aria-modal="true"
        aria-label="Barre d'actions IA (Ctrl+J)"
        className="inspector desk-tools"
      >
        <header className="flex items-center justify-between border-b border-border-subtle bg-elevated/70 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
            <Wand2 className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>
              Barre d&apos;actions IA ({isPythonBlock ? "Code Python" : "Texte & LaTeX"})
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fermer la barre IA"
            className="rounded-lg p-1 text-text-muted hover:bg-elevated hover:text-text-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-4 p-4">
          <div>
            <label
              htmlFor={textareaId}
              className="mb-1 block text-xs font-medium text-text-secondary"
            >
              Texte sélectionné
            </label>
            <textarea
              id={textareaId}
              rows={4}
              value={sourceText}
              disabled={loading}
              onChange={(e) => { setSourceText(e.target.value); setPreviewText(null); }}
              className="w-full rounded-xl border border-border-subtle bg-elevated p-3 font-mono text-xs text-text-primary"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {actions.map((act) => (
              <button
                key={act.id}
                type="button"
                disabled={loading || !sourceText.trim()}
                onClick={() => {
                  void runAction(act.id);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-elevated px-3 py-1.5 text-xs font-semibold text-text-primary transition hover:border-accent hover:bg-accent-soft disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>{act.label}</span>
              </button>
            ))}
          </div>

          {error && <p role="alert">{error}</p>}
          {loading && (
            <div className="h-20 animate-pulse rounded-xl bg-elevated" aria-busy="true" />
          )}

          {previewText !== null && !loading && (
            <div className="space-y-2.5 rounded-xl border border-accent/40 bg-elevated/70 p-3.5">
              <p className="text-xs font-semibold text-accent">
                Aperçu Diff IA (Proposition) :
              </p>
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg bg-code p-2.5 font-mono text-xs">
                <div className="text-status-err line-through opacity-75">
                  - {(sourceText || initialText).slice(0, 180)}
                </div>
                <div className="whitespace-pre-wrap text-status-ok">
                  + {previewText}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewText(null)}
                  className="rounded-lg border border-border-subtle bg-panel px-3 py-1.5 text-xs text-text-secondary"
                >
                  Ignorer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApplyToBlock(previewText);
                    handleClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-fg"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Appliquer à la sélection</span>
                </button>
              </div>
            </div>
          )}
        </div>
    </dialog>
  );
}
