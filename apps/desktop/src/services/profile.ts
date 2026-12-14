// The default profile keeps the original keys for existing installations.
const name = import.meta.env.VITE_KINETIK_PROFILE?.trim();
const prefix = name ? "profile:" + encodeURIComponent(name) + ":" : "";

export const profileKey = (key: string) => prefix + key;

export function localKey(index: number) {
  const full = localStorage.key(index);
  return full?.startsWith(prefix) ? full.slice(prefix.length) : null;
}
