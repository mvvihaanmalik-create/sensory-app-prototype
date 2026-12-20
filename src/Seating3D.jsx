import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { motion, MotionConfigContext, useReducedMotion } from 'motion/react';
import { G, NAVY, TAP, t } from './flow.jsx';
import { Ph } from './phosphor.jsx';
import { profile } from './seatingFit.js';
import { LayerRail, LayerKey, PlanTrack, PlanThumb } from './TableMatches.jsx';
import { VIcon } from './venueIcons.jsx';

export function ViewSwitch({ value, onChange }) {
  return (
    <PlanTrack side="left" label="Floor plan view">
      {['2D', '3D'].map(mode => (
        <motion.button key={mode} aria-pressed={mode === value} onClick={() => onChange(mode)}
          whileTap={{ scale: .95 }} transition={TAP}
          style={{ ...t(14, mode === value ? 600 : 500), position: 'relative', width: 48, height: 44, borderRadius: 22, translate: 'none' }}>
          {mode === value && <PlanThumb id="seating-view" />}
          <span style={{ position: 'relative' }}>{mode}</span>
        </motion.button>
      ))}
    </PlanTrack>
  );
}

// Soften the edge of the cutaway on zoom, without fading table labels.
const viewportMask = 'linear-gradient(transparent, #000 15px, #000 calc(100% - 15px), transparent)';
const centered = { display: 'flex', alignItems: 'center', justifyContent: 'center' };
const pin = { ...centered, position: 'absolute', left: 0, top: 0, width: 44, height: 44, borderRadius: 22 };
const control = { ...centered, width: 44, height: 44, borderRadius: 22 };

export function Seating3D({ plan, zone, table, stateOf, tap, fallback, hint, layer, setLayer, result }) {
  const host = useRef(null);
  const view = useRef(null);
  const [{ zoomed, moved }, setCamera] = useState({ zoomed: false, moved: false });
  const [ready, setReady] = useState(false);
  const preference = useReducedMotion();
  const reduce = useContext(MotionConfigContext).reducedMotion === 'always' || preference;
  const sense = layer && layer !== 'fit';
  const current = useRef(table);
  const markers = useMemo(() => {
    const suggested = result.personal ? result.picks.map(p => p.table.id) : [];
    const values = {};
    for (const tb of plan.tables) {
      const value = layer === 'fit'
        ? suggested.includes(tb.id) && { icon: 'armchair', color: NAVY, label: 'Recommended' }
        : profile(tb)[layer];
      if (value) values[tb.id] = value;
    }
    return values;
  }, [result, layer, plan]);
  // Keep the same WebGL context and camera when the user changes a layer.
  useEffect(() => {
    if (ready) view.current?.paint(Object.fromEntries(Object.entries(markers).map(([k, v]) => [k, v.color])));
  }, [ready, markers]);
  useEffect(() => {
    let active = true;
    import('./seatingView.js').then(({ createView }) => {
      if (!active) return;
      view.current = createView(host.current, plan, zone, NAVY, reduce, setCamera, fallback);
      view.current.select(current.current, false);
      setReady(true);
    }).catch(() => { if (active) fallback(); });
    return () => {
      active = false;
      setReady(false);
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
      <LayerRail layer={layer} onChange={setLayer} />
      <div ref={host} className="abs" role="group" tabIndex={0}
        aria-label={zone + ' seating. Arrow keys rotate or pan, plus and minus zoom, Home resets.'}
        style={{ inset: '78px 0 68px', touchAction: 'none', cursor: 'grab', overflow: 'hidden',
          userSelect: 'none', opacity: ready ? 1 : 0 }}>
        <canvas aria-hidden="true" style={{ width: '100%', height: '100%', display: 'block',
          maskImage: viewportMask, WebkitMaskImage: viewportMask,
          filter: 'drop-shadow(0 8px 9px rgba(42,38,80,.14))' }} />
        {plan.marks.filter(m => m.kind === 'icon').map(m => (
          <div key={m.icon} data-point={[m.x + 24, 44, m.y + 24]}
            style={{ ...pin, pointerEvents: 'none', flexDirection: 'column', gap: 2,
              display: (m.icon === 'ac' && layer !== 'temp') || (m.icon === 'speakerHigh' && layer !== 'sound') ? 'none' : 'flex' }}>
            <span style={{ ...centered, background: 'rgba(255,255,255,.93)', borderRadius: 17, width: 32, height: 32 }}>
              <VIcon name={m.icon} size={20} />
            </span>
            <span className="nowrap" style={t(12, 500, NAVY, { background: '#fff', borderRadius: 8, padding: '0 5px' })}>
              {m.label || 'Exit'}
            </span>
          </div>
        ))}
        {plan.tables.map(tb => {
          const state = stateOf(tb), mine = state === 'mine', taken = state === 'taken';
          const marker = !taken && markers[tb.id];
          const info = taken ? 'Taken' : state === 'small' ? 'Seats ' + tb.cap : null;
          return (
            <button key={tb.id} style={pin} data-table={tb.id} data-point={[tb.x + 14 + tb.w / 2, tb.bar ? 49 : 39, tb.y + 14 + tb.h / 2]}
              aria-pressed={mine} aria-label={'Table ' + tb.id + ', ' + (info || 'seats ' + tb.cap) + ', ' + tb.tags.join(', ') + (layer === 'fit' && marker ? ', Recommended' : marker?.airflow === 'Near AC' ? ', Near AC' : '')}
              onClick={() => tap(tb)}>
              <span style={{ ...centered, ...t(15, 600), flexDirection: 'column', flex: 'none',
                minWidth: 36, minHeight: 36, borderRadius: info ? 14 : 20, padding: info ? '2px 6px' : 0,
                background: info ? 'rgba(247,245,241,.95)' : '#fff',
                border: mine ? '2px solid ' + NAVY : taken ? '1.5px dashed ' + NAVY : '1px solid white',
                boxShadow: (marker ? '0 0 0 2.5px ' + marker.color + ', ' : '') + '0 3px 8px rgba(42,38,80,.18)',
                position: 'relative', color: mine ? '#fff' : NAVY,
                ...(mine && { background: NAVY }) }}>
                {tb.id}
                {marker && (!mine || sense) && <span aria-hidden="true" style={{ ...centered, position: 'absolute', right: -10, top: -9,
                  width: 20, height: 20, borderRadius: 10, background: '#fff', border: '1.5px solid ' + marker.color }}>
                  <Ph n={marker.icon} size={14} fill={NAVY} />
                </span>}
                {info && <span className="nowrap" style={t(12, 500)}>{info}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {!ready && <span role="status" className="abs" style={{ ...centered, ...t(14, 500), inset: 0, pointerEvents: 'none' }}>Loading {zone}…</span>}
      <div className="abs" style={{ bottom: 16, left: 20, right: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
        <span role="status" style={{ ...t(14, 500), flex: 1 }}>
          {hint || (sense ? <LayerKey values={Object.values(markers)} layer={layer} />
            : zoomed ? 'Drag to pan' : 'Drag to rotate')}
        </span>
        {moved && <G as="button" r={22} aria-label="Reset view" title="Reset view" whileTap={{ scale: .94 }}
          onClick={() => view.current?.reset()} style={control}>
          <Ph n="navigation-arrow" size={22} fill={NAVY} />
        </G>}
        <G r={22} style={{ ...centered, height: 44 }}>
          <button aria-label="Zoom out" disabled={!zoomed} style={{ ...control, opacity: zoomed ? 1 : .4 }}
            onClick={() => view.current?.zoom(.8)}><VIcon name="minus" size={20} /></button>
          <span style={{ width: 1, height: 18, background: 'rgba(94,90,126,.16)' }} />
          <button aria-label="Zoom in" style={control} onClick={() => view.current?.zoom(1.25)}><VIcon name="plus" size={18} /></button>
        </G>
      </div>
    </>
  );
}
