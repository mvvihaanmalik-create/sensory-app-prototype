import test from 'node:test';
import assert from 'node:assert/strict';
import { profile, recommend } from '../src/seatingFit.js';

const patio = [
  { id: 1, cap: 2, tags: ['Sound · Easy to talk', 'Light · Natural', 'Temp · Mild'], sunny: true, ac: true },
  { id: 2, cap: 4, tags: ['Sound · Easy to talk', 'Light · Shaded', 'Temp · Mild, away from AC'], space: true, stepFree: true },
  { id: 3, cap: 2, tags: ['Sound · Lively', 'Light · Shaded', 'Temp · Mild'], speaker: true },
];
const zones = {
  Patio: { tables: patio },
  Bar: { tables: [{ ...patio[0], id: 4, bar: true }] },
};
const rank = (prefs, draft = {}, taken = []) => recommend(zones, new Set(taken),
  { zone: 'Patio', guests: 2, comfort: [], ...draft }, prefs);
const top = prefs => rank(prefs).picks[0].table.id;

test('matches the active mode, breaks ties in the current area and respects seat preferences', () => {
  const study = { sound: 'Quiet', light: { b: 'Bright' } };
  assert.equal(top(study), 1);
  assert.equal(top({ sound: 'Lively', light: { b: 'Dim' } }), 3);
  assert.equal(rank(study, { zone: 'Bar' }).picks[0].table.id, 4);
  assert.equal(top({ seat: { pos: 'Bar seat' } }), 4);
  assert.equal(top({ seat: { layout: 'Table with space' } }), 2);
});

test('keeps reported temperatures and treats AC proximity as a secondary signal', () => {
  assert.equal(profile(patio[0]).temp.label, 'Mild');
  assert.equal(profile(patio[0]).temp.airflow, 'Near AC');
  assert.equal(top({ temp: 'Cool' }), 1);
  assert.equal(top({ temp: 'Warm' }), 2);
  assert.equal(top({ sound: 'Lively', temp: 'Cool' }), 3);
  assert.deepEqual(rank({ temp: 'Warm' }).picks[0].reasons, ['Mild · Away from AC']);
});

test('filters availability, group size and comfort requests before ranking', () => {
  assert.deepEqual(rank({}, {}, [1, 2, 4]).picks.map(p => p.table.id), [3]);
  assert.deepEqual(rank({}, { guests: 3 }).picks.map(p => p.table.id), [2]);
  assert.deepEqual(rank({ sound: 'Lively' }, { comfort: ['Away from speakers', 'Step-free access'] })
    .picks.map(p => p.table.id), [2]);
  const noFit = rank({}, { comfort: ['Space for a stroller', 'Near the exit'] });
  assert.equal(noFit.available, 4);
  assert.equal(noFit.picks.length, 0);
  assert.equal(rank({}, { guests: 5 }).available, 0);
});

test('does not claim a match based on venue crowd, unrecorded seating or free text', () => {
  const result = rank({ crowd: 'Busy', seat: { pos: 'Booth' } }, { comfort: ['Custom note'] });
  assert.equal(result.personal, false);
  assert.deepEqual(result.unsupported, ['Booth']);
  assert.equal(result.picks.length, 3);
  assert.deepEqual(result.picks[0].reasons, []);
});
