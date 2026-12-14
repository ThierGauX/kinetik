import { useEffect, useRef, useState } from "react";
import { formula, intersections, type Formula } from "../services/functions";
type PlotProps = {
  mode: string;
  values: Record<string, string>;
  change: (k: string, v: string) => void;
  insert: (src: string, caption: string) => void;
};
type Point = [number, number];
export default function LabPlot({ mode, values, change, insert }: PlotProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const angle: Point = [
    Number(values.yaw ?? "-.64"),
    Number(values.pitch ?? ".72"),
  ];
  function rotate(next: Point) {
    change("yaw", String(next[0]));
    change("pitch", String(next[1]));
  }
  const [info, describe] = useState("");
  const [playing, play] = useState(false);
  const [clock, tick] = useState(0);
  const surface = mode === "Surface 3D",
    sim = mode === "Simulations";
  const first = values[mode] ?? (surface ? "sin(x)*cos(y)*a" : "a*sin(x)");
  const second = values.second ?? "x/3";
  const kind = values.kind ?? "Pendule";
  const a = Number(values[(sim ? kind : mode) + "a"] ?? (sim ? "2" : "1"));
  const range = Number(values[mode + "zoom"] ?? "6");
  const [vx, vy, vz] = ["vx", "vy", "vz"].map((k) =>
    Number(values[k] ?? "1"),
  ) as [number, number, number];
  useEffect(() => {
    if (!playing) return;
    let frame = 0,
      previous = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      tick((time) => time + dt);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const c = ctx;
    const mint = "#a2f6d7",
      gold = "#ffcb80",
      muted = "#91a4bb";
    c.fillStyle = "#101925";
    c.fillRect(0, 0, 960, 520);
    c.font = "16px monospace";
    function line(points: Point[], color: string, width = 1) {
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    function dot([x, y]: Point, r: number, color: string) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
    }
    function label(text: string, [x, y]: Point, color = muted) {
      c.fillStyle = color;
      c.fillText(text, x, y);
    }
    try {
      if (sim) {
        const t = clock;
        if (kind === "Pendule") {
          const theta = 0.22 * Math.cos(Math.sqrt(9.81 / a) * t),
            length = 78 * a;
          const p: Point = [
            480 + length * Math.sin(theta),
            45 + length * Math.cos(theta),
          ];
          line(
            [
              [220, 45],
              [740, 45],
            ],
            muted,
            2,
          );
          line([[480, 45], p], mint, 3);
          dot(p, 17, gold);
          describe(
            "Petits angles · période = " +
              (2 * Math.PI * Math.sqrt(a / 9.81)).toFixed(3) +
              " s",
          );
        } else if (kind === "Circuit RC") {
          const tau = a;
          line(
            [
              [64, 45],
              [64, 440],
              [904, 440],
            ],
            muted,
          );
          const point = (s: number): Point => [
            64 + s * 42,
            440 - 360 * (1 - Math.exp(-s / tau)),
          ];
          line(
            Array.from({ length: 201 }, (_, i) => point(i / 10)),
            mint,
            4,
          );
          dot(point(Math.min(t, 20)), 10, gold);
          label("5 V", [14, 84]);
          label("20 s", [855, 470]);
          describe(
            "C = 1 mF · τ = " +
              tau +
              " s · U = " +
              (5 * (1 - Math.exp(-Math.min(t, 20) / tau))).toFixed(3) +
              " V",
          );
        } else if (kind === "Onde") {
          for (let i = 0; i < 90; i++)
            dot(
              [32 + i * 10, 250 + 90 * Math.sin(i / 9 - 2 * Math.PI * a * t)],
              4,
              i === 45 ? gold : mint,
            );
          describe(
            "Onde progressive · fréquence " +
              a +
              " Hz · période " +
              (1 / a).toFixed(3) +
              " s",
          );
        } else {
          const n = Math.max(1, Math.floor(t * 40) + 1),
            p = a / 5;
          let successes = 0,
            seed = 72;
          for (let i = 0; i < Math.min(n, 10000); i++) {
            seed = (seed * 16807) % 2147483647;
            if (seed / 2147483647 < p) successes++;
          }
          const observed = successes / Math.min(n, 10000);
          for (const [x, f, name, color] of [
            [250, p, "Probabilité", mint],
            [540, observed, "Fréquence", gold],
          ] as const) {
            c.fillStyle = color;
            c.fillRect(x, 430 - f * 360, 170, f * 360);
            label(name, [x, 460]);
            label(f.toFixed(3), [x, 415 - f * 360], color);
          }
          describe(
            successes +
              " succès sur " +
              Math.min(n, 10000) +
              " essais · tirage reproductible",
          );
        }
        label("t = " + t.toFixed(2) + " s", [20, 28]);
        return;
      }
      const f = formula(first);
      if (surface) {
        const [yaw, pitch] = angle;
        function project(x: number, y: number, z: number): Point {
          const along = x * Math.sin(yaw) + y * Math.cos(yaw);
          return [
            480 + (265 / range) * (x * Math.cos(yaw) - y * Math.sin(yaw)),
            260 +
              (230 / range) * (along * Math.sin(pitch) - z * Math.cos(pitch)),
          ];
        }
        for (let i = -22; i <= 22; i++) {
          for (const swap of [true, false]) {
            const points: Point[] = [];
            for (let j = -44; j <= 44; j++) {
              const x = (swap ? i / 22 : j / 44) * range,
                y = (swap ? j / 44 : i / 22) * range,
                z = f(x, y, a);
              if (!Number.isFinite(z) || Math.abs(z) > range * 3) {
                line(points, mint);
                points.length = 0;
                continue;
              }
              points.push(project(x, y, z));
            }
            line(points, swap ? "#8ae3dbb0" : "#7c9df488", 1.3);
          }
        }
        const origin = project(0, 0, 0);
        for (const [name, point] of [
          ["x", project(range, 0, 0)],
          ["y", project(0, range, 0)],
          ["z", project(0, 0, range)],
        ] as const) {
          line([origin, point], muted);
          label(name, point);
        }
        const tip = project(vx, vy, vz);
        line([origin, tip], gold, 4);
        dot(tip, 6, gold);
        describe(
          "Glissez pour tourner · norme du vecteur = " +
            Math.hypot(vx, vy, vz).toFixed(3),
        );
        return;
      }
      const g = formula(second),
        scale = 455 / range;
      const pos = (x: number, y: number): Point => [
        480 + x * scale,
        260 - y * scale,
      ];
      for (let i = -range; i <= range; i++) {
        const [x, y] = pos(i, i);
        const color = i ? "#283748" : "#8391a4";
        line(
          [
            [x, 0],
            [x, 520],
          ],
          color,
        );
        line(
          [
            [0, y],
            [960, y],
          ],
          color,
        );
        if (i % (range > 10 ? 2 : 1) === 0) label(String(i), [x + 3, 280]);
        if (i) label(String(i), [486, y - 4]);
      }
      function plot(fn: Formula, color: string) {
        const pts: Point[] = [];
        for (let i = -455; i <= 455; i++) {
          const x = i / scale,
            y = fn(x, 0, a);
          if (!Number.isFinite(y) || Math.abs(y) * scale > 550) {
            line(pts, color, 3);
            pts.length = 0;
          } else pts.push(pos(x, y));
        }
        line(pts, color, 3);
      }
      plot(f, mint);
      plot(g, gold);
      const roots = intersections(f, g, a, range);
      for (const x of roots) dot(pos(x, f(x, 0, a)), 5, "white");
      label("f(x)", [24, 32], mint);
      label("g(x)", [96, 32], gold);
      describe(
        "Intersections estimées · " +
          (roots
            .slice(0, 12)
            .map(
              (x) => "(" + x.toFixed(2) + " ; " + f(x, 0, a).toFixed(2) + ")",
            )
            .join("  ") || "aucun croisement détecté"),
      );
    } catch (e) {
      describe(String(e));
    }
  }, [
    first,
    second,
    range,
    angle[0],
    angle[1],
    a,
    surface,
    sim,
    clock,
    kind,
    vx,
    vy,
    vz,
  ]);
  const parameter = sim
    ? {
        Pendule: "Longueur (m)",
        "Circuit RC": "Résistance (kΩ)",
        Onde: "Fréquence (Hz)",
        Bernoulli: "Probabilité",
      }[kind]
    : "a";
  return (
    <>
      <div className="design-grid">
        {sim ? (
          <label>
            Expérience
            <select
              value={kind}
              onChange={(e) => {
                change("kind", e.target.value);
                tick(0);
              }}
            >
              {["Pendule", "Circuit RC", "Onde", "Bernoulli"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <label>
              {surface ? "z(x,y)" : "f(x)"}
              <input
                value={first}
                onChange={(e) => change(mode, e.target.value)}
              />
            </label>
            {!surface && (
              <label>
                g(x)
                <input
                  value={second}
                  onChange={(e) => change("second", e.target.value)}
                />
              </label>
            )}
          </>
        )}
        <label>
          {parameter} · {sim && kind === "Bernoulli" ? (a / 5).toFixed(2) : a}
          <input
            type="range"
            min={sim ? (kind === "Bernoulli" ? 0 : 0.1) : -5}
            max="5"
            step=".1"
            value={a}
            onChange={(e) => change((sim ? kind : mode) + "a", e.target.value)}
          />
        </label>
        {!sim && (
          <label>
            Domaine ±{range}
            <input
              type="range"
              min="2"
              max="18"
              value={range}
              onChange={(e) => change(mode + "zoom", e.target.value)}
            />
          </label>
        )}
      </div>
      {surface && (
        <div className="tools">
          {["vx", "vy", "vz"].map((k) => (
            <label key={k}>
              {k}
              <input
                type="number"
                min="-10"
                max="10"
                value={values[k] ?? "1"}
                onChange={(e) => change(k, e.target.value)}
              />
            </label>
          ))}
          <button onClick={() => rotate([angle[0] + 0.2, angle[1]])}>
            Tourner ↻
          </button>
        </div>
      )}
      <canvas
        aria-label={mode}
        ref={canvas}
        width="960"
        height="520"
        style={{ touchAction: surface ? "none" : "auto" }}
        onPointerDown={(e) => {
          if (surface) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (surface && e.currentTarget.hasPointerCapture(e.pointerId)) {
            const { movementX: x, movementY: y } = e;
            rotate([
              angle[0] + x * 0.01,
              Math.max(-1.5, Math.min(1.5, angle[1] + y * 0.01)),
            ]);
          }
        }}
      />
      <p>{info}</p>
      <div className="tools">
        {sim && (
          <>
            <button className="primary" onClick={() => play(!playing)}>
              {playing ? "Pause" : "Démarrer"}
            </button>
            <button
              onClick={() => {
                play(false);
                tick(0);
              }}
            >
              Remise à zéro
            </button>
            <button
              onClick={() => {
                play(false);
                tick(clock + 0.1);
              }}
            >
              + 0,1 s
            </button>
          </>
        )}
        <button
          disabled={info.startsWith("Error")}
          onClick={() =>
            insert(
              canvas.current!.toDataURL(),
              (sim ? kind : surface ? first : first + " · " + second) +
                " · " +
                parameter +
                " = " +
                (sim && kind === "Bernoulli" ? (a / 5).toFixed(2) : a) +
                " · " +
                info,
            )
          }
        >
          Insérer la capture
        </button>
      </div>
    </>
  );
}
