import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { G, NAVY, TAP, t } from './flow.jsx';
import { GENTLE, Glass, NAVY as INK } from './ui.jsx';
import { Ph } from './phosphor.jsx';
import { modeLabel } from './Modes.jsx';
import { SheetFrame, CloseX } from './sheets.jsx';
import { LAYERS } from './seatingFit.js';

const row = { display: 'flex', alignItems: 'center' };
const ellipsis = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

// Horizontal version of the map's glass sense switcher (Figma 1306:7007).
export function LayerRail({ layer, onChange }) {
  return (
    <Glass radius={28} angle="109.3deg" role="group" aria-label="Table overlays"
      style={{ top: 10, left: 10, right: 10, height: 54, zIndex: 2 }} contentStyle={{ padding: 4 }}>
      {LAYERS.map(({ key, icon, name, label }) => {
        const on = layer === key;
        return (
          <motion.button key={key} aria-label={(name || label) + ' layer'} aria-pressed={on}
            onClick={() => onChange(on ? null : key)} whileTap={{ scale: .96 }} transition={TAP}
            style={{ ...row, flex: 1, justifyContent: 'center', gap: 5, position: 'relative', height: 44, borderRadius: 24 }}>
            {on && <motion.span layoutId="seating-sense" transition={GENTLE} className="abs"
              style={{ inset: 0, borderRadius: 24, background: 'rgba(255,255,255,.85)', boxShadow: '0 2px 8px rgba(42,38,80,.06)' }} />}
            <Ph n={icon} size={20} fill={on ? INK : NAVY} style={{ position: 'relative' }} />
            <span className="nowrap" style={t(13, on ? 600 : 500, on ? INK : NAVY, { position: 'relative' })}>{label}</span>
          </motion.button>
        );
      })}
    </Glass>
  );
}

export function LayerKey({ values, layer }) {
  const items = [...new Map(values.map(v => [v.label + v.color, v])).values()]
    .sort((a, b) => a.level - b.level || a.label.localeCompare(b.label) || a.color.localeCompare(b.color));
  return (
    <span style={{ ...row, gap: 8, flexWrap: 'wrap', rowGap: 2 }}>
      {items.map(v => (
        <span key={v.label + v.color} style={{ ...row, ...t(12, 500), gap: 4 }}>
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

export function FitSummary({ selected, result, mode, hint, onOpen }) {
  const best = result.picks[0];
  const isBest = result.personal && selected && selected.id === best?.table.id;
  const title = selected ? 'Your table · ' + selected.id + ' · ' + selected.zone
    : best ? (result.personal ? 'Best fit' : 'Available') + ' · Table ' + best.table.id + ' · ' + best.zone : emptyReason(result);
  const detail = !best ? (result.available ? 'Review comfort requests' : 'Edit your booking')
    : isBest ? 'Best fit for ' + modeLabel(mode)
    : selected ? 'Compare tables · ' + modeLabel(mode)
    : [modeLabel(mode), best.reasons.join(' · ') || 'Set your preferences'].join(' · ');
  return (
    <G as="button" r={26} onClick={onOpen} aria-haspopup="dialog" whileTap={{ scale: .98 }} transition={TAP}
      style={{ ...row, padding: '0 18px', width: '100%', gap: 12, textAlign: 'left', height: 68 }}>
      <Ph n="armchair" size={26} fill={NAVY} />
      <span style={{ minWidth: 0, flex: 1, display: 'grid', gap: 3 }} aria-live="polite">
        <span style={{ ...t(16, 600), ...ellipsis }}>{title}</span>
        <span style={{ ...t(13, 500), ...ellipsis }}>{hint || detail}</span>
      </span>
      <Ph n="caret-right" size={20} fill={NAVY} />
    </G>
  );
}

export function FitSheet({ result, mode, selected, onPick, onModes, onClose, onEdit }) {
  const dialog = useRef(null);
  const { picks, personal, available } = result;
  const { sound, light, temp, seat } = mode.prefs;
  const likes = [sound, light?.b, temp, seat?.pos, seat?.layout].filter(Boolean);
  const noMatch = !picks.length;
  useEffect(() => {
    const last = document.activeElement;
    dialog.current.focus({ preventScroll: true });
    return () => last?.focus({ preventScroll: true });
  }, []);
  function handleKeys(event) {
    if (event.key === 'Escape') onClose();
    if (event.key !== 'Tab') return;
    const buttons = dialog.current.querySelectorAll('button');
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (event.shiftKey && (event.target === first || event.target === dialog.current)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault(); first.focus();
    }
  }
  return (
    <SheetFrame top={noMatch ? 528 : 302} onClose={onClose}
      sheetStyle={{ background: 'rgba(250,249,252,.96)', backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)' }}>
      <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Table recommendations"
        onKeyDown={handleKeys} className="hide-sb" style={{ padding: '38px 23px 52px', overflowY: 'auto', maxHeight: '100%', outline: 'none' }}>
        <h2 style={t(24, 600, INK, { letterSpacing: -.36 })}>{personal ? 'Best tables for you' : 'Available tables'}</h2>
        <CloseX onClick={onClose} />
        <G as="button" r={24} onClick={onModes} whileTap={{ scale: .98 }} transition={TAP}
          style={{ ...row, width: '100%', padding: '14px 16px', gap: 10, margin: '20px 0', textAlign: 'left' }}>
          <Ph n="sliders-horizontal" size={24} fill={NAVY} />
          <span style={{ flex: 1, minWidth: 0, display: 'grid', gap: 3 }}>
            <span style={{ ...t(16, 600), ...ellipsis }}>{modeLabel(mode)}</span>
            <span style={t(13, 500)}>{likes.join(' · ') || 'No table preferences set'}</span>
          </span>
          <span style={t(14, 600)}>Change</span>
        </G>
        {noMatch ? (
          <>
            <p style={t(17, 600)}>{emptyReason(result)}</p>
            <p style={t(15, 400, NAVY, { margin: '8px 0 16px' })}>
              {available ? 'Try changing a request under Make it comfortable.' : 'Try another party size or time.'}
            </p>
            <G as="button" r={24} style={{ height: 48, padding: '0 20px', ...t(15, 600) }} onClick={onEdit}>
              {available ? 'Review requests' : 'Edit booking'}
            </G>
          </>
        ) : (
          <>
            <p style={t(14, 500, NAVY, { marginBottom: 12 })}>
              {personal ? 'Closest available matches across all areas. Tap a table to choose it.' : 'Choose a table or change your mode to get suggestions.'}
            </p>
            <div style={{ display: 'grid', gap: 12 }}>
              {picks.map(({ table, zone, reasons }) => (
                <G as="button" r={24} key={table.id} onClick={() => onPick(table, zone)}
                  aria-pressed={selected === table.id} on={selected === table.id} whileTap={{ scale: .98 }} transition={TAP}
                  style={{ ...row, width: '100%', gap: 12, textAlign: 'left', padding: '15px 16px' }}>
                  <span style={{ ...row, justifyContent: 'center', ...t(17, 600), width: 44, height: 44, borderRadius: 22,
                    background: '#fff', border: selected === table.id ? '2px solid ' + NAVY : '1px solid rgba(94,90,126,.12)' }}>{table.id}</span>
                  <span style={{ flex: 1, display: 'grid', gap: 4 }}>
                    <span style={t(17, 600)}>Table {table.id} · {zone}</span>
                    <span style={t(14, 500)}>{reasons.join(' · ') || table.tags.slice(0, 2).join(' · ')}</span>
                  </span>
                  <span style={t(13, 500)}>Up to {table.cap}</span>
                  <Ph n={selected === table.id ? 'check-circle' : 'caret-right'} size={18} fill={NAVY} />
                </G>
              ))}
            </div>
            <p style={t(13, 400, NAVY, { marginTop: 18 })}>
              Based on table descriptions and your comfort requests. Crowd estimates apply to the whole venue.
              {result.unsupported.length > 0 && ' No table data for ' + result.unsupported.join(' or ').toLowerCase() + '.'}
            </p>
          </>
        )}
      </div>
    </SheetFrame>
  );
}
