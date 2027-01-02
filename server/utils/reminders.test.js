import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localNow, isDue, itemsToDefrost, defrostMessage, isValidTime, isValidTimezone, isCustomDue, skipToday } from './reminders.js';

test('localNow donne la date et l\'heure dans le fuseau, été comme hiver', () => {
  const winter = localNow('Europe/Paris', new Date('2026-01-02T23:30:00Z'));
  assert.deepEqual(winter, { date: '2026-01-03', minutes: 30, weekday: 6 });
  assert.equal(localNow('Europe/Paris', new Date('2026-07-01T17:00:00Z')).minutes, 19 * 60);
  assert.equal(localNow('America/Toronto', new Date('2026-01-03T04:00:00Z')).date, '2026-01-02');
});

test('isDue : à l\'heure, en retard toléré, jamais deux fois le même jour', () => {
  const at = (minutes) => ({ date: '2026-01-03', minutes, weekday: 6 });
  assert.equal(isDue(at(18 * 60 + 59), '19:00', null), false);
  assert.equal(isDue(at(19 * 60), '19:00', null), true);
  assert.equal(isDue(at(22 * 60), '19:00', '2026-01-02'), true);
  assert.equal(isDue(at(22 * 60 + 1), '19:00', null), false);
  assert.equal(isDue(at(19 * 60 + 15), '19:00', '2026-01-03'), false);
});

test('itemsToDefrost : quantités totales, hors « jamais congelé » et repas frais', () => {
  const recipe = (ingredients) => ({ servings: 2, itemId: { servings: 2, ingredients, spices: [] } });
  const poulet = { name: 'Poulet', quantity: 600, unit: 'g', category: 'Meat' };
  const thon = { name: 'Thon', quantity: 1, unit: 'unité', category: 'Seafood' };
  const riz = { name: 'Riz', quantity: 200, unit: 'g', category: 'Grains' };
  const boeuf = { name: 'Boeuf', quantity: 500, unit: 'g', category: 'Meat' };
  const items = itemsToDefrost(
    [recipe([poulet, riz]), recipe([poulet, thon]), { ...recipe([boeuf]), fresh: true }, { itemId: null }],
    new Set(['thon'])
  );
  assert.equal(defrostMessage(items).body, 'Poulet 1,2 kg');
});

test('validation de l\'heure et du fuseau', () => {
  assert.equal(isValidTime('09:30'), true);
  assert.equal(isValidTime('24:00'), false);
  assert.equal(isValidTimezone('Europe/Paris'), true);
  assert.equal(isValidTimezone('Mars/Base'), false);
});

test('rappels personnels : répétition, date, désactivation et création après l\'heure', () => {
  const now = { date: '2026-01-03', minutes: 12 * 60, weekday: 6 };
  const base = { enabled: true, time: '12:00', lastSentDate: null };
  assert.equal(isCustomDue(now, { ...base, repeat: 'daily' }), true);
  assert.equal(isCustomDue(now, { ...base, repeat: 'daily', enabled: false }), false);
  assert.equal(isCustomDue(now, { ...base, repeat: 'weekly', day: 6 }), true);
  assert.equal(isCustomDue(now, { ...base, repeat: 'weekly', day: 0 }), false);
  assert.equal(isCustomDue(now, { ...base, repeat: 'once', date: '2026-01-03' }), true);
  assert.equal(isCustomDue(now, { ...base, repeat: 'once', date: '2026-01-04' }), false);
  assert.equal(skipToday(now, '11:30'), '2026-01-03');
  assert.equal(skipToday(now, '12:30'), null);
});

test("un repas déjà fait ne déclenche pas de décongélation", () => {
  const entry = {
    done: true,
    servings: 1,
    itemId: { name: "Poulet rôti", servings: 1, ingredients: [{ name: "poulet", quantity: 500, unit: "g", category: "Meat" }] },
  };
  assert.deepEqual(itemsToDefrost([entry]), []);
  assert.equal(itemsToDefrost([{ ...entry, done: false }]).length, 1);
});
