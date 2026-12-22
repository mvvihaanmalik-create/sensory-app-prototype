import { unmet } from './seatingFit.js';

// ---------- Data ----------
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// Treat the venue's civil date as a UTC calendar key, independent of the
// visitor's device zone. All dinner slots are wall-clock times in Savannah.
const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
});
function venueNow(now = new Date()) {
  const parts = Object.fromEntries(clock.formatToParts(now).map(p => [p.type, Number(p.value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
}
const day = 86400000;
const initial = venueNow();
const today = Math.floor(initial / day) * day;
const lastService = new Date(today).getUTCDay() >= 5 ? 21 : 20.5;
const first = initial >= today + lastService * 3600000 ? today + day : today;

export const DATES = Array.from({ length: 30 }, (_, i) => {
  const key = first + i * day;
  const d = new Date(key);
  const dow = DOW[d.getUTCDay()], num = d.getUTCDate();
  const mon = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const full = `${dow} ${mon} ${num}`;
  return {
    i, key, dow, num, month: d.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }),
    label: key === today ? 'Today' : dow,
    short: key === today ? 'Today' : full,
    long: key === today ? 'Today, ' + full : full,
  };
});
export const MONTHS = [...new Set(DATES.map((d) => d.month))];

export const TIMES = ['5:00 PM', '5:30 PM', '6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM'];
// Typical crowd per slot. null = no table (closed or fully booked).
const CROWD = {
  Sun: ['Relaxed', 'Relaxed', 'Buzzing', 'Busy', 'Busy', 'Buzzing', 'Relaxed', 'Almost empty', null],
  Wk: ['Almost empty', 'Relaxed', 'Relaxed', 'Buzzing', 'Buzzing', 'Relaxed', 'Relaxed', 'Almost empty', null],
  Fri: ['Buzzing', 'Busy', 'Busy', 'Packed', null, 'Busy', 'Buzzing', 'Relaxed', 'Relaxed'],
  Sat: ['Busy', 'Busy', 'Packed', null, 'Packed', 'Busy', 'Buzzing', 'Relaxed', 'Relaxed'],
};
export function slotsFor(dateIdx, guests) {
  if (!DATES[dateIdx]) return TIMES.map((time) => ({ time, crowd: null, ok: false }));
  const now = venueNow();
  const row = CROWD[DATES[dateIdx].dow] || CROWD.Wk;
  return TIMES.map((time, i) => {
    const elapsed = DATES[dateIdx].key + (17 * 60 + i * 30) * 60000 <= now;
    const crowd = elapsed || guests > MAX_GUESTS ? null : row[i];
    return { time, crowd, ok: !!crowd };
  });
}

// Floor plans. Positions are inside the 392 x 460 plan card. Patio matches the Figma frame.
const T = (id, x, y, w, h, top, bottom, tags, f = {}) => ({ id, x, y, w, h, top, bottom, cap: top + bottom, tags, ...f });
export const ZONES = {
  Patio: {
    tables: [
      T(1, 16, 96, 70, 56, 1, 1, ['Sound · Easy to talk', 'Light · Shaded', 'Temp · Mild'], { stepFree: true }),
      T(2, 127, 96, 110, 56, 2, 2, ['Sound · Easy to talk', 'Light · Natural', 'Temp · Mild'], { sunny: true, stepFree: true, space: true }),
      T(3, 278, 96, 70, 56, 1, 1, ['Sound · Easy to talk', 'Light · Natural', 'Temp · Mild'], { sunny: true, ac: true }),
      T(4, 16, 222, 110, 60, 2, 2, ['Sound · Easy to talk', 'Light · Shaded', 'Temp · Mild, away from AC', 'Far from speaker'], { stepFree: true, space: true }),
      T(5, 196, 222, 150, 60, 2, 2, ['Sound · Lively', 'Light · Natural', 'Temp · Mild'], { speaker: true, sunny: true, space: true, stepFree: true }),
      T(6, 16, 348, 70, 56, 1, 1, ['Sound · Easy to talk', 'Light · Shaded', 'Temp · Mild'], { exit: true, stepFree: true }),
      T(7, 150, 348, 70, 56, 1, 1, ['Sound · Lively', 'Light · Shaded', 'Temp · Mild'], { speaker: true, exit: true }),
    ],
    marks: [
      { kind: 'tag', x: 20, y: 28, text: 'Garden pond this way →', go: 'Garden pond' },
      { kind: 'icon', x: 300, y: 16, icon: 'ac', label: 'AC vent' },
      { kind: 'icon', x: 296, y: 354, icon: 'speakerHigh', label: 'Speaker' },
    ],
  },
  'Garden pond': {
    tables: [
      T(8, 16, 70, 70, 56, 1, 1, ['Sound · Easy to talk', 'Light · Shaded', 'Temp · Mild'], { stepFree: false }),
      T(9, 294, 70, 70, 56, 1, 1, ['Sound · Easy to talk', 'Light · Shaded', 'Temp · Mild'], {}),
      T(10, 16, 316, 110, 60, 2, 2, ['Sound · Easy to talk', 'Light · Shaded', 'Temp · Mild'], { space: true }),
      T(11, 236, 316, 110, 60, 2, 2, ['Sound · Easy to talk', 'Light · Natural', 'Temp · Mild'], { sunny: true, space: true }),
    ],
    marks: [
      { kind: 'pond', x: 106, y: 150, w: 180, h: 120 },
    ],
  },
  Indoor: {
    tables: [
      T(12, 16, 120, 70, 56, 1, 1, ['Sound · Lively', 'Light · Natural', 'Temp · Mild'], { speaker: true, ac: true, stepFree: true }),
      T(13, 150, 120, 70, 56, 1, 1, ['Sound · Lively', 'Light · Natural', 'Temp · Mild'], { ac: true, stepFree: true }),
      T(14, 16, 240, 110, 60, 2, 2, ['Sound · Easy to talk', 'Light · Shaded', 'Temp · Mild'], { soft: true, stepFree: true, space: true }),
      T(15, 196, 240, 150, 60, 2, 2, ['Sound · Easy to talk', 'Light · Shaded', 'Temp · Mild'], { soft: true, stepFree: true, space: true }),
      T(16, 16, 360, 70, 56, 1, 1, ['Sound · Easy to talk', 'Light · Natural', 'Temp · Mild'], { exit: true, stepFree: true }),
      T(17, 150, 360, 70, 56, 1, 1, ['Sound · Easy to talk', 'Light · Shaded', 'Temp · Mild'], { exit: true, soft: true, stepFree: true }),
    ],
    marks: [
      { kind: 'block', x: 20, y: 20, w: 260, h: 40, text: '' },
      { kind: 'icon', x: 300, y: 16, icon: 'ac', label: 'AC vent' },
      { kind: 'icon', x: 300, y: 112, icon: 'speakerHigh', label: 'Speaker' },
      { kind: 'icon', x: 300, y: 368, icon: 'arrowUpRight', label: '' },
    ],
  },
  Bar: {
    tables: [
      T(18, 16, 96, 98, 44, 2, 0, ['Sound · Lively', 'Light · Natural', 'Temp · Mild'], { ac: true, sunny: true, bar: true }),
      T(19, 147, 96, 98, 44, 2, 0, ['Sound · Lively', 'Light · Natural', 'Temp · Mild'], { ac: true, sunny: true, bar: true }),
      T(20, 278, 96, 98, 44, 2, 0, ['Sound · Lively', 'Light · Natural', 'Temp · Mild'], { speaker: true, sunny: true, bar: true }),
      T(21, 16, 300, 98, 44, 0, 2, ['Sound · Easy to talk', 'Light · Natural', 'Temp · Mild'], { bar: true, exit: true }),
      T(22, 147, 300, 98, 44, 0, 2, ['Sound · Easy to talk', 'Light · Natural', 'Temp · Mild'], { bar: true }),
      T(23, 278, 300, 98, 44, 0, 2, ['Sound · Easy to talk', 'Light · Natural', 'Temp · Mild'], { bar: true }),
    ],
    marks: [
      { kind: 'block', x: 20, y: 196, w: 352, h: 48, text: '' },
      { kind: 'block', x: 20, y: 404, w: 352, h: 24, text: '', thin: true },
    ],
  },
};
export const ZONE_NAMES = Object.keys(ZONES);
export const findTable = (id) => { for (const z of ZONE_NAMES) { const tb = ZONES[z].tables.find((x) => x.id === id); if (tb) return { ...tb, zone: z }; } return null; };
// Anchor the example occupancy pattern to the next 5:30 dinner, so the
// portfolio deep link and sample tickets always open on an available table.
export const DEMO_DATE = DATES.findIndex(d => d.key + 17.5 * 3600000 > initial);
export const takenSet = (date, time) => {
  if (date == null || !time) return new Set();
  const k = ((date - DEMO_DATE) * 3 + TIMES.indexOf(time) * 2 + 1) % 4;
  const s = new Set();
  ZONE_NAMES.forEach((z) => ZONES[z].tables.forEach((tb, i) => { if ((i + k) % 4 === 0) s.add(tb.id); }));
  return s;
};


export const MAX_GUESTS = Math.max(...Object.values(ZONES).flatMap(plan => plan.tables.map(t => t.cap)));

export function validSlot({ date, time, guests }) {
  return Number.isInteger(guests) && guests > 0 && !!DATES[date]
    && slotsFor(date, guests).some(s => s.time === time && s.ok);
}

// The list, both maps and the final booking check must agree.
export function tableState(tb, taken, draft) {
  if (taken.has(tb.id)) return 'taken';
  if (tb.cap < draft.guests) return 'small';
  if (unmet(tb, draft.comfort).length) return 'filtered';
  return tb.id === draft.table ? 'mine' : 'free';
}

export function validSelection(draft) {
  const tb = findTable(draft.table);
  return !!tb && validSlot(draft) && tableState(tb, takenSet(draft.date, draft.time), draft) === 'mine';
}

// Explain a zero-result combination without silently dropping requests.
export function filterAlternatives(draft) {
  const taken = takenSet(draft.date, draft.time);
  return draft.comfort.flatMap(request => {
    const next = { ...draft, comfort: draft.comfort.filter(c => c !== request) };
    const count = Object.values(ZONES).flatMap(p => p.tables)
      .filter(tb => ['free', 'mine'].includes(tableState(tb, taken, next))).length;
    return count ? [{ request, count }] : [];
  });
}

function closestSlots(draft) {
  const now = TIMES.indexOf(draft.time);
  return slotsFor(draft.date, draft.guests).filter(s => s.ok && s.time !== draft.time)
    .map(s => s.time)
    .sort((a, b) => Math.abs(TIMES.indexOf(a) - now) - Math.abs(TIMES.indexOf(b) - now));
}

// Only offer real slots on the same date. Never relax a request to find a time.
export function nearbyTimes(tb, draft) {
  return closestSlots(draft).filter(time =>
    ['free', 'mine'].includes(tableState(tb, takenSet(draft.date, time), draft)))
    .slice(0, 3).sort((a, b) => TIMES.indexOf(a) - TIMES.indexOf(b));
}
