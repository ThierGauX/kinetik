import { profileKey, localKey } from "./profile";
export const APP_VERSION = "1.4.0";

export interface KinetikBackupPayload {
  readonly schema: "kinetik-backup/1";
  readonly exportedAtIso: string;
  readonly appVersion: string;
  readonly entries: Record<string, string>;
}

export function exportWorkspaceBackup(): number {
  const entries: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localKey(i);
    if (!key) continue;
    if (key.startsWith("kinetik.") || key.startsWith("kinetik_")) {
      const val = localStorage.getItem(profileKey(key));
      if (val !== null) entries[key] = val;
    }
  }
  const payload: KinetikBackupPayload = {
    schema: "kinetik-backup/1",
    exportedAtIso: new Date().toISOString(),
    appVersion: APP_VERSION,
    entries,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `kinetik-backup-${stamp}.kntk-backup.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return Object.keys(entries).length;
}

export async function importWorkspaceBackup(file: File): Promise<number> {
  const raw = await file.text();
  const parsed = JSON.parse(raw) as Partial<KinetikBackupPayload>;
  if (
    !parsed ||
    Array.isArray(parsed.entries) ||
    parsed.schema !== "kinetik-backup/1" ||
    !parsed.entries ||
    typeof parsed.entries !== "object"
  ) {
    throw new Error("Format de sauvegarde Kinetik invalide.");
  }
  const entries = Object.entries(parsed.entries).filter(
    ([key]) => key.startsWith("kinetik.") || key.startsWith("kinetik_"),
  );
  if (
    !entries.length ||
    entries.some(([, value]) => typeof value !== "string")
  ) {
    throw new Error("Entrées de sauvegarde Kinetik invalides.");
  }

  // Restore previous values in reverse order if the storage quota is exceeded.
  const previous = new Map<string, string | null>();
  try {
    for (const [key, value] of entries) {
      const current = localStorage.getItem(profileKey(key));
      if (current === value) continue;
      localStorage.setItem(profileKey(key), value);
      previous.set(key, current);
    }
  } catch (error) {
    for (const [key, value] of [...previous].reverse()) {
      if (value === null) localStorage.removeItem(profileKey(key));
      else localStorage.setItem(profileKey(key), value);
    }
    throw error;
  }
  return entries.length;
}
