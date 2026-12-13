import { useState } from "react";
import Papa from "papaparse";
import type { KinetikBlock } from "@kinetik/shared";
import { series, type Chart, type Table } from "../services/cells";
import { tr, useLanguage } from "../services/i18n";
import { getLanguage } from "../services/preferences";

export function CSVControls({
  headers,
  rows,
  name,
  onChange,
}: {
  headers: readonly string[];
  rows: readonly (readonly string[])[];
  name: string;
  onChange: (headers: string[], rows: string[][]) => void;
}) {
  const [lang] = useLanguage();
  const [message, setMessage] = useState("");
  async function load(file: File) {
    try {
      if (file.size > 2_000_000)
        throw Error(
          tr(
            lang,
            "Fichier trop volumineux (2 Mo maximum).",
            "File too large (2 MB maximum).",
          ),
        );
      const input = await file.text();
      const result = Papa.parse<string[]>(input.replace(/^\uFEFF/, ""), {
        skipEmptyLines: true,
        delimitersToGuess: [";", ",", "\t"],
      });
      const [head, ...body] = result.data;
      if (
        !head ||
        result.errors.some((e) => e.code !== "UndetectableDelimiter") ||
        body.some((row) => row.length !== head.length)
      )
        throw Error(
          tr(
            lang,
            "Vérifiez les guillemets et le nombre de colonnes.",
            "Check quotes and column count.",
          ),
        );
      if (!body.length || head.length * body.length > 20000)
        throw Error(
          tr(
            lang,
            "Le CSV doit contenir un en-tête et 1 à 20 000 cellules.",
            "CSV must contain a header and 1 to 20,000 cells.",
          ),
        );
      onChange(head, body);
      setMessage(
        body.length +
          tr(
            lang,
            " ligne(s) importée(s) · Ctrl/Cmd + Z pour annuler",
            " row(s) imported · Ctrl/Cmd + Z to undo",
          ),
      );
    } catch (e) {
      setMessage(String(e));
    }
  }
  function download() {
    const csv = Papa.unparse(
      [Array.from(headers), ...rows.map((r) => Array.from(r))],
      { delimiter: ";", quotes: true },
    );
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = name + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return (
    <div className="python-tools kinetik-no-print">
      <label className="csv-upload">
        {tr(lang, "Importer CSV", "Import CSV")}
        <input
          className="sr-only"
          type="file"
          accept=".csv,text/csv,.tsv"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void load(f);
            e.target.value = "";
          }}
        />
      </label>
      <button onClick={download}>{tr(lang, "Exporter CSV", "Export CSV")}</button>
      <span role="status">
        {message ||
          tr(
            lang,
            "L’import remplace la grille · 1ʳᵉ ligne = en-têtes",
            "Import replaces the grid · 1st row = headers",
          )}
      </span>
    </div>
  );
}

export function ChartPlot({
  block,
  tables,
}: {
  block: Chart;
  tables: Table[];
}) {
  const [lang] = useLanguage();
  const data = series(block, tables);
  if (!data.length)
    return (
      <p>
        {tr(
          lang,
          "Choisissez un tableur et une plage avec libellés à gauche et nombres à droite.",
          "Choose a spreadsheet and a range with labels on the left and numbers on the right.",
        )}
      </p>
    );
  const min = Math.min(0, ...data.map((d) => d.value)),
    max = Math.max(0, ...data.map((d) => d.value));
  const y = (value: number) => 200 - (160 * (value - min)) / (max - min || 1);
  const step = 560 / data.length;
  const x = (i: number) => 30 + step * (i + 0.5);
  const stride = Math.ceil(data.length / 9);
  return (
    <svg
      viewBox="0 0 620 248"
      role="img"
      aria-label={block.title}
      style={{ width: "100%", fontSize: 12, fontFamily: "sans-serif" }}
    >
      <line
        x1="25"
        x2="595"
        y1={y(0)}
        y2={y(0)}
        stroke="currentColor"
        opacity=".35"
      />
      {block.style === "line" && (
        <polyline
          points={data.map((d, i) => x(i) + "," + y(d.value)).join(" ")}
          fill="none"
          stroke="#5983e7"
          strokeWidth="3"
        />
      )}
      {data.map(({ label, value }, i) => (
        <g key={i}>
          <title>
            {label} · {value}
          </title>
          {block.style === "bars" ? (
            <rect
              rx="3"
              x={x(i) - step * 0.31}
              y={Math.min(y(value), y(0))}
              width={step * 0.62}
              height={Math.abs(y(value) - y(0))}
              fill="#5688db"
            />
          ) : (
            <circle cx={x(i)} cy={y(value)} fill="#5688db" r="4" />
          )}
          {i % stride === 0 && (
            <g textAnchor="middle" fill="currentColor">
              <text x={x(i)} y={y(value) + (value < 0 ? 15 : -10)}>
                {value}
              </text>
              <text x={x(i)} y={234}>
                {label.slice(0, 10)}
              </text>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

export function LinkedChart({
  block,
  tables,
  readMode,
  update,
}: {
  block: Chart;
  tables: Table[];
  readMode: boolean;
  update: (b: Chart) => void;
}) {
  const [lang] = useLanguage();
  return (
    <figure className="rich-panel">
      {readMode ? (
        <strong>{block.title}</strong>
      ) : (
        <>
          <input
            type="text"
            aria-label={tr(lang, "Titre du graphique", "Chart title")}
            value={block.title}
            onChange={(e) => update({ ...block, title: e.target.value })}
          />
          <div className="tools kinetik-no-print">
            <select
              aria-label={tr(lang, "Tableur source", "Source spreadsheet")}
              value={block.source}
              onChange={(e) => {
                const t = tables.find((t) => t.id === e.target.value);
                if (t)
                  update({
                    ...block,
                    source: t.id,
                    range: "A1:B" + t.rows.length,
                  });
              }}
            >
              <option value="">{tr(lang, "Tableur…", "Spreadsheet…")}</option>
              {tables.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.reference} · {t.headers[0]}
                </option>
              ))}
            </select>
            <input
              type="text"
              aria-label={tr(lang, "Plage du graphique", "Chart range")}
              placeholder="A1:B5"
              value={block.range}
              onChange={(e) =>
                update({ ...block, range: e.target.value.toUpperCase() })
              }
            />
            {(["bars", "line"] as const).map((s) => (
              <button
                key={s}
                aria-pressed={block.style === s}
                onClick={() => update({ ...block, style: s })}
              >
                {s === "bars"
                  ? tr(lang, "Barres", "Bars")
                  : tr(lang, "Courbe", "Line")}
              </button>
            ))}
          </div>
        </>
      )}
      <ChartPlot block={block} tables={tables} />
    </figure>
  );
}

type Picture = Extract<KinetikBlock, { type: "image" }>;
export async function pictureFile(file: File) {
  const lang = getLanguage();
  if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type))
    throw Error(
      tr(
        lang,
        "Image PNG, JPEG, GIF ou WebP attendue.",
        "Expected a PNG, JPEG, GIF, or WebP image.",
      ),
    );
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  if (src.length > 3000000)
    throw Error(
      tr(
        lang,
        "L’image dépasse 2,2 Mo. Choisissez un fichier plus léger.",
        "Image exceeds 2.2 MB. Choose a smaller file.",
      ),
    );
  return src;
}
export function PictureBlock({
  block,
  readMode,
  update,
}: {
  block: Picture;
  readMode: boolean;
  update: (b: Picture) => void;
}) {
  const [lang] = useLanguage();
  const [error, setError] = useState("");
  return (
    <figure className="rich-panel picture">
      {block.src && (
        <img
          src={block.src}
          style={{ width: block.width + "%" }}
          alt={block.caption || tr(lang, "Illustration", "Illustration")}
        />
      )}
      {!readMode ? (
        <>
          <div className="tools kinetik-no-print">
            <label className="csv-upload">
              {block.src
                ? tr(lang, "Remplacer", "Replace")
                : tr(lang, "Choisir une image", "Choose an image")}
              <input
                className="sr-only"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    update({ ...block, src: await pictureFile(f) });
                    setError("");
                  } catch (err) {
                    setError(String(err));
                  }
                }}
              />
            </label>
            <input
              type="range"
              min="15"
              max="100"
              aria-label={tr(lang, "Largeur de l’image", "Image width")}
              value={block.width}
              onChange={(e) => update({ ...block, width: +e.target.value })}
            />
            {block.width} %
          </div>
          <input
            type="text"
            placeholder={tr(lang, "Légende de l’image", "Image caption")}
            value={block.caption}
            onChange={(e) => update({ ...block, caption: e.target.value })}
          />
          {error && <p role="alert">{error}</p>}
        </>
      ) : (
        <figcaption>{block.caption}</figcaption>
      )}
    </figure>
  );
}
