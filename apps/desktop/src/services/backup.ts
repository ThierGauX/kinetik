export const APP_VERSION = "1.2.0";

export interface KinetikBackupPayload {
  readonly schema: "kinetik-backup/1";
  readonly exportedAtIso: string;
  readonly appVersion: string;
  readonly entries: Record<string, string>;
}

export function exportWorkspaceBackup(): number {
  const entries: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    if (key.startsWith("kinetik.") || key.startsWith("kinetik_")) {
      const val = localStorage.getItem(key);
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
    parsed.schema !== "kinetik-backup/1" ||
    !parsed.entries ||
    typeof parsed.entries !== "object"
  ) {
    throw new Error("Format de sauvegarde Kinetik invalide.");
  }
  let count = 0;
  for (const [key, value] of Object.entries(parsed.entries)) {
    if (
      (key.startsWith("kinetik.") || key.startsWith("kinetik_")) &&
      typeof value === "string"
    ) {
      localStorage.setItem(key, value);
      count += 1;
    }
  }
  return count;
}
