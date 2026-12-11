import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { ArrowRight, Cpu, Sparkles, Wifi, Zap } from "lucide-react";

interface HiGauthierSplashProps {
  readonly isOpen: boolean;
  readonly onDismiss: () => void;
}

const GREETING_LETTERS = Array.from("Hi Gauthier.");

/**
 * Écran d'accueil cinétique signature affiché en grand à chaque lancement de Kinetik.
 * Révélation lettre par lettre 3D spring + halo aurora GPU + particules subtiles.
 */
export function HiGauthierSplash({ isOpen, onDismiss }: HiGauthierSplashProps) {
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setExiting(false);
      return undefined;
    }

    // Salve légère et classe de particules aux couleurs Kinetik à l'apparition du point final
    const burstTimer = window.setTimeout(() => {
      try {
        void confetti({
          particleCount: 38,
          spread: 64,
          origin: { y: 0.52 },
          colors: ["#38BDF8", "#C084FC", "#34D399", "#F4F7FB"],
          disableForReducedMotion: true,
        });
      } catch {
        // Ignore en environnement headless sans canvas 2D
      }
    }, 680);

    return () => window.clearTimeout(burstTimer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || paused) return undefined;
    const autoTimer = window.setTimeout(() => {
      triggerClose();
    }, 3800);
    return () => window.clearTimeout(autoTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, paused]);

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

  const triggerClose = () => {
    setExiting(true);
    window.setTimeout(() => {
      onDismiss();
    }, 420);
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bienvenue dans Kinetik — Hi Gauthier."
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-surface px-6 transition-all duration-400 ${
        exiting ? "pointer-events-none scale-105 opacity-0" : "scale-100 opacity-100"
      }`}
    >
      {/* Orbes lumineux Aurora animés en arrière-plan */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-32 h-[30rem] w-[30rem] rounded-full opacity-30 blur-3xl kinetik-aurora-orb-a"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -bottom-32 h-[32rem] w-[32rem] rounded-full opacity-25 blur-3xl kinetik-aurora-orb-b"
      />

      {/* Grille cinétique subtile */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06] kinetik-splash-grid"
      />

      {/* Contenu principal centré */}
      <div className="relative z-10 flex max-w-4xl flex-col items-center text-center">
        {/* Badge supérieur animé */}
        <div className="kinetik-fade-up mb-6 inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent-soft px-4 py-1.5 text-xs font-semibold tracking-wider text-accent uppercase shadow-lg">
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kinetik Studio • Linux &amp; macOS</span>
        </div>

        {/* Titre Géant Cinétique : Hi Gauthier. */}
        <h1
          aria-label="Hi Gauthier."
          className="flex flex-wrap items-baseline justify-center text-6xl font-black tracking-tight select-none sm:text-8xl md:text-9xl"
        >
          {GREETING_LETTERS.map((char, idx) => {
            const isSpace = char === " ";
            const isDot = char === ".";
            const isName = idx >= 3 && !isDot;
            return (
              <span
                key={`${char}-${idx}`}
                style={{ animationDelay: `${idx * 46}ms` }}
                className={`kinetik-letter-spring inline-block ${
                  isSpace ? "w-5 sm:w-8" : ""
                } ${
                  isDot
                    ? "text-accent drop-shadow-[0_0_24px_var(--accent)]"
                    : isName
                      ? "kinetik-gradient-text"
                      : "text-text-primary"
                }`}
              >
                {isSpace ? "\u00A0" : char}
              </span>
            );
          })}
        </h1>

        {/* Sous-titre & Piliers actifs */}
        <p
          style={{ animationDelay: "580ms" }}
          className="kinetik-fade-up mt-6 max-w-xl text-base text-text-secondary sm:text-lg"
        >
          Ton espace de documents vivants est prêt — écriture fluide, cellules Python
          Jupyter, variables dynamiques et collaboration LAN avec{" "}
          <strong className="font-semibold text-text-primary">Aubin</strong>.
        </p>

        {/* Puces de statut animées en cascade */}
        <div
          style={{ animationDelay: "740ms" }}
          className="kinetik-fade-up mt-7 flex flex-wrap items-center justify-center gap-2.5 text-xs"
        >
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel/90 px-3 py-1.5 text-text-primary">
            <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Éditeur Blocs, Slash, LaTeX &amp; Mermaid</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel/90 px-3 py-1.5 text-text-primary">
            <Cpu className="h-3.5 w-3.5 text-status-ok" aria-hidden="true" />
            <span>Kernel Python &amp; .ipynb</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel/90 px-3 py-1.5 text-text-primary">
            <Wifi className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Duo LAN Pair-à-Pair</span>
          </span>
        </div>

        {/* Bouton d'entrée immédiate */}
        <div
          style={{ animationDelay: "900ms" }}
          className="kinetik-fade-up mt-10 flex flex-col items-center gap-3"
        >
          <button
            type="button"
            onClick={triggerClose}
            className="group inline-flex items-center gap-2.5 rounded-2xl bg-accent px-7 py-3.5 text-sm font-bold text-accent-fg shadow-xl transition hover:scale-[1.03] active:scale-[0.99]"
          >
            <span>Entrer dans l&apos;atelier</span>
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </button>
          <span className="font-mono text-[11px] text-text-muted">
            {paused
              ? "Animation en pause au survol • Appuie sur Entrée pour ouvrir"
              : "Ouverture automatique… (ou appuie sur Entrée)"}
          </span>
        </div>
      </div>

      {/* Barre de progression fluide en bas */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-0 h-1 w-full bg-elevated overflow-hidden"
      >
        <div
          className={`h-full bg-accent ${paused ? "" : "kinetik-splash-progress"}`}
        />
      </div>
    </div>
  );
}
