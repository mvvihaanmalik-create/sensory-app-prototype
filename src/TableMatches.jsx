import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChipGroup, DIV, G, NAVY, PrimaryCTA, TAP, t } from './flow.jsx';
import { Glass, NAVY as INK } from './ui.jsx';
import { Ph } from './phosphor.jsx';
import { modeLabel } from './Modes.jsx';
import { SheetFrame, CloseX } from './sheets.jsx';
import { nearbyTimes, filterAlternatives, takenSet, ZONES } from './seatingData.js';
import { LAYERS, profile, recommend, tableDetail, unmet, COMFORT_RULES } from './seatingFit.js';

const row = { display: 'flex', alignItems: 'center' };
const ellipsis = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

// Both halves use the same track, 44 pt targets and 4 pt thumb inset.
export function PlanTrack({ side, label, children }) {
  return (
    <Glass radius={26} angle="109.3deg" role="group" aria-label={label}
      style={{ top: 16, [side]: 16, height: 52, border: 0, zIndex: 2,
        background: 'rgba(94,90,126,.08)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.9), 0 3px 10px rgba(42,38,80,.06)' }}
      contentStyle={{ padding: 4, gap: 2 }}>
      {children}
    </Glass>
  );
}

export function PlanThumb({ id }) {
  return <motion.span layoutId={id} className="abs" transition={TAP}
    style={{ inset: 1, borderRadius: 21, background: '#fff', boxShadow: '0 1px 4px rgba(42,38,80,.12)' }} />;
}

// Horizontal version of the map's glass sense switcher (Figma 1306:7007).
export function LayerRail({ layer, onChange }) {
  return (
    <PlanTrack side="right" label="Table overlays">
      {LAYERS.map(({ key, icon, name, label }) => {
        const on = layer === key;
        return (
          <motion.button key={key} title={name || label} aria-label={(name || label) + ' layer'} aria-pressed={on}
            onClick={() => onChange(on ? null : key)} whileTap={{ scale: .96 }} transition={TAP}
            style={{ ...row, width: on ? 92 : 44, translate: 'none', justifyContent: 'center', gap: 5, position: 'relative', height: 44, borderRadius: 24 }}>
            {on && <PlanThumb id="seating-sense" />}
            <Ph n={icon} size={22} fill={on ? INK : NAVY} style={{ position: 'relative' }} />
            {on && <span className="nowrap" style={t(13, 600, INK, { position: 'relative' })}>{label}</span>}
          </motion.button>
        );
      })}
    </PlanTrack>
  );
}

export function LayerKey({ values, layer }) {
  const items = [...new Map(values.map(v => [v.label + v.color, v])).values()]
    .sort((a, b) => a.level - b.level || a.label.localeCompare(b.label) || a.color.localeCompare(b.color));
  return (
    <span style={{ ...row, gap: 8, flexWrap: 'wrap', rowGap: 2 }}>
      {items.map(v => (
        <span key={v.label + v.color} style={{ ...row, ...t(13, 500), gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: 5, background: v.color }} />
          {layer === 'temp' && v.airflow === 'Near AC' ? v.label + ', near AC' : v.label}
        </span>
      ))}
    </span>
  );
}

export function FitSummary({ selected, result, mode, layer, hint, onOpen }) {
  const best = result.local[0]?.table;
  const table = selected || best;
  const count = result.local.length;
  const title = selected ? 'Table ' + selected.id + ' · ' + selected.zone
    : !best ? (result.ranked.length ? 'No matches here' : 'No matching tables')
    : result.personal ? 'Table ' + best.id + ' · ' + modeLabel(mode)
    : count + (count === 1 ? ' table available' : ' tables available');
  const detail = hint || (table && (selected || result.personal) ? tableDetail(table, layer) : null);
  return (
    <G as="button" r={28} onClick={onOpen} aria-haspopup="dialog" whileTap={{ scale: .98 }} transition={TAP}
      style={{ ...row, padding: '0 18px', width: '100%', gap: 12, textAlign: 'left', height: 80 }}>
      <Ph n={selected ? 'check-circle' : 'armchair'} size={24} fill={NAVY} />
      <span style={{ minWidth: 0, flex: 1, display: 'grid', gap: 4 }} aria-live="polite">
        <span style={{ ...t(17, 600, INK), ...ellipsis }}>{title}</span>
        {detail && <span style={{ ...t(14), ...ellipsis }}>{detail}</span>}
      </span>
      <span style={{ ...row, gap: 3, ...t(14, 600) }}>
        {result.ranked.length ? 'Compare' : 'Review'}
        <Ph n="caret-right" size={16} fill={NAVY} />
      </span>
    </G>
  );
}

function SeatingSheet({ title, onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const last = document.activeElement;
    dialog.current.focus({ preventScroll: true });
    return () => last?.focus({ preventScroll: true });
  }, []);
  function handleKeys(event) {
    if (event.key === 'Escape' && event.target.tagName !== 'INPUT') onClose();
    if (event.key !== 'Tab') return;
    const buttons = dialog.current.querySelectorAll('button:not(:disabled), input:not(:disabled)');
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (event.shiftKey && (event.target === first || event.target === dialog.current)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault(); first.focus();
    }
  }
  return (
    <SheetFrame height="auto" onClose={onClose}
      sheetStyle={{ background: 'rgba(250,249,252,.96)', backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)' }}>
      <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        onKeyDown={handleKeys} style={{ display: 'flex', flexDirection: 'column', maxHeight: 852, outline: 'none' }}>
        <h2 style={t(24, 600, INK, { flexShrink: 0, letterSpacing: -.36, padding: '36px 68px 18px 23px' })}>{title}</h2>
        <CloseX onClick={onClose} />
        <div className="hide-sb" style={{ padding: '2px 23px 44px', overflowY: 'auto', overscrollBehavior: 'contain' }}>
          {children}
        </div>
      </div>
    </SheetFrame>
  );
}

export function ComfortSheet({ options, draft, onSave, onClose }) {
  const [requests, setRequests] = useState(draft.comfort);
  const { ranked } = recommend(ZONES, takenSet(draft.date, draft.time), { ...draft, comfort: requests }, {});
  const count = ranked.length;
  const alternatives = count ? [] : filterAlternatives({ ...draft, comfort: requests });
  const removes = draft.table && !ranked.some(p => p.table.id === draft.table);
  const custom = requests.some(c => !Object.hasOwn(COMFORT_RULES, c));
  return (
    <SeatingSheet title="Comfort requests" onClose={onClose}>
      <div style={{ ...row, justifyContent: 'space-between', minHeight: 44, marginBottom: 12 }}>
        <span role="status" style={t(15, 500, INK)}>{count ? count + (count === 1 ? ' table' : ' tables') + ' at ' + draft.time : 'No matches at ' + draft.time}</span>
        {requests.length > 0 && <button onClick={() => setRequests([])}
          style={{ ...t(15, 600), height: 44 }}>Clear all</button>}
      </div>
      <ChipGroup options={options} value={requests} onChange={setRequests} />
      <div aria-live="polite" style={{ display: 'grid', gap: 8, margin: '16px 0', ...t(15) }}>
        {!count && !alternatives.length && <p>Try fewer requests.</p>}
        {count > 0 && removes && <p>This will clear table {draft.table}.</p>}
        {custom && <p>Custom notes don’t filter tables.</p>}
      </div>
      {count > 0 ? <PrimaryCTA inline label="Apply" onClick={() => onSave(requests, ranked)} /> :
        <div style={{ display: 'grid', gap: 8 }}>
          {alternatives.map(({ request, count: matches }) => (
            <G as="button" key={request} r={24} onClick={() => setRequests(requests.filter(c => c !== request))}
              style={{ ...row, ...t(15, 500), padding: '0 16px', minHeight: 48, justifyContent: 'space-between' }}>
              Remove {request}<span style={t(14, 600)}>{matches} {matches === 1 ? 'table' : 'tables'}</span>
            </G>
          ))}
        </div>}
    </SeatingSheet>
  );
}

function Conditions({ table, sharedTemp }) {
  const { sound, light, temp } = profile(table);
  // Avoid repeating a shared temperature on every row. Airflow can still vary by table.
  const thermal = sharedTemp
    ? temp?.airflow && { icon: 'wind', label: temp.airflow }
    : temp;
  const items = [sound, light, thermal];
  return <span style={{ display: 'grid', gridTemplateColumns: thermal && !sharedTemp ? '101px 78px 1fr' : '110px 91px 1fr', alignItems: 'start', gap: 7, ...t(14, 500) }}>
    {items.map((value, i) => value && (
      <span key={i} style={{ ...row, gap: 5, whiteSpace: 'nowrap' }}>
        <Ph n={value.icon} size={17} fill={NAVY} />
        {value.label}{value.airflow ? ' · ' + value.airflow : ''}
      </span>
    ))}
  </span>;
}

function Option({ pick, onPick, status, first, sharedTemp, localOnly, showCapacity = true }) {
  const { table, zone } = pick;
  const label = 'Table ' + table.id + ' · ' + zone;
  return (
    <motion.button onClick={() => onPick(table, zone)} whileTap={{ scale: .98 }} transition={TAP}
      aria-label={[label, status, 'Seats ' + table.cap, tableDetail(table), tableDetail(table, 'temp')].filter(Boolean).join(', ')}
      style={{ display: 'grid', gap: 9, width: '100%', padding: '17px 0', textAlign: 'left',
        borderTop: first ? undefined : '1px solid ' + DIV }}>
      <span style={{ ...row, gap: 8 }}>
        <span style={{ ...t(17, 600, INK), flex: 1 }}>{localOnly ? 'Table ' + table.id : label}</span>
        {status && <span style={t(14, 600, INK)}>{status}</span>}
        {showCapacity && <span style={{ ...row, gap: 4, ...t(14, 500) }} aria-hidden="true">
          <Ph n="users" size={17} fill={NAVY} />{table.cap}
        </span>}
        <Ph n="caret-right" size={17} fill={NAVY} />
      </span>
      <Conditions table={table} sharedTemp={sharedTemp} />
    </motion.button>
  );
}

export function FitSheet({ result, mode, selected, zone, comfort, onPick, onModes, onClose, onEdit }) {
  const { ranked, local, personal } = result;
  const { sound, light, temp, seat } = mode.prefs;
  const likes = [sound, light?.b, temp, seat?.pos, seat?.layout].filter(Boolean);
  const [here, setHere] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const scope = here ? local : ranked;
  const compared = scope.map(p => p.table);
  if (selected && !compared.some(t => t.id === selected.id)) compared.push(selected);
  const temperature = compared.length > 1 && profile(compared[0]).temp?.label;
  const sharedTemp = temperature && compared.every(t => profile(t).temp?.label === temperature);
  const rowProps = { sharedTemp, showCapacity: new Set(compared.map(t => t.cap)).size > 1 };
  const choices = scope.filter(p => p.table.id !== selected?.id);
  const list = expanded ? choices : choices.slice(0, 3);
  const best = personal && scope[0]?.table.id;
  return (
    <SeatingSheet title="Compare tables" onClose={onClose}>
      <button onClick={onModes} aria-label={['Change ' + modeLabel(mode), ...likes].join(', ')}
        style={{ ...row, gap: 12, textAlign: 'left', width: '100%', minHeight: 44 }}>
        <Ph n="sliders-horizontal" size={22} fill={NAVY} />
        <span style={{ ...t(17, 600, INK), ...ellipsis, flex: 1 }}>{modeLabel(mode)}</span>
        <span style={t(15, 600)}>Change</span>
      </button>
      {!!result.unsupported.length && <p style={t(14, 400, NAVY, { marginTop: 8 })}>No data for {result.unsupported.join(' or ').toLowerCase()}.</p>}
      {sharedTemp && temp && <p style={t(14, 400, NAVY, { marginTop: 8 })}>{temperature} at all listed tables</p>}
      {selected && <G r={26} style={{ padding: '0 18px', marginTop: 18 }}>
        <Option {...rowProps} first pick={{ table: selected, zone: selected.zone }} onPick={onPick} status="Your table" />
      </G>}
      <div style={{ ...row, margin: '14px 0 18px', gap: 8 }} role="group" aria-label="Compare by area">
        {[false, true].map(scope => <G as="button" key={String(scope)} on={here === scope} r={22}
          aria-pressed={here === scope} onClick={() => { setHere(scope); setExpanded(false); }}
          style={{ ...t(15, here === scope ? 600 : 500), padding: '0 16px', height: 44 }}>
          {scope ? zone : 'All areas'} · {scope ? local.length : ranked.length}
        </G>)}
      </div>
      {list.length ? <G r={26} style={{ padding: '0 18px' }}>
        {list.map((pick, i) => <Option {...rowProps} localOnly={here} first={!i} key={pick.table.id} pick={pick} onPick={onPick}
          status={pick.table.id === best ? 'Best fit' : null} />)}
        {!expanded && choices.length > list.length && <button onClick={() => setExpanded(true)}
          style={{ ...t(15, 600), minHeight: 52, width: '100%', borderTop: '1px solid ' + DIV }}>
          Show {choices.length - list.length} more
        </button>}
      </G> : <p role="status" style={t(15)}>{here ? 'No other tables here.' : 'No other matches.'}</p>}
      <button onClick={onEdit} style={{ ...row, gap: 8, minHeight: 48, marginTop: 10, ...t(15, 600) }}>
        Comfort requests{comfort.length ? ' (' + comfort.length + ')' : ''}
        <Ph n="caret-right" size={16} fill={NAVY} />
      </button>
    </SeatingSheet>
  );
}

export function TableOptions({ table, draft, result, onPick, onEdit, onClose }) {
  const conflicts = unmet(table, draft.comfort);
  const small = table.cap < draft.guests;
  const times = nearbyTimes(table, draft);
  const alternative = result.local[0] || result.ranked[0];
  return (
    <SeatingSheet title={'Table ' + table.id + ' · ' + table.zone} onClose={onClose}>
      <p style={t(16, 500, INK, { marginBottom: 14 })}>{small
        ? 'Seats ' + table.cap + ' · Party of ' + draft.guests
        : conflicts.length ? 'Can’t confirm ' + conflicts.join(' or ').toLowerCase() + ' at this table.'
        : 'Taken at ' + draft.time + '.'}</p>
      <Conditions table={table} />
      {!!times.length && <>
        <h3 style={t(16, 600, INK, { margin: '24px 0 12px' })}>Other times</h3>
        <div style={{ ...row, gap: 8 }}>
          {times.map(time => <G as="button" key={time} r={24} onClick={() => onPick(table, table.zone, time)}
            style={{ ...t(15, 600), height: 48, flex: 1 }}>{time}</G>)}
        </div>
      </>}
      {alternative && <>
        <h3 style={t(16, 600, INK, { margin: '24px 0 12px' })}>Keep {draft.time}</h3>
        <G r={26} style={{ padding: '0 18px' }}>
          <Option first pick={alternative} onPick={onPick} status={alternative.table.id === draft.table ? 'Your table' : null} />
        </G>
      </>}
      {!!conflicts.length && <button onClick={onEdit} style={{ ...t(15, 600), marginTop: 12, minHeight: 44 }}>Review requests</button>}
    </SeatingSheet>
  );
}
