import {
  createEmptyDocument,
  type KinetikBlock,
  type KinetikDocument,
} from "@kinetik/shared";

// Coordinates are exact quadratic Bézier segments, with one tick per unit.
function plot(body: string) {
  return (
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 276">
 <rect width="720" height="276" rx="18" fill="#eff5f5"/>
 <g font-family="sans-serif" font-size="15" fill="#17344a">${body}</g></svg>`)
  );
}
function parabola(rectangles: boolean) {
  return plot(`
 ${[1, 2, 3, 4].map((y) => `<path d="M56 ${236 - 50 * y}h400" stroke="#cfdddf"/><text x="32" y="${241 - 50 * y}">${y}</text>`).join("")}
 <path d="M56 236Q256 236 456 36V236Z" fill="#96e2ce"/>
 ${rectangles ? [1, 2, 3, 4].map((i) => `<rect x="${56 + (i - 1) * 100}" y="${236 - 12.5 * i * i}" width="100" height="${12.5 * i * i}" stroke="#c96931" fill="#ffa756" fill-opacity=".26"/>`).join("") : ""}
 <path d="M56 236Q256 236 456 36" stroke="#007464" stroke-width="4" fill="none"/>
 <path d="M56 16V236H476" stroke="#17344a" stroke-width="2" fill="none"/>
 ${["0", "0,5", "1", "1,5", "2"].map((x, i) => `<text text-anchor="middle" x="${56 + 100 * i}" y="259">${x}</text>`).join("")}
 <text x="485" y="241">x</text><text x="70" y="28">y</text>
 <text x="512" y="92" font-size="20" font-weight="bold">y = x²</text>
 <text x="512" y="135" fill="#007464">Aire exacte</text>
 <text x="512" y="166" font-size="26" font-weight="bold">8 / 3 ≈ 2,67</text>
 <text x="512" y="202" fill="#984816">${rectangles ? "Rectangles = 3,75" : "unités d’aire"}</text>`);
}
const signed = plot(`
<path d="M100 138V38L300 138Z" fill="#96e2ce"/>
<path d="M300 138L500 238V138Z" fill="#ffb28f"/>
<path d="M70 138H546M300 16V260" stroke="#17344a" stroke-width="2"/>
<path d="M100 38L500 238" stroke="#17344a" stroke-width="4"/>
<text x="146" y="117" font-weight="bold">+ ½</text><text x="423" y="175" font-weight="bold">− ½</text>
<text x="90" y="162">−1</text><text x="281" y="159">0</text><text x="495" y="125">1</text>
<text x="552" y="143">x</text><text x="312" y="25">g(x)</text>
<text x="525" y="60" font-size="21">g(x) = −x</text>`);

export function integralDemo(): KinetikDocument {
  const blocks: KinetikBlock[] = [];
  const id = () => "integrales-" + blocks.length;
  const heading = (content: string) =>
    blocks.push({ id: id(), type: "heading", level: 2, content });
  const p = (content: string) =>
    blocks.push({ id: id(), type: "paragraph", content });
  const formula = (expression: string) =>
    blocks.push({ id: id(), type: "latex", expression });
  const image = (src: string, caption: string) =>
    blocks.push({ id: id(), type: "image", src, caption, width: 100 });
  const step = (content: string) =>
    blocks.push({ id: id(), type: "listitem", listKind: "number", content });
  const code = (code: string) =>
    blocks.push({ id: id(), type: "python", code });
  heading("01   /   Combien mesure la zone verte ?");
  p(
    "On suit la courbe y = x² de x = 0 à x = 2. Le rectangle qui l’entoure mesure 2 de large et 4 de haut. Son aire vaut 8. Quelle fraction de ce rectangle la zone verte occupe-t-elle ?",
  );
  image(
    parabola(false),
    "La zone cherchée se situe entre la parabole, l’axe horizontal et la droite x = 2.",
  );
  p(
    "Si f est continue et positive ou nulle sur [a, b], avec a < b, son intégrale donne l’aire sous sa courbe. Les bornes a et b indiquent le départ et l’arrivée. Le symbole dx indique qu’on intègre par rapport à x.",
  );
  formula(String.raw`A = \int_{a}^{b} f(x)\,dx = F(b) - F(a)`);
  step("Vérifier le signe. Ici, x² reste positif ou nul sur [0, 2].");
  step(
    "Trouver une primitive F, une fonction dont la dérivée est f. On choisit F(x) = x³/3 puisque (x³/3)′ = x².",
  );
  step("Calculer la valeur de F à droite, puis soustraire sa valeur à gauche.");
  formula(
    String.raw`\int_{0}^{2} x^2\,dx = \frac{2^3}{3} - \frac{0^3}{3} = \frac{8}{3}`,
  );
  p(
    "La zone verte occupe donc exactement un tiers du rectangle. La fonction intégrale A(t) qui mesure l’aire de 0 à t vaut t³/3 pour t ≥ 0. Sa dérivée A′(t) = t² est la hauteur de la courbe en t.",
  );
  heading("02   /   Approcher l’aire par des rectangles");
  p(
    "Découpons [0, 2] en quatre bandes de largeur 0,5. Dans chaque bande, prenons la hauteur à droite. Comme x² est croissante ici, les rectangles dépassent la courbe.",
  );
  image(
    parabola(true),
    "Les quatre rectangles couvrent toute la zone verte et un peu plus.",
  );
  blocks.push({
    id: id(),
    type: "table",
    reference: "T1",
    headers: ["Bord droit x", "Hauteur x²", "Largeur", "Aire"],
    rows: ["0,5", "1", "1,5", "2"]
      .map((x, i) => [
        x,
        "=A" + (i + 1) + "*A" + (i + 1),
        "0,5",
        "=B" + (i + 1) + "*C" + (i + 1),
      ])
      .concat([["Total", "", "", "=SUM(D1:D4)"]]),
  });
  p(
    "Les quatre rectangles donnent {{T1.D5}} unités d’aire. L’excès vaut 3,75 − 8/3 ≈ 1,08. Que se passe-t-il si on affine le découpage ?",
  );
  formula(String.raw`h = \frac{2}{n} \quad S_n = h \sum_{k=1}^{n} (kh)^2`);
  code(`for n in [4, 10, 100, 1000]:
    h = 2 / n
    aire = h * sum((k*h)**2 for k in range(1, n+1))
    print(f"{n:4} rectangles → {aire:.6f}")`);
  p(
    "Exécute la cellule avec Maj + Entrée. Pour 1 000 rectangles, tu dois obtenir 2,670668. Remplace la liste par [10, 100, 1000, 10000] et observe les décimales qui se stabilisent.",
  );
  heading("03   /   Quand la courbe traverse l’axe");
  p(
    "Prenons g(x) = −x sur [−1, 1]. Les deux triangles ont chacun une base de 1 et une hauteur de 1. Leur aire vaut donc ½ chacun.",
  );
  image(
    signed,
    "À gauche, la courbe est au-dessus de l’axe. À droite, elle passe en dessous.",
  );
  blocks.push({
    id: id(),
    type: "table",
    reference: "T2",
    headers: ["Intervalle", "Intégrale signée", "Aire géométrique"],
    rows: [
      ["[−1, 0]", "+ ½", "½"],
      ["[0, 1]", "− ½", "½"],
      ["Ensemble", "0", "1"],
    ],
  });
  p(
    "L’intégrale compte négativement la partie située sous l’axe. Pour mesurer la surface totale, découpe aux changements de signe et additionne les valeurs absolues des intégrales obtenues.",
  );
  formula(
    String.raw`A = \int_{-1}^{1} |-x|\,dx = \frac{1}{2} + \frac{1}{2} = 1`,
  );
  p(
    "À toi de jouer. Dans le code suivant, change b de 2 à 3. Prédis la nouvelle aire avant d’exécuter la cellule.",
  );
  code(`import numpy as np
import matplotlib.pyplot as plt

b = 2
x = np.linspace(0, b, 300)
plt.plot(x, x**2, color="#007464")
plt.fill_between(x, 0, x**2, color="#96e2ce")
plt.title(f"Aire sous la parabole ≈ {b**3/3:.3f}")
plt.xlabel("x")
plt.ylabel("x²")
plt.show()`);
  blocks.push({
    id: id(),
    type: "flashcard",
    question: "Quelle aire obtient-on sous y = x² entre 0 et 3 ?",
    answer:
      "9 unités d’aire, car 3³/3 − 0 = 9. C’est encore un tiers du rectangle de dimensions 3 et 9.",
  });
  return {
    ...createEmptyDocument("editorial-paper"),
    title: "Intégrales et aire sous une courbe",
    subtitle: "Mathématiques · Terminale · Atelier Python",
    collection: "Études",
    blocks,
    nextTable: 3,
  };
}

export const integralTemplate = {
  id: "demo-integrales",
  title: "Intégrales et aire sous une courbe",
  description: "Démo interactive · Tableur, formules et Python",
  tag: "Études",
  group: 0,
  index: 6,
  build: integralDemo,
};
