import Discovery, { Orbit, TOUR_EDITION } from "./Discovery";
import { KinetikLogo } from "./brand";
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
    themeHint: "Essaie une palette. Tu pourras la modifier dans le Studio.",
    backName: "← Prénom",
    discoverBtn: "Découvrir les nouveautés →",
    previewBadge: "Aperçu réel",
    previewTitle: "Intégrales & Python",
    previewBodyA: "Pour f(x) = x, on estime",
    previewBodyB: "par la méthode des rectangles.",
    previewRun: "≈ 0,495",
    previewFooterA: "3 blocs · Enregistré",
    previewFooterB: "100% hors-ligne",
    lastSession: "Dernière session · ",
    welcome: (n) => `Bienvenue dans Kinetik, ${n}`,
    untitled: "Sans titre",
    firstPage: "Ta première page.",
    resumeBtn: "Reprendre →",
    emptyHint: "Choisis un modèle ou commence sur une feuille vierge.",
    myDocsBtn: "Mes documents ↗",
    reviewTour: "Revoir les nouveautés",
    editName: "Modifier mon prénom",
    storageWarn: "Prénom non enregistré · stockage indisponible",
    wordsLabel: (w, b) =>
      `${w} mot${w !== 1 ? "s" : ""} · ${b} bloc${b !== 1 ? "s" : ""}`,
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
    themeHint: "Try a palette. You can change it later in Studio.",
    backName: "← Name",
    discoverBtn: "Explore what’s new →",
    previewBadge: "Live preview",
    previewTitle: "Integrals & Python",
    previewBodyA: "For f(x) = x, estimate",
    previewBodyB: "using rectangles.",
    previewRun: "≈ 0.495",
    previewFooterA: "3 blocks · Saved",
    previewFooterB: "100% offline",
    lastSession: "Last session · ",
    welcome: (n) => `Welcome to Kinetik, ${n}`,
    untitled: "Untitled",
    firstPage: "Your first page.",
    resumeBtn: "Resume →",
    emptyHint: "Pick a template or start with a blank sheet.",
    myDocsBtn: "My documents ↗",
    reviewTour: "Replay the tour",
    editName: "Change my name",
    storageWarn: "Name not saved · storage unavailable",
    wordsLabel: (w, b) =>
      `${w} word${w !== 1 ? "s" : ""} · ${b} block${b !== 1 ? "s" : ""}`,
  },
};

export function HiGauthierSplash({
  last,
  onDismiss,
  onDocuments,
  onResume,
  onNew,
}: {
  last: KinetikDocument | null;
  onDismiss: () => void;
  onDocuments: () => void;
  onResume: (id: string) => void;
  onNew: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(() => preference("name") ?? "");
  const [draft, setDraft] = useState(name);
  const [lang, setLang] = useLanguage();
  const [selectedTheme, setSelectedTheme] = useState(
    () => document.documentElement.dataset.theme ?? DEFAULT_THEME,
  );
  const [phase, setPhase] = useState<Phase>(() => {
    return name ? "hi" : "name";
  });
  const [failed, setFailed] = useState(false);

  const t = COPY[lang];
  useEffect(() => {
    if (dialog.current) dialog.current.scrollTop = 0;
  }, [phase]);
  const afterHiPhase = (): Phase =>
    !preference("onboarded")
      ? "theme"
      : preference("tourEdition") === TOUR_EDITION
        ? "summary"
        : "tour";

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
    const timer = setTimeout(() => setPhase(afterHiPhase()), 1450);
    return () => clearTimeout(timer);
  }, [phase]);

  const applyTheme = (themeId: string) => {
    setSelectedTheme(themeId);
    saveAppearance(
      { ...appearance(), schedule: false, custom: false },
      themeId,
    );
    remember("theme", themeId);
  };

  const finishOnboarding = () => {
    remember("tourEdition", TOUR_EDITION);
    remember("onboarded", "1");
    setPhase("summary");
  };

  const skipAll = () => {
    if (name) {
      remember("onboarded", "1");
      remember("tourEdition", TOUR_EDITION);
    }
    onDismiss();
  };

  const words =
    last?.blocks.reduce(
      (sum, block) =>
        sum +
        ("content" in block ? (block.content.match(/\S+/gu)?.length ?? 0) : 0),
      0,
    ) ?? 0;

  return (
    <dialog
      ref={dialog}
      className="launch"
      data-phase={phase}
      aria-label="Kinetik"
      onCancel={(event) => {
        event.preventDefault();
        if (name) skipAll();
      }}
    >
      <header className="launch-header">
        <span className="launch-brand">
          <span className="kinetic-orb" aria-hidden="true" />
          <KinetikLogo variant="full" theme="dark" size={30} animated />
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
            className="arrival name-stage"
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
            <div className="name-intro">
              <small>
                {lang === "fr"
                  ? "Bienvenue dans Kinetik"
                  : "Welcome to Kinetik"}
                　/　01
              </small>
              <div className="audience">
                <strong>
                  {lang === "fr"
                    ? "L’atelier des collégiens, des étudiants et des ingénieurs."
                    : "A workspace for school and university students and engineers."}
                </strong>
                <div>
                  {(lang === "fr"
                    ? ["Planifie", "Calcule", "Révise"]
                    : ["Plan", "Calculate", "Review"]
                  ).map((word) => (
                    <span key={word}>{word}</span>
                  ))}
                </div>
              </div>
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
            </div>
            <Orbit />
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
              <div
                className="theme-grid"
                role="radiogroup"
                aria-label={t.chooseTheme}
              >
                {THEMES.map((themeItem) => {
                  const active = selectedTheme === themeItem.id;
                  return (
                    <button
                      key={themeItem.id}
                      type="button"
                      role="radio"
                      title={lang === "en" ? themeItem.descEn : themeItem.desc}
                      tabIndex={active ? 0 : -1}
                      onKeyDown={(event) => {
                        const buttons =
                          event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                            '[role="radio"]',
                          );
                        if (!buttons) return;
                        const delta = (
                          {
                            ArrowRight: 1,
                            ArrowLeft: -1,
                            ArrowUp: -4,
                            ArrowDown: 4,
                          } as Record<string, number>
                        )[event.key];
                        if (!delta) return;
                        event.preventDefault();
                        const next =
                          (Array.from(buttons).indexOf(event.currentTarget) +
                            delta +
                            buttons.length) %
                          buttons.length;
                        buttons[next]?.focus();
                        buttons[next]?.click();
                      }}
                      aria-checked={active}
                      className={`theme-card${active ? " is-selected" : ""}`}
                      onClick={() => applyTheme(themeItem.id)}
                    >
                      <span
                        className="theme-swatch"
                        style={{
                          background: themeItem.bg,
                          borderColor: themeItem.accent,
                        }}
                      >
                        <i style={{ background: themeItem.accent }} />
                      </span>
                      <span className="theme-meta">
                        <strong>{themeItem.label}</strong>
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
                    <span className="theme-preview-hl">∫₀¹ f(x) dx</span>{" "}
                    {t.previewBodyB}
                  </div>
                  <svg
                    className="preview-area"
                    viewBox="0 0 300 82"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 16 }, (_, i) => (
                      <rect
                        key={i}
                        x={i * 18 + 6}
                        y={80 - i * 4.6}
                        width="16"
                        height={i * 4.6}
                        fill="var(--accent)"
                      />
                    ))}
                    <path
                      d="M6 80L294 6M6 3V80H298"
                      stroke="currentColor"
                      fill="none"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <div className="theme-preview-code">
                    <div className="theme-preview-code-head">
                      <span>Python</span>
                      <span className="theme-preview-run">{t.previewRun}</span>
                    </div>
                    <code>area = sum(i / 100 for i in range(100)) / 100</code>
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
                  setPhase("tour");
                }}
              >
                {t.discoverBtn}
              </button>
            </div>
          </section>
        ) : phase === "tour" ? (
          <Discovery
            lang={lang}
            back={() => setPhase("theme")}
            finish={finishOnboarding}
          />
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
            {!last && (
              <button className="launch-action" onClick={onNew}>
                {lang === "fr" ? "Créer une feuille →" : "Create a sheet →"}
              </button>
            )}
            <button onClick={onDocuments}>{t.myDocsBtn}</button>
          </section>
        )}
      </main>
      <footer className="launch-footer">
        {phase === "tour" && (
          <span>{lang === "fr" ? "← → pour naviguer" : "← → to navigate"}</span>
        )}
        <span>{failed ? t.storageWarn : "KINETIK / STUDIO"}</span>
        {phase === "summary" && (
          <span className="launch-footer-actions">
            <button
              type="button"
              onClick={() => {
                setPhase("tour");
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
