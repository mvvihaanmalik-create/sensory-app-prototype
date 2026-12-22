// OpenStreetMap via Photon. This prototype only searches on submission or
// explicit area selection. Do not run a background query on map movement.
const service = 'https://photon.komoot.io/';
const kinds = { restaurant: 'Restaurant', cafe: 'Café', bar: 'Bar', pub: 'Pub' };
const named = x => typeof x === 'string' ? x.trim() : '';
export const validPoint = p => Number.isFinite(p?.lat) && Math.abs(p.lat) < 85.05 &&
  Number.isFinite(p?.lon) && Math.abs(p.lon) <= 180;
export const validCity = p => validPoint(p) && !!named(p.name) && !!named(p.id);
export const normalize = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const join = (...values) => [...new Set(values.map(named).filter(Boolean))].join(', ');
export function distance(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((a.lat-b.lat)*rad/2)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1,h)));
}
export function parseFeatures(data, center) {
  if (!Array.isArray(data?.features)) throw new Error('Invalid location response');
  const seen = new Set(), entries = [];
  for (const f of data.features) {
    const p = f?.properties, pt = f?.geometry?.coordinates;
    if (!p || !Array.isArray(pt) || !p.osm_id || !named(p.name)) continue;
    const obj = { name: p.name.trim(), id: p.osm_type + ':' + p.osm_id, lon: pt[0], lat: pt[1] };
    if (!validPoint(obj)) continue;
    if (center) {
      if (p.osm_key !== 'amenity' || !Object.hasOwn(kinds, p.osm_value)) continue;
      obj.kind = kinds[p.osm_value];
      obj.km = distance(center,obj);
      const street = [named(p.housenumber), named(p.street)].filter(Boolean).join(' ');
      obj.address = join(street, p.locality || p.district, p.city || p.town);
      obj.area = join(p.city || p.town, p.state, p.country);
      if (entries.some(e => e.name === obj.name && distance(obj,e) < .025)) continue;
    } else {
      const label = join(p.city, p.state || p.county, p.country);
      obj.area = label.split(', ').filter(x => x !== obj.name).join(', ');
    }
    const key = center ? obj.id : obj.name + '|' + obj.area;
    if (!seen.has(key)) entries.push(obj);
    seen.add(key);
  }
  return center ? entries.sort((a,b) => a.km-b.km) : entries.slice(0,8);
}

export function searchURL(query, center) {
  const url = new URL(center && !query ? 'reverse' : 'api/',service);
  const params = url.searchParams;
  if (query) params.set('q',query.trim());
  params.set('lang','en');
  params.set('limit',center ? '50' : '12');
  if (center) {
    if (!validPoint(center)) throw new Error('Invalid point');
    const { lat, lon } = center;
    params.set('lat',lat.toFixed(4));
    params.set('lon',lon.toFixed(4));
    if (query) {
      const dx = .24/Math.cos(lat*Math.PI/180);
      params.set('bbox',[Math.max(-180,lon-dx),Math.max(-85.05,lat-.24),Math.min(180,lon+dx),Math.min(85.05,lat+.24)].map(n=>n.toFixed(4)).join(','));
    } else params.set('radius','4');
    for (const tag of Object.keys(kinds)) params.append('osm_tag','amenity:'+tag);
  } else {
    for (const layer of ['city','district','locality','county']) params.append('layer',layer);
  }
  return url.href;
}
const cache = new Map();
export async function searchArea(query,center,signal) {
  const url = searchURL(query,center);
  const item = cache.get(url);
  if (item?.expires > Date.now()) return item.places;
  const result = await fetch(url,{signal, credentials:'omit', referrerPolicy:'no-referrer'});
  if (!result.ok) throw new Error('Location provider unavailable');
  const places = parseFeatures(await result.json(), center);
  if (cache.size >= 25) cache.delete(cache.keys().next().value);
  cache.set(url,{places,expires: Date.now()+1800000});
  return places;
}
export function categoryOf(p) {
  return p.kind === 'Café' ? 'Cafés' : p.kind === 'Restaurant' ? 'Dining' : 'Bars';
}
export function visiblePlaces(list,category,query) {
  const term = normalize(query);
  return list.filter(p => (category === 'All' || categoryOf(p) === category) &&
    (!term || normalize([p.name,p.kind,p.address].join(' ')).includes(term)));
}
