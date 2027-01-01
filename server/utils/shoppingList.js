const MASS_UNITS = ['g', 'kg'];
const VOLUME_UNITS = ['ml', 'l'];
// Mesures « culinaires » additionnables entre elles, exprimées en cuillères à café :
// 1 c. à soupe = 3 c. à café, 1 tasse = 48 c. à café, 1 pincée ≈ 1/8 c. à café.
const SPOON_TSP = { 'pincée': 0.125, 'c. à café': 1, 'c. à soupe': 3, 'tasse': 48 };
const SPOON_UNITS = Object.keys(SPOON_TSP);
const DEFAULT_CATEGORY = 'Other';

function scaleFactor(entry, recipe) {
  return entry.servings && recipe?.servings ? entry.servings / recipe.servings : 1;
}

function toGrams(quantity, unit) {
  return unit === 'kg' ? quantity * 1000 : quantity;
}

function toMl(quantity, unit) {
  return unit === 'l' ? quantity * 1000 : quantity;
}

function getOrCreateGroup(groups, key, base) {
  const existing = groups.get(key);
  if (existing) return existing;
  groups.set(key, base);
  return base;
}

// Agrège une liste plate {name, quantity, unit, category, manualId?} par nom + famille
// d'unité (masse: g/kg, volume: ml/l, sinon exact). Un item avec `manualId` marque le
// groupe comme contenant une contribution manuelle (au plus une, les items manuels étant
// eux-mêmes fusionnés entre eux à la création) ; un groupe peut aussi contenir une
// contribution "recette". `source`/`id` en sortie reflètent ce mélange :
// - seulement manuel -> source 'manual', id du document manuel (supprimable)
// - manuel + recette -> source 'mixed', id du document manuel (le retirer ne supprime
//   que la contribution manuelle, la part "recette" réapparaît au prochain calcul)
// - seulement recette -> source 'recipe', pas d'id
function aggregate(items) {
  const groups = new Map();

  for (const item of items) {
    const { name, quantity, unit, category, manualId } = item;
    const key = name.trim().toLowerCase();
    const itemCategory = category || DEFAULT_CATEGORY;
    const isManual = Boolean(manualId);

    let group;
    if (unit === 'au goût') {
      group = getOrCreateGroup(groups, `${key}|au goût`, { name: key, quantity: 0, unit: 'au goût', category: itemCategory });
    } else if (MASS_UNITS.includes(unit)) {
      group = getOrCreateGroup(groups, `${key}|mass`, { name: key, family: 'mass', grams: 0, category: itemCategory });
      group.grams += toGrams(quantity, unit);
    } else if (VOLUME_UNITS.includes(unit)) {
      group = getOrCreateGroup(groups, `${key}|volume`, { name: key, family: 'volume', ml: 0, category: itemCategory });
      group.ml += toMl(quantity, unit);
    } else if (SPOON_UNITS.includes(unit)) {
      group = getOrCreateGroup(groups, `${key}|spoon`, { name: key, family: 'spoon', tsp: 0, units: new Set(), category: itemCategory });
      group.tsp += quantity * SPOON_TSP[unit];
      group.units.add(unit);
    } else {
      group = getOrCreateGroup(groups, `${key}|${unit}`, { name: key, quantity: 0, unit, category: itemCategory });
      group.quantity += quantity;
    }

    (group.contributions ??= []).push(item);
    group.hasRecipe = group.hasRecipe || !isManual;
    if (isManual) group.manualId = manualId;
  }

  return [...groups.values()].map((g) => ({ ...summarize(g), parts: splitByMeal(g.contributions) }));
}

// Détail d'une ligne par repas (vue « Repas ») : une part par recette planifiée, plus une part
// sans repas (`mealId: null`) pour l'ajout manuel. `sources` identifie ce qui peut être coché
// séparément : les entrées du planning de cette recette, ou l'article manuel.
function splitByMeal(contributions) {
  const meals = new Map();
  for (const item of contributions) {
    const mealId = item.mealId ?? null;
    if (!meals.has(mealId)) meals.set(mealId, []);
    meals.get(mealId).push(item);
  }

  return [...meals.entries()].map(([mealId, list]) => {
    const total = list.reduce((sum, i) => sum + toBase(i.quantity, i.unit), 0);
    const units = new Set(list.map((i) => i.unit));
    const [first] = list;
    return {
      mealId,
      mealName: first.mealName ?? null,
      ...sumQuantity(total, units, first.unit),
      sources: [...new Set(list.map((i) => i.sourceId).filter(Boolean))],
    };
  });
}

// Total (exprimé dans l'unité de base de la famille) présenté comme dans l'agrégation.
function sumQuantity(total, units, unit) {
  if (unit === 'au goût') return { quantity: 0, unit };
  if (MASS_UNITS.includes(unit)) return normalizeQuantity(total, 'g');
  if (VOLUME_UNITS.includes(unit)) return normalizeQuantity(total, 'ml');
  if (SPOON_UNITS.includes(unit)) return summarizeSpoons(total, units);
  return { quantity: total, unit };
}

function summarize(g) {
  const source = g.manualId ? (g.hasRecipe ? 'mixed' : 'manual') : 'recipe';
  const id = g.manualId;

  if (g.family === 'mass') {
    return {
      name: g.name,
      quantity: g.grams >= 1000 ? +(g.grams / 1000).toFixed(2) : g.grams,
      unit: g.grams >= 1000 ? 'kg' : 'g',
      category: g.category,
      source,
      id,
    };
  }
  if (g.family === 'volume') {
    return {
      name: g.name,
      quantity: g.ml >= 1000 ? +(g.ml / 1000).toFixed(2) : g.ml,
      unit: g.ml >= 1000 ? 'l' : 'ml',
      category: g.category,
      source,
      id,
    };
  }
  if (g.family === 'spoon') {
    const { quantity, unit } = summarizeSpoons(g.tsp, g.units);
    return { name: g.name, quantity, unit, category: g.category, source, id };
  }
  return { name: g.name, quantity: g.quantity, unit: g.unit, category: g.category, source, id };
}

// Présentation d'un total de mesures culinaires. Une seule unité d'origine : on la garde
// (3 c. à soupe + 2 c. à soupe = 5 c. à soupe). Plusieurs unités mélangées : on choisit la plus
// grosse qui tombe juste (tasse, puis c. à soupe), sinon des c. à café (4 c. à soupe + 2 c. à
// café = 14 c. à café), ou des pincées si le total est inférieur à une c. à café.
function summarizeSpoons(totalTsp, units) {
  const eq = (a, b) => Math.abs(a - b) < 1e-6;
  if (units.size === 1) {
    const [unit] = units;
    return { quantity: +(totalTsp / SPOON_TSP[unit]).toFixed(2), unit };
  }
  if (totalTsp >= 48 && eq(totalTsp % 48, 0)) return { quantity: +(totalTsp / 48).toFixed(2), unit: 'tasse' };
  if (totalTsp >= 3 && eq(totalTsp % 3, 0)) return { quantity: +(totalTsp / 3).toFixed(2), unit: 'c. à soupe' };
  if (totalTsp < 1 && eq((totalTsp / 0.125) % 1, 0)) return { quantity: +(totalTsp / 0.125).toFixed(2), unit: 'pincée' };
  return { quantity: +totalTsp.toFixed(2), unit: 'c. à café' };
}

// Résout la catégorie, le magasin et l'état coché effectifs de chaque item selon les
// préférences personnelles de l'utilisateur (voir server/routes/preferences.js) :
// 1. Catégorie : override par ingrédient (UserIngredientPreference.category) sinon la
//    catégorie déjà présente sur l'item (comportement historique, inchangé).
// 2. Magasin : override ponctuel pour cette liste (ShoppingListItemOverride, priorité
//    la plus haute) sinon override par ingrédient sinon défaut de la catégorie effective
//    sinon null ("non classé"). L'override ponctuel ne modifie aucun défaut persistant.
// 3. Coché : état persisté pour cette liste (ShoppingListItemOverride.checked), faux par
//    défaut. Ne se réinitialise qu'au décochage manuel (voir PUT /shoppingListItems/checked).
// `ingredientPrefs` et `categoryStores` sont des Map indexées par nom d'ingrédient en
// minuscules et par nom de catégorie, respectivement. `itemOverrides` est une Map
// indexée par nom d'ingrédient en minuscules vers le document ShoppingListItemOverride
// correspondant (optionnelle).
// 4. Quantité : si l'utilisateur a saisi une quantité (ShoppingListItemOverride.quantity/unit)
//    dans la même famille d'unités que la ligne (g/kg, ml/l, ou unité identique), elle remplace
//    la valeur calculée ; la valeur automatique reste exposée (`autoQuantity`/`autoUnit`) et la
//    ligne est marquée `quantityEdited`. Une saisie égale à la valeur automatique n'est pas
//    considérée comme une modification.
// Ingrédients exclus par défaut de la liste, tant que l'utilisateur n'a pas réglé autrement.
export const DEFAULT_NEVER_NAMES = ['eau'];

export function effectiveMode(name, pref) {
  return pref?.mode ?? (DEFAULT_NEVER_NAMES.includes(name) ? 'never' : 'normal');
}

// 5. Réserve : un ingrédient 'never' est retiré de la liste ; un ingrédient 'pantry' reste dans
//    la réponse avec `pantry: true` (le client le range dans une section repliée « En réserve »),
//    sauf si l'utilisateur a marqué « il m'en manque » pour cette liste (`needed`). Ces deux
//    réglages ne s'appliquent qu'aux lignes issues uniquement des recettes : un article ajouté
//    à la main (source 'manual' ou 'mixed') reste toujours affiché normalement.
// 6. Coché par repas : `checked` (global) vaut pour toutes les parts ; sinon seules les sources
//    listées dans `checkedSources` sont couvertes. Une ligne est cochée quand toutes les sources
//    de l'ingrédient le sont : cocher un repas ne coche pas la part d'un autre repas.
export function applyUserPreferences(items, { ingredientPrefs, categoryStores, itemOverrides }) {
  const sourcesByName = new Map();
  for (const { name, parts = [] } of items) {
    if (!sourcesByName.has(name)) sourcesByName.set(name, new Set());
    for (const part of parts) for (const source of part.sources) sourcesByName.get(name).add(source);
  }

  return items.flatMap((item) => {
    const pref = ingredientPrefs.get(item.name);
    const mode = item.source === 'recipe' ? effectiveMode(item.name, pref) : 'normal';
    if (mode === 'never') return [];
    const category = pref?.category || item.category;
    const override = itemOverrides?.get(item.name);
    const store = override?.store || pref?.store || categoryStores.get(category) || null;
    const allSources = [...sourcesByName.get(item.name)];
    const stored = new Set(override?.checkedSources ?? []);
    const checkedSources = override?.checked ? allSources : allSources.filter((s) => stored.has(s));
    const checked = Boolean(override?.checked) || (allSources.length > 0 && checkedSources.length === allSources.length);
    const covered = new Set(checkedSources);
    const parts = (item.parts ?? []).map((part) => ({
      ...part,
      checked: checked || (part.sources.length > 0 && part.sources.every((s) => covered.has(s))),
    }));
    const needed = Boolean(override?.needed);
    const pantry = mode === 'pantry' && !needed;
    return [{ ...item, ...applyQuantityOverride(item, override), category, store, checked, checkedSources, parts, mode, needed, pantry }];
  });
}

function unitFamily(unit) {
  if (MASS_UNITS.includes(unit)) return 'mass';
  if (VOLUME_UNITS.includes(unit)) return 'volume';
  if (SPOON_UNITS.includes(unit)) return 'spoon';
  return `unit:${unit}`;
}

// Quantité exprimée dans l'unité de base de sa famille (g, ml, ou l'unité elle-même).
function toBase(quantity, unit) {
  if (unit === 'kg') return quantity * 1000;
  if (unit === 'l') return quantity * 1000;
  if (SPOON_TSP[unit]) return quantity * SPOON_TSP[unit];
  return quantity;
}

// Même présentation que l'agrégation : bascule en kg / l à partir de 1000 g / ml.
function normalizeQuantity(quantity, unit) {
  if (unit === 'g' || unit === 'kg') {
    const grams = toBase(quantity, unit);
    return grams >= 1000 ? { quantity: +(grams / 1000).toFixed(2), unit: 'kg' } : { quantity: +grams.toFixed(2), unit: 'g' };
  }
  if (unit === 'ml' || unit === 'l') {
    const ml = toBase(quantity, unit);
    return ml >= 1000 ? { quantity: +(ml / 1000).toFixed(2), unit: 'l' } : { quantity: +ml.toFixed(2), unit: 'ml' };
  }
  return { quantity, unit };
}

function applyQuantityOverride(item, override) {
  const notEdited = { quantityEdited: false };
  if (!override || override.quantity == null || !override.unit) return notEdited;
  if (item.unit === 'au goût' || unitFamily(item.unit) !== unitFamily(override.unit)) return notEdited;

  const overrideBase = toBase(override.quantity, override.unit);
  const autoBase = toBase(item.quantity, item.unit);
  if (Math.abs(overrideBase - autoBase) < 1e-6) return notEdited;

  const displayed = normalizeQuantity(override.quantity, override.unit);
  return {
    quantity: displayed.quantity,
    unit: displayed.unit,
    quantityEdited: true,
    autoQuantity: item.quantity,
    autoUnit: item.unit,
  };
}

// Retourne une liste plate d'items {name, category, quantity, unit, source, id?},
// fusionnant les ingrédients/épices des recettes planifiées et les items ajoutés
// manuellement dès que le nom et l'unité correspondent.
export function computeShoppingList(entries, manualItems = []) {
  const flatItems = [];

  for (const entry of entries) {
    const recipe = entry.itemId; // doc populé ; peut être null si la référence est orpheline
    if (!recipe) continue;

    const scale = scaleFactor(entry, recipe);

    const meal = {
      mealId: String(recipe._id ?? recipe.name ?? ''),
      mealName: recipe.name,
      sourceId: entry._id ? String(entry._id) : undefined,
    };

    for (const { name, quantity, unit, category } of [...(recipe.ingredients ?? []), ...(recipe.spices ?? [])]) {
      flatItems.push({ name, quantity: quantity * scale, unit, category, ...meal });
    }
  }

  for (const item of manualItems) {
    flatItems.push({
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      category: item.category,
      manualId: item._id.toString(),
      sourceId: item._id.toString(),
    });
  }

  return aggregate(flatItems);
}
