// ColdWatch landing: one cinematic scene told by scrolling.
// A small shop back room: the glass-door cold box with ColdWatch fitted, a counter with a phone on it.
// Scroll drives the camera through chapters (walk in → the door is left open → it warms → the phone rings →
// the camera scans the shelf → close-up of the parts). Drag turns the view, click the door opens it,
// hover a part to see what it is. Everything that moves is the thing the real box does.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/RoomEnvironment.js";
import { buildFood, radial, frostTexture } from "../assets/scene.js";

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#888";
const smooth = x => x * x * (3 - 2 * x);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const CHAPTERS = ["arrive", "box", "door", "phone", "scan", "parts"];

export function createStory(canvas, { onChapter, onState, labels, partText = {} } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const light = document.documentElement.dataset.theme === "light";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = light ? 1.0 : .95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const bg = new THREE.Color(css("--bg")); scene.background = bg; scene.fog = new THREE.Fog(bg, 9, 22);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), .04).texture;
  const cam = new THREE.PerspectiveCamera(32, 1, .1, 60);

  // ---------------- lights: one warm pendant, cool fill, the cold box lights itself
  scene.add(new THREE.HemisphereLight(light ? 0xfff4e4 : 0xb9c7d6, light ? 0xcfc6b8 : 0x1a2028, light ? 1.1 : .5));
  const pend = new THREE.SpotLight(0xffe2b8, light ? 55 : 70, 18, .75, .55, 1.4); pend.position.set(1.4, 5.2, 1.6); pend.target.position.set(.6, 0, .4);
  pend.castShadow = true; pend.shadow.mapSize.set(1024, 1024); pend.shadow.bias = -.0005; scene.add(pend, pend.target);
  const fill = new THREE.DirectionalLight(0x9fc3e6, light ? .5 : .35); fill.position.set(-6, 4, 5); scene.add(fill);

  // ---------------- the room
  const P = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .8, metalness: 0, ...o });
  const mesh = (geo, mat, x, y, z, parent = scene, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };
  const floorC = new THREE.Color(css("--surface2")), wallC = new THREE.Color(css("--surface"));
  const floor = mesh(new THREE.PlaneGeometry(30, 30), P(floorC, { roughness: .32, metalness: .08, envMapIntensity: .9 }), 0, 0, 0, scene, false); floor.rotation.x = -Math.PI / 2;
  const tile = gridTex(); tile.repeat.set(14, 14); floor.material.roughnessMap = tile; floor.material.roughness = .45;
  mesh(new THREE.PlaneGeometry(30, 10), P(wallC, { roughness: .95 }), 0, 5, -3.2, scene, false);
  const sideWall = mesh(new THREE.PlaneGeometry(30, 10), P(wallC, { roughness: .95 }), -4.2, 5, 0, scene, false); sideWall.rotation.y = Math.PI / 2;
  mesh(new THREE.BoxGeometry(30, .12, .12), P(wallC.clone().multiplyScalar(light ? .85 : 1.4)), 0, .06, -3.16);   // skirting
  // shelf rack on the back wall with boxes (context, not focus)
  const rackM = P(light ? 0x8e949b : 0x3a434f, { roughness: .5, metalness: .4 }), boxM = [P(0xc7a27a), P(0xb69068), P(light ? 0xd6dbe0 : 0x5e6b7a)];
  for (const x of [-3.4, -1.3]) for (const y of [.9, 1.7, 2.5]) { mesh(new THREE.BoxGeometry(1.9, .05, .5), rackM, x, y, -2.9);
    for (let k = 0; k < 3; k++) if ((k + y * 2 + x) % 3 !== 1) mesh(new RoundedBoxGeometry(.5, .42, .4, 2, .03), boxM[(k + Math.round(y)) % 3], x - .6 + k * .6, y + .24, -2.9); }
  for (const x of [-3.4, -1.3]) for (const dx of [-.95, .95]) mesh(new THREE.BoxGeometry(.05, 3, .05), rackM, x + dx, 1.5, -2.9);
  // pendant lamp
  mesh(new THREE.ConeGeometry(.34, .26, 32, 1, true), P(light ? 0x2d3237 : 0x1a1f26, { side: THREE.DoubleSide, roughness: .4, metalness: .6 }), 1.4, 5.1, 1.6, scene, false);
  mesh(new THREE.CylinderGeometry(.006, .006, 1.6), P(0x222), 1.4, 5.9, 1.6, scene, false);
  mesh(new THREE.SphereGeometry(.08, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffeacb }), 1.4, 5.02, 1.6, scene, false);

  // ---------------- the counter with the phone
  const counter = new THREE.Group(); counter.position.set(2.9, 0, .8); scene.add(counter);
  const wood = P(light ? 0xb79a7a : 0x6b5443, { roughness: .55 });
  mesh(new RoundedBoxGeometry(1.5, .07, .9, 2, .02), wood, 0, .88, 0, counter);
  mesh(new THREE.BoxGeometry(1.3, .8, .7), P(light ? 0xe8e4dc : 0x2a313a, { roughness: .8 }), 0, .44, 0, counter);
  mesh(new THREE.CylinderGeometry(.11, .09, .22, 24), P(0xf2f4f6, { roughness: .3 }), -.5, 1.03, .22, counter);   // a mug
  const phone = new THREE.Group(); phone.position.set(.15, .92, .05); phone.rotation.set(-Math.PI / 2, 0, -.5); counter.add(phone);
  mesh(new RoundedBoxGeometry(.36, .74, .025, 3, .03), P(0x15181c, { roughness: .35, metalness: .3 }), 0, 0, 0, phone);
  const pc = document.createElement("canvas"); pc.width = 256; pc.height = 528; const pg = pc.getContext("2d");
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
  const phoneScr = mesh(new THREE.PlaneGeometry(.33, .7), new THREE.MeshBasicMaterial({ map: ptex, toneMapped: false }), 0, 0, .0135, phone, false);
  const phoneGlow = new THREE.PointLight(0x9fc8ff, 0, 1.2, 2); phoneGlow.position.set(0, 0, .25); phone.add(phoneGlow);

  // ---------------- the cold box (same proportions as the app's)
  const W = 1.7, H = 2.3, D = 1.5, t = .08;
  const rig = new THREE.Group(); rig.position.set(0, H / 2 + .08, 0); scene.add(rig);
  const add = (geo, mat, x, y, z, parent = rig) => mesh(geo, mat, x, y, z, parent);
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x252e3b, metalness: .9, roughness: .3, clearcoat: .7, clearcoatRoughness: .25 });
  add(new RoundedBoxGeometry(W, t, D, 4, .04), metal, 0, H / 2 - t / 2, 0);
  add(new RoundedBoxGeometry(W, t, D, 4, .04), metal, 0, -H / 2 + t / 2, 0);
  add(new RoundedBoxGeometry(t, H, D, 4, .04), metal, -W / 2 + t / 2, 0, 0);
  add(new RoundedBoxGeometry(t, H, D, 4, .04), metal, W / 2 - t / 2, 0, 0);
  add(new RoundedBoxGeometry(W, H, t, 4, .04), metal, 0, 0, -D / 2 + t / 2);
  add(new THREE.BoxGeometry(W - 2 * t - .03, H - 2 * t - .03, D - t - .03), new THREE.MeshStandardMaterial({ color: 0x8aa3bd, roughness: .7, emissive: 0x6fb8ff, emissiveIntensity: .05, side: THREE.BackSide }), 0, 0, t / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(.05, .05, .08, 16), metal, sx * (W / 2 - .15), -H / 2 - .04, sz * (D / 2 - .15));
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x8fb3cc });
  add(new THREE.BoxGeometry(W - .3, .02, .03), ledMat, 0, H / 2 - t - .02, D / 2 - .12);
  const inLight = new THREE.PointLight(0x9fe3ff, 3, 3, 1.5); inLight.position.set(0, H / 2 - .3, .2); rig.add(inLight);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, roughness: .08, transparent: true, opacity: .35, clearcoat: 1, depthWrite: false });
  const SHELF_Y = [-.35, .35];
  for (const y of SHELF_Y) add(new THREE.BoxGeometry(W - 2 * t - .02, .025, D - t - .1), glass, 0, y, .02);
  // fan unit
  const fanG = new THREE.Group(); fanG.position.set(0, H / 2 - .42, -D / 2 + t + .03); rig.add(fanG);
  add(new THREE.TorusGeometry(.2, .025, 12, 48), metal, 0, 0, 0, fanG);
  const rotor = new THREE.Group(); fanG.add(rotor);
  for (let i = 0; i < 5; i++) { const b = add(new THREE.BoxGeometry(.16, .055, .012), P(0xbfd2e6, { metalness: .6, roughness: .3 }), 0, 0, 0, rotor); b.geometry.translate(.09, 0, 0); b.rotation.set(.35, 0, i / 5 * Math.PI * 2); }
  // camera module + scan cone
  const camMod = add(new RoundedBoxGeometry(.24, .07, .14, 3, .02), metal, 0, H / 2 - t - .05, D / 2 - .3);
  const lens = add(new THREE.CylinderGeometry(.03, .03, .02, 24), P(0x0a1020, { metalness: .2, roughness: .05, clearcoat: 1 }), 0, -.045, 0, camMod);
  const lensDot = add(new THREE.SphereGeometry(.012, 12, 12), new THREE.MeshBasicMaterial({ color: 0x8fb3cc }), 0, -.012, 0, lens);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0x8fd3f4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(.75, H - .35, 40, 1, true), coneMat); cone.position.set(0, -(H - .35) / 2 - .04, -.2); camMod.add(cone);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(W - .25, D - .25), new THREE.MeshBasicMaterial({ color: 0x8fd3f4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  beam.rotation.x = -Math.PI / 2; rig.add(beam);
  // DHT22 (air sensor) on the inner back wall, probe hanging to the middle shelf
  const dht = add(new RoundedBoxGeometry(.1, .14, .05, 2, .01), P(0xf4f4f2, { roughness: .6 }), -.55, .55, -D / 2 + t + .03);
  const probeTip = add(new THREE.CylinderGeometry(.018, .018, .22, 12), P(0xcfd6dd, { metalness: 1, roughness: .25 }), .45, SHELF_Y[1] + .12, -.15);
  const cable = tube([[.45, SHELF_Y[1] + .23, -.15], [.5, .9, -.2], [.7, H / 2 - .2, -.05], [W / 2 + .02, H / 2 - .25, 0]], .012, P(0x1b1f24, { roughness: .9 }));
  rig.add(cable);
  // door switch: magnet on the door, sensor on the frame
  const swA = add(new RoundedBoxGeometry(.05, .12, .06, 2, .008), P(0xf4f4f2), W / 2 - .12, H / 2 - .06, D / 2 + .04);
  // food
  const items = new THREE.Group(); rig.add(items);
  const SLOTS = []; for (const y of [SHELF_Y[1] + .013, SHELF_Y[0] + .013, -H / 2 + t + .01]) for (const x of [-.46, 0, .46]) SLOTS.push([x, y, x === 0 ? .15 : -.08]);
  let itemKey = "", popping = [];
  function setItems(cats) { const list = cats.slice(0, SLOTS.length), k = list.join(","); if (k === itemKey) return; itemKey = k;
    items.children.slice().forEach(o => { items.remove(o); o.traverse(m => m.geometry?.dispose()); });
    popping = list.map((c, i) => { const o = buildFood(c); o.traverse(m => { m.castShadow = true; }); const [x, y, z] = SLOTS[i]; o.position.set(x, y, z); o.rotation.y = (i * 1.7) % 1.2 - .6; o.scale.setScalar(.001); items.add(o); return { o, delay: i * .07, t: 0 }; }); }
  // door
  const hinge = new THREE.Group(); hinge.position.set(W / 2, 0, D / 2); rig.add(hinge);
  const doorGlass = new THREE.Mesh(new RoundedBoxGeometry(W, H, .05, 4, .03), new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, roughness: .05, transparent: true, opacity: .1, clearcoat: .5, depthWrite: false, envMapIntensity: .5 }));
  doorGlass.position.x = -W / 2; doorGlass.userData.part = "door"; hinge.add(doorGlass);
  const frostMat = new THREE.MeshBasicMaterial({ map: frostTexture(), transparent: true, opacity: .2, depthWrite: false });
  add(new THREE.PlaneGeometry(W - .1, H - .1), frostMat, -W / 2, 0, .028, hinge);
  add(new RoundedBoxGeometry(W + .02, .1, .07, 3, .03), metal, -W / 2, H / 2 - .05, .01, hinge);
  add(new RoundedBoxGeometry(W + .02, .1, .07, 3, .03), metal, -W / 2, -H / 2 + .05, .01, hinge);
  add(new RoundedBoxGeometry(.05, .9, .07, 3, .02), P(0xdfe6ee, { metalness: 1, roughness: .15 }), -W + .14, .1, .08, hinge);
  const swB = add(new RoundedBoxGeometry(.05, .12, .04, 2, .008), P(0xf4f4f2), -.14, H / 2 - .06, .06, hinge);
  const sc = document.createElement("canvas"); sc.width = 256; sc.height = 128; const sctx = sc.getContext("2d"), stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.PlaneGeometry(.56, .28), new THREE.MeshBasicMaterial({ map: stex, transparent: true, toneMapped: false }), -W / 2, H / 2 - .38, .035, hinge);
  // the ColdWatch unit on the side, with its status lamp
  const unit = new THREE.Group(); unit.position.set(W / 2 + .07, H / 2 - .36, 0); rig.add(unit);
  const shell = add(new RoundedBoxGeometry(.12, .34, .5, 3, .03), P(0xf3f4f2, { roughness: .35, clearcoat: .6 }), 0, 0, 0, unit);
  add(new RoundedBoxGeometry(.015, .1, .2, 2, .005), P(0x10161f, { roughness: .2, clearcoat: 1 }), .062, .06, .05, unit);   // its little OLED
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x86b49b, toneMapped: false });
  add(new THREE.SphereGeometry(.028, 16, 12), lampMat, .062, .13, -.16, unit);
  const unitLight = new THREE.PointLight(0x86b49b, .6, 1.2, 2); unitLight.position.set(.2, .1, -.1); unit.add(unitLight);
  // beacon on the roof
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x3a1418, toneMapped: false });
  const beacon = add(new THREE.SphereGeometry(.07, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), beaconMat, W / 2 - .2, H / 2, D / 2 - .2);
  const beaconLight = new THREE.PointLight(0xff3344, 0, 4, 2); beacon.add(beaconLight);
  // mist when the door opens
  const soft = radial(["rgba(255,255,255,1)", "rgba(255,255,255,0)"]);
  const MN = 90, mpos = new Float32Array(MN * 3), mvel = new Float32Array(MN * 3), mlife = new Float32Array(MN);
  const resetMist = i => { mpos[i * 3] = (Math.random() - .5) * (W - .3); mpos[i * 3 + 1] = -H / 2 + .25 + Math.random() * .9; mpos[i * 3 + 2] = D / 2 - .05;
    mvel[i * 3] = (Math.random() - .5) * .004; mvel[i * 3 + 1] = -.002 - Math.random() * .004; mvel[i * 3 + 2] = .004 + Math.random() * .008; mlife[i] = Math.random(); };
  for (let i = 0; i < MN; i++) resetMist(i);
  const mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.BufferAttribute(mpos, 3));
  const mistMat = new THREE.PointsMaterial({ color: 0xe8f7ff, size: .3, map: soft, transparent: true, opacity: 0, depthWrite: false });
  rig.add(new THREE.Points(mg, mistMat));

  // parts that can be hovered (chapter "parts") - anchor object + key
  const PARTS = [["unit", shell], ["probe", probeTip], ["camera", camMod], ["dht", dht], ["door", swA]];
  for (const [k, o] of PARTS) o.userData.part = k;
  const pickables = [doorGlass, ...PARTS.map(([, o]) => o)];

  // ---------------- camera path: one keyframe per chapter, eased between them
  const KEY = {
    arrive: [[5.6, 2.5, 8.4], [-1.5, 1.05, .3]],
    box:    [[4.6, 2.4, 7.0], [.1, 1.15, 0]],
    door:   [[4.8, 2.2, 6.2], [.2, 1.0, .5]],
    phone:  [[3.7, 2.2, 3.4], [2.95, .95, .85]],
    scan:   [[1.4, 2.1, 6.0], [0, 1.0, 0]],
    parts:  [[3.4, 2.8, 4.6], [.3, 1.25, 0]],
  };
  const mob = () => canvas.clientWidth < 700;
  const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let progress = 0, chapter = "arrive", chapterAt = 0, yaw = 0, pitch = 0, dragging = false, last = null;
  function pathAt(p) {
    const n = CHAPTERS.length - 1, x = clamp(p, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), k = smooth(clamp(x - i, 0, 1));
    const A = KEY[CHAPTERS[i]], B = KEY[CHAPTERS[i + 1]];
    camPos.set(...A[0]).lerp(b.set(...B[0]), k); camTgt.set(...A[1]).lerp(a.set(...B[1]), k);
    if (mob()) { camPos.sub(camTgt).multiplyScalar(1.35).add(camTgt); if (chapter === "arrive" || p < .1) camTgt.x += 1.2; }   // a narrow screen stands further back
    const c = CHAPTERS[Math.round(x)]; if (c !== chapter) { chapter = c; chapterAt = clock.elapsedTime; onChapter?.(c); }
  }
  // drag to look around: adds an offset around the target that eases back when you scroll on
  canvas.addEventListener("pointerdown", e => { dragging = true; last = [e.clientX, e.clientY, e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => { if (!dragging) return; yaw -= (e.clientX - last[0]) * .006; pitch = clamp(pitch - (e.clientY - last[1]) * .004, -.5, .5); last[0] = e.clientX; last[1] = e.clientY; });
  const up = e => { if (!dragging) return; dragging = false; if (Math.hypot(e.clientX - last[2], e.clientY - last[3]) < 6) click(e); };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", () => { dragging = false; });

  // ---------------- state driven by the chapter (+ the visitor's own clicks)
  const S = { temp: 2.6, door: false, doorUser: null, alarm: false, scanning: false, fan: false, notified: 0, items: ["dairy", "leafy_veg", "poultry"], hover: null };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam);
    const h = ray.intersectObjects(pickables, false)[0]; return h ? h.object.userData.part : null; }
  function click(e) { const p = pick(e); if (p === "door" || !p) { S.doorUser = !(S.doorUser ?? S.door); S.userAt = clock.elapsedTime; } }
  canvas.addEventListener("pointermove", e => { if (dragging) return; const p = pick(e); if (p !== S.hover) { S.hover = p; canvas.style.cursor = p ? "pointer" : "grab"; } });
  canvas.addEventListener("pointerleave", () => { S.hover = null; });

  function drawScreen(colorHex) {
    sctx.clearRect(0, 0, 256, 128); sctx.fillStyle = "rgba(6,12,22,.9)"; rr(sctx, 0, 0, 256, 128, 22); sctx.fill();
    sctx.fillStyle = colorHex; sctx.font = "600 64px Manrope, system-ui, sans-serif"; sctx.textAlign = "center"; sctx.fillText(S.temp.toFixed(1) + "°", 128, 78);
    sctx.font = "600 20px Manrope, system-ui, sans-serif"; sctx.fillStyle = "#cfe3f7"; sctx.fillText("CHILLER 0–4", 128, 110); stex.needsUpdate = true;
  }
  const NOTE = { en: ["Door left open", "Cold Box 01: {t} °C (set 0 to 4 °C). Please close the door.", "Back to normal", "Cold Box 01: {t} °C. Door closed."],
                 zh: ["门没关好", "冷藏箱 01：{t} °C（设定 0 到 4 °C）。请把门关上。", "恢复正常", "冷藏箱 01：{t} °C，门已关好。"] };
  let noteKind = 0, noteAt = 0, lang = "en";
  function drawPhone(on) {
    const g = pg; g.clearRect(0, 0, 256, 528);
    g.fillStyle = on ? "#0b1119" : "#05070a"; rr(g, 0, 0, 256, 528, 34); g.fill();
    if (!on) { ptex.needsUpdate = true; return; }
    const now = new Date(); g.fillStyle = "#dfe7f0"; g.textAlign = "center"; g.font = "600 56px Manrope, system-ui, sans-serif";
    g.fillText(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`, 128, 110);
    g.font = "500 16px Manrope, system-ui, sans-serif"; g.fillStyle = "#8da0b5"; g.fillText(now.toLocaleDateString(lang === "zh" ? "zh-CN" : "en-GB", { weekday: "long", day: "numeric", month: "long" }), 128, 138);
    if (noteKind) {
      const k = clamp((clock.elapsedTime - noteAt) / .4, 0, 1), y = 170 + (1 - smooth(k)) * -40, bad = noteKind === 1;
      g.globalAlpha = k; g.fillStyle = "rgba(255,255,255,.1)"; rr(g, 14, y, 228, 118, 18); g.fill();
      g.fillStyle = bad ? "#cf7f73" : "#86b49b"; rr(g, 26, y + 14, 22, 22, 6); g.fill();
      g.textAlign = "left"; g.font = "700 14px Manrope, system-ui, sans-serif"; g.fillStyle = "#e8eef4"; g.fillText("ColdWatch", 56, y + 30);
      g.font = "500 12px Manrope, system-ui, sans-serif"; g.fillStyle = "#8da0b5"; g.textAlign = "right"; g.fillText(lang === "zh" ? "刚刚" : "now", 230, y + 30);
      g.textAlign = "left"; g.font = "700 15px Manrope, 'Noto Sans SC', system-ui, sans-serif"; g.fillStyle = bad ? "#e9a79d" : "#a9d2b9"; g.fillText(NOTE[lang][bad ? 0 : 2], 26, y + 60);
      g.font = "500 12.5px Manrope, 'Noto Sans SC', system-ui, sans-serif"; g.fillStyle = "#c9d4de";
      wrap(g, NOTE[lang][bad ? 1 : 3].replace("{t}", S.temp.toFixed(1)), 26, y + 82, 206, 17);
      g.globalAlpha = 1;
    }
    ptex.needsUpdate = true;
  }
  drawPhone(false); setItems(S.items);

  // ---------------- labels for parts (HTML, placed every frame)
  const tags = labels ? PARTS.map(([k, o]) => { const el = document.createElement("span"); el.className = "st-tag"; el.dataset.part = k; el.innerHTML = `<b>${partText[k]?.[0] || k}</b><small>${partText[k]?.[1] || ""}</small>`; labels.appendChild(el); return { k, o, el }; }) : [];
  const tv = new THREE.Vector3();

  // ---------------- loop
  let W_ = 1, H_ = 1, running = true, visible = true;
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; W_ = w; H_ = h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .9 ? 46 : 32; cam.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }); io.observe(canvas);
  const clock = new THREE.Clock(); let doorA = 0, fanSpd = 0, scanA = 0, phoneOn = 0, lastPhone = -1;
  const col = new THREE.Color(), tgtC = new THREE.Color(), OK = 0x86b49b, WARN = 0xcfa462, BAD = 0xcf7f73, COLD = 0x8fb3cc;
  renderer.setAnimationLoop(() => {
    if (!running || !visible || document.hidden) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), .05), tm = clock.elapsedTime, since = tm - chapterAt;
    pathAt(progress);
    // story state
    const ch = chapter, storyDoor = ch === "door" || ch === "phone";
    if (S.doorUser !== null && tm - S.userAt > 14) S.doorUser = null;        // a click lasts a while, then the story takes over again
    S.door = S.doorUser ?? storyDoor;
    S.temp += S.door ? dt * .55 : (2.6 - S.temp) * dt * .9; S.temp = clamp(S.temp + (Math.random() - .5) * .01, 2.3, 9.8);
    S.alarm = S.temp > 5.2; S.fan = S.temp > 4;
    S.scanning = ch === "scan" && since < 2.8 && since > .4;
    if (ch === "scan" && since > 2.8 && !S.items.includes("drinks")) { S.items = [...S.items, "drinks"]; setItems(S.items); }
    if (ch !== "scan" && ch !== "parts" && S.items.includes("drinks")) { S.items = S.items.filter(x => x !== "drinks"); setItems(S.items); }
    if (S.alarm && noteKind !== 1) { noteKind = 1; noteAt = tm; }
    if (!S.alarm && noteKind === 1 && S.temp < 4) { noteKind = 2; noteAt = tm; }
    if (noteKind === 2 && tm - noteAt > 8) noteKind = 0;
    const lvl = S.alarm ? "bad" : S.door || S.temp > 4.2 ? "warn" : "ok";
    // visuals
    doorA += ((S.door ? 1.15 : 0) - doorA) * .06; hinge.rotation.y = doorA;
    tgtC.setHex(S.alarm ? BAD : S.door ? WARN : COLD); col.lerp(tgtC, .08); ledMat.color.copy(col); inLight.color.copy(col);
    lampMat.color.setHex(lvl === "bad" ? BAD : lvl === "warn" ? WARN : OK); unitLight.color.copy(lampMat.color);
    unitLight.intensity = .3 + (Math.sin(tm * (lvl === "bad" ? 9 : 2)) > 0 ? .5 : 0);
    inLight.intensity = S.alarm ? 2 + Math.sin(tm * 8) * 1.5 : 2.2 + doorA;
    beaconMat.color.setHex(S.alarm && Math.sin(tm * 10) > 0 ? 0xff3344 : 0x3a1418); beaconLight.intensity = S.alarm && Math.sin(tm * 10) > 0 ? 8 : 0;
    frostMat.opacity += ((.22 + Math.max(0, (6 - S.temp)) * .08) * (1 - doorA * .7) - frostMat.opacity) * .03;
    fanSpd += ((S.fan ? .45 : 0) - fanSpd) * .03; rotor.rotation.z -= fanSpd;
    scanA += ((S.scanning ? 1 : 0) - scanA) * .1; coneMat.opacity = scanA * (.14 + Math.sin(tm * 10) * .04);
    lensDot.material.color.setHex(S.scanning ? (Math.sin(tm * 12) > 0 ? 0xff5d6c : 0xffffff) : 0x8fb3cc);
    beam.material.opacity = scanA * .5; beam.position.y = (H / 2 - .2) - ((tm * .8) % 1) * (H - .4);
    for (const p of popping) { p.t += dt; const k = clamp((p.t - p.delay) / .45, 0, 1); p.o.scale.setScalar(k <= 0 ? .001 : 1.3 * (1 + Math.sin(k * Math.PI) * .25 * (1 - k))); }
    for (let i = 0; i < MN; i++) { mlife[i] += dt * .55; mpos[i * 3] += mvel[i * 3]; mpos[i * 3 + 1] = Math.max(-H / 2 - .02, mpos[i * 3 + 1] + mvel[i * 3 + 1]); mpos[i * 3 + 2] += mvel[i * 3 + 2]; if (mlife[i] > 1) { resetMist(i); mlife[i] = 0; } }
    mg.attributes.position.needsUpdate = true; mistMat.opacity = doorA / 1.15 * .22;
    // the phone wakes when a message lands
    const wantPhone = noteKind ? 1 : 0; phoneOn += (wantPhone - phoneOn) * .1; phoneGlow.intensity = phoneOn * 1.4 * (lvl === "bad" ? 1 + Math.abs(Math.sin(tm * 6)) * .4 : 1);
    if (Math.floor(tm * 6) !== lastPhone) { lastPhone = Math.floor(tm * 6); drawPhone(wantPhone > 0); drawScreen("#" + col.getHexString()); }
    // camera: path + the visitor's drag, which eases back while scrolling
    if (!dragging) { yaw *= .97; pitch *= .97; }
    const off = camPos.clone().sub(camTgt), r = off.length(), th = Math.atan2(off.x, off.z) + yaw, ph = clamp(Math.asin(off.y / r) + pitch, .05, 1.3);
    cam.position.set(camTgt.x + Math.sin(th) * Math.cos(ph) * r, camTgt.y + Math.sin(ph) * r, camTgt.z + Math.cos(th) * Math.cos(ph) * r);
    cam.position.x += S.alarm ? Math.sin(tm * 40) * .004 : 0;
    cam.lookAt(camTgt);
    renderer.render(scene, cam);
    // part tags
    const showTags = ch === "parts";
    for (const tg of tags) { tg.o.getWorldPosition(tv); tv.project(cam);
      const on = showTags || S.hover === tg.k; tg.el.classList.toggle("on", on && tv.z < 1);
      if (on) tg.el.style.transform = `translate(${((tv.x + 1) / 2 * W_).toFixed(0)}px,${((1 - tv.y) / 2 * H_).toFixed(0)}px)`; tg.el.classList.toggle("hot", S.hover === tg.k); }
    onState?.({ temp: S.temp, door: S.door, lvl, chapter: ch, scanning: S.scanning });
  });

  return {
    setProgress(p) { progress = clamp(p, 0, 1); },
    setLang(l) { lang = l; },
    dispose() { running = false; renderer.setAnimationLoop(null); ro.disconnect(); io.disconnect(); renderer.dispose(); renderer.forceContextLoss(); tags.forEach(t => t.el.remove()); },
  };
}

// ---------------- helpers
function tube(pts, r, mat) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 24, r, 6), mat); m.castShadow = true; return m; }
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function wrap(g, text, x, y, maxW, lh) { const words = /[一-鿿]/.test(text) ? text.split("") : text.split(" "), sep = /[一-鿿]/.test(text) ? "" : " "; let line = "";
  for (const w of words) { const t = line ? line + sep + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); line = w; y += lh; } else line = t; } if (line) g.fillText(line, x, y); }
function gridTex() { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  g.fillStyle = "#777"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#999"; g.lineWidth = 2; g.strokeRect(1, 1, 126, 126);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
