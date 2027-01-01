// Regroupe les lignes de même nom mais d'unités incompatibles (ex. « 1 unité » et « 4 c. à soupe »
// de coriandre) pour les afficher sur une seule ligne. Les lignes qui contiennent un article ajouté
// à la main (`id`) restent seules : elles ont leur propre bouton « Retirer ».
// L'ordre de première apparition est conservé.
export function groupLinesByName<T extends { name: string; id?: string }>(items: T[]): T[][] {
  const groups: T[][] = [];
  const byName = new Map<string, T[]>();
  for (const item of items) {
    if (item.id) {
      groups.push([item]);
      continue;
    }
    const key = item.name.trim().toLowerCase();
    const existing = byName.get(key);
    if (existing) {
      existing.push(item);
    } else {
      const group = [item];
      byName.set(key, group);
      groups.push(group);
    }
  }
  return groups;
}
