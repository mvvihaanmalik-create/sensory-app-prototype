import { useContext, useEffect, useRef, useState } from 'react';
import { motion, MotionConfigContext, useReducedMotion } from 'motion/react';
import { G, NAVY, TAP, t } from './flow.jsx';
import { Ph } from './phosphor.jsx';
import { LayerKey, PlanTrack, PlanThumb } from './TableMatches.jsx';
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
const viewportMask = 'linear-gradient(transparent 44px, #000 84px, #000 calc(100% - 76px), transparent calc(100% - 40px))';
const centered = { display: 'flex', alignItems: 'center', justifyContent: 'center' };
const pin = { ...centered, position: 'absolute', left: 0, top: 0, width: 44, height: 44, borderRadius: 22 };
const control = { ...centered, width: 44, height: 44, borderRadius: 22 };

export function Seating3D({ plan, zone, table, twilight, seat, setSeat, stateOf, tap, fallback, active, layer, markers }) {
  const host = useRef(null);
  const view = useRef(null);
  const [{ zoomed, moved, maxZoom }, setCamera] = useState({ zoomed: false, moved: false });
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (ready || !active) { setWaiting(false); return; }
    const delay = setTimeout(()=>setWaiting(true), 400);
    return () => clearTimeout(delay);
  }, [ready, active]);
  const preference = useReducedMotion();
  const reduce = useContext(MotionConfigContext).reducedMotion === 'always' || preference;
  const sense = layer && layer !== 'fit';
  const selected = plan.tables.find(tb=>tb.id===table);
  const seated = !!selected && seat != null;
  const last = useRef(null);
  const enabled = active || ready;
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    import('./seatingView.js').then(({ createView }) => {
      if (!live) return;
      view.current = createView(host.current, plan, zone, NAVY, reduce, setCamera, fallback, twilight);
      setReady(true);
    }).catch(() => { if (live) fallback(); });
    return () => {
      live = false;
      last.current = null;
      setReady(false);
      view.current?.dispose();
      view.current = null;
    };
  }, [plan, zone, reduce, fallback, enabled, twilight]);
  useEffect(() => {
    if (!active || !ready || !view.current) return;
    const colors = Object.fromEntries(Object.entries(markers).map(([k, v]) => [k, v.color]));
    const key = JSON.stringify(colors);
    const before = last.current;
    if (before?.key !== key) view.current.paint(colors, table);
    if (before?.table !== table && (before || plan.tables.some(tb => tb.id === table))) {
      view.current.select(table, true);
    }
    last.current = { key, table };
  }, [ready, markers, table, active, plan]);

  useEffect(() => {
    if (!active || !ready || !view.current) return;
    view.current.sit(table, seated ? seat : null);
  }, [ready, table, seat, seated, active]);

  return (
    <>
      <div className="abs" aria-hidden="true" style={{ inset: 0, pointerEvents: 'none',
        background: zone === 'Garden pond' || zone === 'Patio'
          ? 'radial-gradient(ellipse at 76% 30%, #fbf2db, transparent 62%), linear-gradient(145deg, #e4ebdf, #f7f5f1 52%, #e4eee6)'
          : 'radial-gradient(ellipse at 24% 30%, #ffecd5, transparent 62%), linear-gradient(145deg, #f7f5f1, #f3e8df 58%, #e8e4ea)' }} />
      <div className="abs" aria-hidden="true" style={{ inset: 0, pointerEvents: 'none', opacity: twilight,
        background: 'linear-gradient(155deg, #dfdcea, #f3e3dd 56%, #d9d9e8)' }} />
      <div ref={host} className="abs" role="group" tabIndex={0}
        aria-label={seated ? 'Table ' + table + ', seat ' + (seat+1) + '. Drag or use arrow keys to look around.' : zone + ' seating. Arrow keys rotate or pan, plus and minus zoom, Home resets.'}
        style={{ inset: 0, touchAction: 'none', cursor: 'grab', overflow: 'hidden',
          userSelect: 'none', visibility: ready ? 'visible' : 'hidden',
          opacity: ready ? 1 : 0, transition: reduce ? 'none' : 'opacity .24s ease-out' }}>
        <canvas aria-hidden="true" style={{ width: '100%', height: '100%', display: 'block',
          maskImage: seated ? 'none' : viewportMask, WebkitMaskImage: seated ? 'none' : viewportMask,
          filter: 'drop-shadow(0 9px 8px rgba(42,38,80,.2))' }} />
        <div hidden={seated}>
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
          const marker = markers[tb.id];
          const info = taken ? 'Taken' : state === 'small' ? 'Seats ' + tb.cap : state === 'filtered' ? 'Filtered' : null;
          return (
            <button key={tb.id} style={pin} data-table={tb.id} data-point={[tb.x + 14 + tb.w / 2, tb.bar ? 49 : 39, tb.y + 14 + tb.h / 2]}
              aria-pressed={mine} aria-label={'Table ' + tb.id + ', ' + (info || 'seats ' + tb.cap) + ', ' + tb.tags.join(', ') + (info ? ', See options' : '') + (layer === 'fit' && marker ? ', Recommended' : '') + (tb.ac ? ', Near AC' : '')}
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
      </div>
      {waiting && !ready && <span role="status" className="abs" style={{ ...centered, ...t(14, 500), inset: 0, pointerEvents: 'none' }}>Loading {zone}…</span>}
      {ready && seated ? (
        <div className="abs" style={{ ...centered, top: 16, left:16, right:16, justifyContent:'space-between' }}>
          <G as="button" r={22} on whileTap={{scale:.96}} transition={TAP}
            onClick={()=>setSeat(null)} style={{...centered,...t(15,600),height:44,padding:'0 16px 0 10px',gap:4}}>
            <Ph n="caret-left" size={18}/>Floor plan
          </G>
          <G r={22} on style={{...centered,height:44}}>
            <button style={control} aria-label="Previous seat" onClick={()=>setSeat((seat+selected.cap-1)%selected.cap)}><Ph n="caret-left" size={18}/></button>
            <span aria-live="polite" style={t(14,600)}>Seat {seat+1} of {selected.cap}</span>
            <button style={control} aria-label="Next seat" onClick={()=>setSeat((seat+1)%selected.cap)}><Ph n="caret-right" size={18}/></button>
          </G>
        </div>
      ) : ready && <div className="abs" style={{ bottom: 16, left: 20, right: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
        {selected && ready ? <div style={{flex:1}}>
          <G as="button" r={22} on whileTap={{scale:.96}} transition={TAP}
            onClick={()=>setSeat(0)} style={{...centered,...t(15,600),height:44,padding:'0 16px',gap:7}}>
            <Ph n="armchair" size={20}/>Seat view
          </G>
        </div> : <span role="status" style={{ ...t(14, 500), flex: 1 }}>
          {sense && Object.keys(markers).length ? <LayerKey values={Object.values(markers)} layer={layer} />
            : zoomed ? 'Drag to pan' : 'Drag to rotate'}
        </span>}
        {moved && <G as="button" r={22} aria-label="Reset view" title="Reset view" whileTap={{ scale: .94 }}
          onClick={() => view.current?.reset()} style={control}>
          <Ph n="navigation-arrow" size={22} fill={NAVY} />
        </G>}
        <G r={22} style={{ ...centered, height: 44 }}>
          <button aria-label="Zoom out" disabled={!zoomed} style={{ ...control, opacity: zoomed ? 1 : .4 }}
            onClick={() => view.current?.zoom(.8)}><VIcon name="minus" size={20} /></button>
          <span style={{ width: 1, height: 18, background: 'rgba(94,90,126,.16)' }} />
          <button aria-label="Zoom in" disabled={maxZoom} style={{ ...control, opacity: maxZoom ? .4 : 1 }} onClick={() => view.current?.zoom(1.25)}><VIcon name="plus" size={18} /></button>
        </G>
      </div>}
    </>
  );
}
