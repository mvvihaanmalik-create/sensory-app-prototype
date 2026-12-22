import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchURL,parseFeatures,visiblePlaces,distance,validCity} from '../src/areaData.js';

const center={name:'London',id:'R:10',lat:51.508,lon:-.128};
const point=(id,name,tag,lon)=>({properties:{osm_type:'N',osm_id:id,name,osm_key:'amenity',osm_value:tag},geometry:{coordinates:[lon,51.508]}});
test('separates city and place search and bounds nearby requests',()=>{
  const city = new URL(searchURL('São Paulo & Centro'));
  assert.equal(city.searchParams.get('q'),'São Paulo & Centro');
  assert.ok(city.searchParams.getAll('layer').includes('district'));
  assert.equal(city.searchParams.has('lat'),false);
  const nearby=new URL(searchURL('',center));
  assert.equal(nearby.pathname,'/reverse');
  assert.equal(nearby.searchParams.get('radius'),'4');
  assert.equal(nearby.searchParams.getAll('osm_tag').length,4);
  assert.ok(new URL(searchURL('Coffee',center)).searchParams.has('bbox'));
  assert.throws(()=>searchURL('',{lat:91,lon:0}));
});
test('rejects malformed coordinates and duplicates, sorts by proximity without inventing venue data',()=>{
  const results=parseFeatures({features:[
    point(1,'Café Uno','cafe',-.131), point(2,'Café Uno','cafe',-.1311),point(3,'Lunch','restaurant',-.1285),
    point(4,null,'cafe',-.123),point(5,'Closed','disused',-.12),point(6,'Remote','bar',-200),null
  ]},center);
  assert.deepEqual(results.map(p=>p.name),['Lunch','Café Uno']);
  assert.equal(results[0].sound,undefined);
  assert.equal(results[0].address,'');
  assert.equal(visiblePlaces(results,'Cafés','cafe').length,1);
  assert.equal(visiblePlaces(results,'Bars','').length,0);
});
test('keeps cities with the same name in different regions distinct',()=>{
  const items=['Georgia','Missouri','Georgia'].map((state,i)=>({...point(i+1,'Savannah','city',-81.09),properties:{name:'Savannah',state,osm_id:i+1,osm_type:'R'}}));
  const cities=parseFeatures({features:items});
  assert.equal(cities.length,2);
  assert.ok(cities.every(validCity));
  assert.equal(distance(cities[0],cities[0]),0);
  assert.throws(()=>parseFeatures({error:'unavailable'}));
});