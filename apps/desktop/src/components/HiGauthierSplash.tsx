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
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => {
      onDismiss();
    }, 560);
  };

  useEffect(() => {
    if (!isOpen) {
      setExiting(false);
      return undefined;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.code === "Space" || event.key === " ") {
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
      className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-desk p-6 text-ink transition-all duration-[560ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[transform,opacity] sm:p-12 ${
        exiting
          ? "pointer-events-none -translate-y-8 scale-[0.985] opacity-0"
          : "translate-y-0 scale-100 opacity-100"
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
        <div
          className={`hidden transition-all duration-[480ms] ease-[cubic-bezier(0.16,1,0.3,1)] lg:col-span-4 lg:block ${
            exiting ? "-translate-y-4 opacity-0" : "translate-y-0 opacity-100"
          }`}
        >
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

        <div
          className={`flex flex-col items-start transition-all duration-[520ms] ease-[cubic-bezier(0.16,1,0.3,1)] lg:col-span-8 lg:items-end lg:text-right ${
            exiting ? "-translate-y-6 opacity-0" : "translate-y-0 opacity-100"
          }`}
        >
          <h1
            aria-label="Hi Gauthier."
            className="text-[clamp(5.5rem,16vw,15rem)] leading-[0.86] font-extrabold tracking-[-0.06em] text-ink select-none"
          >
            <span className="block overflow-hidden pb-2">
              <span className="kinetik-mask-word">Hi</span>
            </span>
            <span className="block overflow-hidden pb-4">
              <span
                style={{ animationDelay: "95ms" }}
                className="kinetik-mask-word"
              >
                Gauthier
                <span className="ml-1.5 inline-block bg-volt px-3 leading-[0.82] text-ink">
                  .
                </span>
              </span>
            </span>
          </h1>

          <div className="mt-10 inline-flex items-center gap-3 font-mono text-xs tracking-[0.08em] text-ink uppercase">
            <kbd className="border border-rule-strong bg-paper px-3 py-1.5 font-semibold text-ink shadow-[2px_2px_0_0_#111111]">
              ESPACE
            </kbd>
            <span className="text-ink-muted">pour ouvrir</span>
          </div>
        </div>
      </div>

      {/* Pied de page technique minimal */}
      <div className="relative z-10">
        <div className="mb-3 h-px w-full bg-rule" />
        <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.08em] text-ink-muted uppercase">
          <span>01 / ÉDITEUR HYBRIDE</span>
          <span>ESPACE POUR CONTINUER</span>
        </div>
      </div>
    </div>
  );
}
