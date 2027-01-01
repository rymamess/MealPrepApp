import { ShoppingListItem } from '@/types/MealPlan';

export const OTHER_SECTION = 'other';

// Ligne de la vue « Repas » : la quantité d'un seul repas (ou de l'ajout manuel).
export type MealRow = ShoppingListItem & { sources: string[] };
export type MealGroup = { key: string; title: string; times: number; items: MealRow[] };

// Range les lignes par repas (ordre alphabétique), puis « Autres » pour les ajouts manuels.
// « Autres » est toujours présente, pour pouvoir y ajouter un article.
export function groupByMeal(items: ShoppingListItem[]): MealGroup[] {
  const meals = new Map<string, MealGroup>();
  const other: MealGroup = { key: OTHER_SECTION, title: 'Autres', times: 1, items: [] };

  for (const item of items) {
    // Liste en cache d'une ancienne version : pas de détail par repas, tout va dans « Autres ».
    if (!item.parts) {
      other.items.push({ ...item, sources: [] });
      continue;
    }
    for (const part of item.parts) {
      const isOther = part.mealId === null;
      let group = other;
      if (!isOther) {
        const key = `meal-${part.mealId}`;
        group = meals.get(key) ?? { key, title: part.mealName ?? 'Repas', times: 1, items: [] };
        meals.set(key, group);
        group.times = Math.max(group.times, part.sources.length);
      }
      group.items.push({
        ...item,
        quantity: part.quantity,
        unit: part.unit,
        checked: part.checked,
        sources: part.sources,
        id: isOther ? item.id : undefined,
        source: isOther ? 'manual' : 'recipe',
        quantityEdited: false,
      });
    }
  }

  return [...[...meals.values()].sort((a, b) => a.title.localeCompare(b.title)), other];
}
