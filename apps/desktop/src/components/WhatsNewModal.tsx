import { useEffect, useState } from "react";
import { RefreshCw, Sparkles, X } from "lucide-react";
import { APP_VERSION } from "../services/backup";
import { tr, useLanguage } from "../services/i18n";

interface ReleaseEntry {
  version: string;
  dateFr: string;
  dateEn: string;
  badgeFr: string;
  badgeEn: string;
  highlightsFr: { title: string; detail: string }[];
  highlightsEn: { title: string; detail: string }[];
}

const RELEASES: ReleaseEntry[] = [
  {
    version: "Studio + Lab",
    dateFr: "Décembre 2026",
    dateEn: "December 2026",
    badgeFr: "Nouveautés",
    badgeEn: "What's new",
    highlightsFr: [
      {
        title: "Une visite à manipuler",
        detail:
          "Depuis l’accueil, clique sur Revoir les nouveautés pour explorer dix exemples sans modifier tes documents.",
      },
      {
        title: "Laboratoire scientifique",
        detail:
          "Trace deux fonctions, fais pivoter une surface, simule un pendule ou calcule une dérivée avec SymPy.",
      },
      {
        title: "Trois langages",
        detail:
          "Insère /py, /js ou /sql. Les cellules Python proposent des paramètres et une trace à parcourir ligne par ligne.",
      },
      {
        title: "Ton espace",
        detail:
          "Personnalise tes pages avec 50 polices, le mode Zen, des fonds animés, des sons et des palettes jour/nuit.",
      },
    ],
    highlightsEn: [
      {
        title: "An interactive tour",
        detail:
          "Replay the tour from the welcome screen to try ten examples without changing your documents.",
      },
      {
        title: "Science lab",
        detail:
          "Plot two functions, rotate a surface, simulate a pendulum or differentiate an expression with SymPy.",
      },
      {
        title: "Three languages",
        detail:
          "Insert /py, /js or /sql. Python cells include parameter controls and a trace you can explore line by line.",
      },
      {
        title: "Your workspace",
        detail:
          "Customize pages with 50 fonts, Zen mode, animated backgrounds, soundscapes and day/night palettes.",
      },
    ],
  },
  {
    version: "v1.2",
    dateFr: "Nouveau · Décembre 2026",
    dateEn: "New · December 2026",
    badgeFr: "Présentation",
    badgeEn: "Presentation",
    highlightsFr: [
      {
        title: "Superbe Mode Présentation",
        detail:
          "Transforme n’importe quelle feuille en diaporama plein écran avec transitions directionnelles, minuteur, barre de progression, vue grille (G) et rendu LaTeX/Python/Mermaid.",
      },
      {
        title: "Saisie vocale directe (FR / EN)",
        detail:
          "Nouveau bouton « Voix » dans la barre supérieure avec double moteur (Vosk hors-ligne + reconnaissance navigateur FR/EN), indicateur audio en direct et insertion au curseur.",
      },
      {
        title: "Menus Documentation & Nouveautés",
        detail:
          "Un guide complet organisé par catégories avec recherche instantanée et un journal des nouveautés accessible en un clic.",
      },
      {
        title: "Interface bilingue Français & English",
        detail:
          "Bascule instantanément toute l’application entre Français et English depuis l’accueil ou Kinetik Studio.",
      },
    ],
    highlightsEn: [
      {
        title: "Upgraded Presentation Mode",
        detail:
          "Turn any sheet into a fullscreen slide deck with directional transitions, presenter timer, progress bar, slide grid (G), and rich LaTeX/Python/Mermaid rendering.",
      },
      {
        title: "Direct Voice Input (FR / EN)",
        detail:
          "New “Voice” button in the top bar with dual engines (offline Vosk + browser speech recognition in FR/EN), live audio bars, and cursor insertion.",
      },
      {
        title: "Documentation & What’s New menus",
        detail:
          "A structured, searchable reference guide for every feature plus a dedicated changelog modal.",
      },
      {
        title: "Full French & English UI",
        detail:
          "Switch the entire app live between Français and English from onboarding or Kinetik Studio.",
      },
    ],
  },
  {
    version: "v1.1",
    dateFr: "Décembre 2026",
    dateEn: "December 2026",
    badgeFr: "Accueil & macOS",
    badgeEn: "Onboarding & macOS",
    highlightsFr: [
      {
        title: "Thème Obsidian par défaut & aperçu latéral",
        detail:
          "Choisis ton prénom au clavier sans cliquer, prévisualise chaque thème en direct sur une vraie page et découvre Kinetik via les slides animées.",
      },
      {
        title: "Installation macOS en une ligne",
        detail:
          "Archive universelle Apple Silicon & Intel, gestion automatique de la quarantaine Gatekeeper et workflow .dmg.",
      },
    ],
    highlightsEn: [
      {
        title: "Obsidian default theme & live page preview",
        detail:
          "Type your name immediately without clicking, preview every theme live on a real page, and tour Kinetik through animated slides.",
      },
      {
        title: "One-line macOS installer",
        detail:
          "Universal Apple Silicon & Intel launcher, automatic Gatekeeper quarantine removal, and .dmg build workflow.",
      },
    ],
  },
  {
    version: "v1.0",
    dateFr: "Décembre 2026",
    dateEn: "December 2026",
    badgeFr: "Fondations",
    badgeEn: "Foundation",
    highlightsFr: [
      {
        title: "Feuille continue, Python hors-ligne & outils d’étude",
        detail:
          "Cellules Python WebAssembly (NumPy, Matplotlib, Pandas, Turtle), tableur CSV avec graphiques liés, Kanban, cartes de révision et cours interactif sur les intégrales.",
      },
    ],
    highlightsEn: [
      {
        title: "Continuous sheet, offline Python & study tools",
        detail:
          "WebAssembly Python cells (NumPy, Matplotlib, Pandas, Turtle), CSV spreadsheets with linked charts, Kanban boards, spaced flashcards, and interactive integrals course.",
      },
    ],
  },
];

export function WhatsNewModal({
  isOpen,
  onClose,
  onOpenDocs,
}: {
  isOpen: boolean;
  onClose: () => void;
  onOpenDocs?: () => void;
}) {
  const [lang] = useLanguage();
  const [updateState, setUpdateState] = useState<
    | { status: "idle" }
    | { status: "checking" }
    | { status: "latest"; tag: string }
    | { status: "available"; tag: string; url: string }
    | { status: "offline" }
  >({ status: "idle" });

  const checkForUpdates = async () => {
    setUpdateState({ status: "checking" });
    try {
      const res = await fetch(
        "https://api.github.com/repos/ThierGauX/kinetik/releases/latest",
        { headers: { Accept: "application/vnd.github+json" } },
      );
      if (!res.ok) throw new Error("http");
      const data = (await res.json()) as {
        tag_name?: string;
        html_url?: string;
      };
      const tag = (data.tag_name ?? "").replace(/^v/i, "");
      if (tag && tag !== APP_VERSION) {
        setUpdateState({
          status: "available",
          tag: data.tag_name ?? `v${tag}`,
          url:
            data.html_url ??
            "https://github.com/ThierGauX/kinetik/releases/latest",
        });
      } else {
        setUpdateState({ status: "latest", tag: `v${APP_VERSION}` });
      }
    } catch {
      setUpdateState({ status: "offline" });
    }
  };

  useEffect(() => {
    if (isOpen && updateState.status === "idle") {
      void checkForUpdates();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="kinetik-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={tr(lang, "Nouveautés Kinetik", "What's New in Kinetik")}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="kinetik-modal kinetik-news-modal">
        <header className="kinetik-modal-head">
          <div className="kinetik-modal-title">
            <Sparkles size={18} />
            <strong>{tr(lang, "Nouveautés", "What’s New")}</strong>
            <span className="kinetik-badge">v1.2</span>
          </div>
          <button
            type="button"
            className="kinetik-icon-btn"
            onClick={onClose}
            aria-label={tr(lang, "Fermer", "Close")}
          >
            <X size={16} />
          </button>
        </header>

        <div className="kinetik-update-banner">
          <div>
            {updateState.status === "checking" && (
              <span>
                {tr(
                  lang,
                  "Vérification des mises à jour…",
                  "Checking for updates…",
                )}
              </span>
            )}
            {updateState.status === "latest" && (
              <span>
                {tr(
                  lang,
                  `Tu utilises la dernière version (${updateState.tag}).`,
                  `You’re up to date (${updateState.tag}).`,
                )}
              </span>
            )}
            {updateState.status === "available" && (
              <span>
                {tr(
                  lang,
                  "Nouvelle version disponible :",
                  "New release available:",
                )}{" "}
                <a href={updateState.url} target="_blank" rel="noreferrer">
                  <strong>{updateState.tag} ↗</strong>
                </a>
              </span>
            )}
            {updateState.status === "offline" && (
              <span>
                {tr(
                  lang,
                  `Version locale v${APP_VERSION} (mode hors-ligne).`,
                  `Local version v${APP_VERSION} (offline mode).`,
                )}
              </span>
            )}
          </div>
          <button
            type="button"
            className="kinetik-icon-btn"
            onClick={() => void checkForUpdates()}
            title={tr(lang, "Revérifier", "Check again")}
          >
            <RefreshCw size={13} />
          </button>
        </div>

        <div className="kinetik-news-list">
          {RELEASES.map((rel) => {
            const list = lang === "en" ? rel.highlightsEn : rel.highlightsFr;
            return (
              <section key={rel.version} className="kinetik-release-card">
                <div className="kinetik-release-head">
                  <div>
                    <span className="kinetik-release-ver">{rel.version}</span>
                    <span className="kinetik-release-date">
                      {lang === "en" ? rel.dateEn : rel.dateFr}
                    </span>
                  </div>
                  <span className="kinetik-badge">
                    {lang === "en" ? rel.badgeEn : rel.badgeFr}
                  </span>
                </div>
                <div className="kinetik-release-items">
                  {list.map((item) => (
                    <div key={item.title} className="kinetik-release-item">
                      <h3>{item.title}</h3>
                      <p>{item.detail}</p>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {onOpenDocs && (
          <footer className="kinetik-modal-foot">
            <button
              type="button"
              className="kinetik-primary-btn"
              onClick={() => {
                onClose();
                onOpenDocs();
              }}
            >
              {tr(lang, "Ouvrir la documentation →", "Open documentation →")}
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
