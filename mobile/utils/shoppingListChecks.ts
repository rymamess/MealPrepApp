import { ShoppingListItem } from '@/types/MealPlan';

// Ce qui est enregistré pour un ingrédient : coché en entier, ou seulement certaines parts.
export type CheckState = { checked: boolean; checkedSources?: string[] };

const lower = (name: string) => name.trim().toLowerCase();

const sourcesOf = (items: ShoppingListItem[], name: string) => [
  ...new Set(
    items.filter((it) => lower(it.name) === lower(name)).flatMap((it) => (it.parts ?? []).flatMap((p) => p.sources))
  ),
];

// Applique un état coché à toutes les lignes d'un ingrédient (même règle que le serveur).
export function applyCheckState(items: ShoppingListItem[], name: string, state: CheckState): ShoppingListItem[] {
  const all = sourcesOf(items, name);
  const stored = new Set(state.checkedSources);
  const checkedSources = state.checked ? all : all.filter((s) => stored.has(s));
  const checked = state.checked || (all.length > 0 && checkedSources.length === all.length);
  const covered = new Set(checkedSources);
  return items.map((it) =>
    lower(it.name) === lower(name)
      ? {
          ...it,
          checked,
          checkedSources,
          parts: it.parts?.map((p) => ({
            ...p,
            checked: checked || (p.sources.length > 0 && p.sources.every((s) => covered.has(s))),
          })),
        }
      : it
  );
}

// Nouvel état quand on coche ou décoche la part de certaines sources seulement. `checked` reste
// faux : un repas ajouté plus tard avec le même ingrédient ne sera pas coché d'office.
export function toggleSources(item: ShoppingListItem, sources: string[], checked: boolean): CheckState {
  const next = new Set(item.checkedSources);
  for (const source of sources) {
    if (checked) next.add(source);
    else next.delete(source);
  }
  return { checked: false, checkedSources: [...next] };
}
