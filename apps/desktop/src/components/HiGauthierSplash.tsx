import { appearance, saveAppearance } from "../services/appearance";
import { useEffect, useRef, useState } from "react";
import type { KinetikDocument } from "@kinetik/shared";

import {
  type AppLanguage,
  DEFAULT_THEME,
  LANGUAGES,
  THEMES,
  preference,
  remember,
} from "../services/preferences";
import { useLanguage } from "../services/i18n";

type Phase = "name" | "theme" | "tour" | "hi" | "summary";

interface TourSlide {
  badge: string;
  title: string;
  summary: string;
  tip: string;
  exampleTitle: string;
  example: React.ReactNode;
}

const COPY: Record<
  AppLanguage,
  {
    skip: string;
    askName: string;
    namePlaceholder: string;
    nameHint: string;
    continueBtn: string;
    hiWord: string;
    helloStep: (n: string) => string;
    chooseTheme: string;
    themeHint: string;
    backName: string;
    discoverBtn: string;
    prevBtn: string;
    nextBtn: string;
    startBtn: string;
    previewBadge: string;
    previewTitle: string;
    previewBodyA: string;
    previewBodyB: string;
    previewRun: string;
    previewFooterA: string;
    previewFooterB: string;
    lastSession: string;
    welcome: (n: string) => string;
    untitled: string;
    firstPage: string;
    resumeBtn: string;
    emptyHint: string;
    myDocsBtn: string;
    reviewTour: string;
    editName: string;
    storageWarn: string;
    wordsLabel: (w: number, b: number) => string;
    slides: TourSlide[];
  }
> = {
  fr: {
    skip: "Passer ↗",
    askName: "Comment t’appelles-tu ?",
    namePlaceholder: "Ton prénom",
    nameHint: "Ton prénom reste sur cet appareil.",
    continueBtn: "Continuer →",
    hiWord: "Hi",
    helloStep: (n) => `Bonjour ${n} · Étape 2 sur 3`,
    chooseTheme: "Choisis ton thème",
    themeHint:
      "Obsidian est activé par défaut. Clique sur un thème pour voir son rendu réel sur une page.",
    backName: "← Prénom",
    discoverBtn: "Découvrir Kinetik →",
    prevBtn: "← Précédent",
    nextBtn: "Suivant →",
    startBtn: "Commencer →",
    previewBadge: "Aperçu réel",
    previewTitle: "Intégrales & Python",
    previewBodyA: "L’aire sous la courbe sur [a, b] s’écrit",
    previewBodyB: "et se vérifie en un clic.",
    previewRun: "▶ Exécuter",
    previewFooterA: "3 blocs · Enregistré",
    previewFooterB: "100% hors-ligne",
    lastSession: "Dernière session · ",
    welcome: (n) => `Bienvenue dans Kinetik, ${n}`,
    untitled: "Sans titre",
    firstPage: "Ta première page.",
    resumeBtn: "Reprendre →",
    emptyHint: "Choisis un modèle ou commence sur une feuille vierge.",
    myDocsBtn: "Mes documents ↗",
    reviewTour: "Thème & visite guidée",
    editName: "Modifier mon prénom",
    storageWarn: "Prénom non enregistré · stockage indisponible",
    wordsLabel: (w, b) =>
      `${w} mot${w !== 1 ? "s" : ""} · ${b} bloc${b !== 1 ? "s" : ""}`,
    slides: [
      {
        badge: "01 / 06 · Édition clavier",
        title: "Écris vite avec / et Ctrl/Cmd + K",
        summary:
          "Tape / sur n’importe quelle ligne pour insérer un titre, une formule LaTeX, un schéma ou un bloc. Ouvre la palette Ctrl/Cmd + K pour tout piloter sans quitter le clavier.",
        tip: "Ton curseur reprend exactement au dernier mot à la réouverture.",
        exampleTitle: "Exemple · Commande /maths",
        example: (
          <div className="tour-demo">
            <div className="tour-demo-cmd">
              <span className="tour-kbd">/maths</span>
              <span>→</span>
              <code>\int_a^b f(x)\,dx = F(b) - F(a)</code>
            </div>
            <div className="tour-demo-result">
              ∫<sub>a</sub><sup>b</sup> f(x) dx = F(b) − F(a)
            </div>
          </div>
        ),
      },
      {
        badge: "02 / 06 · Python hors-ligne",
        title: "Exécute du Python scientifique sans connexion",
        summary:
          "Insère une cellule Python (/python) avec NumPy, Matplotlib, Pandas ou Turtle. Tout s’exécute localement dans ton navigateur ou sur le moteur du PC.",
        tip: "Idéal pour tester un calcul ou tracer une courbe directement dans ton cours.",
        exampleTitle: "Exemple · Courbe sinusoïdale",
        example: (
          <div className="tour-demo tour-demo-split">
            <pre className="tour-code">{`import numpy as np
x = np.linspace(0, 6.28, 80)
y = np.sin(x)
plt.plot(x, y)`}</pre>
            <svg viewBox="0 0 160 64" className="tour-svg" aria-hidden="true">
              <line x1="8" y1="32" x2="152" y2="32" stroke="currentColor" strokeOpacity="0.25" />
              <path
                d="M 10 32 Q 28 6, 46 32 T 82 32 T 118 32 T 150 32"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
              />
            </svg>
          </div>
        ),
      },
      {
        badge: "03 / 06 · Tableur & données liées",
        title: "Tableaux CSV, formules et texte dynamique",
        summary:
          "Importe un fichier CSV, calcule des totaux avec des formules (=SOMME), génère un graphique lié et insère la valeur d’une cellule dans un paragraphe.",
        tip: "Modifie une cellule : le graphique et le texte se mettent à jour ensemble.",
        exampleTitle: "Exemple · Budget relié au texte",
        example: (
          <div className="tour-demo">
            <table className="tour-table">
              <thead>
                <tr>
                  <th>Poste</th>
                  <th>Montant</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Capteurs</td>
                  <td>85 €</td>
                </tr>
                <tr>
                  <td>Batterie</td>
                  <td>60 €</td>
                </tr>
                <tr className="tour-table-total">
                  <td>Total (=SOMME)</td>
                  <td>145 €</td>
                </tr>
              </tbody>
            </table>
            <div className="tour-demo-note">
              Dans ta phrase : « Coût total estimé : <strong>145 €</strong> »
            </div>
          </div>
        ),
      },
      {
        badge: "04 / 06 · Organisation & révisions",
        title: "Kanban, agenda et cartes de révision",
        summary:
          "Range tes feuilles par dossiers et étiquettes, relie tes pages avec [[Lien]], gère tes tâches en Kanban et transforme tes notes en cartes de révision espacées.",
        tip: "Les cartes oubliées reviennent en priorité lors de ta prochaine session.",
        exampleTitle: "Exemple · Carte & tableau Kanban",
        example: (
          <div className="tour-demo tour-demo-split">
            <div className="tour-flashcard">
              <span className="tour-pill">Question</span>
              <strong>Primitive de cos(x) ?</strong>
              <small>Réponse : sin(x) + C</small>
            </div>
            <div className="tour-kanban">
              <div>
                <span>À faire</span>
                <em>Fiches ch.3</em>
              </div>
              <div>
                <span>En cours</span>
                <em>TP Python</em>
              </div>
              <div>
                <span>Fait ✓</span>
                <em>Intégrales</em>
              </div>
            </div>
          </div>
        ),
      },
      {
        badge: "05 / 06 · Mode Présentation 16:9",
        title: "Diaporama 16:9, notes orateur & Python en direct",
        summary:
          "Un clic sur « Présenter » découpe automatiquement ton cours en vraies slides 16:9 identiques avec pointeur laser (L), révélation progressive (B), notes orateur (N), Python en direct et export PDF 16:9.",
        tip: "Chaque slide garde exactement la même taille, avec vue grille (G) et plein écran (F).",
        exampleTitle: "Exemple · Diaporama & présentateur",
        example: (
          <div className="tour-demo tour-demo-split">
            <div className="tour-flashcard">
              <span className="tour-pill">Slide 02 / 05 · 16:9 · 01:24</span>
              <strong>Théorème fondamental</strong>
              <small>L laser · B pas-à-pas · N notes · PDF 16:9</small>
            </div>
            <div className="tour-exports">
              <span>Slides 16:9 fixes</span>
              <span>Notes orateur</span>
              <span>Python en direct</span>
              <span>Export PDF 16:9</span>
            </div>
          </div>
        ),
      },
      {
        badge: "06 / 06 · Voix, Sommaire, Sauvegarde & Docs",
        title: "Dicte (Alt+V), navigue au sommaire et sauvegarde tout",
        summary:
          "Dicte avec ponctuation vocale (Alt+V), navigue dans les longs cours grâce au sommaire flottant, importe des fichiers .md, sauvegarde tout ton espace en 1 clic et consulte Documentation & Nouveautés.",
        tip: "Bascule toute l’application entre Français et English à tout moment.",
        exampleTitle: "Exemple · Voix, sauvegarde & sommaire",
        example: (
          <div className="tour-demo">
            <div className="tour-demo-cmd">
              <span className="tour-kbd">Alt + V</span>
              <span>« Intégrale virgule à la ligne » →</span>
              <strong>Inséré &amp; ponctué</strong>
            </div>
            <div className="tour-exports">
              <span>Sommaire flottant</span>
              <span>Import .md &amp; .ipynb</span>
              <span>Backup complet</span>
              <span>Docs &amp; Nouveautés</span>
            </div>
          </div>
        ),
      },
    ],
  },
  en: {
    skip: "Skip ↗",
    askName: "What’s your name?",
    namePlaceholder: "Your first name",
    nameHint: "Your name stays locally on this device.",
    continueBtn: "Continue →",
    hiWord: "Hi",
    helloStep: (n) => `Hello ${n} · Step 2 of 3`,
    chooseTheme: "Choose your theme",
    themeHint:
      "Obsidian is active by default. Click any theme to preview it live on a real page.",
    backName: "← Name",
    discoverBtn: "Explore Kinetik →",
    prevBtn: "← Previous",
    nextBtn: "Next →",
    startBtn: "Get started →",
    previewBadge: "Live preview",
    previewTitle: "Integrals & Python",
    previewBodyA: "The area under the curve on [a, b] is written",
    previewBodyB: "and verified in one click.",
    previewRun: "▶ Run",
    previewFooterA: "3 blocks · Saved",
    previewFooterB: "100% offline",
    lastSession: "Last session · ",
    welcome: (n) => `Welcome to Kinetik, ${n}`,
    untitled: "Untitled",
    firstPage: "Your first page.",
    resumeBtn: "Resume →",
    emptyHint: "Pick a template or start with a blank sheet.",
    myDocsBtn: "My documents ↗",
    reviewTour: "Theme & guided tour",
    editName: "Change my name",
    storageWarn: "Name not saved · storage unavailable",
    wordsLabel: (w, b) =>
      `${w} word${w !== 1 ? "s" : ""} · ${b} block${b !== 1 ? "s" : ""}`,
    slides: [
      {
        badge: "01 / 06 · Keyboard-first",
        title: "Write fast with / and Ctrl/Cmd + K",
        summary:
          "Type / on any line to insert headings, LaTeX math, diagrams, or blocks. Open the Ctrl/Cmd + K palette to control everything without leaving your keyboard.",
        tip: "Your cursor resumes at the exact last word when you reopen.",
        exampleTitle: "Example · /maths command",
        example: (
          <div className="tour-demo">
            <div className="tour-demo-cmd">
              <span className="tour-kbd">/maths</span>
              <span>→</span>
              <code>\int_a^b f(x)\,dx = F(b) - F(a)</code>
            </div>
            <div className="tour-demo-result">
              ∫<sub>a</sub><sup>b</sup> f(x) dx = F(b) − F(a)
            </div>
          </div>
        ),
      },
      {
        badge: "02 / 06 · Offline Python",
        title: "Run scientific Python with zero internet",
        summary:
          "Insert a Python cell (/python) powered by NumPy, Matplotlib, Pandas, or Turtle. Everything executes locally in your browser or on the local engine.",
        tip: "Perfect for testing calculations and plotting curves inside your notes.",
        exampleTitle: "Example · Sine wave plot",
        example: (
          <div className="tour-demo tour-demo-split">
            <pre className="tour-code">{`import numpy as np
x = np.linspace(0, 6.28, 80)
y = np.sin(x)
plt.plot(x, y)`}</pre>
            <svg viewBox="0 0 160 64" className="tour-svg" aria-hidden="true">
              <line x1="8" y1="32" x2="152" y2="32" stroke="currentColor" strokeOpacity="0.25" />
              <path
                d="M 10 32 Q 28 6, 46 32 T 82 32 T 118 32 T 150 32"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
              />
            </svg>
          </div>
        ),
      },
      {
        badge: "03 / 06 · Spreadsheets & linked text",
        title: "CSV tables, formulas, and live cell references",
        summary:
          "Import a CSV file, compute totals with formulas (=SUM), build a linked chart, and embed any cell value directly inside a sentence.",
        tip: "Edit one cell: your chart and paragraph update together.",
        exampleTitle: "Example · Budget linked to prose",
        example: (
          <div className="tour-demo">
            <table className="tour-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Sensors</td>
                  <td>€85</td>
                </tr>
                <tr>
                  <td>Battery</td>
                  <td>€60</td>
                </tr>
                <tr className="tour-table-total">
                  <td>Total (=SUM)</td>
                  <td>€145</td>
                </tr>
              </tbody>
            </table>
            <div className="tour-demo-note">
              In your text: “Estimated total cost: <strong>€145</strong>”
            </div>
          </div>
        ),
      },
      {
        badge: "04 / 06 · Study & planning",
        title: "Kanban, task agenda, and spaced flashcards",
        summary:
          "Organize sheets in folders and tags, link pages with [[Link]], track tasks on a Kanban board, and turn notes into spaced-repetition flashcards.",
        tip: "Forgotten cards automatically come back first next session.",
        exampleTitle: "Example · Flashcard & Kanban board",
        example: (
          <div className="tour-demo tour-demo-split">
            <div className="tour-flashcard">
              <span className="tour-pill">Question</span>
              <strong>Antiderivative of cos(x)?</strong>
              <small>Answer: sin(x) + C</small>
            </div>
            <div className="tour-kanban">
              <div>
                <span>To do</span>
                <em>Ch.3 notes</em>
              </div>
              <div>
                <span>Doing</span>
                <em>Python lab</em>
              </div>
              <div>
                <span>Done ✓</span>
                <em>Integrals</em>
              </div>
            </div>
          </div>
        ),
      },
      {
        badge: "05 / 06 · 16:9 Presentation Mode",
        title: "Uniform 16:9 slides, speaker notes & live Python",
        summary:
          "Click “Present” to auto-paginate your sheet into crisp uniform 16:9 slides with laser pointer (L), step-by-step reveal (B), speaker notes (N), live Python execution, and 16:9 PDF export.",
        tip: "Every slide stays locked to the exact same 16:9 frame with grid (G) & fullscreen (F).",
        exampleTitle: "Example · Deck & presenter tools",
        example: (
          <div className="tour-demo tour-demo-split">
            <div className="tour-flashcard">
              <span className="tour-pill">Slide 02 / 05 · 16:9 · 01:24</span>
              <strong>Fundamental Theorem</strong>
              <small>L laser · B step reveal · N notes · 16:9 PDF</small>
            </div>
            <div className="tour-exports">
              <span>Fixed 16:9 slides</span>
              <span>Speaker notes</span>
              <span>Live Python</span>
              <span>16:9 PDF export</span>
            </div>
          </div>
        ),
      },
      {
        badge: "06 / 06 · Voice, Outline, Backup & Docs",
        title: "Dictate (Alt+V), jump via outline, and back up everything",
        summary:
          "Dictate with spoken punctuation (Alt+V), jump across long notes with the floating outline, import .md files, export a full workspace backup, and browse Docs & What’s New.",
        tip: "Switch the entire interface between Français and English anytime.",
        exampleTitle: "Example · Voice, backup & outline",
        example: (
          <div className="tour-demo">
            <div className="tour-demo-cmd">
              <span className="tour-kbd">Alt + V</span>
              <span>“Integral comma new line” →</span>
              <strong>Inserted &amp; punctuated</strong>
            </div>
            <div className="tour-exports">
              <span>Floating outline</span>
              <span>.md &amp; .ipynb import</span>
              <span>Full backup</span>
              <span>Docs &amp; What’s New</span>
            </div>
          </div>
        ),
      },
    ],
  },
};

export function HiGauthierSplash({
  last,
  onDismiss,
  onDocuments,
  onResume,
}: {
  last: KinetikDocument | null;
  onDismiss: () => void;
  onDocuments: () => void;
  onResume: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(() => preference("name") ?? "");
  const [draft, setDraft] = useState(name);
  const [lang, setLang] = useLanguage();
  const [selectedTheme, setSelectedTheme] = useState(
    () => document.documentElement.dataset.theme ?? DEFAULT_THEME,
  );
  const [slideIndex, setSlideIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<"next" | "prev">("next");
  const [phase, setPhase] = useState<Phase>(() => {
    if (!preference("name")) return "name";
    if (!preference("onboarded")) return "theme";
    return "hi";
  });
  const [failed, setFailed] = useState(false);

  const t = COPY[lang];
  const afterHiPhase = (): Phase => (preference("onboarded") ? "summary" : "theme");

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    if (phase === "name") {
      requestAnimationFrame(() => nameInputRef.current?.focus());
    }
    return () => el.close();
  }, []);

  useEffect(() => {
    if (phase !== "name") return;
    requestAnimationFrame(() => nameInputRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      const input = nameInputRef.current;
      if (!input || document.activeElement === input) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.length === 1) {
        event.preventDefault();
        input.focus();
        setDraft((prev) => (prev + event.key).slice(0, 32));
      } else if (event.key === "Backspace") {
        event.preventDefault();
        input.focus();
        setDraft((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase]);

  useEffect(() => {
    if (phase !== "hi") return;
    const timer = setTimeout(() => setPhase(afterHiPhase()), 3000);
    return () => clearTimeout(timer);
  }, [phase]);

  const goToSlide = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(t.slides.length - 1, nextIndex));
    if (clamped === slideIndex) return;
    setSlideDir(clamped > slideIndex ? "next" : "prev");
    setSlideIndex(clamped);
  };

  useEffect(() => {
    if (phase !== "tour") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        goToSlide(slideIndex + 1);
      } else if (event.key === "ArrowLeft") {
        goToSlide(slideIndex - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, slideIndex, t.slides.length]);

  const applyTheme = (themeId: string) => {
    setSelectedTheme(themeId);
    saveAppearance({ ...appearance(), schedule: false, custom: false }, themeId);
    remember("theme", themeId);
  };

  const finishOnboarding = () => {
    remember("theme", selectedTheme);
    remember("onboarded", "1");
    setPhase("summary");
  };

  const skipAll = () => {
    remember("theme", selectedTheme);
    if (name) remember("onboarded", "1");
    onDismiss();
  };

  const words =
    last?.blocks.reduce(
      (sum, block) =>
        sum +
        ("content" in block ? (block.content.match(/\S+/gu)?.length ?? 0) : 0),
      0,
    ) ?? 0;

  const slide = t.slides[slideIndex] ?? t.slides[0]!;

  return (
    <dialog
      ref={dialog}
      className="launch"
      aria-label="Kinetik"
      onCancel={(event) => {
        event.preventDefault();
        if (name) skipAll();
      }}
    >
      <header className="launch-header">
        <span className="launch-brand">
          <span className="kinetic-orb" aria-hidden="true" />
          <strong>kinetik®</strong>
        </span>
        <span className="launch-header-right">
          <span className="lang-switch" role="group" aria-label="Language">
            {LANGUAGES.map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={lang === l.id}
                className={lang === l.id ? "is-active" : ""}
                onClick={() => setLang(l.id)}
              >
                {l.short}
              </button>
            ))}
          </span>
          {name && <button onClick={skipAll}>{t.skip}</button>}
        </span>
      </header>
      <main>
        {phase === "name" ? (
          <form
            key="phase-name"
            className="arrival"
            onSubmit={(event) => {
              event.preventDefault();
              if (!draft.trim()) return;
              const trimmed = draft.trim();
              setFailed(!remember("name", trimmed));
              setName(trimmed);
              if (!preference("theme")) {
                applyTheme(DEFAULT_THEME);
              }
              setPhase("hi");
            }}
          >
            <label htmlFor="nickname">{t.askName}</label>
            <input
              ref={nameInputRef}
              id="nickname"
              autoFocus
              maxLength={32}
              autoComplete="given-name"
              placeholder={t.namePlaceholder}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <p>{t.nameHint}</p>
            <button className="launch-action" disabled={!draft.trim()}>
              {t.continueBtn}
            </button>
          </form>
        ) : phase === "theme" ? (
          <section
            key="phase-theme"
            className="arrival onboarding-panel onboarding-panel-wide"
            aria-live="polite"
          >
            <small>{t.helloStep(name)}</small>
            <h1 className="onboarding-title">{t.chooseTheme}</h1>
            <p>{t.themeHint}</p>
            <div className="theme-layout">
              <div className="theme-grid" role="radiogroup" aria-label={t.chooseTheme}>
                {THEMES.map((themeItem) => {
                  const active = selectedTheme === themeItem.id;
                  return (
                    <button
                      key={themeItem.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`theme-card${active ? " is-selected" : ""}`}
                      onClick={() => applyTheme(themeItem.id)}
                    >
                      <span
                        className="theme-swatch"
                        style={{ background: themeItem.bg, borderColor: themeItem.accent }}
                      >
                        <i style={{ background: themeItem.accent }} />
                      </span>
                      <span className="theme-meta">
                        <strong>{themeItem.label}</strong>
                        <small>
                          {lang === "en" ? themeItem.descEn : themeItem.desc}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
              <aside className="theme-preview-desk" aria-label={selectedTheme}>
                <div className="theme-preview-topbar">
                  <span>kinetik® · {selectedTheme}</span>
                  <span className="theme-preview-badge">{t.previewBadge}</span>
                </div>
                <div key={selectedTheme} className="theme-preview-page">
                  <div className="theme-preview-h1">{t.previewTitle}</div>
                  <div className="theme-preview-text">
                    {t.previewBodyA}{" "}
                    <span className="theme-preview-hl">∫ f(x) dx</span>{" "}
                    {t.previewBodyB}
                  </div>
                  <div className="theme-preview-code">
                    <div className="theme-preview-code-head">
                      <span>Python</span>
                      <span className="theme-preview-run">{t.previewRun}</span>
                    </div>
                    <code>area = np.trapezoid(y, x)</code>
                  </div>
                  <div className="theme-preview-footer">
                    <span>{t.previewFooterA}</span>
                    <span>{t.previewFooterB}</span>
                  </div>
                </div>
              </aside>
            </div>
            <div className="onboarding-actions">
              <button type="button" onClick={() => setPhase("name")}>
                {t.backName}
              </button>
              <button
                type="button"
                className="launch-action"
                onClick={() => {
                  setSlideDir("next");
                  setSlideIndex(0);
                  setPhase("tour");
                }}
              >
                {t.discoverBtn}
              </button>
            </div>
          </section>
        ) : phase === "tour" ? (
          <section
            key="phase-tour"
            className="arrival onboarding-panel tour-panel"
            aria-live="polite"
          >
            <div className="tour-progress-bar" aria-hidden="true">
              <span
                style={{ width: `${((slideIndex + 1) / t.slides.length) * 100}%` }}
              />
            </div>
            <div key={slideIndex} className={`tour-slide-stage is-${slideDir}`}>
              <small>{slide.badge}</small>
              <h1 className="onboarding-title">{slide.title}</h1>
              <p className="tour-summary">{slide.summary}</p>
              <div className="tour-example-card">
                <div className="tour-example-label">{slide.exampleTitle}</div>
                {slide.example}
                <div className="tour-tip">{slide.tip}</div>
              </div>
            </div>
            <div className="tour-dots" role="tablist" aria-label="Slides">
              {t.slides.map((s, idx) => (
                <button
                  key={s.badge}
                  type="button"
                  role="tab"
                  aria-selected={idx === slideIndex}
                  aria-label={`${idx + 1}: ${s.title}`}
                  className={`tour-dot${idx === slideIndex ? " is-active" : ""}`}
                  onClick={() => goToSlide(idx)}
                />
              ))}
            </div>
            <div className="onboarding-actions">
              <button
                type="button"
                onClick={() =>
                  slideIndex === 0 ? setPhase("theme") : goToSlide(slideIndex - 1)
                }
              >
                {t.prevBtn}
              </button>
              {slideIndex < t.slides.length - 1 ? (
                <button
                  type="button"
                  className="launch-action"
                  onClick={() => goToSlide(slideIndex + 1)}
                >
                  {t.nextBtn}
                </button>
              ) : (
                <button
                  type="button"
                  className="launch-action"
                  onClick={finishOnboarding}
                >
                  {t.startBtn}
                </button>
              )}
            </div>
          </section>
        ) : phase === "hi" ? (
          <button className="hello" onClick={() => setPhase(afterHiPhase())}>
            {t.hiWord} <em>{name}</em>
            <span>.</span>
          </button>
        ) : (
          <section key="phase-summary" className="arrival" aria-live="polite">
            <small>
              {last
                ? t.lastSession +
                  new Date(last.updatedAtIso).toLocaleString(
                    lang === "en" ? "en-US" : "fr-FR",
                    {
                      dateStyle: "medium",
                      timeStyle: "short",
                    },
                  )
                : t.welcome(name)}
            </small>
            <h1>{last ? last.title || t.untitled : t.firstPage}</h1>
            {last ? (
              <>
                <p>{t.wordsLabel(words, last.blocks.length)}</p>
                <button
                  autoFocus
                  className="launch-action"
                  onClick={() => onResume(last.id)}
                >
                  {t.resumeBtn}
                </button>
              </>
            ) : (
              <p>{t.emptyHint}</p>
            )}
            <button
              className={last ? "" : "launch-action"}
              onClick={onDocuments}
            >
              {t.myDocsBtn}
            </button>
          </section>
        )}
      </main>
      <footer className="launch-footer">
        <span>{failed ? t.storageWarn : "KINETIK / STUDIO"}</span>
        {phase === "summary" && (
          <span className="launch-footer-actions">
            <button
              type="button"
              onClick={() => {
                setSlideIndex(0);
                setPhase("theme");
              }}
            >
              {t.reviewTour}
            </button>
            <button type="button" onClick={() => setPhase("name")}>
              {t.editName}
            </button>
          </span>
        )}
      </footer>
    </dialog>
  );
}
