// /volunteer.html: the 3D map of cause islands. An enhancement: app.js works without it and loads this file only
// when WebGL is available. Look and motion follow docs/volunteer-islands-prototype.html.
//   kit.js    materials, primitive shapes, and the pieces islands are built from
//   props.js  what stands on each island
//   scene.js  (this file) the world, the camera, pointer input and the frame loop
// `VI` is the small interface app.js hands over: islands, state, select(), eventsFor(), countText(), onUpdate(),
// mode3d() and labelFor (set here).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createKit } from './kit.js';
import { createProps } from './props.js';

const $ = (id) => document.getElementById(id);
const stage = $('vi'), sceneEl = $('vi-scene'), canvas = $('vi-canvas'), labelsEl = $('vi-labels');
const backBtn = $('vi-back'), hint = $('vi-hint'), topEl = $('vi-top'), panelEl = $('vi-panel');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const desktop = matchMedia('(min-width: 920px)'); // same breakpoint as islands.css: panel on the right, else a bottom sheet

const MAX_FLAGS = 8;       // flags per island; one flag is one nearby event
const FLY_MS = 850;        // camera move between views
const CLICK_SLOP = 7;      // px the pointer may travel and still count as a click, not a drag
const STAR_PAD = 34;       // px kept clear around the title block
const PANEL_GAP = 32;      // px of margin around the desktop panel (2 x 16)
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

export function start(VI) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { VI.mode3d(false); return; }
  VI.mode3d(true);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const kit = createKit();
  const props = createProps(kit);
  const { R, S, G, WATER, C, mat, cyl, saguaro, mesa, walkers, hoppers } = kit;

  // ---------- World: light, sea, islands, islets, stars ----------
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcdeee6, 150, 340);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 400);
  scene.add(new THREE.HemisphereLight(0xfff8ec, 0xf0d9b8, 1.35));
  const sun = new THREE.DirectionalLight(0xffe8c8, 1.45);
  sun.position.set(-18, 26, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 100 });
  sun.shadow.bias = -0.0006;
  sun.shadow.radius = 4;
  scene.add(sun);

  const flat = (mesh, y) => { mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; scene.add(mesh); return mesh; };
  flat(new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: 0x9fdcd6 })), WATER);
  // An invisible plane just above the sea that only shows the islands' shadows.
  flat(new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: 0.16, color: 0x1d6f73 })), WATER + 0.01).receiveShadow = true;

  // One island per entry in data/islands.json: colors, prop set and grid cell all come from there.
  let hover = null;   // id of the island under the pointer
  let current = null; // id of the selected island
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xe9f7f1, transparent: true, opacity: 0.55 });
  const islands = VI.islands.map((cause) => {
    const [col, row] = cause.cell; // staggered hex grid
    const g = new THREE.Group();
    g.position.set(S * Math.sqrt(3) * (col + row / 2 - 1 / 3), 0, S * 1.5 * (row - 1));
    cyl(g, R, R * 0.8, 1.7, 6, C.sand, 0, -0.85, 0);                                                           // the block of land
    cyl(g, R * 0.94, R * 0.94, G, 6, new THREE.Color(cause.ground).getHex(), 0, G / 2, 0).castShadow = false;  // its surface
    cyl(g, R * 0.97, R * 0.97, 0.05, 6, new THREE.Color(cause.color).getHex(), 0, 0.02, 0).castShadow = false; // the colored rim
    const foam = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.07, R * 1.07, 0.04, 6), foamMat);
    foam.position.y = WATER + 0.03;
    g.add(foam);
    (props[cause.props] || props.generic)(g);
    const flags = new THREE.Group();
    g.add(flags);
    g.traverse((o) => { o.userData.cause = cause.id; }); // lets a click on any part find its island
    scene.add(g);

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'vi-lbl';
    el.addEventListener('click', () => VI.select(cause.id, { focus: true }));
    el.addEventListener('pointerenter', () => { hover = cause.id; });
    el.addEventListener('pointerleave', () => { hover = null; });
    labelsEl.appendChild(el);
    return { cause, g, flags, el, foam, home: g.position.clone(), lift: 0, scale: 1 };
  });
  const islandGroups = islands.map((it) => it.g);
  const islandById = (id) => islands.find((it) => it.cause.id === id);

  // A few bare islets around the edge: [x, z, radius]. The bigger ones carry a cactus.
  for (const [x, z, r] of [[-27, -13, 1.4], [26, 13, 1.1], [-24, 15, 0.9], [28, -13, 1.6], [3, -21, 1]]) {
    const g = new THREE.Group();
    cyl(g, r, r * 0.75, 0.9, 6, C.sand, 0, WATER + 0.3, 0);
    if (r > 1) {
      const top = new THREE.Group();
      top.position.y = WATER + 0.55;
      g.add(top);
      saguaro(top, 0, 0, 0.8);
    } else mesa(g, 0, 0, 0.01);
    g.position.set(x, 0, z);
    scene.add(g);
  }

  // Gold stars floating around the edge: [x, y, z, size].
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.46 : 1, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1 });
  starGeo.center();
  const gold = new THREE.MeshLambertMaterial({ color: 0xf4c95a, emissive: 0xa86a10, emissiveIntensity: 0.35, flatShading: true });
  const pale = new THREE.MeshLambertMaterial({ color: 0xfbe3a0, emissive: 0xb07a20, emissiveIntensity: 0.3, flatShading: true });
  const stars = [[-23, 3, -4, 1.2], [-20, 4, -15, 0.9], [-9, 4, -18, 0.8], [9, 3.5, -17, 1], [21, 4, -14, 0.8], [21.5, 3, -3, 1.1],
    [21.5, 2.5, 5, 0.8], [-22, 2.5, 6, 0.8], [-19, 1.8, 11.5, 0.6], [21, 1.8, 11.5, 0.6], [0, 5, -21, 0.6], [-27, 3, -10, 0.6]].map(([x, y, z, size], i) => {
    const m = new THREE.Mesh(starGeo, i % 3 === 2 ? pale : gold);
    m.position.set(x, y, z);
    m.scale.setScalar(size);
    m.rotation.set(-0.8, 0, 0.15 * ((i % 3) - 1));
    scene.add(m);
    return { m, y, phase: i * 1.3, speed: 0.25 + (i % 4) * 0.06 };
  });

  // ---------- Flags and labels: redrawn whenever app.js has new numbers ----------
  const poleGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.9, 5), flagGeo = new THREE.BoxGeometry(0.34, 0.22, 0.02);
  function drawFlagsAndLabels() {
    for (const it of islands) {
      const id = it.cause.id;
      it.flags.clear();
      const n = Math.min(MAX_FLAGS, VI.eventsFor(id).near.length);
      for (let i = 0; i < n; i++) {
        const a = (i / MAX_FLAGS) * Math.PI * 2 + 0.4, x = Math.sin(a) * 3.05, z = Math.cos(a) * 3.05; // around the rim
        const pole = new THREE.Mesh(poleGeo, mat(C.wood));
        pole.position.set(x, G + 0.45, z);
        const flag = new THREE.Mesh(flagGeo, mat(i % 2 ? C.roof : C.gold));
        flag.position.set(x + 0.19, G + 0.78, z);
        for (const m of [pole, flag]) { m.castShadow = true; m.userData.cause = id; }
        it.flags.add(pole, flag);
      }
      // The label is the cause name; a count follows only once a location is set.
      const count = VI.countText(id);
      it.el.textContent = it.cause.name;
      if (count) { const small = document.createElement('small'); small.textContent = count; it.el.append(small); }
    }
  }

  // ---------- Camera ----------
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enablePan: false, enableZoom: false, enableDamping: true, dampingFactor: 0.08, rotateSpeed: 0.5,
    minPolarAngle: 0.45, maxPolarAngle: 1.2, minDistance: 8, maxDistance: 500 });
  // Directions the camera looks from: all islands on a wide screen, all islands on a tall one, one island close up.
  const wideDir = new THREE.Vector3(0, 0.74, 0.67).normalize();
  const tallDir = new THREE.Vector3(0.67, 0.74, 0).normalize();
  const closeDir = new THREE.Vector3(0, 0.6, 0.8).normalize();

  // Layout numbers the frame loop needs. Read when the layout can change (resize, panel open or close), not every frame.
  let W = 0, H = 0, topBox = null; // scene size, and the title block's rectangle inside it (null when hidden)
  function measure() {
    const sr = sceneEl.getBoundingClientRect(), tr = topEl.getBoundingClientRect();
    W = sceneEl.clientWidth;
    H = sceneEl.clientHeight;
    topBox = tr.height ? { left: tr.left - sr.left, right: tr.right - sr.left, top: tr.top - sr.top, bottom: tr.bottom - sr.top } : null;
  }
  // The part of the scene not covered by the title block or the panel. The camera frames the islands inside it.
  function freeArea(id) {
    const wide = desktop.matches;
    const top = topBox && (wide || !id) ? Math.min(topBox.bottom, H * 0.5) : 0;
    const right = id && wide ? panelEl.offsetWidth + PANEL_GAP : 0;
    const bottom = id && !wide ? Math.min(panelEl.offsetHeight || H * 0.5, H * 0.56) : (wide ? 44 : 112); // the sheet, or the hint and button row
    return { top, right, bottom, width: Math.max(120, W - right), height: Math.max(120, H - top - bottom) };
  }
  // The picture is shifted (not the camera) so its center sits in the middle of the free area.
  const shift = { x: 0, y: 0, toX: 0, toY: 0 };
  // Where the camera stands (position) and looks (target) for a view: one island, or all of them when id is null.
  function viewFor(id) {
    const free = freeArea(id);
    const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitWidth = (halfFov * free.width) / H; // how much fits across the free area, per unit of distance
    const fitHeight = H / free.height;           // how much farther back to stand so it fits the free height
    shift.toX = free.right / 2;
    shift.toY = (free.bottom - free.top) / 2;
    const from = (target, dir, distance) => ({ target, position: target.clone().addScaledVector(dir, distance) });
    if (id) {
      const target = islandById(id).home.clone();
      target.y = 0.5;
      return from(target, closeDir, Math.max(15.5 * fitHeight, (R * 1.3) / fitWidth));
    }
    if (free.width / free.height < 1) return from(new THREE.Vector3(0, 0, 0), tallDir, Math.max(54 * fitHeight, 13 / fitWidth));
    return from(new THREE.Vector3(0, 0, 0.8), wideDir, Math.max(40 * fitHeight, 21 / fitWidth));
  }
  let flight = null; // the camera move in progress
  function flyTo(id, instant) {
    const v = viewFor(id);
    if (instant || reduce) { // reduced motion: the camera cuts
      shift.x = shift.toX;
      shift.y = shift.toY;
      camera.position.copy(v.position);
      controls.target.copy(v.target);
      controls.update();
      flight = null;
      controls.enabled = true;
      return;
    }
    flight = { start: performance.now(), fromPos: camera.position.clone(), fromTarget: controls.target.clone(), toPos: v.position, toTarget: v.target };
    controls.enabled = false; // no dragging mid-flight
  }

  // ---------- Updates from app.js ----------
  function sync(state) {
    drawFlagsAndLabels();
    measure();
    if (state.cause !== current) { current = state.cause; flyTo(current, false); }
    backBtn.hidden = !current;
    hint.hidden = !!current;
    for (const it of islands) it.el.classList.toggle('dim', !!current);
  }
  VI.onUpdate(sync);
  // app.js returns keyboard focus to an island's button when its panel closes. Labels are hidden while a panel is
  // open, so the button is shown first.
  VI.labelFor = (id) => { const { el } = islandById(id); el.style.visibility = 'visible'; return el; };

  // ---------- Pointer: hover lifts an island, a click selects it, a drag turns the view ----------
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  let pressedAt = null;
  function islandAt(ev) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects(islandGroups, true)[0]?.object.userData.cause ?? null;
  }
  canvas.addEventListener('pointermove', (ev) => {
    if (ev.pointerType !== 'mouse') return;
    hover = pressedAt ? null : islandAt(ev);
    canvas.style.cursor = hover ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointerleave', () => { hover = null; });
  canvas.addEventListener('pointerdown', (ev) => { pressedAt = [ev.clientX, ev.clientY]; });
  canvas.addEventListener('pointerup', (ev) => {
    if (!pressedAt) return;
    const moved = Math.hypot(ev.clientX - pressedAt[0], ev.clientY - pressedAt[1]);
    pressedAt = null;
    if (moved >= CLICK_SLOP) return;
    const id = islandAt(ev);
    if (id && id !== current) VI.select(id, { focus: true });
  });
  // If the graphics context is lost, the page goes back to the plain cause buttons.
  let running = true;
  canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); running = false; VI.mode3d(false); });

  // ---------- Size ----------
  function resize() {
    measure();
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    flyTo(current, true);
  }
  new ResizeObserver(resize).observe(sceneEl);

  // ---------- Frame loop ----------
  const v3 = new THREE.Vector3();
  // Where a point in the world lands on the scene, in px. `.z < 1` means it is in front of the camera.
  const toScreen = (x, y, z) => { v3.set(x, y, z).project(camera); return { x: (v3.x * 0.5 + 0.5) * W, y: (-v3.y * 0.5 + 0.5) * H, z: v3.z }; };
  // Moves a value toward its goal a little each frame; under reduced motion it arrives at once.
  const toward = (rate, dt) => (reduce ? 1 : Math.min(1, dt * rate));
  let last = performance.now();

  function moveCamera(now, dt) {
    if (flight) {
      const k = Math.min(1, (now - flight.start) / FLY_MS), e = easeInOut(k);
      camera.position.lerpVectors(flight.fromPos, flight.toPos, e);
      controls.target.lerpVectors(flight.fromTarget, flight.toTarget, e);
      camera.lookAt(controls.target);
      if (k >= 1) { flight = null; controls.enabled = true; controls.update(); }
    } else controls.update();
    const k = toward(6, dt);
    shift.x += (shift.toX - shift.x) * k;
    shift.y += (shift.toY - shift.y) * k;
    camera.setViewOffset(W, H, shift.x, shift.y, W, H);
  }
  function animate(t) { // t in seconds; skipped entirely under reduced motion
    for (const s of stars) {
      s.m.position.y = s.y + Math.sin(t * s.speed * 2 + s.phase) * 0.35;
      s.m.rotation.y = Math.sin(t * s.speed + s.phase) * 0.7;
    }
    for (const o of walkers) { // pace along heading o.h, with a small bob and sway
      const step = Math.sin(t * o.sp + o.ph) * o.amp;
      o.g.position.x = o.x + Math.cos(o.h) * step;
      o.g.position.z = o.z + Math.sin(o.h) * step;
      o.g.position.y = G + (o.amp ? Math.abs(Math.sin(t * o.sp * 5 + o.ph)) * 0.05 : 0);
      o.g.rotation.z = Math.sin(t * o.sp * 5 + o.ph) * 0.05;
    }
    for (const o of hoppers) { // a hop now and then, and a slow look around
      o.g.position.y = G + Math.max(0, Math.sin(t * 1.3 + o.ph) - 0.6) * 0.3;
      o.g.rotation.y = o.ry + Math.sin(t * 0.6 + o.ph) * 0.35;
    }
  }
  // Stars stay out of the title area: one that drifts behind the heading or the controls is hidden.
  function hideStarsBehindTitle() {
    const b = topBox;
    for (const s of stars) {
      const p = toScreen(s.m.position.x, s.m.position.y, s.m.position.z);
      s.m.visible = !(b && p.x > b.left - STAR_PAD && p.x < b.right + STAR_PAD && p.y > b.top - STAR_PAD && p.y < b.bottom + STAR_PAD);
    }
  }
  // The selected island rises and grows a little; the hovered one rises. Each label follows its island.
  function placeIslands(dt) {
    const k = toward(9, dt);
    for (const it of islands) {
      const selected = it.cause.id === current, hot = it.cause.id === hover && !selected;
      it.lift += ((selected ? 0.35 : hot ? 0.28 : 0) - it.lift) * k;
      it.scale += ((selected ? 1.06 : 1) - it.scale) * k;
      it.g.position.y = it.lift;
      it.g.scale.setScalar(it.scale);
      it.foam.position.y = WATER + 0.03 - it.lift; // the foam stays on the water
      it.el.classList.toggle('hot', hot);
      const p = toScreen(it.home.x, selected ? 3.6 : 2.9, it.home.z - (selected ? 1.5 : 0));
      it.el.style.transform = `translate(-50%,-50%) translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
      it.el.style.visibility = p.z < 1 && !current ? 'visible' : 'hidden';
    }
  }
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (document.hidden) return; // paused while the tab is in the background
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    moveCamera(now, dt);
    if (!reduce) animate(now / 1000);
    hideStarsBehindTitle();
    placeIslands(dt);
    renderer.render(scene, camera);
  }

  resize();
  sync(VI.state);
  requestAnimationFrame(frame);
}
