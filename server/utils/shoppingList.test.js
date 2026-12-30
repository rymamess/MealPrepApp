import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeShoppingList, applyUserPreferences } from './shoppingList.js';

function entry({ servings, recipeServings, ingredients = [], spices = [] }) {
  return {
    servings,
    itemId: { servings: recipeServings, ingredients, spices },
  };
}

function manual({ id = '1', name, category, quantity, unit }) {
  return { _id: { toString: () => id }, name, category, quantity, unit };
}

test('sums compatible units (g + g) into a single line', () => {
  const result = computeShoppingList([
    entry({ ingredients: [{ name: 'Farine', quantity: 200, unit: 'g', category: 'Grains' }] }),
    entry({ ingredients: [{ name: 'farine', quantity: 300, unit: 'g', category: 'Grains' }] }),
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].quantity, 500);
  assert.equal(result[0].unit, 'g');
  assert.equal(result[0].category, 'Grains');
  assert.equal(result[0].source, 'recipe');
});

test('converts mass total to kg once it reaches 1000g', () => {
  const result = computeShoppingList([
    entry({ ingredients: [{ name: 'Farine', quantity: 700, unit: 'g', category: 'Grains' }] }),
    entry({ ingredients: [{ name: 'Farine', quantity: 0.5, unit: 'kg', category: 'Grains' }] }),
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].quantity, 1.2);
  assert.equal(result[0].unit, 'kg');
});

test('keeps incompatible units for the same ingredient as separate lines', () => {
  const result = computeShoppingList([
    entry({ ingredients: [{ name: 'Farine', quantity: 200, unit: 'g', category: 'Grains' }] }),
    entry({ ingredients: [{ name: 'Farine', quantity: 2, unit: 'unité', category: 'Grains' }] }),
  ]);
  assert.equal(result.length, 2);
});

test('dedupes "au goût" entries into a single line without summing', () => {
  const result = computeShoppingList([
    entry({ spices: [{ name: 'Sel', quantity: 0, unit: 'au goût', category: 'Spices' }] }),
    entry({ spices: [{ name: 'sel', quantity: 0, unit: 'au goût', category: 'Spices' }] }),
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].unit, 'au goût');
  assert.equal(result[0].category, 'Spices');
});

test('scales ingredient quantities by servings override', () => {
  const result = computeShoppingList([
    entry({
      servings: 6,
      recipeServings: 2,
      ingredients: [{ name: 'Riz', quantity: 100, unit: 'g', category: 'Grains' }],
    }),
  ]);
  assert.equal(result[0].quantity, 300);
});

test('ignores entries with a dangling (null) recipe reference', () => {
  const result = computeShoppingList([
    { servings: undefined, itemId: null },
    entry({ ingredients: [{ name: 'Riz', quantity: 100, unit: 'g', category: 'Grains' }] }),
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].quantity, 100);
});

test('defaults to "Other" category when a recipe ingredient has none set', () => {
  const result = computeShoppingList([
    entry({ ingredients: [{ name: 'Mystère', quantity: 1, unit: 'unité' }] }),
  ]);
  assert.equal(result[0].category, 'Other');
});

test('a manual item with no matching recipe ingredient is its own "manual" line', () => {
  const result = computeShoppingList(
    [entry({ ingredients: [{ name: 'Riz', quantity: 100, unit: 'g', category: 'Grains' }] })],
    [manual({ id: 'm1', name: 'Papier essuie-tout', category: 'Other', quantity: 1, unit: 'unité' })]
  );
  assert.equal(result.length, 2);
  const manualItem = result.find((i) => i.source === 'manual');
  assert.equal(manualItem.id, 'm1');
  assert.equal(manualItem.name, 'papier essuie-tout');
  assert.equal(manualItem.quantity, 1);
});

test('merges a manual item into the recipe total when name+unit match, tagged "mixed"', () => {
  const result = computeShoppingList(
    [entry({ ingredients: [{ name: 'Tomate', quantity: 3, unit: 'unité', category: 'Vegetables' }] })],
    [manual({ id: 'm1', name: 'Tomate', category: 'Vegetables', quantity: 2, unit: 'unité' })]
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].quantity, 5);
  assert.equal(result[0].source, 'mixed');
  assert.equal(result[0].id, 'm1');
});

test('keeps a manual item separate from a recipe ingredient of the same name but different unit', () => {
  const result = computeShoppingList(
    [entry({ ingredients: [{ name: 'Farine', quantity: 200, unit: 'g', category: 'Grains' }] })],
    [manual({ id: 'm1', name: 'Farine', category: 'Grains', quantity: 1, unit: 'unité' })]
  );
  assert.equal(result.length, 2);
});

// --- Quantités modifiées à la main (applyUserPreferences) ---

const prefs = { ingredientPrefs: new Map(), categoryStores: new Map() };
const withOverride = (items, overrides) =>
  applyUserPreferences(items, { ...prefs, itemOverrides: new Map(Object.entries(overrides)) });
const farine = () => ({ name: 'farine', quantity: 500, unit: 'g', category: 'Grains', source: 'recipe' });

test('sans override de quantité, la ligne n\'est pas marquée comme modifiée', () => {
  const [item] = withOverride([farine()], {});
  assert.equal(item.quantityEdited, false);
  assert.equal(item.quantity, 500);
  assert.equal(item.autoQuantity, undefined);
});

test('une quantité saisie remplace la valeur calculée et conserve la valeur automatique', () => {
  const [item] = withOverride([farine()], { farine: { quantity: 750, unit: 'g' } });
  assert.equal(item.quantityEdited, true);
  assert.equal(item.quantity, 750);
  assert.equal(item.unit, 'g');
  assert.equal(item.autoQuantity, 500);
  assert.equal(item.autoUnit, 'g');
});

test('une saisie en kg est appliquée à une ligne en g, avec la même présentation que l\'agrégation', () => {
  const [item] = withOverride([farine()], { farine: { quantity: 1.5, unit: 'kg' } });
  assert.equal(item.quantityEdited, true);
  assert.equal(item.quantity, 1.5);
  assert.equal(item.unit, 'kg');
  const [small] = withOverride([farine()], { farine: { quantity: 0.25, unit: 'kg' } });
  assert.equal(small.quantity, 250);
  assert.equal(small.unit, 'g');
});

test('une saisie égale à la valeur automatique n\'est pas considérée comme une modification', () => {
  const [item] = withOverride([farine()], { farine: { quantity: 0.5, unit: 'kg' } });
  assert.equal(item.quantityEdited, false);
  assert.equal(item.quantity, 500);
});

test('une saisie dans une autre famille d\'unités est ignorée', () => {
  const [item] = withOverride([farine()], { farine: { quantity: 3, unit: 'unité' } });
  assert.equal(item.quantityEdited, false);
  assert.equal(item.quantity, 500);
});

test('l\'override ne touche que la ligne de la même famille d\'unités', () => {
  const items = [
    { name: 'lait', quantity: 1, unit: 'l', category: 'Dairy', source: 'recipe' },
    { name: 'lait', quantity: 2, unit: 'unité', category: 'Dairy', source: 'recipe' },
  ];
  const [liquid, pieces] = withOverride(items, { lait: { quantity: 3, unit: 'unité' } });
  assert.equal(liquid.quantityEdited, false);
  assert.equal(pieces.quantityEdited, true);
  assert.equal(pieces.quantity, 3);
});

test('« au goût » n\'est jamais modifiée par un override', () => {
  const [item] = withOverride(
    [{ name: 'sel', quantity: 0, unit: 'au goût', category: 'Spices', source: 'recipe' }],
    { sel: { quantity: 2, unit: 'au goût' } }
  );
  assert.equal(item.quantityEdited, false);
});

function line(name, source = 'recipe') {
  return { name, quantity: 1, unit: 'unité', category: 'Other', source };
}
const ctx = (prefs = [], overrides = []) => ({
  ingredientPrefs: new Map(prefs.map((p) => [p.name, p])),
  categoryStores: new Map(),
  itemOverrides: new Map(overrides.map((o) => [o.name, o])),
});

test("l'eau est exclue par défaut de la liste", () => {
  const result = applyUserPreferences([line('eau'), line('poulet')], ctx());
  assert.deepEqual(result.map((i) => i.name), ['poulet']);
});

test("l'eau revient si l'utilisateur la remet en « normal »", () => {
  const result = applyUserPreferences([line('eau')], ctx([{ name: 'eau', mode: 'normal' }]));
  assert.equal(result.length, 1);
  assert.equal(result[0].pantry, false);
});

test('un ingrédient « never » est retiré, un « pantry » est marqué pantry', () => {
  const result = applyUserPreferences(
    [line('sel'), line('huile'), line('riz')],
    ctx([{ name: 'sel', mode: 'never' }, { name: 'huile', mode: 'pantry' }])
  );
  assert.deepEqual(result.map((i) => [i.name, i.pantry]), [['huile', true], ['riz', false]]);
});

test("« il m'en manque » sort un ingrédient de la réserve pour la période", () => {
  const result = applyUserPreferences(
    [line('huile')],
    ctx([{ name: 'huile', mode: 'pantry' }], [{ name: 'huile', needed: true }])
  );
  assert.equal(result[0].pantry, false);
  assert.equal(result[0].needed, true);
});

test('un article ajouté à la main reste affiché même si son ingrédient est en réserve ou exclu', () => {
  const result = applyUserPreferences(
    [line('huile', 'manual'), line('eau', 'mixed')],
    ctx([{ name: 'huile', mode: 'pantry' }])
  );
  assert.equal(result.length, 2);
  assert.ok(result.every((i) => i.pantry === false));
});

function spoonEntry(ings) {
  return entry({ ingredients: ings.map(([quantity, unit]) => ({ name: 'Paprika', quantity, unit, category: 'Spices' })) });
}

test('additionne les cuillères de même unité sans changer d\'unité', () => {
  const result = computeShoppingList([spoonEntry([[3, 'c. à soupe']]), spoonEntry([[2, 'c. à soupe']])]);
  assert.equal(result.length, 1);
  assert.deepEqual([result[0].quantity, result[0].unit], [5, 'c. à soupe']);
});

test('convertit c. à soupe + c. à café en une seule ligne', () => {
  const result = computeShoppingList([spoonEntry([[4, 'c. à soupe']]), spoonEntry([[2, 'c. à café']])]);
  assert.equal(result.length, 1);
  assert.deepEqual([result[0].quantity, result[0].unit], [14, 'c. à café']);
});

test('remonte en c. à soupe quand le total tombe juste', () => {
  const result = computeShoppingList([spoonEntry([[1, 'c. à soupe']]), spoonEntry([[3, 'c. à café']])]);
  assert.deepEqual([result[0].quantity, result[0].unit], [2, 'c. à soupe']);
});

test('pincées mélangées à des c. à café', () => {
  const result = computeShoppingList([spoonEntry([[4, 'pincée']]), spoonEntry([[1, 'c. à café']])]);
  assert.deepEqual([result[0].quantity, result[0].unit], [1.5, 'c. à café']);
});

test('les mesures culinaires ne se mélangent pas aux unités ni aux ml', () => {
  const result = computeShoppingList([
    spoonEntry([[4, 'c. à soupe'], [1, 'unité'], [100, 'ml']]),
  ]);
  assert.equal(result.length, 3);
});

test('une quantité saisie à la main en c. à soupe est comparée à la valeur auto en c. à café', () => {
  const [auto] = computeShoppingList([spoonEntry([[6, 'c. à café']])]);
  const same = applyUserPreferences([auto], ctx([], [{ name: 'paprika', quantity: 2, unit: 'c. à soupe' }]));
  assert.equal(same[0].quantityEdited, false);
  const edited = applyUserPreferences([auto], ctx([], [{ name: 'paprika', quantity: 3, unit: 'c. à soupe' }]));
  assert.equal(edited[0].quantityEdited, true);
});

test('checking one meal does not check the share of another meal', () => {
  const recipe = (id, quantity) => ({ _id: id, name: id, servings: 2, ingredients: [{ name: 'Oignon', quantity, unit: 'unité' }] });
  const list = computeShoppingList([
    { _id: 'e1', servings: 2, itemId: recipe('chili', 1) },
    { _id: 'e2', servings: 2, itemId: recipe('tacos', 2) },
  ]);
  const prefs = (checkedSources, checked = false) => ({
    ingredientPrefs: new Map(),
    categoryStores: new Map(),
    itemOverrides: new Map([['oignon', { checked, checkedSources }]]),
  });

  const [partial] = applyUserPreferences(list, prefs(['e1']));
  assert.equal(partial.checked, false);
  assert.deepEqual(partial.parts.map((p) => [p.mealName, p.quantity, p.checked]), [['chili', 1, true], ['tacos', 2, false]]);

  assert.equal(applyUserPreferences(list, prefs(['e1', 'e2']))[0].checked, true);
  assert.ok(applyUserPreferences(list, prefs([], true))[0].parts.every((p) => p.checked));
});

test('splits a mixed line between the meal and the manual addition', () => {
  const [line] = computeShoppingList(
    [{ _id: 'e1', itemId: { _id: 'r', name: 'Crêpes', ingredients: [{ name: 'Farine', quantity: 900, unit: 'g' }] } }],
    [manual({ id: 'm1', name: 'Farine', category: 'Grains', quantity: 0.5, unit: 'kg' })]
  );
  assert.equal(line.quantity, 1.4);
  assert.deepEqual(line.parts.map((p) => [p.mealId, p.quantity, p.unit, p.sources]), [
    ['r', 900, 'g', ['e1']],
    [null, 500, 'g', ['m1']],
  ]);
});
