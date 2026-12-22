import * as THREE from 'three';
import { chairs } from './seatPose.js';
import { furnish } from './seatingModel.js';

// Use the same plan units as the table hit targets. The room edges may bleed
// under the glass controls, but every seat must be tappable at overview zoom.
export function overview(plan, angle, pitch, width, height, inset = 0) {
  const a = Math.sin(angle), b = Math.cos(angle);
  const s = Math.sin(pitch), c = Math.cos(pitch);
  const span = Math.abs(b) * 418 + Math.abs(a) * 478;
  const depth = Math.abs(a) * 418 + Math.abs(b) * 478;
  let scale = Math.min((width - 8) / span, (height - inset * 1.35) / (depth * s + 114 * c));
  for (const tb of plan.tables) {
    const x = tb.x + 14 + tb.w / 2 - 196, z = tb.y + 14 + tb.h / 2 - 230;
    const dx = b * x - a * z;
    const dy = (a * x + b * z) * s - ((tb.bar ? 49 : 39) - 42) * c;
    scale = Math.min(scale, (width / 2 - 34) / Math.max(1, Math.abs(dx)),
      (height / 2 - inset - 31) / Math.max(1, Math.abs(dy)));
  }
  return scale;
}

const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
const center = tb => ({ x: tb.x + 14 + tb.w / 2, z: tb.y + 14 + tb.h / 2 });

export function createView(host, plan, zone, accent, reduceMotion, onCamera, fallback, twilight = 0) {
  const angle = { Patio: -.21, 'Garden pond': -.25, Indoor: -.15, Bar: -.19 }[zone] ?? -.21;
  const home = { angle, pitch: .78, zoom: 1, x: 196, z: 230 };
  const inset = 68;
  const canvas = host.querySelector('canvas');
  const width = host.clientWidth, height = host.clientHeight;
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!context) throw new Error('3D rendering unavailable');
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2.5, Math.max(1.5, window.devicePixelRatio)));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const camera = new THREE.OrthographicCamera(-width/2, width/2, height/2, -height/2, 1, 2400);
  const scene = new THREE.Scene();
  const model = furnish(plan, zone, accent, twilight);
  const eye = new THREE.PerspectiveCamera(82, width / height, .6, 2200);
  const skyColor = new THREE.Color('#bbdfed').lerp(new THREE.Color('#857ca7'), twilight);
  const haze = new THREE.Fog(new THREE.Color('#fcebd2').lerp(new THREE.Color('#eead97'), twilight), 220, 930);
  let seat = null;
  // Keep the previous projection for the short dissolve between opposite
  // viewpoints. A straight camera flight would pass through the place settings.
  let ghost;
  function dissolve() {
    ghost?.remove();
    const previous = document.createElement('canvas');
    previous.width = canvas.width;
    previous.height = canvas.height;
    const ctx = previous.getContext('2d');
    if (!ctx) return;
    renderer.render(scene, seat ? eye : camera);
    ctx.drawImage(canvas, 0, 0);
    Object.assign(previous.style, { position:'absolute', inset:'0', width:'100%', height:'100%', pointerEvents:'none' });
    previous.setAttribute('aria-hidden', 'true');
    canvas.after(previous);
    ghost = previous;
    const fade = previous.animate([{opacity:1},{opacity:0}], {duration:310,easing:'ease-in-out',fill:'forwards'});
    fade.onfinish = fade.oncancel = () => previous.remove();
  }
  const look = (dx,dy,factor=1) => {
    seat.yaw += dx * .005 * eye.fov / 82;
    seat.pitch = clamp(seat.pitch + dy * .004 * eye.fov / 82, -1.1, .75);
    eye.fov = clamp(eye.fov / factor, 42, 94);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  };
  function sit(id,index) {
    const tb = plan.tables.find(t=>t.id===id);
    const next = tb && index != null ? chairs(tb)[index] : null;
    if (!next && !seat) return;
    cancelAnimationFrame(frame);
    const adjacent = seat && next && seat.sign === next.sign && seat.table === id;
    const start = seat;
    if (!reduceMotion && !adjacent && canvas.animate) dissolve();
    seat = next ? {...next,table:id,start:next.yaw} : null;
    eye.fov = 82;
    scene.background = seat ? skyColor : null;
    scene.fog = seat ? haze : null;
    model.seated(!!seat);
    if (adjacent && !reduceMotion) {
      const then = performance.now();
      const angle = Math.atan2(Math.sin(next.yaw-start.yaw), Math.cos(next.yaw-start.yaw));
      const slide = now => {
        const t = clamp((now-then)/480, 0, 1);
        const u = t*t*(3-2*t);
        seat.x = start.x + (next.x-start.x)*u;
        seat.yaw = start.yaw + angle*u;
        seat.pitch = start.pitch + (next.pitch-start.pitch)*u;
        draw();
        if (t < 1) frame = requestAnimationFrame(slide);
      };
      slide(then);
    } else draw();
  }
  // A soft change in the model's illumination, independent of the sensory scores.
  const sun = new THREE.DirectionalLight(new THREE.Color('#fff1d8').lerp(new THREE.Color('#ffbe83'), twilight), 2.15 - twilight * .45);
  sun.target.position.set(196, 0, 230);
  sun.position.set(-134, 640 - 220 * twilight, 430);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -330, right: 330, top: 330, bottom: -330, near: 20, far: 1350 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .8;
  sun.shadow.bias = -.0003;
  const sky = new THREE.HemisphereLight('#fffafa', '#efdae6', 1.79);
  sky.color.lerp(new THREE.Color('#c6cbfb'), twilight);
  scene.add(model.room, sun, sun.target, sky);
  const labels = [...host.querySelectorAll('[data-point]')].map(el => ({
    el, point: new THREE.Vector3(...el.dataset.point.split(',').map(Number))
  }));
  const projected = new THREE.Vector3();
  let pose = { ...home }, frame, lastZoom, lastMoved, lastMax;
  function draw() {
    if (seat) {
      eye.position.set(seat.x,seat.y,seat.z);
      eye.rotation.set(seat.pitch,seat.yaw,0,'YXZ');
      eye.updateProjectionMatrix();
      renderer.render(scene,eye);
      return;
    }
    const { x, z, angle, pitch, zoom } = pose;
    camera.zoom = overview(plan, angle, pitch, width, height, inset) * zoom;
    camera.position.set(x + 1000 * Math.sin(angle) * Math.cos(pitch),
      42 + 1000 * Math.sin(pitch), z + 1000 * Math.cos(angle) * Math.cos(pitch));
    camera.lookAt(x, 42, z);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const targets = [];
    const fixtures = [];
    for (const { el, point } of labels) {
      projected.copy(point).project(camera);
      const left = (projected.x + 1) * width / 2, top = (1 - projected.y) * height / 2;
      el.style.transform = 'translate(' + left + 'px,' + top + 'px) translate(-50%,-50%)';
      // Keep the full target, including its sensory badge, inside the viewport.
      const clipped = left < 26 || top < inset + 29 || left > width - 33 || top > height - inset - 26;
      el.style.visibility = clipped ? 'hidden' : '';
      if (!clipped) (el.dataset.table ? targets : fixtures).push({ el, left, top });
    }
    // As the room turns, table controls take priority over landmark labels.
    for (const fixture of fixtures) {
      if (targets.some(p => Math.abs(p.left - fixture.left) < 52 && Math.abs(p.top - fixture.top) < 49)) {
        fixture.el.style.visibility = 'hidden';
      }
    }
    const zoomed = zoom > 1.01;
    const moved = zoomed || Math.abs(pitch - home.pitch) > .001 || Math.cos(angle - home.angle) < .99999;
    const maxZoom = zoom >= 3.4;
    if (zoomed !== lastZoom || moved !== lastMoved || maxZoom !== lastMax) {
      onCamera({ zoomed, moved, maxZoom });
      lastMax = maxZoom;
      lastZoom = zoomed;
      lastMoved = moved;
    }
  }

  function move(change, animate = false) {
    cancelAnimationFrame(frame);
    const start = pose, end = { ...pose, ...change };
    end.zoom = clamp(end.zoom, 1, 3.4);
    end.pitch = clamp(end.pitch, .66, 1.38);
    end.x = clamp(end.x, 0, 392);
    end.z = clamp(end.z, 0, 460);
    if (end.zoom === 1) { end.x = home.x; end.z = home.z; }
    const then = performance.now();
    function tick(now) {
      const t = clamp((now - then) / 460, 0, 1);
      const amount = t * t * (3 - 2 * t);
      pose = { ...end };
      for (const key in end) pose[key] = start[key] + (end[key] - start[key]) * amount;
      draw();
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    if (animate && !reduceMotion) frame = requestAnimationFrame(tick);
    else { pose = end; frame = requestAnimationFrame(draw); }
  }
  const reset = () => move({ ...home, angle: home.angle + 2 * Math.PI * Math.round((pose.angle - home.angle) / (2 * Math.PI)) }, true);
  function select(id, focus) {
    model.select(id);
    if (seat) { model.seated(true); draw(); return; }
    const tb = plan.tables.find(t => t.id === id);
    if (focus && tb && (!reduceMotion || pose.zoom > 1)) {
      // Leave enough of the surrounding tables in frame to understand the choice.
      const point = center(tb);
      const zoom = Math.max(pose.zoom, 1.55);
      const margin = Math.min(112, 175 / zoom);
      move({ x: clamp(point.x, margin, 392 - margin), z: clamp(point.z, margin, 460 - margin), zoom }, true);
    } else if (focus && !id) reset();
    else draw();
  }
  function pan(dx, dy) {
    const a = Math.sin(pose.angle), b = Math.cos(pose.angle);
    const y = dy / Math.sin(pose.pitch);
    return { x: pose.x - (dx * b + y * a) / camera.zoom, z: pose.z - (y * b - dx * a) / camera.zoom };
  }
  // Preserve the point under the cursor or pinch midpoint while zooming.
  function zoom(factor, point, dx = 0, dy = 0) {
    if (seat) return look(0,0,factor);
    const next = clamp(pose.zoom * factor, 1, 3.4);
    if (point) {
      const rect = host.getBoundingClientRect();
      const shift = (pose.zoom / next - 1) * width / rect.width;
      dx += (point.x - rect.left - rect.width / 2) * shift;
      dy += (point.y - rect.top - rect.height / 2) * shift;
    }
    move({ ...pan(dx, dy), zoom: next });
  }
  const pointers = new Map();
  let drag, start, previous;
  function measure() {
    const [a, b = a] = pointers.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }
  function down(e) {
    if (e.button !== 0 || pointers.size >= 2) return;
    if (!pointers.size) drag = null;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.target.setPointerCapture(e.pointerId);
    if (pointers.size > 1) drag = 'pinch';
    previous = start = measure();
  }
  function pointerMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const current = measure();
    const scale = width / host.getBoundingClientRect().width;
    const dx = (current.x - previous.x) * scale, dy = (current.y - previous.y) * scale;
    if (!drag) {
      if (Math.hypot(current.x - start.x, current.y - start.y) < 5) return;
      drag = pose.zoom > 1.01 && !e.shiftKey ? 'pan' : 'orbit';
    }
    if (drag === 'pinch' && pointers.size === 2 && previous.distance) {
      zoom(current.distance / previous.distance, current, dx, dy);
    } else if (seat) look(dx,dy);
    else if (drag === 'pan') move(pan(dx, dy));
    else if (drag === 'orbit') move({ angle: pose.angle - dx * .008, pitch: pose.pitch + dy * .005 });
    previous = current;
  }
  function up(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) {
      previous = start = measure();
      drag = pointers.size > 1 ? 'pinch' : pose.zoom > 1.01 ? 'pan' : 'orbit';
    }
  }
  function click(e) {
    if (e.detail && drag) { e.preventDefault(); e.stopPropagation(); return; }
    if (seat || e.target !== canvas) return;
    // Project the pointer onto the tabletop plane. Forward to the same accessible
    // button as a number tap so taken and capacity checks cannot diverge.
    const rect = canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(
      2 * (e.clientX - rect.left) / rect.width - 1,
      1 - 2 * (e.clientY - rect.top) / rect.height
    ), camera);
    const hit = new THREE.Vector3();
    const table = plan.tables.find(tb => {
      ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), tb.bar ? -44 : -34), hit);
      const { x, z } = center(tb);
      return Math.abs(hit.x - x) <= tb.w / 2 && Math.abs(hit.z - z) <= tb.h / 2;
    });
    if (table) host.querySelector('[data-table="' + table.id + '"]').click();
  }
  function wheel(e) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * .012), e);
  }
  function key(e) {
    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
    const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
    if (seat && (dx || dy)) look(-dx * 36,-dy * 30);
    else if (seat && e.key === 'Home') {
      eye.fov = 82;
      seat.pitch = -.28;
      seat.yaw = seat.start;
      draw();
    } else if (seat && e.key === 'Escape') return;
    else if (dx || dy) move(pose.zoom > 1 && !e.shiftKey ? pan(dx * 35, dy * 35) :
      { angle: pose.angle - dx * .16, pitch: pose.pitch + dy * .08 });
    else if (e.key === '+' || e.key === '=') zoom(1.25);
    else if (e.key === '-') zoom(.8);
    else if (e.key === 'Home' || e.key === 'Escape') reset();
    else return;
    e.preventDefault();
  }
  const events = new AbortController();
  for (const [type, fn] of Object.entries({ pointerdown: down, pointermove: pointerMove,
    pointerup: up, pointercancel: up, lostpointercapture: up, click, wheel, keydown: key })) {
    host.addEventListener(type, fn, { signal: events.signal, capture: true, passive: false });
  }
  canvas.addEventListener('webglcontextlost', fallback, { signal: events.signal });
  function dispose() {
    ghost?.remove();
    events.abort();
    cancelAnimationFrame(frame);
    model.dispose();
    sun.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  function paint(colors, id) {
    model.paint(colors);
    model.select(id);
    if (seat) model.seated(true);
    draw();
  }
  return { select, paint, sit, zoom, reset, dispose };
}
