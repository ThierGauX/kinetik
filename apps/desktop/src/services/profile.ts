// The default profile keeps the original keys for existing installations.
const name = import.meta.env.VITE_KINETIK_PROFILE?.trim();
const base = name ? "profile:" + encodeURIComponent(name) + ":" : "";

export const spacesKey = base + "kinetikSpaces";
export const currentSpaceKey = base + "kinetikActiveSpace";
function active() {
  try {
    return localStorage.getItem(currentSpaceKey) || "";
  } catch {
    return "";
  }
}
export const spaceId = active();
export const spacePrefix = (id: string) =>
  id ? base + "space:" + id + ":" : base;
const prefix = spacePrefix(spaceId);
export const profileKey = (key: string) => prefix + key;

export function localKey(index: number) {
  const full = localStorage.key(index);
  return full?.startsWith(prefix) ? full.slice(prefix.length) : null;
}
