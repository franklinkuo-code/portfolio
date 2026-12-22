import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { clip, HOLO } from './kit.js';
import { build as table } from './table.js';
import { build as turret } from './turret.js';
import { build as rail } from './rail.js';

const CAD_SHARED = false; // set true once link sharing is on for both CAD models, or visitors get dead links
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const projects = [['turret', 'Laser turret', turret], ['table', 'Folding table', table], ['rail', 'Rail alignment', rail]];
const built = {}; // each model is built the first time it is opened, so the page starts fast
let model, picked = null, motion = 0, dir = 1, playing = false, explode = 0, explodeTo = 0, scan = 0;

// ---------- 3D scene ----------
const canvas = $('view'), stage = canvas.parentElement;
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
catch { $('note').textContent = '3D needs WebGL, which this browser has turned off. The project details still work.'; }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .1, 100);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 4, maxDistance: 18, maxPolarAngle: 1.75, autoRotate: !calm, autoRotateSpeed: .9 });
canvas.style.touchAction = 'pan-y'; // OrbitControls sets "none", which would trap page scrolling on phones
scene.add(new THREE.HemisphereLight(0xbfe9ff, 0x0a1a2a, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 8, 5); scene.add(key);

const floor = new THREE.Group(); floor.position.y = -.75; scene.add(floor);
const ringMat = o => new THREE.LineBasicMaterial({ color: HOLO, transparent: true, opacity: o });
const ring = (r, o, gaps = 0) => {
  const p = [];
  for (let i = 0; i < 180; i++) if (!gaps || i % gaps < gaps * .7) for (const k of [i, i + 1]) p.push(new THREE.Vector3(Math.cos(k * Math.PI / 90) * r, 0, Math.sin(k * Math.PI / 90) * r));
  const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(p), ringMat(o)); floor.add(l); return l;
};
ring(3.2, .35); const r1 = ring(3.5, .5, 30), r2 = ring(4.6, .3, 12); ring(4.75, .15);
const ticks = [];
for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, q = i % 6 ? 4 : 4.2; for (const r of [3.85, q]) ticks.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
floor.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ticks), ringMat(.4)));
const sweep = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.2, 90).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: HOLO, transparent: true, side: THREE.DoubleSide }));
scene.add(sweep);

// ---------- state changes ----------
function open(id) {
  if (model) scene.remove(model.root);
  model = built[id] ??= projects.find(p => p[0] === id)[2]();
  scene.add(model.root);
  picked = null; playing = false; motion = 0; dir = 1; explode = explodeTo = 0; scan = calm ? 1 : 0;
  speechSynthesis?.cancel();
  model.highlight(null); model.explode(0); model.setMotion(0);
  const back = Math.max(1, 1.25 / camera.aspect); // step back on narrow screens
  controls.target.set(...model.focus);
  camera.position.set(...model.camera).sub(controls.target).multiplyScalar(back).add(controls.target);
  $('motion').value = 0; $('explode').value = 0; $('motionLabel').textContent = model.motionLabel; $('play').textContent = 'Run';
  $('note').textContent = renderer ? model.note : $('note').textContent;
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.id === id);
  $('parts').replaceChildren(...[...model.parts.values()].map(p => {
    const li = el('li', '', p.next ? 'next' : ''), b = el('button');
    b.type = 'button'; b.dataset.id = p.id; const chip = el('i'); if (!p.next) chip.style.background = '#' + new THREE.Color(p.color).getHexString();
    b.append(chip, p.label + (p.next ? ' (planned)' : '')); b.setAttribute('aria-pressed', 'false');
    b.onclick = () => pick(picked === p.id ? null : p.id); li.append(b); return li;
  }));
  info(); history.replaceState(null, '', '#' + id);
}

function pick(id) {
  picked = id; model.highlight(id);
  for (const b of $('parts').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === id);
  $('tag').textContent = id ? model.parts.get(id).label : '';
  info();
}

function info() {
  const i = model.info, out = [];
  if (picked) {
    const p = model.parts.get(picked), d = el('div', '', 'detail');
    d.append(el('h3', p.label), el('p', p.desc)); if (p.next) d.append(el('p', 'Planned, not built yet', 'state'));
    out.push(d);
  }
  out.push(el('h2', i.title), el('p', i.meta, 'meta'), el('p', i.lead));
  if (CAD_SHARED && i.cad) {
    const a = el('a', 'Open the full CAD model', 'cad'); a.href = i.cad; a.target = '_blank'; a.rel = 'noopener';
    out.push(a, el('p', 'Modeled with Claude 3D Builds. Opens in a new tab.', 'by'));
  }
  const dl = el('dl', '', 'specs');
  for (const [k, v] of i.specs) { const d = el('div'); d.append(el('dt', k), el('dd', v)); dl.append(d); }
  out.push(dl);
  for (const [h, body] of i.sections) {
    out.push(el('h3', h));
    if (Array.isArray(body)) { const ul = el('ul'); ul.append(...body.map(t => el('li', t))); out.push(ul); } else out.push(el('p', body));
  }
  if (i.link) { const a = el('a', i.link[0]); a.href = i.link[1]; const p = el('p'); p.style.marginTop = '16px'; p.append(a); out.push(p); }
  if ('speechSynthesis' in window) { const b = el('button', 'Read aloud', 'listen'); b.type = 'button'; b.onclick = speak; out.push(b); }
  $('info').replaceChildren(...out); if (picked) $('info').scrollTop = 0;
}

function speak() {
  if (speechSynthesis.speaking) return speechSynthesis.cancel();
  const p = picked && model.parts.get(picked);
  speechSynthesis.speak(new SpeechSynthesisUtterance(p ? `${p.label}. ${p.desc}` : `${model.info.title}. ${model.info.lead}`));
}
function run(on = !playing) { playing = on; $('play').textContent = on ? 'Pause' : 'Run'; }
function spin(on = !controls.autoRotate) { controls.autoRotate = on; $('spin').setAttribute('aria-pressed', on); }
function apart(v) { explodeTo = v; $('explode').value = v; }

function command(text) {
  const t = text.toLowerCase().trim(), has = (...w) => w.some(x => t.includes(x));
  if (!t) return '';
  if (has('stop', 'pause')) { run(false); spin(false); return 'Stopped.'; }
  if (has('assemble', 'together', 'reset')) { apart(0); pick(null); return 'Back together.'; }
  if (has('apart', 'explode')) { apart(1); return 'Taking it apart.'; }
  if (has('read', 'speak', 'explain')) { speak(); return 'Reading aloud.'; }
  if (has('rotate', 'spin')) { spin(true); return 'Rotating.'; }
  const part = [...model.parts.values()].find(p => p.label.toLowerCase().split(/[\s-]+/).some(w => w.length > 3 && t.split(/\s+/).includes(w)) || t.includes(p.label.toLowerCase()));
  const project = [['turret', 'turret'], ['table', 'table'], ['rail', 'rail'], ['track geometry', 'rail']].find(([w]) => t.includes(w));
  if (project && project[1] !== model.id) { open(project[1]); return `Showing ${model.info.title.toLowerCase()}.`; }
  if (part) { pick(part.id); return `Showing ${part.label.toLowerCase()}.`; }
  if (has('run', 'play', 'fold', 'fit', 'move', 'start')) { run(true); return 'Running.'; }
  if (project) return 'Already showing that project.';
  return 'Try: show table, take apart, put together, run, stop, read aloud, or a part name.';
}

// ---------- input ----------
$('tabs').append(...projects.map(([id, name]) => { const b = el('button', name); b.type = 'button'; b.dataset.id = id; b.onclick = () => open(id); return b; }));
$('motion').oninput = e => { run(false); motion = +e.target.value; model.setMotion(motion); };
$('explode').oninput = e => { explodeTo = +e.target.value; };
$('play').onclick = () => run(); $('spin').onclick = () => spin(); $('spin').setAttribute('aria-pressed', !calm);
$('cmd').onsubmit = e => { e.preventDefault(); $('reply').textContent = command($('say').value); $('say').value = ''; };
const ray = new THREE.Raycaster(); let down = null;
canvas.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; // that was a drag
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  pick(ray.intersectObject(model.root, true).find(h => h.object.userData.part)?.object.userData.part ?? null);
});

// ---------- frame loop ----------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  renderer?.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer?.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
const v = new THREE.Vector3(), tag = $('tag'), leader = $('leader'); let last = performance.now(), readAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (playing) {
    motion += dir * dt / model.seconds;
    if (model.id === 'turret') motion %= 1;
    else if (motion >= 1 || motion <= 0) { motion = Math.max(0, Math.min(1, motion)); dir = motion ? -1 : 1; run(false); }
    $('motion').value = motion; model.setMotion(motion);
  }
  if (Math.abs(explodeTo - explode) > .0005) { explode += (explodeTo - explode) * (calm ? 1 : Math.min(1, dt * 6)); model.explode(explode); }
  scan = Math.min(1, scan + dt / 1.4);
  clip.constant = scan < 1 ? -1 + scan * 5 : 100;
  sweep.visible = scan < 1; sweep.position.y = -1 + scan * 5; sweep.material.opacity = 1 - scan;
  if (!calm) { r1.rotation.y += dt * .15; r2.rotation.y -= dt * .08; }
  controls.update(dt);
  if (now - readAt > 80) { readAt = now; $('readout').replaceChildren(...model.readout().flatMap(([k, x]) => [el('dt', k), el('dd', x)])); }
  tag.hidden = !picked; leader.style.display = picked ? '' : 'none';
  if (picked) {
    model.root.updateMatrixWorld(true); model.anchor(picked, v).project(camera);
    const w = canvas.clientWidth, h = canvas.clientHeight, x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
    const tx = Math.max(8, Math.min(w - tag.offsetWidth - 8, x + 50)), ty = Math.max(8, Math.min(h - 40, y - 70));
    tag.style.transform = `translate(${tx}px,${ty}px)`;
    for (const [k, n] of Object.entries({ x1: x, y1: y, x2: tx, y2: ty + 28 })) leader.setAttribute(k, n);
  }
  renderer?.render(scene, camera);
}
if (renderer) renderer.localClippingEnabled = true;
new ResizeObserver(resize).observe(canvas); resize();
open(projects.some(p => '#' + p[0] === location.hash) ? location.hash.slice(1) : 'turret');
requestAnimationFrame(frame);
window.__app = { command, state: () => ({ id: model.id, picked, motion, explode, playing }) }; // used by check.py
