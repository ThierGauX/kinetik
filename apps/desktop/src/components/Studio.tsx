import { movePanel } from "../services/panel";
import { StyleEditor, Soundscape } from "./StyleEditor";
import {
  appearance,
  saveAppearance,
  startSchedule,
} from "../services/appearance";
import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { playKey, profiles, recordedProfile } from "../services/typing";
import {
  DEFAULT_THEME,
  displayTheme,
  reducedMotion,
  LANGUAGES,
  THEMES,
  getLanguage,
  preference,
  remember,
} from "../services/preferences";
import { tr, useLanguage } from "../services/i18n";

const root = document.documentElement;
root.dataset.motion = preference("motion") ?? "Fluide";
displayTheme(preference("theme"));
root.lang = getLanguage();
startSchedule();

export function Studio({
  sound,
  toggleSound,
}: {
  sound: boolean;
  toggleSound: () => void;
}) {
  const [revision, refresh] = useState(0);
  const [tab, setTab] = useState("Design");
  const [open, setOpen] = useState(false);
  const [volume, setVolume] = useState(Number(preference("volume") ?? 45));
  const [profile, setProfile] = useState(
    preference("profile") ?? recordedProfile,
  );
  const [motion, setMotion] = useState(root.dataset.motion);
  const [theme, setTheme] = useState(root.dataset.theme);
  const [lang, setLang] = useLanguage();
  return (
    <>
      <button
        className="studio-toggle"
        aria-label="Kinetik Studio"
        title="Kinetik Studio"
        onClick={() => {
          setTheme(root.dataset.theme ?? DEFAULT_THEME);
          setOpen(true);
        }}
      >
        <SlidersHorizontal size={17} />
      </button>
      {open && (
        <dialog
          data-panel
          className="inspector studio"
          onCancel={() => setOpen(false)}
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
        >
          <div className="tools">
            <h2 className="grip" onPointerDown={movePanel}>
              ⠿ Kinetik <em>Studio.</em>
            </h2>
            <button onClick={() => setOpen(false)}>Fermer ×</button>
          </div>
          <div className="tools studio-tabs">
            {["Design", "Son", "Mouvement", "Langue"].map((name) => (
              <button
                key={name}
                aria-pressed={tab === name}
                onClick={() => setTab(name)}
              >
                {name}
              </button>
            ))}
          </div>
          {tab === "Son" && (
            <>
              <Soundscape />
              <h3>Clavier mécanique</h3>
              <div className="tools">
                {[recordedProfile, ...Object.keys(profiles)].map((p) => (
                  <button
                    key={p}
                    aria-pressed={sound && profile === p}
                    onClick={() => {
                      remember("profile", p);
                      setProfile(p);
                      if (!sound) toggleSound();
                      playKey();
                    }}
                  >
                    {p}
                  </button>
                ))}
                <button
                  aria-pressed={!sound}
                  onClick={() => {
                    if (sound) toggleSound();
                  }}
                >
                  Silence
                </button>
              </div>
              {profile === recordedProfile && (
                <p className="text-xs text-ink-muted">
                  Clavier enregistré par Foxfire- · appui et relâchement · CC0
                </p>
              )}
              <label>
                Volume · {volume} %
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={volume}
                  onChange={(e) => {
                    remember("volume", e.target.value);
                    setVolume(+e.target.value);
                  }}
                  onPointerUp={() => {
                    if (sound) playKey();
                  }}
                />
              </label>
              <textarea
                placeholder="Essaie le clavier ici…"
                aria-label="Essai du clavier"
                onKeyDown={(e) => {
                  if (
                    sound &&
                    !e.nativeEvent.isComposing &&
                    (e.key.length === 1 ||
                      ["Backspace", "Enter"].includes(e.key))
                  )
                    playKey(
                      e.key === "Enter"
                        ? "enter"
                        : e.key === "Backspace"
                          ? "delete"
                          : e.key === " "
                            ? "space"
                            : "letter",
                    );
                }}
              />
            </>
          )}
          {tab === "Mouvement" && (
            <>
              <h3>Animations</h3>
              <div className="tools">
                {["Minimal", "Fluide", "Expressif"].map((m) => (
                  <button
                    key={m}
                    aria-pressed={motion === m}
                    onClick={() => {
                      remember("motion", m);
                      root.dataset.motion = m;
                      setMotion(m);
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </>
          )}
          {tab === "Design" && (
            <>
              <h3>{tr(lang, "Ambiance", "Appearance")}</h3>
              <div className="tools palettes">
                {THEMES.map(({ id: t, bg, accent, desc, descEn }) => (
                  <button
                    key={t}
                    title={tr(lang, desc, descEn)}
                    aria-pressed={theme === t}
                    onClick={(e) => {
                      const apply = () => {
                        remember("theme", t);
                        saveAppearance(
                          { ...appearance(), custom: false, schedule: false },
                          t,
                        );

                        setTheme(t);
                        refresh((n) => n + 1);
                      };
                      root.style.setProperty(
                        "--origin",
                        e.clientX + "px " + e.clientY + "px",
                      );
                      if (document.startViewTransition && !reducedMotion())
                        document.startViewTransition(apply);
                      else apply();
                    }}
                  >
                    <i
                      aria-hidden
                      style={{ background: bg, borderColor: accent }}
                    />
                    {t}
                  </button>
                ))}
              </div>
              <StyleEditor
                key={revision}
                onChange={() => setTheme(root.dataset.theme)}
              />
            </>
          )}
          {tab === "Langue" && (
            <>
              <h3>{tr(lang, "Langue", "Language")}</h3>
              <div className="tools">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.id}
                    aria-pressed={lang === l.id}
                    onClick={() => setLang(l.id)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </dialog>
      )}
    </>
  );
}
