import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localNow, isDue, itemsToDefrost, isValidTime, isValidTimezone } from './reminders.js';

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

test('itemsToDefrost : viandes et poissons, hors « jamais congelé » et repas frais', () => {
  const recipe = (name, ingredients) => ({ itemId: { name, ingredients, spices: [] } });
  const poulet = { name: 'Poulet', category: 'Meat' };
  const thon = { name: 'Thon', category: 'Seafood' };
  const riz = { name: 'Riz', category: 'Grains' };
  const result = itemsToDefrost(
    [
      recipe('Curry', [poulet, riz]),
      recipe('Salade', [thon]),
      { ...recipe('Rôti', [{ name: 'Boeuf', category: 'Meat' }]), fresh: true },
      { itemId: null },
    ],
    new Set(['thon'])
  );
  assert.deepEqual(result, { ingredients: ['Poulet'], meals: ['Curry'] });
});

test('validation de l\'heure et du fuseau', () => {
  assert.equal(isValidTime('09:30'), true);
  assert.equal(isValidTime('24:00'), false);
  assert.equal(isValidTimezone('Europe/Paris'), true);
  assert.equal(isValidTimezone('Mars/Base'), false);
});
