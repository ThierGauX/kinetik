import { useMemo } from "react";

interface GraphNode {
  id: string;
  label: string;
  shape: "rect" | "round" | "diamond";
  col: number;
  row: number;
}

interface GraphEdge {
  from: string;
  to: string;
  label?: string;
  dashed: boolean;
}

function parseMermaidFlowchart(source: string): {
  direction: "LR" | "TD";
  nodes: GraphNode[];
  edges: GraphEdge[];
} {
  const lines = source
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("%%"));

  let direction: "LR" | "TD" = "LR";
  const header = lines[0] ?? "";
  if (/^(flowchart|graph)\s+(TD|TB)/i.test(header)) {
    direction = "TD";
  }

  const nodeMap = new Map<string, { id: string; label: string; shape: GraphNode["shape"] }>();
  const edges: GraphEdge[] = [];

  const registerNodeToken = (rawToken: string): string => {
    const trimmed = rawToken.trim();
    const rectMatch = /^([A-Za-z0-9_-]+)\["?([^"\]]+)"?\]$/.exec(trimmed);
    if (rectMatch) {
      const id = rectMatch[1]!;
      nodeMap.set(id, { id, label: rectMatch[2]!.trim(), shape: "rect" });
      return id;
    }
    const roundMatch = /^([A-Za-z0-9_-]+)\("?([^")]+)"?\)$/.exec(trimmed);
    if (roundMatch) {
      const id = roundMatch[1]!;
      nodeMap.set(id, { id, label: roundMatch[2]!.trim(), shape: "round" });
      return id;
    }
    const diamondMatch = /^([A-Za-z0-9_-]+)\{"?([^"}]+)"?\}$/.exec(trimmed);
    if (diamondMatch) {
      const id = diamondMatch[1]!;
      nodeMap.set(id, { id, label: diamondMatch[2]!.trim(), shape: "diamond" });
      return id;
    }
    const plainId = trimmed.replace(/[^A-Za-z0-9_-]/g, "") || "Node";
    if (!nodeMap.has(plainId)) {
      nodeMap.set(plainId, { id: plainId, label: plainId, shape: "rect" });
    }
    return plainId;
  };

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx]!;
    if (idx === 0 && /^(flowchart|graph)\b/i.test(line)) {
      continue;
    }

    const edgeMatch =
      /^(.+?)\s*(-->|-\.->|---)\s*(?:\|([^|]+)\|\s*)?(.+)$/.exec(line);
    if (edgeMatch) {
      const fromId = registerNodeToken(edgeMatch[1]!);
      const arrow = edgeMatch[2]!;
      const edgeLabel = edgeMatch[3]?.trim();
      const toId = registerNodeToken(edgeMatch[4]!);
      edges.push({
        from: fromId,
        to: toId,
        label: edgeLabel,
        dashed: arrow === "-.->",
      });
    } else {
      registerNodeToken(line);
    }
  }

  // Calcul des rangs topologiques pour un placement propre
  const ranks = new Map<string, number>();
  for (const id of nodeMap.keys()) {
    ranks.set(id, 0);
  }
  for (let pass = 0; pass < nodeMap.size; pass += 1) {
    for (const e of edges) {
      const rFrom = ranks.get(e.from) ?? 0;
      const rTo = ranks.get(e.to) ?? 0;
      if (rTo <= rFrom) {
        ranks.set(e.to, rFrom + 1);
      }
    }
  }

  const buckets = new Map<number, string[]>();
  for (const [id, rank] of ranks.entries()) {
    const arr = buckets.get(rank) ?? [];
    arr.push(id);
    buckets.set(rank, arr);
  }

  const nodes: GraphNode[] = [];
  for (const [rank, ids] of buckets.entries()) {
    ids.forEach((id, rowIdx) => {
      const meta = nodeMap.get(id)!;
      nodes.push({
        ...meta,
        col: direction === "LR" ? rank : rowIdx,
        row: direction === "LR" ? rowIdx : rank,
      });
    });
  }

  return { direction, nodes, edges };
}

export function MermaidRenderer({ diagram }: { readonly diagram: string }) {
  const parsed = useMemo(() => parseMermaidFlowchart(diagram), [diagram]);

  if (parsed.nodes.length === 0) {
    return (
      <div className="rounded-xl border border-border-subtle bg-elevated/60 p-4 text-xs text-text-muted">
        Ajoutez des nœuds Mermaid (ex. <code>A[Texte] --&gt; B[Python]</code>) pour
        afficher le schéma vectoriel.
      </div>
    );
  }

  const nodeW = 168;
  const nodeH = 52;
  const gapX = 64;
  const gapY = 36;
  const pad = 28;

  const maxCol = Math.max(...parsed.nodes.map((n) => n.col), 0);
  const maxRow = Math.max(...parsed.nodes.map((n) => n.row), 0);

  const svgWidth = pad * 2 + (maxCol + 1) * nodeW + maxCol * gapX;
  const svgHeight = pad * 2 + (maxRow + 1) * nodeH + maxRow * gapY;

  const coords = new Map<string, { x: number; y: number }>();
  for (const n of parsed.nodes) {
    coords.set(n.id, {
      x: pad + n.col * (nodeW + gapX),
      y: pad + n.row * (nodeH + gapY),
    });
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border-subtle bg-elevated/50 p-3">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        width="100%"
        style={{ maxHeight: "320px", minWidth: `${Math.min(svgWidth, 460)}px` }}
        role="img"
        aria-label="Diagramme d'architecture Mermaid"
      >
        <defs>
          <marker
            id="kinetik-arrowhead"
            markerWidth="9"
            markerHeight="7"
            refX="8"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 9 3.5, 0 7" fill="var(--accent)" />
          </marker>
        </defs>

        {/* Arêtes */}
        {parsed.edges.map((edge, idx) => {
          const fromPos = coords.get(edge.from);
          const toPos = coords.get(edge.to);
          if (!fromPos || !toPos) return null;

          const x1 =
            parsed.direction === "LR" ? fromPos.x + nodeW : fromPos.x + nodeW / 2;
          const y1 =
            parsed.direction === "LR" ? fromPos.y + nodeH / 2 : fromPos.y + nodeH;
          const x2 =
            parsed.direction === "LR" ? toPos.x - 4 : toPos.x + nodeW / 2;
          const y2 =
            parsed.direction === "LR" ? toPos.y + nodeH / 2 : toPos.y - 4;
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;
          const pathD =
            parsed.direction === "LR"
              ? `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`
              : `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

          return (
            <g key={`${edge.from}-${edge.to}-${idx}`}>
              <path
                d={pathD}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2"
                strokeDasharray={edge.dashed ? "5 4" : undefined}
                markerEnd="url(#kinetik-arrowhead)"
              />
              {edge.label && (
                <text
                  x={midX}
                  y={midY - 6}
                  textAnchor="middle"
                  fill="var(--text-secondary)"
                  fontSize="11"
                >
                  {edge.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Nœuds */}
        {parsed.nodes.map((node) => {
          const pos = coords.get(node.id)!;
          const rx = node.shape === "round" ? 24 : 12;
          return (
            <g key={node.id} transform={`translate(${pos.x}, ${pos.y})`}>
              <rect
                width={nodeW}
                height={nodeH}
                rx={rx}
                fill="var(--surface-panel)"
                stroke="var(--accent)"
                strokeWidth="1.6"
              />
              <text
                x={nodeW / 2}
                y={nodeH / 2 + 4}
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="12.5"
                fontWeight="600"
              >
                {node.label.length > 22
                  ? `${node.label.slice(0, 20)}…`
                  : node.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
