import { preference, remember } from "./preferences";
export interface Placement {
  folder: string;
  tags: string[];
  trashed?: boolean;
}
export interface Filter {
  folder: string;
  tag: string;
  query: string;
  stars: boolean;
}
export interface Library {
  items: Record<string, Placement>;
  views: Record<string, Filter>;
}
export function library(): Library {
  try {
    const state = JSON.parse(preference("library") || "null");
    if (state?.items && state?.views) return state;
  } catch {}
  return { items: {}, views: {} };
}
export function organize(id: string, patch: Partial<Placement>) {
  const state = library();
  state.items[id] = Object.assign(
    { folder: "", tags: [] },
    state.items[id],
    patch,
  );
  if (!remember("library", JSON.stringify(state)))
    throw Error("Stockage indisponible");
}
export function folders(items: Library["items"]) {
  const paths = new Set<string>();
  for (const item of Object.values(items)) {
    const parts = item.folder.split("/");
    while (parts.length) {
      const path = parts.join("/");
      if (path) paths.add(path);
      parts.pop();
    }
  }
  return [...paths].sort();
}

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("œ", "oe");
}

export function matchLibraryQuery(query: string) {
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean);
  return (value: string) => {
    if (!terms.length) return true;
    const text = normalizeSearch(value);
    return terms.every((term) => text.includes(term));
  };
}
