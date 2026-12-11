export type CommandCategory =
  | "Document"
  | "Python & Jupyter"
  | "Thèmes & Design"
  | "Réseau Local (LAN)"
  | "Intelligence Artificielle";

export interface KinetikCommandItem {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly category: CommandCategory;
  readonly shortcut?: string;
  readonly keywords: readonly string[];
}
