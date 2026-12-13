// Utilitaires d'affichage de la page de détail d'une recette.

function trimNumber(value: number): string {
  return String(+value.toFixed(2)).replace('.', ',');
}

// Quantité mise à l'échelle (ex. 200 g × 1,5), avec bascule g → kg et ml → l à partir de 1000.
export function formatQuantity(quantity: number, unit: string, factor = 1): string {
  if (unit === 'au goût') return 'au goût';
  let value = quantity * factor;
  let displayUnit = unit;
  if (unit === 'g' && value >= 1000) {
    value /= 1000;
    displayUnit = 'kg';
  } else if (unit === 'ml' && value >= 1000) {
    value /= 1000;
    displayUnit = 'l';
  }
  if (displayUnit === 'unité') return trimNumber(value);
  return `${trimNumber(value)} ${displayUnit}`;
}

export function capitalize(text: string): string {
  const trimmed = text.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

// Découpe la description en étapes : une par ligne non vide, en retirant une éventuelle
// numérotation ou puce déjà saisie (« 1. », « 2) », « - », « • »). Un texte d'une seule
// ligne n'est pas numéroté (voir `isSingleParagraph`).
export function parseSteps(description: string | undefined | null): string[] {
  if (!description) return [];
  return description
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^(?:\d+\s*[.)\-:]|[-•*])\s*/, '').trim())
    .filter((line) => line.length > 0);
}
