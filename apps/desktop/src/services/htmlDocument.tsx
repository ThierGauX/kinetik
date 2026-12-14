import { controlledSource } from "./cellSource";
import { renderToStaticMarkup } from "react-dom/server";
import type { KinetikDocument } from "@kinetik/shared";
import { ChartPlot } from "../components/DataBlocks";
import { tablesOf, resolveCells, evaluateCellValue } from "./cells";
import { blockToMarkdown } from "./documentExport";

export function htmlDocument(doc: KinetikDocument) {
  const tables = tablesOf(doc.blocks);
  return (
    "<!doctype html>" +
    renderToStaticMarkup(
      <html lang="fr">
        <head>
          <meta charSet="utf-8" />
          <title>{doc.title}</title>
          <style>
            {
              "body{max-width:800px;margin:6vh auto;padding:24px;font:17px/1.6 system-ui;color:#161714}img,svg{max-width:100%;display:block;margin:auto}figure{text-align:center;break-inside:avoid}pre,p{white-space:pre-wrap;overflow-wrap:anywhere}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px}blockquote{border-left:4px solid #aaa;padding-left:1em}"
            }
          </style>
        </head>
        <body>
          <h1>{doc.title}</h1>
          <p>{doc.subtitle}</p>
          {doc.blocks.map((b) => {
            switch (b.type) {
              case "image":
                return (
                  <figure key={b.id}>
                    {b.src && (
                      <img
                        src={b.src}
                        alt={b.caption}
                        style={{ width: b.width + "%" }}
                      />
                    )}
                    <figcaption>{b.caption}</figcaption>
                  </figure>
                );
              case "chart":
                return (
                  <figure key={b.id}>
                    <strong>{b.title}</strong>
                    <ChartPlot block={b} tables={tables} />
                  </figure>
                );
              case "heading":
                return <h2 key={b.id}>{resolveCells(b.content, tables)}</h2>;
              case "quote":
                return (
                  <blockquote key={b.id}>
                    {resolveCells(b.content, tables)}
                  </blockquote>
                );
              case "divider":
                return <hr key={b.id} />;
              case "table":
                return (
                  <table key={b.id}>
                    <thead>
                      <tr>
                        {b.headers.map((v, i) => (
                          <th key={i}>{v}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {b.rows.map((r, i) => (
                        <tr key={i}>
                          {r.map((v, j) => (
                            <td key={j}>{evaluateCellValue(v, b.rows)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              case "sql":
              case "javascript":
                return (
                  <section key={b.id}>
                    <strong>{b.type}</strong>
                    <pre>{b.code}</pre>
                    <pre>{b.lastStdout || b.lastError}</pre>
                  </section>
                );
              case "python":
                return (
                  <section key={b.id}>
                    <pre>{controlledSource(b)}</pre>
                    <pre>
                      {b.lastStdout}
                      {b.lastResult}
                      {b.lastError}
                    </pre>
                    {b.lastFigures?.map((f, i) => (
                      <img
                        key={i}
                        alt={f.caption}
                        src={
                          f.format === "png"
                            ? "data:image/png;base64," + f.data
                            : "data:image/svg+xml;charset=utf-8," +
                              encodeURIComponent(f.data)
                        }
                      />
                    ))}
                  </section>
                );
              default:
                return <p key={b.id}>{blockToMarkdown(b, tables)}</p>;
            }
          })}
        </body>
      </html>,
    )
  );
}
