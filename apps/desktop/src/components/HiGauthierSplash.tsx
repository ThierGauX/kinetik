import { useEffect, useState } from "react";

interface HiGauthierSplashProps {
  readonly isOpen: boolean;
  readonly onDismiss: () => void;
}

/**
 * Écran d'ouverture architectural inspiré de forge® & ALGOSPACE :
 * Typographie suisse massive révélée par masque, bloc Volt #E4FF1A,
 * filet 1px précis, zéro artifice IA.
 */
export function HiGauthierSplash({ isOpen, onDismiss }: HiGauthierSplashProps) {
  const [exiting, setExiting] = useState(false);

  const triggerClose = () => {
    setExiting(true);
    window.setTimeout(() => {
      onDismiss();
    }, 340);
  };

  useEffect(() => {
    if (!isOpen) {
      setExiting(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      triggerClose();
    }, 2200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === "Escape" || event.key === " ") {
        event.preventDefault();
        triggerClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hi Gauthier."
      onClick={triggerClose}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col justify-between overflow-hidden bg-desk p-6 text-ink transition-opacity duration-300 sm:p-12 ${
        exiting ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Filigrane typographique géant en fond (façon forge®) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 left-6 text-[22vw] leading-none font-extrabold tracking-[-0.06em] text-black/[0.045] select-none"
      >
        kinetik
      </div>

      {/* En-tête technique filet 1px */}
      <div className="relative z-10">
        <div className="flex items-center justify-between pb-4 font-mono text-[11px] tracking-[0.12em] text-ink uppercase">
          <span>KINETIK®</span>
          <span className="text-ink-muted">DOCUMENT &amp; PYTHON // STEP 01</span>
        </div>
        <div className="h-px w-full bg-rule-strong kinetik-rule-draw" />
      </div>

      {/* Grille asymétrique : Carte Volt à gauche + "Hi Gauthier." géant à droite */}
      <div className="relative z-10 my-auto grid grid-cols-1 items-end gap-10 lg:grid-cols-12">
        <div className="hidden lg:col-span-4 lg:block">
          <div className="flex h-64 w-60 flex-col justify-between bg-volt p-6 text-volt-ink">
            <div className="space-y-3">
              <span className="font-mono text-xs font-semibold tracking-wider uppercase">
                kinetik®
              </span>
              <p className="text-sm leading-snug font-medium">
                Écrire un document clair. Exécuter du Python directement au fil
                du texte.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold">
              Gauthier &amp; Aubin →
            </span>
          </div>
        </div>

        <div className="flex flex-col items-start lg:col-span-8 lg:items-end lg:text-right">
          <h1
            aria-label="Hi Gauthier."
            className="text-[clamp(4.2rem,10.5vw,9.2rem)] leading-[0.92] font-extrabold tracking-[-0.05em] text-ink select-none"
          >
            <span className="block overflow-hidden pb-2">
              <span className="kinetik-mask-word">Hi</span>
            </span>
            <span className="block overflow-hidden pb-3">
              <span
                style={{ animationDelay: "95ms" }}
                className="kinetik-mask-word"
              >
                Gauthier
                <span className="ml-1 inline-block bg-volt px-2 leading-[0.85] text-ink">
                  .
                </span>
              </span>
            </span>
          </h1>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerClose();
            }}
            className="mt-8 inline-flex items-center gap-3 font-sans text-sm font-medium text-ink transition hover:opacity-75"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-paper">
              →
            </span>
            <span>Ouvrir la feuille</span>
          </button>
        </div>
      </div>

      {/* Pied de page technique minimal */}
      <div className="relative z-10">
        <div className="mb-3 h-px w-full bg-rule" />
        <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.08em] text-ink-muted uppercase">
          <span>01 / ÉDITEUR HYBRIDE</span>
          <span>ENTRÉE POUR CONTINUER</span>
        </div>
      </div>
    </div>
  );
}
