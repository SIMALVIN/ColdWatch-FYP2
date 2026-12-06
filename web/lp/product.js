// ColdWatch landing: the product itself in 3D. Scroll (progress 0..1) lifts the lid and floats every part out
// with its label, then puts it back together. Drag to turn it.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/RoomEnvironment.js";
import { OrbitControls } from "three/addons/OrbitControls.js";

export function createProduct(canvas, parts) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), .04).texture;
  const cam = new THREE.PerspectiveCamera(28, 1, .1, 100); cam.position.set(6.5, 4.6, 8.2);
  const key = new THREE.DirectionalLight(0xffffff, 1.3); key.position.set(4, 8, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fd3f4, .8); rim.position.set(-6, 3, -5); scene.add(rim);

  const root = new THREE.Group(); scene.add(root);
  const P = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .4, metalness: .1, clearcoat: .4, ...o });
  const rb = (w, h, d, r, mat) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat);
  const items = [];   // {obj, home: Vector3, out: Vector3, label}
  const add = (obj, home, out, labelKey) => { obj.position.copy(home); root.add(obj); items.push({ obj, home: home.clone(), out: out.clone(), labelKey }); return obj; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // enclosure: base tray + lid
  const shell = P(0xf2f5f8, { roughness: .35, clearcoat: .8 });
  const base = new THREE.Group();
  const tray = rb(3.2, .9, 2.2, .28, shell); base.add(tray);
  const win = rb(.95, .42, .04, .04, P(0x10161f, { roughness: .2, clearcoat: 1 })); win.position.set(-.7, .12, 1.1); base.add(win);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.6, .06, .02), new THREE.MeshBasicMaterial({ color: 0x8fd3f4 })); strip.position.set(0, -.18, 1.105); base.add(strip);
  add(base, V(0, 0, 0), V(0, -1.5, 0), "case");
  const lid = new THREE.Group();
  lid.add(rb(3.2, .35, 2.2, .16, shell));
  
  add(lid, V(0, .62, 0), V(0, 2.9, 0), null);

  // OLED screen with live text
  const oc = document.createElement("canvas"); oc.width = 256; oc.height = 128; const og = oc.getContext("2d");
  const otex = new THREE.CanvasTexture(oc);
  const oled = new THREE.Group();
  oled.add(new THREE.Mesh(new THREE.BoxGeometry(1, .55, .06), P(0x0d3b66, { roughness: .6 })));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.82, .42), new THREE.MeshBasicMaterial({ map: otex })); scr.position.z = .035; oled.add(scr);
  add(oled, V(-.7, .2, .7), V(-2.6, 1.6, 2.2), "oled");

  // ESP32-CAM board with camera
  const esp = new THREE.Group();
  esp.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, .06, 1.6), P(0x15181d, { roughness: .5 })));
  const camMod = new THREE.Mesh(new THREE.BoxGeometry(.36, .2, .36), P(0x2a2f36)); camMod.position.set(0, .13, -.35); esp.add(camMod);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .12, 24), P(0x05070a, { clearcoat: 1, roughness: .05 })); lens.position.set(0, .29, -.35); esp.add(lens);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .5), P(0x9aa3ad, { metalness: .8, roughness: .3 })); chip.position.set(0, .06, .35); esp.add(chip);
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const pin = new THREE.Mesh(new THREE.BoxGeometry(.06, .25, .06), P(0xd9b45a, { metalness: 1, roughness: .25 })); pin.position.set(s * .5, -.15, -.6 + i * .17); esp.add(pin); }
  add(esp, V(.55, .05, -.2), V(.4, 1.9, -1.9), "esp");

  // DHT22 (white grille module)
  const dht = new THREE.Group();
  dht.add(rb(.45, .6, .2, .04, P(0xf7f8fa)));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const h = new THREE.Mesh(new THREE.BoxGeometry(.08, .06, .02), P(0x9aa3ad)); h.position.set(-.11 + c * .11, .18 - r * .12, .105); dht.add(h); }
  add(dht, V(1.1, .05, .6), V(3.2, .9, 1.2), "dht");

  // relay module (blue cube on a board)
  const relay = new THREE.Group();
  relay.add(new THREE.Mesh(new THREE.BoxGeometry(.8, .05, .55), P(0x1b2a3a)));
  const rbox = rb(.42, .34, .36, .04, P(0x3a78c9, { roughness: .35 })); rbox.position.set(-.1, .2, 0); relay.add(rbox);
  const term = new THREE.Mesh(new THREE.BoxGeometry(.18, .18, .45), P(0x2d8a5e)); term.position.set(.27, .12, 0); relay.add(term);
  add(relay, V(-.75, -.1, -.45), V(-3, .1, -1.6), "relay");

  // buzzer
  const buzz = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .2, 28), P(0x16191e)); buzz.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .21, 12), P(0x2b3139)), {}));
  add(buzz, V(-1.2, -.1, .45), V(-3.4, -1.1, .6), "buzz");

  // DS18B20 probe on a cable
  const probe = new THREE.Group();
  const pts = [V(0, 0, 0), V(.4, -.2, .6), V(.2, -.5, 1.4), V(.8, -.7, 2.1), V(1.4, -.8, 2.4)];
  probe.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .045, 10), P(0x181b20, { roughness: .7 })));
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .55, 20), P(0xcfd6de, { metalness: 1, roughness: .2 })); tip.position.copy(pts[4]); tip.rotation.z = Math.PI / 2.4; probe.add(tip);
  add(probe, V(1.6, -.2, -.3), V(2.6, -1.3, 1.4), "probe");

  // MC-38 door sensor (two white blocks)
  const mc = new THREE.Group();
  const m1 = rb(.22, .7, .2, .04, P(0xffffff)); m1.position.x = -.16; mc.add(m1);
  const m2 = rb(.22, .5, .2, .04, P(0xffffff)); m2.position.x = .16; mc.add(m2);
  add(mc, V(-1.4, -.6, -1.4), V(-1.2, -1.6, -2.8), "door");

  // soft floor glow under the box
  const disc = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64), new THREE.MeshBasicMaterial({ map: radial(), color: 0x8fd3f4, transparent: true, opacity: .08, depthWrite: false, blending: THREE.AdditiveBlending }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = -1.9; scene.add(disc);

  // labels: HTML elements positioned over each part
  const wrap = canvas.parentElement;
  const labels = items.filter(i => i.labelKey && parts[i.labelKey]).map(i => {
    const el = document.createElement("span"); el.className = "lp-part"; el.textContent = parts[i.labelKey]; el.setAttribute("aria-hidden", "true"); wrap.appendChild(el); return { i, el };
  });

  const controls = new OrbitControls(cam, canvas);
  Object.assign(controls, { enableZoom: false, enablePan: false, enableDamping: true, autoRotate: !reduce, autoRotateSpeed: .5, minPolarAngle: .6, maxPolarAngle: 1.5 });
  controls.target.set(0, .1, 0);
  canvas.style.touchAction = "pan-y";

  let progress = 0, shown = 0, running = true, visible = false, temp = 2.6;
  const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; }); io.observe(canvas);
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .9 ? 46 : 34; cam.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  const v = new THREE.Vector3(), clock = new THREE.Clock();
  let lastOled = -1;
  renderer.setAnimationLoop(() => {
    if (!running || !visible || document.hidden) { clock.getDelta(); return; }
    const t = clock.getElapsedTime();
    shown += (progress - shown) * (reduce ? 1 : .08);
    const e = shown * shown * (3 - 2 * shown);   // smoothstep
    for (const it of items) { it.obj.position.lerpVectors(it.home, it.out, e * .72); it.obj.rotation.y = e * (it.labelKey ? .35 : 0); }
    lid.rotation.x = -e * .25;
    if (Math.floor(t * 2) !== lastOled) { lastOled = Math.floor(t * 2); temp = 2.6 + Math.sin(t / 3) * .3; drawOled(og, temp); otex.needsUpdate = true; }
    strip.material.color.setHSL(.55, .7, .62 + Math.sin(t * 2) * .06);
    controls.update(); renderer.render(scene, cam);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const { i, el } of labels) {
      i.obj.getWorldPosition(v); v.project(cam);
      const px = (v.x * .5 + .5) * w, right = px > w * .55;   // labels on the right half sit to the left of their part, so they never run off screen
      el.style.transform = `translate(${px}px, ${(-v.y * .5 + .5) * h}px)`; el.style.translate = right ? "calc(-100% - 18px) -50%" : "18px -50%";
      el.style.opacity = Math.max(0, (e - .45) / .4).toFixed(2);
    }
  });
  return {
    setProgress(p) { progress = Math.max(0, Math.min(1, p)); },
    dispose() { running = false; renderer.setAnimationLoop(null); ro.disconnect(); io.disconnect(); controls.dispose(); renderer.dispose(); renderer.forceContextLoss(); labels.forEach(l => l.el.remove()); },
  };
}

function drawOled(g, temp) {
  g.fillStyle = "#03070c"; g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#cfefff"; g.font = "600 18px Manrope, sans-serif"; g.fillText("ColdWatch  WiFi OK", 12, 24);
  g.font = "700 46px Manrope, sans-serif"; g.fillText(temp.toFixed(1) + " C", 12, 76);
  g.font = "600 16px Manrope, sans-serif"; g.fillText("Hum 78%  Door shut", 12, 104); g.fillText("Status: Normal", 12, 122);
}
function radial() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
