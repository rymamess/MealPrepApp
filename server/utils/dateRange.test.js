import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysBetween, shiftDays, parseISODateUTC } from './dateRange.js';

test('daysBetween compte des jours entiers, dans les deux sens', () => {
  const a = parseISODateUTC('2026-12-13', 'start');
  const b = parseISODateUTC('2026-12-20', 'start');
  assert.equal(daysBetween(a, b), 7);
  assert.equal(daysBetween(b, a), -7);
  assert.equal(daysBetween(a, a), 0);
});

test('shiftDays décale une période et un jour prévu du même nombre de jours', () => {
  const offset = daysBetween(parseISODateUTC('2026-12-13', 'start'), parseISODateUTC('2026-12-20', 'start'));
  assert.equal(shiftDays(parseISODateUTC('2026-12-19', 'end'), offset).toISOString(), '2026-12-26T23:59:59.999Z');
  assert.equal(shiftDays(parseISODateUTC('2026-12-15', 'start'), offset).toISOString(), '2026-12-22T00:00:00.000Z');
});

test('shiftDays traverse la fin de mois et d\'année', () => {
  assert.equal(shiftDays(parseISODateUTC('2026-12-30', 'start'), 5).toISOString(), '2027-01-04T00:00:00.000Z');
});
