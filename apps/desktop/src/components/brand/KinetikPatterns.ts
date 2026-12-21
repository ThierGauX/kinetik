import tokens from "../../assets/brand/BR-13_design-tokens.json";
import fondBarres from "../../assets/brand/BR-08_fond-barres.svg";
import fondCarres from "../../assets/brand/BR-08_fond-carres.svg";
import fondCercles from "../../assets/brand/BR-08_fond-cercles.svg";
import fondSpirale from "../../assets/brand/BR-08_fond-spirale.svg";
import fondVagues from "../../assets/brand/BR-08_fond-vagues.svg";

export const KINETIK_DESIGN_TOKENS = tokens;

export interface CourseCoverPattern {
  readonly id: "barres" | "carres" | "cercles" | "spirale" | "vagues";
  readonly label: string;
  readonly src: string;
  readonly accent: string;
}

export const COURSE_COVER_PATTERNS: readonly CourseCoverPattern[] = [
  { id: "cercles", label: "Cercles", src: fondCercles, accent: "#E1FA53" },
  { id: "carres", label: "Carrés", src: fondCarres, accent: "#C8B3FB" },
  { id: "vagues", label: "Vagues", src: fondVagues, accent: "#9FCAFF" },
  { id: "barres", label: "Barres", src: fondBarres, accent: "#A3DFC5" },
  { id: "spirale", label: "Spirale", src: fondSpirale, accent: "#FFA876" },
];

export const KINETIK_CATEGORY_STYLES = tokens.colors.categories;

/**
 * Formate un texte en mode lecture bionique (A11Y-01) en mettant en gras
 * le début de chaque mot pour accélérer la fixation visuelle.
 */
export function splitBionicWord(word: string): [string, string] {
  if (word.length <= 1) return [word, ""];
  const cut = Math.max(1, Math.ceil(word.length * 0.42));
  return [word.slice(0, cut), word.slice(cut)];
}
