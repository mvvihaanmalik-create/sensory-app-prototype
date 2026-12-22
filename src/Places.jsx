import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Glass, GENTLE } from './ui.jsx';
import { Ph } from './phosphor.jsx';
import { CloseX, SheetFrame } from './sheets.jsx';
import { visiblePlaces, categoryOf, searchArea, validCity, distance } from './areaData.js';
import './places.css';

const key = 'ambio.recentAreas.v1';
const art = { All: 'squares-four', Cafés: 'coffee', Dining: 'fork-knife', Bars: 'martini' };
// OpenStreetMap city centers. Load current places only after a choice.
const suggested = [
  { id:'R:7888990', name:'Mumbai', area:'Maharashtra, India', lat:19.054999, lon:72.8692035 },
  { id:'R:175342', name:'London', area:'England, United Kingdom', lat:51.5074456, lon:-0.1277653 },
  { id:'R:175905', name:'New York', area:'United States', lat:40.7127281, lon:-74.0060152 },
];
function readRecent() {
  try { return JSON.parse(localStorage.getItem(key)).filter(validCity).slice(0,4); }
  catch { return []; }
}
function useLookup() {
  const [data,setData] = useState({status:'idle',list:[]});
  const req = useRef(null);
  useEffect(() => () => req.current?.abort(),[]);
  function clear() { req.current?.abort(); req.current=null; setData({status:'idle',list:[]}); }
  async function lookup(q,center) {
    req.current?.abort();
    const controller = new AbortController();
    req.current = controller;
    setData({status:'loading',list:[]});
    const timer = setTimeout(() => controller.abort(),12000);
    try {
      const list = await searchArea(q,center,controller.signal);
      if (req.current === controller && !controller.signal.aborted) setData({status:'done',list});
    } catch {
      if (req.current === controller) setData({status:'error',list:[]});
    } finally { clearTimeout(timer); }
  }
  return { ...data, lookup, clear };
}

export function usePlaces(openAtStart) {
  const [city,setCity] = useState(null);
  const [recent,setRecent] = useState(readRecent);
  const [picker,setPicker] = useState(openAtStart ? '' : null);
  const [category,setCategory] = useState('All');
  const [query,setQuery] = useState('');
  const [remote,setRemote] = useState('');
  const [selected,pick] = useState(null);
  const nearby = useLookup(), named = useLookup();
  const update = q => { pick(null); setQuery(q); if (remote) { named.clear(); setRemote(''); } };
  function switchCity(area) {
    setPicker(null); setCity(area); setCategory('All'); pick(null); update('');
    if (!area) { nearby.clear(); return; }
    const next = [area,...recent.filter(c=>c.id!==area.id)].slice(0,4);
    if (!area.custom) {
      setRecent(next);
      try { localStorage.setItem(key,JSON.stringify(next)); } catch { /* private browsing */ }
    }
    nearby.lookup('',area);
  }
  function search() {
    if (!query.trim()) return;
    pick(null); setRemote(query.trim()); setCategory('All'); named.lookup(query.trim(),city);
  }
  const source = remote ? named : nearby;
  const list = visiblePlaces(source.list,category,remote ? '' : query);
  return { city, recent, picker, open:(q='')=>setPicker(q), close:()=>setPicker(null), switchCity,
    selected, pick, category, setCategory, query, update, search, remote, list,
    status:source.status, retry:remote ? search : ()=>nearby.lookup('',city) };
}

export function LocationButton({places,style}) {
  return <button type="button" className="loc-change" style={style} onClick={()=>places.open()}
    aria-label={'Change location, '+(places.city?.name || 'Savannah, GA')}>
    <span>{places.city?.name || 'Savannah, GA'}</span>
    <Ph n="caret-right" size={14} fill="currentColor" style={{transform:'rotate(90deg)'}}/>
  </button>;
}
function Source() {
  return <a className="loc-source" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>;
}
function Row({name,meta,onClick,icon='map-pin',active=false}) {
  return <button type="button" className="loc-row" onClick={onClick}>
    <span className={'loc-icon '+icon}><Ph n={icon} size={22}/></span>
    <span className="loc-name"><strong>{name}</strong>{meta && <small>{meta}</small>}</span>
    <Ph n={active ? 'check-circle' : 'caret-right'} size={active?22:17}/>
  </button>;
}
export function CityPicker({places,choose}) {
  const [term,setTerm] = useState(places.picker);
  const [raised,raise] = useState(!!places.picker);
  const choices = places.recent.length ? places.recent : suggested;
  const field = useRef(null), dialog = useRef(null);
  const {status,list,lookup,clear} = useLookup();
  useLayoutEffect(()=>{
    const opener = document.activeElement;
    if (term) { lookup(term); dialog.current.focus(); }
    else if (matchMedia('(pointer: fine)').matches) field.current?.focus({preventScroll:true});
    else dialog.current.focus({preventScroll:true});
    return ()=>{ if (opener?.isConnected && opener.tagName==='BUTTON') opener.focus({preventScroll:true}); };
  },[]);
  const submit = () => { if (term.trim().length>=2) { field.current.blur(); lookup(term.trim()); } };
  const keys = e => {
    if (e.key==='Escape') places.close();
    if (e.key!=='Tab') return;
    const focus = [...dialog.current.querySelectorAll('button:enabled, input, a')];
    const first=focus[0], last=focus.at(-1);
    if (e.shiftKey && document.activeElement===first) {e.preventDefault(); last.focus();}
    else if (!e.shiftKey && document.activeElement===last) {e.preventDefault(); first.focus();}
  };
  return <SheetFrame top={raised ? 88 : 550-choices.length*78} onClose={places.close} z={70}
    sheetStyle={{background:'#f7f5f1',transition:'top .24s ease-out'}}>
    <div className="loc-picker" role="dialog" aria-modal="true" aria-label="Choose location" ref={dialog} tabIndex={-1} onKeyDown={keys}>
      <h2>Choose location</h2><CloseX onClick={places.close} top={25}/>
      <form onSubmit={e=>{e.preventDefault();submit();}}>
        <Glass radius={26} style={{position:'relative',height:52,flex:1,minWidth:0}} contentStyle={{gap:12,padding:'0 16px'}}>
          <Ph n="magnifying-glass" size={22}/>
          <input ref={field} autoComplete="off" enterKeyHint="search" aria-label="City or neighborhood" placeholder="City or neighborhood" value={term}
            onFocus={()=>{if (matchMedia('(pointer: coarse)').matches) raise(true);}}
            maxLength={80} onChange={e=>{raise(true);setTerm(e.target.value);clear();}}/>
          {term && <button className="s-clear" type="button" aria-label="Clear location" onClick={()=>{setTerm('');clear();field.current.focus();}}>×</button>}
        </Glass>
        <button className="loc-go" type="submit" disabled={term.trim().length<2 || status==='loading'}>Search</button>
      </form>
      <div className="loc-choices scroll" key={status}>
        {status==='idle' ? <>
          <h3>{places.recent.length ? 'Recent' : 'Explore'}</h3>
          {choices.map(c=><Row key={c.id} name={c.name} meta={c.area} active={c.id===places.city?.id} onClick={()=>choose(c)}/>)}
          <Row name="Savannah, GA" meta="Ambio demo · 3D seating" icon="armchair" active={!places.city} onClick={()=>choose(null)}/>
        </> : status==='loading' ? <p role="status">Finding locations…</p> :
          status==='error' ? <p role="alert">Couldn’t load locations. <button onClick={submit}>Try again</button></p> :
          list.length ? list.map(c=><Row key={c.id} name={c.name} meta={c.area} active={c.id===places.city?.id} onClick={()=>choose(c)}/>) :
          <p role="status">No locations found. Try adding the state or country.</p>}
        <Source/>
      </div>
    </div>
  </SheetFrame>;
}

export function Categories({places}) {
  return <div className="loc-cats" role="group" aria-label="Place categories">
    {Object.keys(art).map(k=><motion.button className={'s-pill '+(places.category===k?'selected':'')} key={k}
      whileTap={{scale:.96}} transition={GENTLE} aria-pressed={places.category===k} onClick={()=>{places.setCategory(k);places.pick(null);}}>
      <Glass radius={22} style={{position:'relative',height:44}} contentStyle={{padding:'0 16px',gap:6}}>
        {k!=='All' && <Ph n={art[k]} size={18}/>}{k}
      </Glass></motion.button>)}
  </div>;
}
export function VenueResults({places,onPick,limit}) {
  const {list,status,query,remote,category,city} = places;
  return <div className="loc-list">
    {status==='loading' ? <p role="status">Finding places…</p> : status==='error' ?
      <p role="alert">Couldn’t load places. <button onClick={places.retry}>Try again</button></p> :
      !list.length && <p role="status">No {category==='All'?'places':category.toLowerCase()} found here.</p>}
    {list.slice(0,limit).map(p=><Row key={p.id} name={p.name} meta={[p.kind,p.address || p.area].filter(Boolean).join(' · ')} icon={art[categoryOf(p)]} onClick={()=>onPick(p)}/>)}
    {query.trim() && !remote && <Row icon="magnifying-glass" name={'Search across '+city.name} onClick={places.search}/>}
    <Source/>
  </div>;
}
export function NearbySearch({places,onPick,focusRef}) {
  const field = useRef(null);
  focusRef.current=()=>field.current?.focus({preventScroll:true});
  return <div className="s-page loc-search">
    <LocationButton places={places} style={{position:'absolute',left:24,top:50,maxWidth:392}}/>
    <form className="s-search" onSubmit={e=>{e.preventDefault();field.current.blur();places.search();}}>
      <Glass radius={26} style={{inset:0}} contentStyle={{gap:12,padding:'0 16px'}}>
        <Ph n="magnifying-glass" size={22}/>
        <input ref={field} aria-label="Search nearby places" placeholder="Search cafés, restaurants and bars" value={places.query}
          maxLength={80} autoComplete="off" enterKeyHint="search" onChange={e=>places.update(e.target.value)}/>
        {places.query && <button className="s-clear" type="button" aria-label="Clear search" onClick={()=>places.update('')}>×</button>}
      </Glass>
    </form>
    <div className="abs" style={{top:166,left:24}}><Categories places={places}/></div>
    <div key={places.query+places.category+places.remote} className="scroll" style={{top:228,padding:'0 24px 116px'}}>
      {places.query.trim().length>=2 && <Row name={'Find “'+places.query.trim()+'” as a location'} onClick={()=>places.open(places.query.trim())}/>}
      <VenueResults places={places} onPick={onPick}/>
    </div>
  </div>;
}

export function PinLayer({places,view,origin,project}) {
  // Recompute only the visible, non-overlapping targets, at most once per frame.
  const [pins,setPins] = useState([]);
  useLayoutEffect(()=>{
    let raf;
    const layout = () => {
      const scale = view.s.get(), next=[];
      const order=places.selected ? [places.selected,...places.list.filter(p=>p.id!==places.selected.id)] : places.list;
      for(const p of order){
        const [x,y]=project(p.lat,p.lon);
        const left=(x-origin[0])*scale+view.x.get(),top=(y-origin[1])*scale+view.y.get();
        if (left<22 || left>418 || top<218 || top>(places.selected ? 567 : 710) || next.some(pt=>Math.hypot(pt.left-left,pt.top-top)<46)) continue;
        next.push({p,left,top});
      }
      setPins(next);
    };
    const frame=()=>{ cancelAnimationFrame(raf); raf=requestAnimationFrame(layout); };
    layout();
    const off=[view.s,view.x,view.y].map(v=>v.on('change',frame));
    return ()=>{cancelAnimationFrame(raf); off.forEach(f=>f());};
  },[places.list,places.selected,view.x,view.s,view.y]);
  return pins.map(({p,left,top})=><button key={p.id} aria-label={p.name} className="loc-pin" aria-pressed={p.id===places.selected?.id} onClick={()=>places.pick(p)} style={{left,top}}>
    <Ph n={art[categoryOf(p)]} size={23} fill="currentColor"/>
  </button>);
}

export function AreaMapUI({places,onOpenSearch,recenter,view,origin,world}) {
  const {city,selected:p}=places;
  const [expanded,expand]=useState(false);
  const [center,setCenter]=useState(null);
  useEffect(()=>{
    let timer;
    const settle=()=>{clearTimeout(timer);timer=setTimeout(()=>{
      const x=(220-view.x.get())/view.s.get()+origin[0], y=(426-view.y.get())/view.s.get()+origin[1];
      const point={lon:x/world*360-180,lat:Math.atan(Math.sinh(Math.PI*(1-2*y/world)))*180/Math.PI};
      setCenter(distance(point,city)>.22 ? point : null);
    },260);};
    const off=[view.s,view.x,view.y].map(v=>v.on('change',settle));
    return ()=>{clearTimeout(timer);off.forEach(f=>f());};
  },[city]);
  const choose=p=>{expand(false);places.pick(p);};
  return <>
    <Glass className="loc-map-city" radius={26} angle="170deg" style={{top:80,left:24,width:328,height:52}} contentStyle={{padding:'0 18px',gap:10}}>
      <Ph n="map-pin" size={22}/><LocationButton places={places}/>
    </Glass>
    <button aria-label="Search nearby places" className="abs" onClick={onOpenSearch} style={{left:364,top:80,width:52,height:52}}>
      <Glass radius={26} style={{inset:0}} contentStyle={{justifyContent:'center'}}><Ph n="magnifying-glass" size={22}/></Glass>
    </button>
    <div className="abs" style={{left:24,top:146}}><Categories places={places}/></div>
    {center && !p && !expanded && <button className="loc-find" onClick={()=>places.switchCity({...city,...center,id:center.lat+','+center.lon,custom:true})}>Search this area</button>}
    <div className="loc-credit" style={{bottom:p?337:expanded?727:201}}><Source/> · <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a></div>
    <motion.section className="loc-panel" initial={false} animate={{top:p?626:expanded?236:762}} transition={GENTLE}>
      {p ? <>
        <div className="loc-detail">
          <div className="loc-kind"><Ph n={art[categoryOf(p)]} size={19}/>{p.kind}</div>
          <h2>{p.name}</h2><p>{p.address || p.area || city.name}</p>
          <a className="loc-directions" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/dir/?api=1&destination='+p.lat+','+p.lon}><Ph n="navigation-arrow" size={18} fill="#fff"/>Directions</a>
        </div>
        <CloseX top={15} onClick={()=>choose(null)}/>
      </> : <>
        <button className="loc-handle" aria-expanded={expanded} onClick={()=>expand(!expanded)}>
          <span>{places.status==='loading'?'Finding places…':places.status==='error'?'Places unavailable':places.list.length+' '+(places.list.length===1?'place':'places')+' nearby'}</span>
          <Ph n="caret-right" size={18} style={{transform:expanded?'rotate(90deg)':'rotate(-90deg)'}}/>
        </button>
        {expanded && <div className="scroll" style={{inset:'74px 24px 109px'}}><VenueResults places={places} onPick={choose}/></div>}
      </>}
      {!expanded && <button className="loc-center" aria-label="Recenter map" onClick={()=>{choose(null);recenter();}}><Ph n="navigation-arrow" size={23}/></button>}
    </motion.section>
  </>;
}
