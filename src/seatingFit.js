// Use the table descriptions that already appear on the booking summary.
// Colors and glyphs follow Ambio's map and onboarding scales.
export const LAYERS = [
  { key: 'fit', label: 'For you', icon: 'armchair' },
  { key: 'sound', label: 'Sound', icon: 'speaker-high' },
  { key: 'light', label: 'Light', icon: 'sun' },
  { key: 'temp', label: 'Temp', icon: 'thermometer', name: 'Temperature' },
];

const levels = {
  sound: {
    'Easy to talk': { icon: 'speaker-low', color: '#3fa06b', level: 1 },
    Lively: { icon: 'speaker-high', color: '#d84b43', level: 3 },
  },
  light: {
    Shaded: { icon: 'sun-dim', color: '#b08a4f', level: 1 },
    Natural: { icon: 'sun', color: '#f4d77a', level: 3 },
  },
  temp: {
    Cold: { icon: 'snowflake', color: '#3e73c9', level: 0 },
    Cool: { icon: 'snowflake', color: '#8db8e8', level: 1 },
    Mild: { icon: 'thermometer', color: '#a7d3b5', level: 2 },
    Warm: { icon: 'sun', color: '#f2a65a', level: 3 },
  },
};

const scales = {
  sound: ['Quiet', 'Low', 'Moderate', 'Lively'],
  light: ['Dim', 'Soft', 'Moderate', 'Bright'],
  temp: ['Cold', 'Cool', 'Mild', 'Warm'],
};

export function profile(table) {
  const read = prefix => table.tags.find(tag => tag.startsWith(prefix))?.slice(prefix.length);
  const sound = read('Sound · '), light = read('Light · '), temp = read('Temp · ');
  const temperature = temp?.split(',')[0];
  const describe = (key, label) => levels[key][label] && { ...levels[key][label], label };
  const result = {
    sound: describe('sound', sound),
    light: describe('light', light),
    temp: describe('temp', temperature),
  };
  // Daylight alone does not tell us that a table gets direct sun.
  if (light === 'Natural' && !table.sunny) result.light.level = 2;
  // Airflow is a separate cue. Never change the reported temperature to infer it.
  if (result.temp && table.ac) {
    Object.assign(result.temp, { airflow: 'Near AC', icon: 'wind', color: '#8db8e8' });
  } else if (result.temp && temp.includes('away from AC')) {
    result.temp.airflow = 'Away from AC';
  }
  return result;
}

export const COMFORT_RULES = {
  'Away from speakers': t => !t.speaker,
  'Near the exit': t => t.exit,
  'Step-free access': t => t.stepFree === true,
  'Softer lighting': t => !t.sunny,
  'Space for a stroller': t => t.space === true,
};

export function unmet(table, requests) {
  return requests.filter(c => Object.hasOwn(COMFORT_RULES, c) && !COMFORT_RULES[c](table));
}

export function recommend(zones, taken, draft, prefs) {
  const { guests, zone, comfort } = draft;
  const targets = { sound: prefs.sound, light: prefs.light?.b, temp: prefs.temp };
  const senses = Object.keys(targets).filter(key => scales[key].includes(targets[key]));
  const requested = comfort.filter(c => Object.hasOwn(COMFORT_RULES, c));
  const pos = prefs.seat?.pos;
  const space = prefs.seat?.layout === 'Table with space';
  const knownSeat = pos === 'Patio' || pos === 'Bar seat';
  const personal = !!(senses.length || requested.length || knownSeat || space);
  const unsupported = [!knownSeat && pos, !space && prefs.seat?.layout].filter(Boolean);
  const candidates = [];
  let available = 0;
  for (const [area, plan] of Object.entries(zones)) {
    for (const table of plan.tables) {
      if (taken.has(table.id) || table.cap < guests) continue;
      available++;
      if (unmet(table, requested).length) continue;
      const info = profile(table);
      const reasons = [];
      let distance = 0;
      // Equal weight for each stated preference. Unknown details don't earn a match.
      for (const key of senses) {
        const value = info[key];
        const goal = scales[key].indexOf(targets[key]);
        distance += value ? Math.abs(goal - value.level) : 3;
        if (!value) continue;
        if (key === 'temp') {
          if (goal < 2 && table.ac) distance -= .25;
          if (goal > 2 && value.airflow === 'Away from AC') distance -= .25;
          if (goal > 2 && table.ac) distance += .25;
          reasons.push([value.label, value.airflow].filter(Boolean).join(' · '));
        } else {
          reasons.push(value.label === 'Natural' ? 'Natural light' : value.label);
        }
      }
      if (knownSeat) {
        const match = pos === 'Patio' ? ['Patio', 'Garden pond'].includes(area) : table.bar;
        if (!match) distance += 3;
        else reasons.push(pos === 'Patio' ? 'Outdoor' : 'Bar seat');
      }
      if (space) {
        if (!table.space) distance += 3;
        else reasons.push('Table with space');
      }
      candidates.push({ table, zone: area, distance, reasons: [...new Set([...reasons, ...requested])] });
    }
  }
  // Ties favor the zone being viewed, then the smallest suitable table.
  candidates.sort((a, b) => a.distance - b.distance || Number(b.zone === zone) - Number(a.zone === zone)
    || a.table.cap - b.table.cap || a.table.id - b.table.id);
  const local = candidates.filter(pick => pick.zone === zone);
  return { personal, available, unsupported, picks: candidates.slice(0, 3), ranked: candidates, local };
}

export function tableDetail(table, layer) {
  const { sound, light, temp } = profile(table);
  const lighting = light?.label === 'Natural' ? 'Natural light' : light?.label;
  const thermal = [temp?.label, temp?.airflow].filter(Boolean).join(' · ');
  if (layer === 'temp') return thermal || 'Temperature unknown';
  if (layer === 'light') return [lighting, sound?.label].filter(Boolean).join(' · ');
  return [sound?.label, lighting].filter(Boolean).join(' · ') || thermal;
}

// Limit the highlighted picks to the room being explored. A closest fit
// elsewhere stays available from Compare, without changing this map's CTA.
export function markersFor(result, layer, accent) {
  const entries = layer === 'fit' ? (result.personal ? result.local.slice(0, 1) : []) : result.local;
  const markers = {};
  for (const { table } of entries) {
    const value = layer === 'fit'
      ? { label: 'Suggested', icon: 'armchair', color: accent }
      : profile(table)[layer];
    if (value) markers[table.id] = value;
  }
  return markers;
}
