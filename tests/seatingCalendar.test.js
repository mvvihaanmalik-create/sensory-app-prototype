import test from 'node:test';
import assert from 'node:assert/strict';

async function calendar(t, iso) {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(iso) });
  return import('../src/seatingData.js?now=' + iso);
}

test('Savannah date at New Year, including the 5:30 cutoff and the sample reservation', async t => {
  const { DATES, slotsFor, DEMO_DATE, validSelection } = await calendar(t, '2026-12-31T22:30:00Z');
  assert.equal(DATES[0].long, 'Today, Thu Dec 31');
  assert.equal(DATES[1].short, 'Fri Jan 1');
  assert.deepEqual(slotsFor(0, 2).slice(0,3).map(s => s.ok), [false, false, true]);
  assert.equal(DEMO_DATE, 1);
  assert.ok(validSelection({date: DEMO_DATE, time: '5:30 PM', guests: 2, table: 4, comfort: []}));
});

test('after the last service the calendar starts with the next day', async t => {
  const { DATES, DEMO_DATE } = await calendar(t, '2026-11-09T01:30:00Z');
  assert.equal(DATES[0].long, 'Mon Nov 9');
  assert.equal(DEMO_DATE, 0);
});

test('daylight saving and a slot expiring with the booking sheet open', async t => {
  const { DATES, slotsFor } = await calendar(t, '2026-03-08T21:29:00Z');
  assert.equal(DATES[0].long, 'Today, Sun Mar 8');
  assert.equal(slotsFor(0, 2)[1].ok, true);
  t.mock.timers.tick(60000);
  assert.equal(slotsFor(0, 2)[1].ok, false);
  assert.equal(slotsFor(1, 2)[1].ok, true);
  assert.equal(new Set(DATES.map(d => d.key)).size, 30);
});
