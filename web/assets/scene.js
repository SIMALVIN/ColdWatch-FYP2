// ColdWatch 3D cold box - studio product shot that reacts to the real box:
//   * the food on the shelves is the food on your item list
//   * cold mist pours out when the door opens, the glass frosts up when it's cold
//   * fan spins when the fan relay is on, camera shines a scan cone while the AI looks
//   * floating temperature hologram, red beacon + shake on alarm
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/RoomEnvironment.js";
import { OrbitControls } from "three/addons/OrbitControls.js";

const FROZEN = new Set(["ice_cream", "frozen_meat", "frozen_food"]);

export function createScene(canvas, { interactive = true, autoRotate = true, offsetX = 0 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(renderer), .04).texture;
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 100);
  cam.position.set(4.8, 2.5, 6.4);

  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(4, 7, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fd8ff, .45); rim.position.set(-5, 3, -4); scene.add(rim);
  scene.add(new THREE.AmbientLight(0x9fc6ff, .22));

  const rig = new THREE.Group(); scene.add(rig);
  const W = 1.7, H = 2.3, D = 1.5, t = .08;
  const add = (geo, mat, x, y, z, parent = rig) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // ---------------- body
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x252e3b, metalness: .9, roughness: .28, clearcoat: .8, clearcoatRoughness: .2 });
  add(new RoundedBoxGeometry(W, t, D, 4, .04), metal, 0, H / 2 - t / 2, 0);
  add(new RoundedBoxGeometry(W, t, D, 4, .04), metal, 0, -H / 2 + t / 2, 0);
  add(new RoundedBoxGeometry(t, H, D, 4, .04), metal, -W / 2 + t / 2, 0, 0);
  add(new RoundedBoxGeometry(t, H, D, 4, .04), metal, W / 2 - t / 2, 0, 0);
  add(new RoundedBoxGeometry(W, H, t, 4, .04), metal, 0, 0, -D / 2 + t / 2);
  const liner = new THREE.MeshStandardMaterial({ color: 0x8aa3bd, roughness: .7, emissive: 0x6fb8ff, emissiveIntensity: .05, side: THREE.BackSide });
  add(new THREE.BoxGeometry(W - 2 * t - .03, H - 2 * t - .03, D - t - .03), liner, 0, 0, t / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(.05, .05, .08, 16), metal, sx * (W / 2 - .15), -H / 2 - .04, sz * (D / 2 - .15));
  // accent light strip running round the front edge
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x7fd8ff });
  add(new THREE.BoxGeometry(W - .3, .02, .03), ledMat, 0, H / 2 - t - .02, D / 2 - .12);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.018, H - .2, .018), ledMat, sx * (W / 2 + .002), 0, D / 2 - .02);

  const inLight = new THREE.PointLight(0x9fe3ff, 4, 3, 1.5); inLight.position.set(0, H / 2 - .3, .2); rig.add(inLight);

  // glass shelves
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, roughness: .08, transparent: true, opacity: .35, clearcoat: 1, depthWrite: false });
  const SHELF_Y = [-.35, .35];
  for (const y of SHELF_Y) add(new THREE.BoxGeometry(W - 2 * t - .02, .025, D - t - .1), glass, 0, y, .02);

  // ---------------- fan unit (back wall, top)
  const fanG = new THREE.Group(); fanG.position.set(0, H / 2 - .42, -D / 2 + t + .03); rig.add(fanG);
  add(new THREE.TorusGeometry(.2, .025, 12, 48), metal, 0, 0, 0, fanG);
  const rotor = new THREE.Group(); fanG.add(rotor);
  const bladeMat = new THREE.MeshPhysicalMaterial({ color: 0xbfd2e6, metalness: .6, roughness: .3 });
  for (let i = 0; i < 5; i++) { const b = add(new THREE.BoxGeometry(.16, .055, .012), bladeMat, 0, 0, 0, rotor); b.geometry.translate(.09, 0, 0); b.rotation.set(.35, 0, i / 5 * Math.PI * 2); }
  add(new THREE.CylinderGeometry(.04, .04, .04, 20), metal, 0, 0, .01, fanG).rotation.x = Math.PI / 2;

  // ---------------- camera module on the ceiling + scan cone
  const camMod = add(new RoundedBoxGeometry(.24, .07, .14, 3, .02), metal, 0, H / 2 - t - .05, D / 2 - .3);
  const lens = add(new THREE.CylinderGeometry(.03, .03, .02, 24), new THREE.MeshPhysicalMaterial({ color: 0x0a1020, metalness: .2, roughness: .05, clearcoat: 1 }), 0, -.045, 0, camMod);
  const lensDot = add(new THREE.SphereGeometry(.012, 12, 12), new THREE.MeshBasicMaterial({ color: 0x7fd8ff }), 0, -.012, 0, lens);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(.75, H - .35, 40, 1, true), coneMat);
  cone.position.set(0, -(H - .35) / 2 - .04, -.2); camMod.add(cone);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(W - .25, D - .25), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  beam.rotation.x = -Math.PI / 2; rig.add(beam);

  // ---------------- food (built from the real item list)
  const items = new THREE.Group(); rig.add(items);
  const SLOTS = [];
  for (const y of [SHELF_Y[1] + .013, SHELF_Y[0] + .013, -H / 2 + t + .01]) for (const x of [-.46, 0, .46]) SLOTS.push([x, y, (x === 0 ? .15 : -.08)]);
  let itemKey = "", popping = [];
  function setItems(cats) {
    const list = (cats && cats.length ? cats : ["dairy", "fruit", "drinks", "ice_cream", "fresh_meat", "leafy_veg", "eggs"]).slice(0, SLOTS.length);
    const k = list.join(","); if (k === itemKey) return; itemKey = k;
    items.children.slice().forEach(o => { items.remove(o); o.traverse(m => { m.geometry?.dispose(); }); });
    popping = list.map((c, i) => { const o = buildFood(c); const [x, y, z] = SLOTS[i]; o.position.set(x, y, z); o.rotation.y = (i * 1.7) % 1.2 - .6;
      o.scale.setScalar(.001); items.add(o); return { o, delay: i * .07, t: 0 }; });
  }

  // ---------------- door (hinged right) with frost layer and status screen
  const hinge = new THREE.Group(); hinge.position.set(W / 2, 0, D / 2); rig.add(hinge);
  const doorGlass = new THREE.Mesh(new RoundedBoxGeometry(W, H, .05, 4, .03),
    new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, roughness: .05, metalness: 0, transparent: true, opacity: .08, clearcoat: .4, depthWrite: false, envMapIntensity: .35 }));
  doorGlass.position.x = -W / 2; hinge.add(doorGlass);
  const frostMat = new THREE.MeshBasicMaterial({ map: frostTexture(), transparent: true, opacity: .2, depthWrite: false });
  const frostPane = add(new THREE.PlaneGeometry(W - .1, H - .1), frostMat, -W / 2, 0, .028, hinge);
  const frame = add(new RoundedBoxGeometry(W + .02, .1, .07, 3, .03), metal, -W / 2, H / 2 - .05, .01, hinge);
  add(new RoundedBoxGeometry(W + .02, .1, .07, 3, .03), metal, -W / 2, -H / 2 + .05, .01, hinge);
  add(new RoundedBoxGeometry(.05, .9, .07, 3, .02), new THREE.MeshPhysicalMaterial({ color: 0xdfe6ee, metalness: 1, roughness: .15 }), -W + .14, .1, .08, hinge);
  const sc = document.createElement("canvas"); sc.width = 256; sc.height = 128;
  const sctx = sc.getContext("2d"), stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.PlaneGeometry(.56, .28), new THREE.MeshBasicMaterial({ map: stex, transparent: true }), -W / 2, H / 2 - .38, .035, hinge);
  void frame;

  // alarm beacon on the roof
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x3a1418 });
  const beacon = add(new THREE.SphereGeometry(.07, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), beaconMat, W / 2 - .2, H / 2, D / 2 - .2);
  const beaconLight = new THREE.PointLight(0xff3344, 0, 3, 2); beacon.add(beaconLight);

  // ---------------- floor: contact shadow, glossy grid disc, glow ring
  const shadow = add(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: radial(["rgba(0,0,0,.6)", "rgba(0,0,0,0)"]), transparent: true, depthWrite: false }), 0, -H / 2 - .079, 0);
  shadow.rotation.x = -Math.PI / 2;
  const gridMat = new THREE.MeshBasicMaterial({ map: gridTexture(), color: 0x7fd8ff, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false });
  const grid = add(new THREE.PlaneGeometry(4.4, 4.4), gridMat, 0, -H / 2 - .085, 0); grid.rotation.x = -Math.PI / 2;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: .14, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = add(new THREE.RingGeometry(1.45, 1.5, 96), ringMat, 0, -H / 2 - .075, 0); ring.rotation.x = -Math.PI / 2;
  const ring2 = add(new THREE.RingGeometry(1.62, 1.635, 96, 1, 0, Math.PI * 1.3), ringMat, 0, -H / 2 - .074, 0); ring2.rotation.x = -Math.PI / 2;

  // fake bloom: big soft glow behind the box
  const glowMat = new THREE.SpriteMaterial({ map: radial(["rgba(255,255,255,1)", "rgba(255,255,255,0)"]), color: 0x7fd8ff, transparent: true, opacity: .08, blending: THREE.AdditiveBlending, depthWrite: false });
  // drawn in its own pass before the box, so it can never cover the inside of the box
  const bgScene = new THREE.Scene();
  const glow = new THREE.Sprite(glowMat); glow.scale.set(5.2, 5.2, 1); glow.position.set(0, .1, 0); bgScene.add(glow);
  renderer.autoClear = false;

  // floating temperature hologram above the box
  const hc = document.createElement("canvas"); hc.width = 512; hc.height = 192;
  const hctx = hc.getContext("2d"), htex = new THREE.CanvasTexture(hc); htex.colorSpace = THREE.SRGBColorSpace;
  const holo = new THREE.Sprite(new THREE.SpriteMaterial({ map: htex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  holo.scale.set(1.5, .5625, 1); holo.position.set(0, H / 2 + .55, 0); rig.add(holo);

  // ---------------- particles: frost inside, snow outside, mist when the door opens
  const soft = radial(["rgba(255,255,255,1)", "rgba(255,255,255,0)"]);
  const N = 140, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * (W - .3); pos[i * 3 + 1] = (Math.random() - .5) * (H - .3); pos[i * 3 + 2] = (Math.random() - .5) * (D - .3); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  rig.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffffff, size: .02, map: soft, transparent: true, opacity: .8, depthWrite: false })));

  const SN = 90, spos = new Float32Array(SN * 3), sspd = new Float32Array(SN);
  for (let i = 0; i < SN; i++) { const a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * 1.4; spos[i * 3] = Math.cos(a) * r; spos[i * 3 + 1] = (Math.random() - .5) * 3.2; spos[i * 3 + 2] = Math.sin(a) * r; sspd[i] = .002 + Math.random() * .004; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(spos, 3));
  const snowMat = new THREE.PointsMaterial({ color: 0xcfeeff, size: .045, map: soft, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending });
  rig.add(new THREE.Points(sg, snowMat));

  const MN = 70, mpos = new Float32Array(MN * 3), mvel = new Float32Array(MN * 3), mlife = new Float32Array(MN);
  const resetMist = i => { mpos[i * 3] = (Math.random() - .5) * (W - .3); mpos[i * 3 + 1] = -H / 2 + .25 + Math.random() * .9; mpos[i * 3 + 2] = D / 2 - .05;
    mvel[i * 3] = (Math.random() - .5) * .004; mvel[i * 3 + 1] = -.002 - Math.random() * .004; mvel[i * 3 + 2] = .004 + Math.random() * .008; mlife[i] = Math.random(); };
  for (let i = 0; i < MN; i++) resetMist(i);
  const mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.BufferAttribute(mpos, 3));
  const mistMat = new THREE.PointsMaterial({ color: 0xe8f7ff, size: .55, map: soft, transparent: true, opacity: 0, depthWrite: false });
  rig.add(new THREE.Points(mg, mistMat));

  let controls = null;
  if (interactive) {
    controls = new OrbitControls(cam, canvas);
    controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true;
    controls.minPolarAngle = .85; controls.maxPolarAngle = 1.55; controls.autoRotate = autoRotate; controls.autoRotateSpeed = .6;
    controls.target.set(offsetX, .05, 0);
  }

  const S = { temp: null, door: false, alarm: false, fan: false, scanning: false, label: "", color: 0x7fd8ff, items: null };
  const hex = c => "#" + c.toString(16).padStart(6, "0");
  function drawScreen() {
    sctx.clearRect(0, 0, 256, 128);
    sctx.fillStyle = "rgba(6,12,22,.85)"; roundRect(sctx, 0, 0, 256, 128, 22); sctx.fill();
    sctx.fillStyle = hex(S.color); sctx.font = "600 64px Manrope, system-ui, sans-serif"; sctx.textAlign = "center";
    sctx.fillText(S.temp === null ? "--" : S.temp.toFixed(1) + "°", 128, 78);
    sctx.font = "600 20px Manrope, system-ui, sans-serif"; sctx.fillStyle = "#cfe3f7"; sctx.fillText(S.label, 128, 110);
    stex.needsUpdate = true;
    // hologram
    hctx.clearRect(0, 0, 512, 192);
    const c = hex(S.color);
    hctx.shadowColor = c; hctx.shadowBlur = 24; hctx.fillStyle = c; hctx.textAlign = "center";
    hctx.font = "600 104px Manrope, system-ui, sans-serif"; hctx.fillText(S.temp === null ? "--.-°" : S.temp.toFixed(1) + "°C", 256, 112);
    hctx.shadowBlur = 0; hctx.font = "700 30px Manrope, system-ui, sans-serif"; hctx.fillStyle = "rgba(220,240,255,.85)";
    hctx.fillText((S.alarm ? "⚠ " : S.door ? "◐ " : "● ") + (S.label || "").toUpperCase(), 256, 166);
    hctx.strokeStyle = c; hctx.globalAlpha = .5; hctx.lineWidth = 2; hctx.beginPath(); hctx.moveTo(96, 132); hctx.lineTo(416, 132); hctx.stroke(); hctx.globalAlpha = 1;
    htex.needsUpdate = true;
  }
  drawScreen(); setItems(null);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); cam.aspect = w / h;
    cam.fov = w / h < .9 ? 42 : 31; cam.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  const clock = new THREE.Clock(); let doorA = 0, fanSpd = 0, scanA = 0, running = true;
  const col = new THREE.Color(), tgt = new THREE.Color();
  renderer.setAnimationLoop(() => {
    if (!running || document.hidden || !canvas.isConnected) return;
    const dt = Math.min(clock.getDelta(), .05), tm = clock.elapsedTime;
    doorA += ((S.door ? 1.15 : 0) - doorA) * .06; hinge.rotation.y = doorA;
    tgt.setHex(S.color); col.lerp(tgt, .08);
    ledMat.color.copy(col); inLight.color.copy(col); ringMat.color.copy(col); gridMat.color.copy(col); glowMat.color.copy(col); rim.color.copy(col);
    inLight.intensity = S.alarm ? 2.5 + Math.sin(tm * 8) * 2 : 2.6 + doorA;
    ringMat.opacity = S.alarm ? .2 + Math.abs(Math.sin(tm * 2)) * .2 : .12;
    glowMat.opacity = S.alarm ? .14 + Math.abs(Math.sin(tm * 2)) * .1 : .07;
    ring2.rotation.z = tm * .3;
    // frost: thicker the colder it is, melts when the door is open
    const tc = S.temp === null ? 4 : S.temp;
    frostMat.opacity += (Math.max(.15, Math.min(.95, (8 - tc) / 26)) * (1 - doorA * .6) - frostMat.opacity) * .03;
    snowMat.opacity = Math.max(.08, Math.min(.35, (10 - tc) / 25));
    // fan
    fanSpd += ((S.fan ? .45 : 0) - fanSpd) * .03; rotor.rotation.z -= fanSpd;
    // scanning
    scanA += ((S.scanning ? 1 : 0) - scanA) * .1;
    coneMat.opacity = scanA * (.14 + Math.sin(tm * 10) * .04); lensDot.material.color.setHex(S.scanning ? (Math.sin(tm * 12) > 0 ? 0xff5d6c : 0xffffff) : 0x7fd8ff);
    beam.material.opacity = scanA * .55; beam.position.y = (H / 2 - .2) - ((tm * .8) % 1) * (H - .4);
    // alarm beacon + shake
    beaconMat.color.setHex(S.alarm && Math.sin(tm * 10) > 0 ? 0xff3344 : 0x3a1418); beaconLight.intensity = S.alarm ? (Math.sin(tm * 10) > 0 ? 6 : 0) : 0;
    rig.position.x = S.alarm ? Math.sin(tm * 40) * .006 : 0;
    // items pop in
    for (const p of popping) { p.t += dt; const k = Math.max(0, Math.min(1, (p.t - p.delay) / .45)); p.o.scale.setScalar(k <= 0 ? .001 : 1.3 * (1 + Math.sin(k * Math.PI) * .25 * (1 - k))); }
    // particles
    const p = pg.attributes.position.array;
    for (let i = 0; i < N; i++) { p[i * 3 + 1] -= .0015 + (i % 5) * .0004; if (p[i * 3 + 1] < -H / 2 + .2) p[i * 3 + 1] = H / 2 - .2; }
    pg.attributes.position.needsUpdate = true;
    for (let i = 0; i < SN; i++) { spos[i * 3 + 1] -= sspd[i]; spos[i * 3] += Math.sin(tm + i) * .0008; if (spos[i * 3 + 1] < -H / 2) spos[i * 3 + 1] = 1.7; }
    sg.attributes.position.needsUpdate = true;
    for (let i = 0; i < MN; i++) { mlife[i] += dt * .55; mpos[i * 3] += mvel[i * 3]; mpos[i * 3 + 1] = Math.max(-H / 2 - .02, mpos[i * 3 + 1] + mvel[i * 3 + 1]); mpos[i * 3 + 2] += mvel[i * 3 + 2];
      if (mlife[i] > 1) resetMist(i), mlife[i] = 0; }
    mg.attributes.position.needsUpdate = true; mistMat.opacity = doorA / 1.15 * Math.max(.12, Math.min(.4, (10 - tc) / 40));
    holo.position.y = H / 2 + .55 + Math.sin(tm * 1.2) * .04;
    if (!controls && autoRotate) rig.rotation.y = Math.sin(tm * .25) * .35 - .3;
    rig.position.y = Math.sin(tm * .9) * .02;
    controls?.update();
    renderer.clear(); renderer.render(bgScene, cam); renderer.clearDepth(); renderer.render(scene, cam);
  });

  return {
    set(o) {
      Object.assign(S, o);
      S.color = S.alarm ? 0xff5d6c : S.door ? 0xffb547 : (o.zoneColor ?? S.zoneColor ?? 0x7fd8ff);
      if (o.zoneColor !== undefined) S.zoneColor = o.zoneColor;
      if (o.items !== undefined) setItems(o.items);
      drawScreen();
    },
    pause(v) { running = !v; if (v) { renderer.setAnimationLoop(null); ro.disconnect(); controls?.dispose(); } },
  };
}

// ---------------- simple stylised food models
export function buildFood(cat) {
  const g = new THREE.Group(), frozen = FROZEN.has(cat);
  const M = (c, r = .45, extra = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: frozen ? .7 : r, clearcoat: frozen ? .1 : .35,
    emissive: frozen ? 0x9fdcff : 0x000000, emissiveIntensity: frozen ? .12 : 0, ...extra });
  const P = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  switch (cat) {
    case "ice_cream": P(new THREE.CylinderGeometry(.19, .16, .2, 40), M(0xfff1d6, .5), 0, .1); P(new THREE.CylinderGeometry(.195, .195, .03, 40), M(0xff7aa8, .35), 0, .215); break;
    case "frozen_meat": case "fresh_meat": P(new RoundedBoxGeometry(.4, .07, .3, 3, .03), M(0xf2f4f7, .3), 0, .035); P(new RoundedBoxGeometry(.32, .07, .22, 3, .04), M(0xc23a3f, .55), 0, .09); break;
    case "frozen_food": { const b = P(new RoundedBoxGeometry(.34, .4, .1, 4, .05), M(0x3b7bff, .5), 0, .2); b.rotation.x = -.12; P(new THREE.PlaneGeometry(.2, .14), new THREE.MeshBasicMaterial({ color: 0xffd166 }), 0, .23, .055); break; }
    case "poultry": P(new THREE.SphereGeometry(.12, 24, 16), M(0xe6a960, .45), -.04, .1); P(new THREE.CylinderGeometry(.025, .03, .16, 12), M(0xf6efe4), .1, .08).rotation.z = 1.1; break;
    case "seafood": { const f = P(new THREE.SphereGeometry(.12, 24, 16), M(0x9fb8cc, .25, { metalness: .5 }), 0, .08); f.scale.set(1.7, .6, .6); const tl = P(new THREE.ConeGeometry(.07, .12, 16), M(0x87a3ba, .3), -.25, .08); tl.rotation.z = Math.PI / 2; break; }
    case "dairy": P(new RoundedBoxGeometry(.2, .4, .2, 3, .02), M(0xf6f8fb), 0, .2); P(new THREE.CylinderGeometry(.045, .045, .05, 20), M(0x3aa7ff), 0, .425); P(new THREE.PlaneGeometry(.2, .12), new THREE.MeshBasicMaterial({ color: 0x3aa7ff }), 0, .2, .101); break;
    case "eggs": P(new RoundedBoxGeometry(.36, .06, .2, 2, .02), M(0xcdb79a, .9), 0, .03); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const e = P(new THREE.SphereGeometry(.045, 16, 12), M(0xf3e3c8, .5), -.11 + i * .11, .09, -.05 + j * .1); e.scale.y = 1.25; } break;
    case "leafy_veg": { const v = P(new THREE.IcosahedronGeometry(.17, 2), M(0x5fcf6a, .8), 0, .15); v.scale.y = .85; break; }
    case "vegetables": for (let i = 0; i < 3; i++) { const c = P(new THREE.ConeGeometry(.04, .3, 16), M(0xff8a2a, .6), -.08 + i * .08, .04, 0); c.rotation.z = Math.PI / 2; } break;
    case "fruit": P(new THREE.SphereGeometry(.11, 32, 24), M(0xe8334a, .3), -.07, .11); P(new THREE.SphereGeometry(.1, 32, 24), M(0x79c84e, .3), .12, .1, .04); break;
    case "tropical_fruit": for (let i = 0; i < 3; i++) { const b = P(new THREE.TorusGeometry(.16, .035, 10, 24, Math.PI * .7), M(0xffd84a, .5), 0, .05 + i * .015, -.03 + i * .03); b.rotation.set(Math.PI / 2, 0, .9); } break;
    case "cooked_food": P(new THREE.SphereGeometry(.17, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M(0xf0f2f5, .3, { side: THREE.DoubleSide }), 0, .17); P(new THREE.CylinderGeometry(.15, .15, .02, 32), M(0xd88a3a, .7), 0, .15); break;
    case "drinks": P(new THREE.CylinderGeometry(.075, .075, .4, 32), M(0x4ee6a8, .08, { transparent: true, opacity: .85 }), 0, .2); P(new THREE.CylinderGeometry(.03, .03, .05, 16), M(0xffffff), 0, .425); break;
    case "medicine": P(new RoundedBoxGeometry(.24, .12, .14, 2, .015), M(0xffffff, .4), 0, .06); P(new THREE.BoxGeometry(.245, .03, .145), new THREE.MeshBasicMaterial({ color: 0xff4d5e }), 0, .06); break;
    case "chocolate": P(new RoundedBoxGeometry(.32, .04, .16, 2, .01), M(0x5a3420, .35), 0, .02); P(new RoundedBoxGeometry(.2, .041, .165, 2, .01), M(0xc9a227, .3, { metalness: .6 }), .06, .02); break;
    case "bread": { const b = P(new RoundedBoxGeometry(.34, .16, .18, 4, .07), M(0xd99a52, .8), 0, .08); b.scale.y = 1.1; break; }
    default: P(new RoundedBoxGeometry(.24, .22, .18, 3, .03), M(0x8a96a8, .6), 0, .11);
  }
  return g;
}

export function radial(stops) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  const gr = g.createRadialGradient(128, 128, 4, 128, 128, 128); gr.addColorStop(0, stops[0]); gr.addColorStop(1, stops[1]);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
}
function gridTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
  g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
  g.globalCompositeOperation = "destination-in";
  const gr = g.createRadialGradient(256, 256, 60, 256, 256, 256); gr.addColorStop(0, "rgba(0,0,0,.55)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  return new THREE.CanvasTexture(c);
}
export function frostTexture() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 340; const g = c.getContext("2d");
  for (let i = 0; i < 6000; i++) {            // frost creeps in from the edges; the middle stays clear so you can see the food
    const u = Math.random(), v = Math.random(), edge = Math.min(u, 1 - u, v * 1.33, (1 - v) * 1.33);
    if (Math.random() > Math.max(0, 1 - edge * 5.5) ** 2) continue;
    const x = u * 256, y = v * 340, r = Math.random() * 2.6 + .4;
    g.fillStyle = `rgba(235,248,255,${Math.random() * .45 + .12})`; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = .7;
  for (let i = 0; i < 90; i++) { let x = Math.random() * 256, y = Math.random() < .5 ? Math.random() * 40 : 300 + Math.random() * 40; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (Math.random() - .5) * 26; y += (Math.random() - .5) * 26; g.lineTo(x, y); } g.stroke(); }
  return new THREE.CanvasTexture(c);
}
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
