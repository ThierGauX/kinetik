import { useState } from "react";
import {
  appearance,
  defaults,
  effects,
  saveAppearance,
  scenes,
  type Appearance,
} from "../services/appearance";
import { fonts } from "../services/fonts";
import { ambient, ambiences, mix, soundscape } from "../services/ambience";

import { THEMES } from "../services/preferences";
export function FontSelect({
  font,
  change,
}: {
  font: string;
  change: (name: string) => void;
}) {
  return (
    <label>
      Police{" "}
      <select value={font} onChange={(e) => change(e.target.value)}>
        <option value="">Par défaut</option>
        {fonts.map((name) => (
          <option key={name} style={{ fontFamily: name }}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Soundscape() {
  const [audio, set] = useState(soundscape);
  return (
    <>
      <h3>Ambiances sonores</h3>
      <div className="tools">
        {[...ambiences, undefined].map((name) => (
          <button
            key={name ?? "off"}
            aria-pressed={
              name ? audio.active.includes(name) : !audio.active.length
            }
            onClick={() => {
              ambient(name);
              set(soundscape());
            }}
          >
            {name ?? "Couper"}
          </button>
        ))}
      </div>
      {audio.active.map((name) => (
        <label key={name}>
          {name} · {audio.levels.get(name) ?? 80} %
          <input
            type="range"
            aria-label={"Volume " + name}
            value={audio.levels.get(name) ?? 80}
            onChange={(e) => {
              mix(+e.target.value, name);
              set(soundscape());
            }}
          />
        </label>
      ))}
      <label>
        Volume ambiant · {audio.level} %
        <input
          type="range"
          value={audio.level}
          onChange={(e) => {
            mix(+e.target.value);
            set(soundscape());
          }}
        />
      </label>
    </>
  );
}
export function StyleEditor({ onChange }: { onChange: () => void }) {
  const [style, set] = useState(appearance);
  const [error, warn] = useState("");
  function patch(value: Partial<Appearance>) {
    const next = { ...style, ...value };
    warn(saveAppearance(next) ? "" : "Stockage indisponible");
    set(next);
    onChange();
  }
  return (
    <div className="design">
      <h3>Créateur de thème</h3>
      <div className="tools">
        <button
          aria-pressed={style.custom}
          onClick={() => patch({ custom: !style.custom, schedule: false })}
        >
          Palette sur mesure
        </button>
        <button
          aria-pressed={style.glass}
          onClick={() => patch({ glass: !style.glass })}
        >
          Verre dépoli
        </button>
        <button
          aria-pressed={style.schedule}
          onClick={() => patch({ schedule: !style.schedule, custom: false })}
        >
          Jour / nuit
        </button>
      </div>
      {style.schedule && (
        <div className="design-grid">
          {(["day", "night"] as const).map((k) => (
            <label key={k}>
              {k === "day" ? "Jour · 7 h" : "Nuit · 19 h"}
              <select
                value={style[k]}
                onChange={(e) => patch({ [k]: e.target.value })}
              >
                {THEMES.map((t) => (
                  <option key={t.id}>{t.id}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      <div className="design-grid">
        {(["surface", "ink", "accent", "desk", "border"] as const).map(
          (k, i) => (
            <label key={k}>
              {["Page", "Encre", "Accent", "Bureau", "Bordure"][i]}
              <input
                type="color"
                value={style[k]}
                onChange={(e) =>
                  patch({ [k]: e.target.value, custom: true, schedule: false })
                }
              />
            </label>
          ),
        )}
        <FontSelect font={style.font} change={(font) => patch({ font })} />
        <label>
          Arrondi
          <input
            type="range"
            max="40"
            value={style.radius}
            onChange={(e) =>
              patch({ radius: +e.target.value, custom: true, schedule: false })
            }
          />
        </label>
        <label>
          Ombre
          <input
            type="range"
            max="50"
            value={style.shadow}
            onChange={(e) =>
              patch({ shadow: +e.target.value, custom: true, schedule: false })
            }
          />
        </label>
        <label>
          Fond
          <select
            value={style.scene}
            onChange={(e) => patch({ scene: e.target.value })}
          >
            {scenes.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Frappe
          <select
            value={style.typing}
            onChange={(e) => patch({ typing: e.target.value })}
          >
            {effects.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="tools">
        <button
          aria-pressed={style.smooth}
          onClick={() => patch({ smooth: !style.smooth })}
        >
          Curseur fluide
        </button>
        <button onClick={() => patch(defaults)}>Réinitialiser</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
