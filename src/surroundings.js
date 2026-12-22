import * as THREE from 'three';

// The cutaway needs open sight lines from above. At eye level the same room
// continues beyond its edges, with the far walls and roof back in place.
export function surroundings(zone, dusk) {
  const outside = zone === 'Patio' || zone === 'Garden pond';
  const bar = zone === 'Bar';
  const group = new THREE.Group(), interior = new THREE.Group();
  group.add(interior);
  interior.visible = false;
  const tint = (a,b) => new THREE.Color(a).lerp(new THREE.Color(b), dusk);
  const shapes = {
    box: new THREE.BoxGeometry(), leaf: new THREE.DodecahedronGeometry(.5),
    pole: new THREE.CylinderGeometry(.5,.5,1,12),
    shade: new THREE.CylinderGeometry(.28,.5,1,24,1,true),
    bulb: new THREE.SphereGeometry(.5,12,8),
  };
  const matte = new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
  const luminous = new THREE.MeshBasicMaterial();
  const batches = {};
  const transform = new THREE.Object3D();
  function add(type,x,y,z,w,h,d,color,roll=0) {
    transform.position.set(x,y,z);
    transform.rotation.set(0,0,roll);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    (batches[type] ||= []).push([transform.matrix.clone(), new THREE.Color(color)]);
  }
  const box = (...args) => add('box',...args);
  const wood = '#754734', honey = '#ba8052', sage = '#65856d';
  const light = tint('#fff5cd','#ffcf82');
  let seed = 773;
  const rand = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
  // A soft, inlaid surround catches the shadows outside the edges of the plan.
  const surface = document.createElement('canvas');
  surface.width = surface.height = 1024;
  const ctx = surface.getContext('2d');
  ctx.translate(316,282);
  ctx.fillStyle = outside ? '#d5dfc8' : '#e2d4c6';
  ctx.fillRect(-316,-282,1024,1024);
  for (let i=-9;i<20;i++) for(let j=-7;j<18;j++) {
    const x=i*48+(j%2)*24, y=j*48;
    if (outside && (x < -70 || x > 416 || y < -70 || y > 488)) continue;
    ctx.fillStyle = (i+j)%2 ? '#f5ebd9' : '#f0e2cf';
    ctx.fillRect(x,y,47,47);
  }
  if (outside) {
    for(let j=0;j<60;j++) {
      const side = j%2 ? -1 : 1, x=196+side*(249+rand()*70), y=rand()*700-120;
      for(let i=0;i<9;i++){
        ctx.fillStyle = ['#91ab87','#799d84','#b6c78e'][i%3];
        ctx.beginPath();
        ctx.ellipse(x,y,12+rand()*24,10,rand()*Math.PI,0,Math.PI*2);
        ctx.fill();
      }
    }
  }
  ctx.shadowBlur=26;
  ctx.shadowColor='#60412866';
  ctx.shadowOffsetY=10;
  ctx.fillStyle='#ceb695';
  ctx.fillRect(-10,-10,412,480);
  const map = new THREE.CanvasTexture(surface);
  map.colorSpace = THREE.SRGBColorSpace;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1024,1024),
    new THREE.MeshLambertMaterial({map, color:tint('#ffffff','#e3d5f2')}));
  ground.rotation.x = -Math.PI/2;
  ground.position.set(196,-18,230);
  ground.receiveShadow = true;
  group.add(ground);

  if (outside) {
    box(196,-12,230,2100,14,2100,'#91a67c');
    // Residential facades beyond the garden fence, with sash windows and shutters.
    for(const end of [-1,1]) {
      const z = 230+end*540;
      for(let i=-3;i<=3;i++){
        const x = 196+i*174, h=148+rand()*60;
        box(x,h/2,z,166,h,112,['#edc19d','#d8af98','#b3cbb9','#ebdbb8'][i+3 & 3]);
        for(const y of [h,h-9]) box(x,y,z,174,5,124,'#ffefd1');
        for(const dx of [-52,0,52]) for(const y of [63,h-50]){
          box(x+dx,y,z-end*57,30,54,4,'#fdf3d2');
          box(x+dx,y,z-end*60,24,48,3,tint('#88acb1','#ffc782'));
          box(x+dx,y,z-end*62,26,2,2,'#faf0cf');
          for(const a of [-1,1]) box(x+dx+a*22,y,z-end*57,11,52,4,'#527164');
        }
      }
    }
    for (let i=0;i<32;i++) {
      const a=i*Math.PI/16, r=350+rand()*96;
      const x=196+r*Math.cos(a), z=230+r*Math.sin(a), h=90+rand()*105;
      add('pole',x,h/2,z,12,h,12,wood);
      for(let j=0;j<14;j++){
        const b=j*2.4, size=44+rand()*55;
        add('leaf',x+Math.sin(b)*54,h+rand()*55,z+Math.cos(b)*54,size, size*.9,size,
          ['#456953','#7b9855','#acc36f','#518368'][j%4],b);
      }
      add('leaf',x,20,z,142,92,114,sage,a);
    }
    // Festoons hung from the patio posts.
    for(const z of [144,306,461]){
      for(const x of [0,392]) box(x,65,z,5,130,5,wood);
      const height = i => 128 - 24*Math.sin(i*Math.PI/16);
      for(let i=0;i<16;i++){
        const y=height(i), delta=height(i+1)-y;
        box(i*24.5+12.25,y+delta/2,z,Math.hypot(24.5,delta)+.5,1,1,wood,Math.atan2(delta,24.5));
        add('pole',i*24.5,y-3,z,2,6,2,wood);
        add('bulb',i*24.5,y-8,z,7,8,7,light);
      }
    }
    for(let i=0;i<36;i++){
      const x=i*11.2;
      box(x,18,468,10,36,5,honey);
      add('leaf',x,17+rand()*10,495,46,52,44,i%2?sage:'#93ad64',i);
    }
  } else {
    // Walnut paneling, transoms, full-height glazed doors, brass pendants.
    const plaster=bar?'#8a6957':'#e3c5a6';
    box(196,151,230,414,6,485,'#f4dec4');
    box(196,128,0,402,40,10,plaster);
    box(196,73,465,412,148,10,plaster);
    for(const x of [-6,398]){
      const sign = x<0 ? 1 : -1;
      box(x,74,230,10,148,466,plaster);
      box(x+sign*6,21,230,5,42,466,wood);
      for(const z of [60,174,288,402]){
        box(x+sign*6,82,z,6,77,84,wood);
        for(const dz of [-19,19]) for(const dy of [-17,17]){
          box(x+sign*10,82+dy,z+dz,3,31,35,tint('#b9d8ce','#565471'));
        }
        box(x+sign*10,44,z,14,4,93,honey);
      }
    }
    for(const x of [60,196,332]) {
      box(x,53,457,90,106,6,wood);
      for(const sign of [-1,1]){
        box(x+sign*20,68,453,35,62,4,tint('#a8c6bf','#646584'));
        box(x+sign*20,68,450,35,3,3,honey);
        box(x+sign*6,41,447,2,14,3,'#e8ae5e');
      }
    }
    for (const z of [98,230,366]) {
      box(196,143,z,406,11,12,wood);
      for (const x of [68,196,324]) {
        add('pole',x,124,z,1.8,36,1.8,wood);
        add('shade',x,105,z,33,16,33,bar?'#aa663a':'#cc9859');
        add('bulb',x,98,z,17,14,17,light);
        add('pole',x,97,z,33,1.6,33,honey);
      }
    }
    if(bar) for(const x of [60,189,318]){
      for(const y of [48,76]) {
        box(x,y,18,96,4,18,wood);
        for(let i=-3;i<=3;i++){
          const bx=x+i*12;
          add('pole',bx,y+9,19,7,14,7,i%2?sage:'#945334');
          add('pole',bx,y+18,19,3,6,3,honey);
          add('pole',bx,y+8,19,7.2,5,7.2,'#f7d997');
        }
      }
    }
  }
  for(const [key,items] of Object.entries(batches)){
    const mesh = new THREE.InstancedMesh(shapes[key],key==='bulb'?luminous:matte,items.length);
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    interior.add(mesh);
  }
  return {group,ground,interior,dispose(){
    for(const mesh of interior.children) mesh.dispose();
    Object.values(shapes).forEach(geo=>geo.dispose());
    ground.geometry.dispose(); ground.material.dispose(); map.dispose();
    matte.dispose(); luminous.dispose();
  }};
}
