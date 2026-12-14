import katex from "katex";
import "katex/dist/katex.min.css";
export default function Formula({ expression }: { expression: string }) {
  const html = katex.renderToString(expression, {
    displayMode: true,
    throwOnError: false,
    trust: false,
    maxExpand: 500,
    maxSize: 30,
  });
  return <div className="formula" dangerouslySetInnerHTML={{ __html: html }} />;
}
