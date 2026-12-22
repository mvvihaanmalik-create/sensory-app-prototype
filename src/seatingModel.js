// Fern & Fable, in the plan's own units. x and z follow the 2D card, y is height.
// Decorative architecture is inferred from the venue photos, never used for booking.
import * as THREE from 'three';
import { chairs } from './seatPose.js';
import { surroundings } from './surroundings.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const tau = Math.PI * 2;
const oak = '#b97950', walnut = '#76432f', brass = '#dca659', porcelain = '#fff4df';
const leaves = ['#528365', '#759954', '#a5b95d', '#356952', '#688a55'];

// Batch the miniature by shape, so even the individual leaves cost one draw call.
export function furnish(plan, zone, accent, twilight) {
  const room = new THREE.Group();
  const geometries = {
    box: new THREE.BoxGeometry(),
    handle: new THREE.TorusGeometry(.37,.11,8,24),
    soft: new RoundedBoxGeometry(1, 1, 1, 2, 0.16),
    cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
    pot: new THREE.CylinderGeometry(0.5, 0.35, 1, 16),
    oval: new THREE.SphereGeometry(0.5, 12, 8),
    stone: new THREE.DodecahedronGeometry(0.5),
  };
  const batches = new Map();
  const part = (shape, x, y, z, w, h, d, color, rot = 0, tilt = 0, roll = 0) => {
    const pose = new THREE.Object3D();
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(tilt, rot, roll, 'YXZ');
    pose.updateMatrix();
    if (!batches.has(shape)) batches.set(shape, []);
    batches.get(shape).push({ matrix: pose.matrix, color });
  };
  const box = (...p) => part('box', ...p);
  const soft = (...p) => part('soft', ...p);
  const round = (...p) => part('cylinder', ...p);
  const oval = (...p) => part('oval', ...p);
  let seed = 21;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = list => list[Math.floor(random() * list.length)];
  const garden = zone === 'Garden pond', indoor = zone === 'Indoor', bar = zone === 'Bar';
  const outside = !indoor && !bar;

  function plant(x, y, z, s, pot = '#bf694a') {
    part('pot', x, y + s * .39, z, s, s * .78, s, pot);
    round(x, y + s * .75, z, s * 1.06, s * .14, s * 1.06, pot);
    round(x, y + s * .83, z, s * .9, 1, s * .9, '#594635');
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, r = s * (.13 + .46 * random());
      oval(x + r * Math.sin(a), y + 1.55 * s - r * .8, z + r * Math.cos(a),
        s * .28, s * (1 + random() * .7), s * .14, pick(leaves), a, r / s * 2);
    }
  }

  function tree(x, z, s) {
    part('pot', x, 15, z, 42, 30, 42, '#c17c5c');
    round(x, 29, z, 44, 5, 44, '#de9972');
    round(x, 31, z, 39, 2, 39, walnut);
    round(x, 55, z, 7, 54, 7, walnut);
    for (let i = 0; i < 38; i++) {
      const a = i * 2.4, r = Math.sqrt(random()) * s;
      const size = 17 + random() * 21;
      part('stone', x + r * Math.cos(a), 96 - r * .6 + random() * 15, z + r * Math.sin(a),
        size, size * 1.2, size, pick(leaves), a, r);
    }
  }

  function chair(x, z, sign, stool) {
    const seat = stool ? 27 : 18;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      round(x + a * 8, seat / 2, z + b * 8, 2.4, seat, 2.4, walnut, 0, -.1 * b, .1 * a);
    }
    round(x, seat, z, 24, 4, 24, oak);
    round(x, seat + 2.5, z, 22, 2, 22, stool ? '#96604a' : '#85a394');
    if (stool) {
      box(x, 9, z + sign * 9, 18, 2, 2, brass);
      return;
    }
    for (const a of [-1, 1]) {
      round(x + a * 9, seat + 8, z + sign * 9, 2.2, 20, 2.2, walnut, 0, sign * .09);
    }
    soft(x, seat + 17, z + sign * 10, 24, 6, 3, oak);
  }

  const tabletops = new Map();
  function table(tb) {
    const { w, h, id } = tb;
    const x = tb.x + 14 + w / 2, z = tb.y + 14 + h / 2, y = tb.bar ? 42 : 32;
    const width = w * .91, depth = h * .8;
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      box(x + dx * (width / 2 - 6), y / 2, z + dz * (depth / 2 - 6), 4, y, 4, walnut);
    }
    soft(x, y - 4, z, width - 5, 5, depth - 5, walnut);
    tabletops.set(id, batches.get('soft').length);
    soft(x, y, z, width, 4, depth, '#deb083');
    for (const { x: sx, z: chairZ, sign } of chairs(tb)) {
      const sz = chairZ - sign * 18;
      chair(sx, chairZ, sign, tb.bar);
      // Porcelain rim, folded napkin, fork, knife and a cup on a saucer.
      round(sx, y + 2.55, sz, 14, .9, 14, porcelain);
      round(sx, y + 3, sz, 10.8, .24, 10.8, '#e8dbca');
      round(sx, y + 3.1, sz, 9.8, .25, 9.8, '#fffaf0');
      soft(sx + 10, y + 2.55, sz, 5, .65, 12, '#82a88e');
      box(sx + 10, y + 2.93, sz + sign * 2, 5.1, .18, 1.2, '#e1cd99');
      for (const k of [-1,1]) {
        round(sx + 10 + k, y + 3.3, sz, .6, 9, .6, '#edd3a2', 0, Math.PI / 2);
        soft(sx + 10 + k, y + 3.3, sz - sign * 3.4, 1.15, .48, 3.7, brass);
      }
      const cx = sx - 10, cz = sz - sign * 5;
      round(cx, y + 2.5, cz, 7.6, .65, 7.6, porcelain);
      part('pot', cx, y + 5, cz, 5.4, 4.5, 5.4, '#99bfb0');
      round(cx, y + 7.3, cz, 5.5, .42, 5.5, porcelain);
      round(cx, y + 7.54, cz, 4.7, .1, 4.7, '#744431');
      part('handle', cx + 2.65, y + 5.25, cz, 3.7, 3.65, 3, '#99bfb0');
      // Fine crema ring and individual milk leaves, just above the coffee.
      round(cx, y + 7.60, cz, 4.5, .03, 4.5, '#c58b57');
      round(cx, y + 7.63, cz, 4.05, .03, 4.05, '#97603c');
      for (const k of [-1,1]) for (let j=0; j<3; j++) {
        oval(cx+k*.55, y+7.66, cz+sign*(j*.6-.66), 1.6-j*.24, .04, .45, porcelain, k*sign*.44);
      }
    }
    // Small bud vase and individual stems.
    const vx = x - width / 2 + 9;
    oval(vx, y + 6, z, 7, 9, 7, porcelain);
    round(vx, y + 10, z, 2.9, 3.5, 2.9, porcelain);
    for(const k of [-1,1]) oval(vx+k*2,y+12,z-.6,4.6,1.4,2.2,'#679164',0,0,k*.55);
    for (let i = -1; i <= 1; i++) {
      round(vx + i, y + 12, z, .7, 8, .7, '#5e8553', 0, 0, -i * .35);
      const bx=vx+i*3, by=y+16-Math.abs(i);
      for(let j=0;j<6;j++){
        const a=j*tau/6;
        oval(bx+Math.cos(a)*1.26,by+Math.sin(a)*1.26,z,1.6,1.6,2.2,i?'#ee9176':'#fff3cf');
      }
      oval(bx,by,z,1.6,1.6,2.7,'#edab45');
    }
  }

  // Recessed base, staggered pavers or oak boards, and a stepped perimeter.
  soft(196, -12, 230, 414, 18, 474, '#aa8167');
  soft(196, -5, 230, 418, 8, 478, '#e1c4a6');
  const nx = bar ? 15 : 10, nz = bar ? 4 : 12;
  const dx = 392 / nx, dz = 460 / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const c = indoor ? ((i + j) % 2 ? '#e2d5c1' : '#a99c89') :
      bar ? pick(['#d39a69', '#bf8457', '#c99165']) :
      pick(['#e8ceb1', '#e0c5aa', '#dcc0a3', '#ead4bd']);
    box((i + .5) * dx, -1, (j + .5) * dz, dx - 1, 2, dz - 1, c);
  }
  for (const side of [-1, 1]) {
    const x = 196 + side * 200;
    box(x, 5, 230, 9, 13, 460, oak);
    if (outside) {
      for (let i = 0; i < 11; i++) {
        box(x, 16, i * 42 + 8, 5, 34, 5, walnut);
      }
      for (const y of [13, 30]) box(x, y, 230, 5, 4, 460, oak);
      for (const z of [34, 200, 323]) plant(x - side * 12, 0, z, 22);
    }
  }

  if (outside) {
    for (let i = 0; i < 35; i++) box(i * 11.5, 25, 1, 10, 50, 6, i % 2 ? oak : '#bd8962');
    box(196, 51, 1, 404, 5, 8, walnut);
    for (const x of [10, 190, 384]) box(x, 54, 5, 6, 108, 6, walnut);
    for (let i = 0; i < 26; i++) {
      const x = 10 + i * 14.4;
      const height = n => 105 - 18 * Math.abs(Math.sin(n * tau / 26));
      const a = height(i), b = height(i + 1);
      box(x + 7.2, (a + b) / 2, 6, 15.5, 1.2, 1.2, walnut, 0, 0, Math.atan2(b - a, 14.4));
      if (i % 2) {
        round(x, a - 4, 6, 2, 8, 2, walnut);
        oval(x, a - 11, 6, 9, 11, 9, '#ffdc76');
      }
    }
    tree(28, 38, 40);
    tree(367, 40, 35);
    for (const x of [83, 124, 173, 238, 277]) plant(x, 0, 25, 24 + random() * 10);
    if (!garden) {
      plant(367, 0, 421, 28);
      plant(368, 0, 372, 24);
      plant(290, 0, 439, 19);
    }
  } else {
    // Plaster with brick courses, walnut wainscot, mint upholstered banquette.
    box(196, 54, 0, 402, 108, 12, '#e3cab6');
    for (let j = 0; j < 9; j++) for (let i = 0; i < 14; i++) {
      box(10 + i * 28 + (j % 2) * 9, 9 + j * 11, 6, 26.5, 9.6, 3,
        pick(['#ac664a', '#c48366', '#b16e56', '#a96452']));
    }
    box(196, 108, 0, 402, 6, 16, walnut);
    box(196, 18, 10, 400, 36, 8, walnut);
    for (const x of [60, 189, 318]) {
      box(x, 65, 10, 86, 72, 6, walnut);
      for (let i = -1; i <= 1; i++) for (const j of [-1, 1]) {
        box(x + i * 26, 65 + j * 16, 14, 23, 29, 3, '#b9d8d0');
      }
      box(x, 29, 15, 94, 5, 18, oak);
    }
    plant(376, 0, 45, 27);
    plant(23, 0, 428, 22);
    if (indoor) {
      plant(348, 0, 312, 28);
      plant(303, 0, 56, 20);
    }
  }

  function pond(m) {
    const x = m.x + m.w / 2, z = m.y + m.h / 2;
    round(x, 6, z, m.w + 12, 12, m.h + 12, '#638e84');
    round(x, 12, z, m.w, 2, m.h, '#70bbba');
    round(x, 13, z, m.w * .83, 1, m.h * .83, '#56aaa9');
    for (let i = 0; i < 30; i++) {
      const a = i * tau / 30;
      part('stone', x + Math.cos(a) * m.w / 2, 10, z + Math.sin(a) * m.h / 2,
        18 + random() * 12, 13 + random() * 10, 22, pick(['#b1977d', '#9c897a', '#d1b79a']), a, i);
    }
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        round(x + sign * (32 + random() * 30), 14 + i * .3, z + random() * 34 - 17, 16, 1, 15, pick(leaves));
      }
      for (let i = 0; i < 8; i++) oval(x + sign * 50, 19, z, 5, 10, 5, '#ffb8b9', i * tau / 8, 1);
      plant(x + sign * 133, 0, z + 23, 30);
      tree(196 + sign * 11, sign === 1 ? 415 : 56, 36);
      oval(x + sign * 17, 14, z + sign * 22, 7, 3, 22, '#ff9951', .7);
    }
  }

  for (const m of plan.marks) {
    if (m.kind === 'pond') pond(m);
    if (m.kind !== 'block') continue;
    const x = m.x + m.w / 2, z = m.y + m.h / 2;
    if (indoor) {
      box(x, 10, z, m.w, 20, m.h, walnut);
      for (let i = 0; i < 5; i++) {
        soft(m.x + 26 + i * 52, 21, z, 51, 10, 40, '#89a79b');
        soft(m.x + 26 + i * 52, 35, z - 16, 51, 38, 10, '#76958d');
      }
    } else {
      box(x, 20, z, m.w, 40, m.h, walnut);
      for (let i = 0; i < 44; i++) box(m.x + i * 8 + 4, 20, z + m.h / 2, 6, 38, 4, oak);
      soft(x, 42, z, m.w + 8, 6, m.h + 6, '#f4dac0');
      for (let i = 0; i < 21; i++) {
        const bx = m.x + 12 + i * 16, h = 12 + random() * 14;
        const color = pick(['#49735e', '#ae693a', '#648678', '#7e4342']);
        round(bx, 45 + h / 2, z, 8, h, 8, color);
        round(bx, 49 + h, z, 4, 8, 4, color);
        round(bx, 45 + h / 2, z, 8.4, 7, 8.4, porcelain);
        round(bx, 53 + h, z, 4.3, 2, 4.3, brass);
      }
      if (!m.thin) for (const bx of [42, 196, 350]) plant(bx, 45, z + 10, 18, porcelain);
    }
  }
  plan.tables.forEach(table);
  const material = new THREE.MeshStandardMaterial({ roughness: .87 });
  const meshes = {};
  for (const [shape, parts] of batches) {
    const mesh = new THREE.InstancedMesh(geometries[shape], material, parts.length);
    parts.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new THREE.Color(color));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    meshes[shape] = mesh;
    room.add(mesh);
  }
  // Paint the chosen layer on the floor in plan coordinates. The camera and
  // furniture provide perspective and occlusion, including when zoomed in.
  const canvas = document.createElement('canvas');
  canvas.width = 784;
  canvas.height = 920;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const overlay = new THREE.Mesh(
    new THREE.PlaneGeometry(392, 460),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
  );
  overlay.rotation.x = -Math.PI / 2;
  overlay.position.set(196, .6, 230);
  overlay.visible = false;
  room.add(overlay);
  let colors = {};
  let selected;
  function paint(next) {
    colors = next;
    ctx.clearRect(0, 0, 392, 460);
    overlay.visible = Object.keys(colors).length > 0;
    for (const tb of plan.tables) {
      const color = colors[tb.id];
      if (!color) continue;
      ctx.save();
      ctx.translate(tb.x + 14 + tb.w / 2, tb.y + 14 + tb.h / 2);
      ctx.scale(tb.w / 2 + 39, tb.h / 2 + 46);
      const gradient = ctx.createRadialGradient(0, 0, .24, 0, 0, 1);
      gradient.addColorStop(0, color + 'cf');
      gradient.addColorStop(.53, color + '89');
      gradient.addColorStop(1, color + '00');
      ctx.fillStyle = gradient;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    texture.needsUpdate = true;
    select(selected);
  }
  function select(id) {
    selected = id;
    for (const [key, index] of tabletops) {
      meshes.soft.setColorAt(index, new THREE.Color(key === id ? accent : colors[key] || '#deb083'));
    }
    meshes.soft.instanceColor.needsUpdate = true;
  }
  const setting = surroundings(zone, twilight);
  room.add(setting.group);
  // Wood grain is a single shared texture, visible at eye level only.
  const grain = document.createElement('canvas');
  grain.width = 768; grain.height = 384;
  const brush = grain.getContext('2d');
  brush.fillStyle = '#deb083';
  brush.fillRect(0,0,768,384);
  for (let j=0;j<4;j++){
    const y=j*96;
    brush.fillStyle = j%2 ? '#974f2810' : '#fff7d309';
    brush.fillRect(0,y,768,96);
    brush.fillStyle = '#804c322b';
    brush.fillRect(0,y,768,1.4);
    for(let i=0;i<62;i++){
      const x=random()*1000-350, b=y+5+random()*86;
      brush.strokeStyle = i%2 ? '#975e321e' : '#ffedc830';
      brush.lineWidth = .35+random()*1.25;
      brush.beginPath();
      brush.moveTo(x,b);
      brush.bezierCurveTo(x+180,b+random()*12-6,x+220,b-6,x+240+random()*300,b);
      brush.stroke();
    }
  }
  const oakMap = new THREE.CanvasTexture(grain);
  oakMap.colorSpace = THREE.SRGBColorSpace;
  const finish = new THREE.MeshStandardMaterial({ map:oakMap, roughness:.69 });
  const top = new THREE.PlaneGeometry(1,1);
  const surfaces = new THREE.InstancedMesh(top,finish,plan.tables.length);
  const face = new THREE.Object3D();
  face.rotation.x = -Math.PI/2;
  plan.tables.forEach((tb,i)=>{
    face.position.set(tb.x+14+tb.w/2,(tb.bar?44:34)+.04,tb.y+14+tb.h/2);
    face.scale.set(tb.w*.91*.958,tb.h*.8*.958,1);
    face.updateMatrix();
    surfaces.setMatrixAt(i,face.matrix);
  });
  surfaces.receiveShadow = true;
  room.add(surfaces);
  surfaces.visible = false;
  function seated(active) {
    surfaces.visible = active;
    setting.interior.visible = active;
    setting.ground.visible = !active;
    overlay.visible = !active && Object.keys(colors).length > 0;
    if (active) {
      // Remove selection ink and heat colors for the eye-level preview.
      for (const index of tabletops.values()) meshes.soft.setColorAt(index, new THREE.Color('#deb083'));
      meshes.soft.instanceColor.needsUpdate = true;
    } else select(selected);
  }
  function dispose() {
    setting.dispose();
    surfaces.dispose(); top.dispose(); finish.dispose(); oakMap.dispose();
    texture.dispose();
    overlay.geometry.dispose();
    overlay.material.dispose();
    Object.values(meshes).forEach(mesh => mesh.dispose());
    Object.values(geometries).forEach(g => g.dispose());
    material.dispose();
  }
  return { room, select, paint, seated, dispose };
}
