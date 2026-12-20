import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChipGroup, DIV, G, NAVY, Pill, PrimaryCTA, TAP, t } from './flow.jsx';
import { Glass, NAVY as INK } from './ui.jsx';
import { Ph } from './phosphor.jsx';
import { modeLabel } from './Modes.jsx';
import { SheetFrame, CloseX } from './sheets.jsx';
import { LAYERS, profile, unmet } from './seatingFit.js';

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

function emptyReason(result) {
  return result.available ? 'No tables meet all your requests' : 'No tables for this party size';
}

function tableDescription(table) {
  const { sound, light, temp } = profile(table);
  return [sound?.label, light?.label === 'Natural' ? 'Natural light' : light?.label, temp?.airflow || temp?.label]
    .filter(Boolean).join(' · ');
}

export function FitSummary({ selected, result, mode, hint, zoneFree, misses, onOpen }) {
  const best = result.picks[0];
  const modeName = modeLabel(mode);
  const title = selected ? 'Table ' + selected.id + ' · ' + selected.zone
    : !best ? emptyReason(result)
    : result.personal ? 'Best fit for ' + modeName : 'Available tables';
  const detail = !best ? (result.available ? 'Try removing a request' : 'Try a different time or party size')
    : selected ? tableDescription(selected)
    : result.personal ? ['Table ' + best.table.id, best.zone, ...best.reasons.slice(0, 2)].join(' · ')
    : zoneFree ? zoneFree + (zoneFree === 1 ? ' table in this area' : ' tables in this area') : 'See other seating areas';
  return (
    <G as="button" r={28} onClick={onOpen} aria-haspopup="dialog" whileTap={{ scale: .98 }} transition={TAP}
      style={{ ...row, padding: '0 20px', width: '100%', gap: 14, textAlign: 'left', height: 80 }}>
      <Ph n={selected ? 'check-circle' : 'armchair'} size={26} fill={NAVY} />
      <span style={{ minWidth: 0, flex: 1, display: 'grid', gap: 5 }} aria-live="polite">
        <span style={{ ...t(17, 600), ...ellipsis }}>{title}</span>
        <span style={{ ...t(14, 400), ...ellipsis }}>{hint || (misses.length ? 'Check request · ' + misses[0] : detail)}</span>
      </span>
      <Ph n="caret-right" size={20} fill={NAVY} />
    </G>
  );
}

function SeatingSheet({ title, top, onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const last = document.activeElement;
    dialog.current.focus({ preventScroll: true });
    return () => last?.focus({ preventScroll: true });
  }, []);
  function handleKeys(event) {
    if (event.key === 'Escape') onClose();
    if (event.key !== 'Tab') return;
    const buttons = dialog.current.querySelectorAll('button, input');
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (event.shiftKey && (event.target === first || event.target === dialog.current)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault(); first.focus();
    }
  }
  return (
    <SheetFrame top={top} onClose={onClose}
      sheetStyle={{ background: 'rgba(250,249,252,.96)', backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)' }}>
      <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        onKeyDown={handleKeys} className="hide-sb" style={{ padding: '38px 23px 52px', overflowY: 'auto', maxHeight: '100%', outline: 'none' }}>
        <h2 style={t(24, 600, INK, { letterSpacing: -.36, marginBottom: 24 })}>{title}</h2>
        <CloseX onClick={onClose} />
        {children}
      </div>
    </SheetFrame>
  );
}

export function ComfortSheet({ options, value, onSave, onClose }) {
  const [requests, setRequests] = useState(value);
  return (
    <SeatingSheet title="Make it comfortable" top={482} onClose={onClose}>
      <p style={t(15, 400, NAVY, { marginBottom: 18 })}>Optional · Pick any</p>
      <ChipGroup options={options} value={requests} onChange={setRequests} />
      <div style={{ marginTop: 36 }}>
        <PrimaryCTA inline label="Done" onClick={() => onSave(requests)} />
      </div>
    </SeatingSheet>
  );
}

export function FitSheet({ result, mode, selected, zone, comfort, onPick, onModes, onClose, onEdit }) {
  const { picks, personal, available } = result;
  const { sound, light, temp, seat } = mode.prefs;
  const likes = [sound, light?.b, temp, seat?.pos, seat?.layout].filter(Boolean);
  const misses = selected ? unmet(selected, comfort) : [];
  const choices = picks.filter(pick => pick.table.id !== selected?.id);
  const heading = selected ? 'Your table' : personal ? 'Best tables for you' : 'Available tables';
  return (
    <SeatingSheet title={heading} top={selected ? (choices.length > 2 ? 126 : 200) : picks.length ? 338 : 504} onClose={onClose}>
      {selected && (
        <G r={28} style={{ display: 'grid', padding: '18px 20px', gap: 14, marginBottom: 24 }}>
          <div style={{ ...row, gap: 10 }}>
            <Ph n="armchair" size={24} fill={NAVY} />
            <span style={{ ...t(17, 600), flex: 1 }}>Table {selected.id} · {selected.zone}</span>
            <span style={t(13)}>Up to {selected.cap}</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {selected.tags.map(tag => <Pill key={tag}>{tag}</Pill>)}
          </div>
          {misses.length > 0 && <button style={{ ...t(14, 500), textAlign: 'left' }} onClick={onEdit}>
            Not confirmed · {misses.join(' · ')}
          </button>}
          {selected.zone !== zone && <button style={{ ...t(15, 600), textAlign: 'left', minHeight: 44 }}
            onClick={() => onPick(selected, selected.zone)}>Show on plan</button>}
        </G>
      )}
      <button onClick={onModes} style={{ ...row, gap: 12, textAlign: 'left', width: '100%', minHeight: 48 }}>
        <Ph n="sliders-horizontal" size={24} fill={NAVY} />
        <span style={{ flex: 1, minWidth: 0, display: 'grid', gap: 4 }}>
          <span style={{ ...t(17, 600), ...ellipsis }}>{modeLabel(mode)}</span>
          <span style={t(14)}>{likes.join(' · ') || 'No table preferences set'}</span>
        </span>
        <span style={t(15, 600)}>Change</span>
      </button>
      {!picks.length ? (
        <div style={{ display: 'grid', gap: 18, justifyItems: 'start', marginTop: 28 }}>
          <p style={t(16, 500)}>{emptyReason(result)}</p>
          <G as="button" r={24} style={{ minHeight: 48, padding: '0 20px', ...t(15, 600) }} onClick={onEdit}>
            {available ? 'Review requests' : 'Edit booking'}
          </G>
        </div>
      ) : (
        <>
          {!!choices.length && (
            <>
              <h3 style={t(17, 600, NAVY, { margin: '28px 0 14px' })}>
                {selected ? 'Other tables' : 'Across all areas'}
              </h3>
              <G r={28} style={{ padding: '0 20px' }}>
                {choices.map(({ table, zone, reasons }, index) => (
                  <motion.button key={table.id} onClick={() => onPick(table, zone)}
                    whileTap={{ scale: .98 }} transition={TAP}
                    style={{ ...row, gap: 14, width: '100%', padding: '18px 0', textAlign: 'left',
                      borderTop: index ? '1px solid ' + DIV : undefined }}>
                    <span style={{ flex: 1, display: 'grid', gap: 5 }}>
                      <span style={t(17, 600)}>Table {table.id} · {zone}</span>
                      <span style={t(14)}>{reasons.join(' · ') || tableDescription(table)}</span>
                    </span>
                    <span style={t(13)}>Up to {table.cap}</span>
                    <Ph n="caret-right" size={18} fill={NAVY} />
                  </motion.button>
                ))}
              </G>
            </>
          )}
          <button onClick={onEdit} style={{ ...row, gap: 10, minHeight: 48, marginTop: 16, ...t(15, 600) }}>
            Comfort requests{comfort.length ? ' (' + comfort.length + ')' : ''}
            <Ph n="caret-right" size={16} fill={NAVY} />
          </button>
          {!!result.unsupported.length && <p style={t(14)}>No table data for {result.unsupported.join(' or ').toLowerCase()}.</p>}
        </>
      )}
    </SeatingSheet>
  );
}
