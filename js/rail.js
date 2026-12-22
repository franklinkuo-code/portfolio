// Rail alignment demo. Survey points are synthetic; the fit below really runs in the browser.
import * as THREE from 'three';
import { Model, clip } from './kit.js';

const TH = 50 * Math.PI / 180, D = 560, STEP = 4, TOL = .05, K = 1 / 125; // feet; K = scene units per foot

// Tangent, spiral, circular curve, spiral, tangent. Always meets the same two straight lines.
export function alignment(R, Ls) {
  const Lc = R * TH - Ls, bend = 2 * Ls + Lc, n = Math.ceil(bend / STEP), ds = bend / n;
  const heading = s => s < Ls ? s * s / (2 * R * Ls) : s < Ls + Lc ? Ls / (2 * R) + (s - Ls) / R : TH - (bend - s) ** 2 / (2 * R * Ls);
  let x = 0, y = 0; const c = [[0, 0, 1]];
  for (let i = 0; i < n; i++) {
    const h = heading((i + .5) * ds); x += Math.cos(h) * ds; y += Math.sin(h) * ds;
    const s = (i + 1) * ds; c.push([x, y, s <= Ls || s > Ls + Lc ? 1 : 2]);
  }
  const start = D + y / Math.tan(TH) - x, out = [];
  for (let s = 0; s < start; s += STEP) out.push([s, 0, 0]);
  for (const p of c) out.push([p[0] + start, p[1], p[2]]);
  const [ex, ey] = out.at(-1), left = D - Math.hypot(ex - D, ey);
  for (let s = STEP; s < left; s += STEP) out.push([ex + Math.cos(TH) * s, ey + Math.sin(TH) * s, 0]);
  return out;
}

function offsets(pts, line) { // signed distance from each point to the line
  let near = 1; // points are in order along the track, so only search close to the previous match
  return pts.map(([px, py]) => {
    let best = Infinity, sign = 1;
    for (let i = Math.max(1, near - 12), end = Math.min(line.length, near + 24); i < end; i++) {
      const [ax, ay] = line[i - 1], dx = line[i][0] - ax, dy = line[i][1] - ay, l2 = dx * dx + dy * dy;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
      const ox = px - ax - t * dx, oy = py - ay - t * dy, d = ox * ox + oy * oy;
      if (d < best) { best = d; near = i; sign = dx * oy - dy * ox < 0 ? -1 : 1; }
    }
    return Math.sqrt(best) * sign;
  });
}

function survey() { // seeded noise, so every visit shows the same points
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const line = alignment(640, 160), pts = []; let run = 0, next = 10;
  for (let i = 1; i < line.length - 1; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], l = Math.hypot(bx - ax, by - ay);
    while (run + l >= next) {
      const t = (next - run) / l, g = Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()) * .018;
      pts.push([ax + (bx - ax) * t - (by - ay) / l * g, ay + (by - ay) * t + (bx - ax) / l * g]); next += 10;
    }
    run += l;
  }
  return pts;
}

export function solve(pts) { // repeated sweeps, each finer around the best so far
  const kept = []; let best = null, tried = 0, dR = 60, dE = 6;
  // Radius and spiral length nearly cancel out, so sweep radius against E: how far the curve sits from the corner.
  const sec = 1 / Math.cos(TH / 2), E = (R, Ls) => R * (sec - 1) + Ls * Ls / (24 * R) * sec;
  for (let pass = 0; pass < 12; pass++) {
    const cr = best?.R ?? 560, ce = best ? E(best.R, best.Ls) : 60;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const R = cr + i * dR, Ls = Math.sqrt(Math.max(0, (ce + j * dE - R * (sec - 1)) * 24 * R / sec));
      if (Ls < 30 || R * TH - Ls < 40) continue;
      const line = alignment(R, Ls), off = offsets(pts, line), rms = Math.sqrt(off.reduce((a, o) => a + o * o, 0) / off.length);
      tried++;
      if (!best || rms < best.rms) {
        best = { R, Ls, line, off, rms, tried, inTol: off.filter(o => Math.abs(o) <= TOL).length / off.length };
        kept.push(best);
      }
    }
    dR /= 1.7; dE /= 2;
  }
  return { kept, tried };
}

export function build() {
  const m = new Model();
  m.part('points', 'Survey points', 'Made-up measurements every 10 ft along a track, with small random errors like a real survey.');
  m.part('tangent', 'Straight track', 'The straight sections on each side, called tangents.');
  m.part('spiral', 'Spirals', 'Transition sections where the curve tightens gradually, so a train isn’t thrown sideways.');
  m.part('curve', 'Circular curve', 'The middle section, which has one constant radius.');
  m.part('error', 'Error bars', 'How far each point sits from the fitted line. Heights are stretched so tiny errors are visible.');
  m.parts.get('spiral').color = 0x9fffd6; m.parts.get('curve').color = 0xd9c8ff; m.parts.get('error').color = 0xffb454;
  const pts = survey(), { kept, tried } = solve(pts);
  const cx = 460, cy = 215, at = ([x, y], h = 0) => new THREE.Vector3((x - cx) * K, h, -(y - cy) * K);
  const NAMES = ['tangent', 'spiral', 'curve'], tmp = new THREE.Object3D(), MAX = 900;

  const inst = (id, geo, n, out) => {
    const p = m.parts.get(id), mesh = new THREE.InstancedMesh(geo, p.fill, n);
    mesh.userData.part = id; mesh.frustumCulled = false; m.root.add(mesh); m.track(id, mesh, out); return mesh;
  };
  for (const id of m.parts.keys()) { const p = m.parts.get(id); p.fill.color.set(p.color).multiplyScalar(.55); p.fill.emissive.set(p.color); }
  const track = NAMES.map(id => inst(id, new THREE.BoxGeometry(1, 1, 1), MAX, [0, -.5, 0]));
  const dots = inst('points', new THREE.OctahedronGeometry(.045), pts.length, [0, 1.3, 0]);
  const bars = inst('error', new THREE.BoxGeometry(.022, 1, .022), pts.length, [0, .3, 0]);
  pts.forEach((p, i) => { tmp.position.copy(at(p, .34)); tmp.updateMatrix(); dots.setMatrixAt(i, tmp.matrix); });

  let shown = -1;
  function show(i) {
    if (i === shown) return; shown = i;
    const { line, off } = kept[i], n = [0, 0, 0];
    const put = (k, pos, ry, sx, sy, sz) => {
      if (n[k] >= MAX) return;
      tmp.position.copy(pos); tmp.rotation.set(0, ry, 0); tmp.scale.set(sx, sy, sz); tmp.updateMatrix(); track[k].setMatrixAt(n[k]++, tmp.matrix);
    };
    for (let j = 1; j < line.length; j++) {
      const a = at(line[j - 1]), b = at(line[j]), mid = a.clone().add(b).multiplyScalar(.5), d = b.clone().sub(a), len = d.length();
      if (len < 1e-6) continue;
      const ry = Math.atan2(-d.z, d.x), nx = -d.z / len, nz = d.x / len, k = line[j][2];
      for (const s of [-1, 1]) put(k, mid.clone().add(new THREE.Vector3(nx * s * .11, .05, nz * s * .11)), ry, len * 1.02, .05, .025);
      if (j % 3 === 0) put(k, mid, ry, .045, .03, .36);
    }
    track.forEach((t, k) => { t.count = n[k]; t.instanceMatrix.needsUpdate = true; t.computeBoundingSphere(); });
    tmp.rotation.set(0, 0, 0);
    pts.forEach((p, j) => {
      const h = Math.max(.004, Math.min(1.4, Math.abs(off[j]) * 3));
      tmp.position.copy(at(p, .42 + h / 2)); tmp.scale.set(1, h, 1); tmp.updateMatrix(); bars.setMatrixAt(j, tmp.matrix);
    });
    tmp.scale.set(1, 1, 1);
    bars.instanceMatrix.needsUpdate = true; bars.computeBoundingSphere();
  }
  return Object.assign(m, {
    id: 'rail', camera: [1.5, 5.6, 7.4], focus: [0, 0, 0], motionLabel: 'Fit the track', seconds: 6,
    note: 'Made-up survey data, fitted live in your browser. Track width is exaggerated.',
    setMotion(t) { show(Math.min(kept.length - 1, Math.floor(t * kept.length))); },
    update() {},
    anchor(id, v) {
      const mid = pts[Math.floor(pts.length / 2)], { line } = kept[shown];
      if (id === 'points') return dots.localToWorld(v.copy(at(mid, .34)));
      if (id === 'error') return bars.localToWorld(v.copy(at(mid, .5)));
      const k = NAMES.indexOf(id), seg = line.filter(p => p[2] === k);
      return track[k].localToWorld(v.copy(at(seg[Math.floor(seg.length * (k === 2 ? .5 : .25))], .06)));
    },
    readout: () => {
      const b = kept[shown];
      return [['Curve radius', b.R.toFixed(0) + ' ft'], ['Spiral length', b.Ls.toFixed(0) + ' ft'],
        ['Within 0.05 ft', (b.inTol * 100).toFixed(0) + '%'], ['Fits tried', `${b.tried} of ${tried}`]];
    },
    result: kept.at(-1),
    info: {
      title: 'Rail alignment tool', meta: 'Python, 2026. Built with AI assistance',
      lead: 'A tool that turns raw survey points into finished track geometry: straight lines, curves and the spirals that join them.',
      specs: [['Manual task', '2–4 weeks'], ['Points within 0.05 ft', '99%'], ['Checked every', '10 ft'], ['Exports to', 'Civil 3D']],
      sections: [
        ['The problem', 'Fitting track geometry to survey points by hand takes weeks of trial and error.'],
        ['How it works', ['Try many combinations of curve and spiral.', 'Measure how far every point sits from each candidate.', 'Search more finely around the best one until the fit is within tolerance.']],
        ['What comes out', 'An Excel report, a drawing and a LandXML file that imports straight into Civil 3D.'],
        ['About this demo', 'A simplified version with made-up points. The 99% figure is from the actual tool.'],
      ],
    },
  });
}
