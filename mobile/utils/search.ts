// Normalisation pour la recherche : insensible à la casse et aux accents/cédilles/ligatures,
// pour que « cre » trouve « crème », « crêpe » ou « Crémant ».
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .toLowerCase()
    .trim();
}

// `normalizedQuery` est une requête déjà passée dans normalizeSearch (vide = tout correspond).
export function matchesSearch(text: string, normalizedQuery: string): boolean {
  return !normalizedQuery || normalizeSearch(text).includes(normalizedQuery);
}
