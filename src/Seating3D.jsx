import { useContext, useEffect, useRef, useState } from 'react';
import { motion, MotionConfigContext, useReducedMotion } from 'motion/react';
import { G, NAVY, TAP, t } from './flow.jsx';
import { VIcon } from './venueIcons.jsx';

export function ViewSwitch({ value, onChange }) {
  return (
    <G r={22} role="group" aria-label="Floor plan view" style={{ display: 'flex', padding: 3 }}>
      {['2D', '3D'].map(mode => (
        <motion.button key={mode} aria-pressed={mode === value} onClick={() => onChange(mode)}
          whileTap={{ scale: .95 }} transition={TAP}
          style={{ ...t(14, mode === value ? 600 : 500), position: 'relative', width: 50, height: 34, borderRadius: 18 }}>
          {mode === value && <motion.span layoutId="seating-view" className="abs" transition={TAP}
            style={{ inset: 0, borderRadius: 18, background: '#fff', boxShadow: '0 3px 10px rgba(42,38,80,.13)' }} />}
          <span style={{ position: 'relative' }}>{mode}</span>
        </motion.button>
      ))}
    </G>
  );
}

const centered = { display: 'flex', alignItems: 'center', justifyContent: 'center' };
const pin = { ...centered, position: 'absolute', left: 0, top: 0, width: 44, height: 44, borderRadius: 22 };
const control = { ...centered, width: 44, height: 44, borderRadius: 22 };

export function Seating3D({ plan, zone, table, stateOf, tap, onGo, fallback, hint }) {
  const host = useRef(null);
  const view = useRef(null);
  const [zoomed, setZoomed] = useState(false);
  const [ready, setReady] = useState(false);
  const preference = useReducedMotion();
  const reduce = useContext(MotionConfigContext).reducedMotion === 'always' || preference;
  const selected = plan.tables.find(tb => tb.id === table);
  const current = useRef(table);
  const tag = plan.marks.find(m => m.kind === 'tag');
  useEffect(() => {
    let active = true;
    import('./seatingView.js').then(({ createView }) => {
      if (!active) return;
      view.current = createView(host.current, plan, zone, NAVY, reduce, setZoomed, fallback);
      view.current.select(current.current, false);
      setReady(true);
    }).catch(() => { if (active) fallback(); });
    return () => {
      active = false;
      view.current?.dispose();
      view.current = null;
    };
  }, [plan, zone, reduce, fallback]);
  useEffect(() => {
    current.current = table;
    view.current?.select(table, true);
  }, [table]);

  return (
    <>
      <div ref={host} className="abs" role="group" tabIndex={0}
        aria-label={zone + ' seating. Arrow keys rotate or pan, plus and minus zoom, Home resets.'}
        style={{ inset: '0 0 64px', touchAction: zoomed ? 'none' : 'pan-y', cursor: 'grab', overflow: 'hidden',
          userSelect: 'none', opacity: ready ? 1 : 0 }}>
        <canvas aria-hidden="true" style={{ width: '100%', height: '100%', display: 'block',
          filter: 'drop-shadow(0 12px 10px rgba(42,38,80,.15))' }} />
        {plan.marks.filter(m => m.kind === 'icon').map(m => (
          <div key={m.icon} data-point={[m.x + 24, 44, m.y + 24]}
            style={{ ...pin, pointerEvents: 'none', flexDirection: 'column', gap: 2 }}>
            <span style={{ ...centered, background: 'rgba(255,255,255,.93)', borderRadius: 17, width: 32, height: 32 }}>
              <VIcon name={m.icon} size={20} />
            </span>
            <span className="nowrap" style={t(11, 600, NAVY, { background: '#fff', borderRadius: 8, padding: '0 5px' })}>
              {m.label || 'Exit'}
            </span>
          </div>
        ))}
        {plan.tables.map(tb => {
          const state = stateOf(tb), mine = state === 'mine', taken = state === 'taken';
          const info = taken ? 'Taken' : state === 'small' ? 'Seats ' + tb.cap : null;
          return (
            <button key={tb.id} style={pin} data-table={tb.id} data-point={[tb.x + 14 + tb.w / 2, tb.bar ? 49 : 39, tb.y + 14 + tb.h / 2]}
              aria-pressed={mine} aria-label={'Table ' + tb.id + ', ' + (info || 'seats ' + tb.cap) + ', ' + tb.tags.join(', ')}
              onClick={() => tap(tb)}>
              <span style={{ ...centered, ...t(15, 600), flexDirection: 'column', flex: 'none',
                minWidth: 32, minHeight: 32, borderRadius: info ? 13 : 18, padding: info ? '2px 6px' : 0,
                background: info ? 'rgba(247,245,241,.95)' : '#fff',
                border: mine ? '2px solid ' + NAVY : taken ? '1.5px dashed ' + NAVY : '1px solid white',
                boxShadow: '0 3px 8px rgba(42,38,80,.18)' }}>
                {tb.id}
                {info && <span className="nowrap" style={t(11, 500)}>{info}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {!ready && <span role="status" className="abs" style={{ ...centered, ...t(14, 500), inset: 0, pointerEvents: 'none' }}>Loading {zone}…</span>}
      {tag && !zoomed && <G as="button" r={18} onClick={() => onGo(tag.go)}
        style={{ position: 'absolute', top: 12, left: 14, padding: '9px 12px', ...t(12, 500) }}>{tag.text}</G>}
      <div className="abs" style={{ bottom: 12, left: 16, right: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span role="status" style={{ ...t(13, 500), flex: 1 }}>
          {hint || (selected ? <><b>Table {table}</b> · {selected.tags[0].split(' · ')[1]}<br/>{selected.tags[1]}</> :
            zoomed ? 'Drag to pan' : 'Drag to rotate · Pinch to zoom')}
        </span>
        <G as="button" r={22} aria-label="Reset view" whileTap={{ scale: .94 }} onClick={() => view.current?.reset()}
          style={{ height: 44, padding: '0 13px', ...t(14, 600) }}>Reset</G>
        <G r={22} style={{ ...centered, height: 44 }}>
          <button aria-label="Zoom out" style={control} onClick={() => view.current?.zoom(.8)}><VIcon name="minus" size={20} /></button>
          <span style={{ width: 1, height: 18, background: 'rgba(94,90,126,.16)' }} />
          <button aria-label="Zoom in" style={control} onClick={() => view.current?.zoom(1.25)}><VIcon name="plus" size={18} /></button>
        </G>
      </div>
    </>
  );
}
