import { useEffect, useMemo, useRef, useState } from "react";
import type { KinetikDocument } from "@kinetik/shared";
import {
  Eye,
  FileSearch,
  Palette,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { KinetikLogo } from "./KinetikLogo";
import {
  COURSE_COVER_PATTERNS,
  KINETIK_CATEGORY_STYLES,
  splitBionicWord,
} from "./KinetikPatterns";
import { tr, useLanguage } from "../../services/i18n";
import "./brand.css";

type BrandTab = "brand" | "a11y" | "writing" | "security";

interface AubinHubDrawerProps {
  readonly doc: KinetikDocument;
  readonly close: () => void;
}

const STORAGE_DYSLEXIA = "kinetik.a11y.dyslexia";
const STORAGE_BIONIC = "kinetik.a11y.bionic";
const STORAGE_AI_OFF = "kinetik.ai.disabled";
const STORAGE_SAFE_READ = "kinetik.sec.safeRead";

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // ignore storage errors
  }
}

export function applySavedA11yPreferences(): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.dyslexia = readFlag(STORAGE_DYSLEXIA) ? "on" : "off";
  document.documentElement.dataset.bionic = readFlag(STORAGE_BIONIC) ? "on" : "off";
  document.documentElement.dataset.aiDisabled = readFlag(STORAGE_AI_OFF) ? "on" : "off";
  document.documentElement.dataset.safeRead = readFlag(STORAGE_SAFE_READ) ? "on" : "off";
}

function analyzeWriting(doc: KinetikDocument) {
  const fullText = doc.blocks
    .map((b) => ("content" in b ? b.content : ""))
    .filter(Boolean)
    .join(" ");

  const words = fullText.toLowerCase().match(/[a-zàâäéèêëîïôöùûüÿç]{4,}/gi) ?? [];
  const counts = new Map<string, number>();
  for (const w of words) {
    if (["dans", "pour", "avec", "plus", "sans", "tout", "cette", "comme", "mais", "sont"].includes(w)) {
      continue;
    }
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const repetitions = [...counts.entries()]
    .filter(([, n]) => n >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const adverbs = [...new Set(words.filter((w) => w.endsWith("ment") && w.length > 6))].slice(0, 8);
  const longSentences = fullText
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length > 28)
    .slice(0, 4);

  return { wordCount: words.length, repetitions, adverbs, longSentences };
}

export function AubinHubDrawer({ doc, close }: AubinHubDrawerProps) {
  const [lang] = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<BrandTab>("brand");
  const [selectedPattern, setSelectedPattern] = useState<string>("cercles");
  const [dyslexia, setDyslexia] = useState(() => readFlag(STORAGE_DYSLEXIA));
  const [bionic, setBionic] = useState(() => readFlag(STORAGE_BIONIC));
  const [aiDisabled, setAiDisabled] = useState(() => readFlag(STORAGE_AI_OFF));
  const [safeRead, setSafeRead] = useState(() => readFlag(STORAGE_SAFE_READ));

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (!el.open) el.showModal();
    return () => {
      if (el.open) el.close();
    };
  }, []);

  useEffect(() => {
    writeFlag(STORAGE_DYSLEXIA, dyslexia);
    document.documentElement.dataset.dyslexia = dyslexia ? "on" : "off";
  }, [dyslexia]);

  useEffect(() => {
    writeFlag(STORAGE_BIONIC, bionic);
    document.documentElement.dataset.bionic = bionic ? "on" : "off";
  }, [bionic]);

  useEffect(() => {
    writeFlag(STORAGE_AI_OFF, aiDisabled);
    document.documentElement.dataset.aiDisabled = aiDisabled ? "on" : "off";
  }, [aiDisabled]);

  useEffect(() => {
    writeFlag(STORAGE_SAFE_READ, safeRead);
    document.documentElement.dataset.safeRead = safeRead ? "on" : "off";
  }, [safeRead]);

  const stats = useMemo(() => analyzeWriting(doc), [doc]);
  const sampleText = tr(
    lang,
    "La lecture bionique met en gras le début des mots pour guider naturellement le regard sur chaque ligne.",
    "Bionic reading bolds the beginning of each word to guide your eyes naturally across every line."
  );

  return (
    <dialog
      ref={dialogRef}
      className="kp2p"
      aria-label={tr(lang, "Identité, Accessibilité & Sécurité", "Brand, Accessibility & Safety")}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialogRef.current) close();
      }}
    >
      <div className="kp2p-shell">
        <header className="kp2p-header">
          <div className="kp2p-header-title">
            <KinetikLogo variant="mark" theme="volt" size={32} animated />
            <div className="min-w-0">
              <h2>{tr(lang, "Studio Marque", "Brand Studio")}</h2>
              <small>BR-02 · BR-08 · A11Y · WR-08 · SEC</small>
            </div>
          </div>
          <button
            type="button"
            className="kp2p-close-btn"
            aria-label={tr(lang, "Fermer", "Close")}
            onClick={close}
          >
            <X size={15} />
          </button>
        </header>

        <nav className="kp2p-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "brand"}
            onClick={() => setTab("brand")}
            className={`kp2p-tab ${tab === "brand" ? "is-active" : ""}`}
          >
            <Palette size={12} />
            <span>{tr(lang, "Marque", "Brand")}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "a11y"}
            onClick={() => setTab("a11y")}
            className={`kp2p-tab ${tab === "a11y" ? "is-active" : ""}`}
          >
            <Eye size={12} />
            <span>{tr(lang, "Lecture", "Read")}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "writing"}
            onClick={() => setTab("writing")}
            className={`kp2p-tab ${tab === "writing" ? "is-active" : ""}`}
          >
            <FileSearch size={12} />
            <span>{tr(lang, "Style", "Style")}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "security"}
            onClick={() => setTab("security")}
            className={`kp2p-tab ${tab === "security" ? "is-active" : ""}`}
          >
            <ShieldCheck size={12} />
            <span>{tr(lang, "Sécurité", "Safety")}</span>
          </button>
        </nav>

        <div className="kp2p-body">
          {tab === "brand" && (
            <div className="kp2p-tab-stage">
              <section className="kp2p-card kp2p-card-hero space-y-3">
                <h3 className="kp2p-section-title">Logos officiels (BR-02)</h3>
                <div className="flex flex-wrap items-center justify-around gap-3 rounded-xl border border-rule bg-subtle p-3">
                  <KinetikLogo variant="mark" theme="dark" size={38} />
                  <KinetikLogo variant="mark" theme="light" size={38} />
                  <KinetikLogo variant="mark" theme="volt" size={38} />
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <KinetikLogo variant="full" theme="light" size={30} />
                  <KinetikLogo variant="full" theme="dark" size={30} />
                </div>
              </section>

              <section className="kp2p-card space-y-2.5">
                <h3 className="kp2p-section-title">5 couvertures géométriques (BR-08)</h3>
                <div className="grid grid-cols-2 gap-2">
                  {COURSE_COVER_PATTERNS.map((pat) => (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => setSelectedPattern(pat.id)}
                      className={`overflow-hidden rounded-xl border text-left transition ${
                        selectedPattern === pat.id
                          ? "border-rule-strong shadow-[2px_2px_0_0_#111111]"
                          : "border-rule"
                      }`}
                    >
                      <div
                        className="kinetik-cover-pattern h-16 w-full rounded-none border-0"
                        style={{ backgroundImage: `url(${pat.src})` }}
                      />
                      <span className="block bg-paper px-2 py-1 font-mono text-[10px] font-bold">
                        {pat.label}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="kp2p-card space-y-2">
                <h3 className="kp2p-section-title">Catégories & Palette (BR-13)</h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {Object.entries(KINETIK_CATEGORY_STYLES).map(([key, cat]) => (
                    <div
                      key={key}
                      className="rounded-lg border border-rule-strong p-2 font-mono text-[9px] font-bold"
                      style={{ backgroundColor: cat.bg, color: cat.ink }}
                    >
                      <div>{key.replace(/^g\d+_/, "")}</div>
                      <div className="opacity-75">{cat.bg}</div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {tab === "a11y" && (
            <div className="kp2p-tab-stage">
              <section className="kp2p-card space-y-3">
                <h3 className="kp2p-section-title">Confort de lecture (A11Y-01 / A11Y-02)</h3>

                <label className="kp2p-item cursor-pointer">
                  <div>
                    <strong className="block text-ink">Mode Dyslexie</strong>
                    <small className="font-mono text-[10px] text-ink-muted">
                      Police lisible + espacement augmenté
                    </small>
                  </div>
                  <input
                    type="checkbox"
                    checked={dyslexia}
                    onChange={(e) => setDyslexia(e.target.checked)}
                    className="h-4 w-4 accent-[#0d0d0d]"
                  />
                </label>

                <label className="kp2p-item cursor-pointer">
                  <div>
                    <strong className="block text-ink">Lecture bionique</strong>
                    <small className="font-mono text-[10px] text-ink-muted">
                      Met en gras le début des mots
                    </small>
                  </div>
                  <input
                    type="checkbox"
                    checked={bionic}
                    onChange={(e) => setBionic(e.target.checked)}
                    className="h-4 w-4 accent-[#0d0d0d]"
                  />
                </label>

                <div className={`rounded-xl border border-rule bg-subtle p-3 text-xs leading-relaxed ${bionic ? "kinetik-bionic" : ""}`}>
                  {bionic
                    ? sampleText.split(" ").map((word, idx) => {
                        const [head, tail] = splitBionicWord(word);
                        return (
                          <span key={`${word}-${idx}`}>
                            <b>{head}</b>
                            {tail}{" "}
                          </span>
                        );
                      })
                    : sampleText}
                </div>
              </section>
            </div>
          )}

          {tab === "writing" && (
            <div className="kp2p-tab-stage">
              <section className="kp2p-card space-y-3">
                <div className="kp2p-section-head mb-0">
                  <h3 className="kp2p-section-title">Diagnostic d’écriture (WR-08)</h3>
                  <span className="kp2p-chip">{stats.wordCount} mots</span>
                </div>

                <div>
                  <p className="mb-1 font-mono text-[10px] uppercase text-ink-muted">Répétitions (≥ 3×)</p>
                  {stats.repetitions.length === 0 ? (
                    <p className="kp2p-empty m-0">Aucune répétition marquée.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {stats.repetitions.map(([w, n]) => (
                        <span key={w} className="kp2p-chip kp2p-chip-volt">
                          {w} ×{n}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-1 font-mono text-[10px] uppercase text-ink-muted">Adverbes en -ment</p>
                  {stats.adverbs.length === 0 ? (
                    <p className="kp2p-empty m-0">Style direct, aucun adverbe détecté.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {stats.adverbs.map((w) => (
                        <span key={w} className="kp2p-chip">{w}</span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-1 font-mono text-[10px] uppercase text-ink-muted">Phrases longues (&gt; 28 mots)</p>
                  {stats.longSentences.length === 0 ? (
                    <p className="kp2p-empty m-0">Toutes tes phrases sont concises !</p>
                  ) : (
                    <ul className="kp2p-list">
                      {stats.longSentences.map((s, i) => (
                        <li key={i} className="kp2p-item text-[11px]">
                          <span className="line-clamp-2">{s}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>
          )}

          {tab === "security" && (
            <div className="kp2p-tab-stage">
              <section className="kp2p-card space-y-3">
                <h3 className="kp2p-section-title">Confidentialité & Sécurité (IA-11 / SEC-13 / SEC-15)</h3>

                <label className="kp2p-item cursor-pointer">
                  <div>
                    <strong className="flex items-center gap-1.5 text-ink">
                      <Sparkles size={12} />
                      <span>Désactiver l’assistant IA</span>
                    </strong>
                    <small className="font-mono text-[10px] text-ink-muted">
                      {aiDisabled ? "IA éteinte sur cet appareil" : "IA locale autorisée"}
                    </small>
                  </div>
                  <input
                    type="checkbox"
                    checked={aiDisabled}
                    onChange={(e) => setAiDisabled(e.target.checked)}
                    className="h-4 w-4 accent-[#0d0d0d]"
                  />
                </label>

                <label className="kp2p-item cursor-pointer">
                  <div>
                    <strong className="block text-ink">Lire sans lancer le code</strong>
                    <small className="font-mono text-[10px] text-ink-muted">
                      Recommandé pour les cours reçus d’un inconnu
                    </small>
                  </div>
                  <input
                    type="checkbox"
                    checked={safeRead}
                    onChange={(e) => setSafeRead(e.target.checked)}
                    className="h-4 w-4 accent-[#0d0d0d]"
                  />
                </label>

                <div className="rounded-xl border border-rule bg-subtle p-3 text-[11px] leading-relaxed text-ink-secondary">
                  <strong className="block text-ink">Où vont tes cours ?</strong>
                  {tr(
                    lang,
                    "Tes documents restent stockés localement sur ton ordinateur. Les échanges P2P passent uniquement sur ton réseau local chiffré par code PIN et jeton HMAC-SHA256. Aucune donnée n’est envoyée sur un serveur tiers.",
                    "Your documents stay stored locally on your device. P2P sync stays on your local network authenticated by PIN and HMAC-SHA256 tokens. No data is sent to third-party servers."
                  )}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
