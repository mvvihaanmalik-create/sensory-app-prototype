import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { markersFor, recommend, tableDetail, COMFORT_RULES } from '../src/seatingFit.js';
// Sunday service fixture. Keep the existing sample availability checks stable.
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-08T15:00:00Z') });
const { ZONES, MAX_GUESTS, TIMES, ZONE_NAMES, findTable, nearbyTimes, filterAlternatives, slotsFor,
  tableState, takenSet, validSelection, validSlot } = await import('../src/seatingData.js');

const draft = { guests: 2, date: 0, time: '5:30 PM', zone: 'Patio', comfort: [] };
const study = { sound: 'Quiet', light: { b: 'Bright' } };
const party = { sound: 'Lively', light: { b: 'Dim' } };
const rank = (d, prefs = study) => recommend(ZONES, takenSet(d.date, d.time), d, prefs);

test('each room highlights only its own suggested table and keeps the full comparison list', () => {
  assert.equal(rank(draft).local[0].table.id, 3);
  assert.equal(rank(draft, party).local[0].table.id, 7);
  for (const zone of ZONE_NAMES) {
    const result = rank({ ...draft, zone });
    const top = result.local[0];
    assert.equal(top.zone, zone);
    assert.deepEqual(Object.keys(markersFor(result, 'fit', '#5e5a7e')), [String(top.table.id)]);
    assert.ok(result.ranked.length > result.local.length);
    assert.deepEqual(result.ranked.slice(0, 3), result.picks);
  }
  assert.deepEqual(markersFor(rank(draft, {}), 'fit', '#5e5a7e'), {});
  assert.equal(tableDetail(findTable(3), 'temp'), 'Mild · Near AC');
});

test('the same table can be chosen at an open time, never at a closed or conflicting one', () => {
  const tb = findTable(2);
  assert.equal(validSelection({ ...draft, table: 2 }), false);
  const times = nearbyTimes(tb, draft);
  assert.deepEqual(times, ['5:00 PM', '6:00 PM', '7:00 PM']);
  for (const time of times) assert.ok(validSelection({ ...draft, time, table: 2 }));
  assert.deepEqual(nearbyTimes(tb, { ...draft, comfort: ['Near the exit'] }), []);
  assert.deepEqual(nearbyTimes(findTable(6), { ...draft, guests: 3 }), []);
  assert.equal(validSlot({ ...draft, time: '9:00 PM' }), false);
  assert.equal(validSlot({ ...draft, date: null }), false);
  assert.equal(validSlot({ ...draft, guests: MAX_GUESTS + 1 }), false);
  assert.equal(validSelection({ ...draft, table: 3, guests: 4 }), false);
});

test('requests block direct picks as well as recommendations and remain in effect on both maps', () => {
  const d = { ...draft, comfort: ['Step-free access'] };
  assert.equal(validSelection({ ...d, table: 3 }), false);
  assert.equal(validSelection({ ...d, table: 1 }), true);
  assert.deepEqual(rank({ ...d, zone: 'Garden pond' }).local, []);
  assert.deepEqual(rank({ ...d, comfort: ['Near the exit', 'Space for a stroller'] }).ranked, []);
  assert.equal(rank({ ...draft, comfort: ['Personal note'] }).ranked.length, rank(draft).ranked.length);
});

test('agreement between all 23 tables, markers, ranking and checkout at every occupancy pattern', () => {
  const rules = Object.keys(COMFORT_RULES);
  for (const date of [0, 1, 2, 3]) {
    for (let guests = 1; guests <= MAX_GUESTS; guests++) {
      for (let mask = 0; mask < (1 << rules.length); mask++) {
        const comfort = rules.filter((_, i) => mask & (1 << i));
        for (const zone of ZONE_NAMES) {
          const d = { ...draft, date, guests, zone, comfort };
          const taken = takenSet(date, d.time);
          const result = rank(d);
          const eligible = ZONES[zone].tables.filter(tb => tableState(tb, taken, d) === 'free');
          const ids = eligible.map(t => t.id).sort((a, b) => a - b);
          assert.deepEqual(result.local.map(p => p.table.id).sort((a, b) => a - b), ids);
          for (const layer of ['sound', 'light', 'temp']) {
            assert.deepEqual(Object.keys(markersFor(result, layer)).map(Number), ids);
          }
          for (const { table } of result.ranked) assert.ok(validSelection({ ...d, table: table.id }));
        }
      }
    }
  }
  for (const time of TIMES) {
    for (const guests of [1, 2, 3, 4, 5]) {
      assert.equal(validSlot({ ...draft, guests, time }), slotsFor(0, guests).find(s => s.time === time).ok);
    }
  }
});

test('a suggested change restores the promised count without editing the active filters', () => {
  const conflict = { ...draft, comfort: ['Near the exit', 'Space for a stroller', 'Step-free access'] };
  assert.equal(rank(conflict).ranked.length, 0);
  const alternatives = filterAlternatives(conflict);
  assert.equal(alternatives.length, 2);
  for (const { request, count } of alternatives) {
    const comfort = conflict.comfort.filter(c => c !== request);
    assert.ok(comfort.includes('Step-free access'));
    assert.equal(rank({ ...draft, comfort }).ranked.length, count);
  }
  assert.equal(conflict.comfort.length, 3);
});
