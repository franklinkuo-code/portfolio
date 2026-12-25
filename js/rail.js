// Rail alignment demo. Survey points are synthetic; the fit below really runs in the browser.
import * as THREE from 'three';
import { Model } from './kit.js';
import { survey, solve } from './fit.js';

const K = 1 / 125; // scene units per foot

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
      title: 'Rail alignment tool', meta: 'Python, 2026. Designed, directed and tested by me, using AI to help write the code',
      lead: 'A tool that turns raw survey points into finished track geometry: straight lines, curves and the spirals that join them.',
      specs: [['Manual task', '2–4 weeks'], ['Best survey track', '99.25%'], ['Pass mark', '98% in 0.20 ft'], ['Exports to', 'Civil 3D']],
      sections: [
        ['The problem', 'Fitting track geometry to survey points by hand takes weeks of trial and error.'],
        ['How it works', ['Try many combinations of curve and spiral.', 'Measure how far every point sits from each candidate.', 'Search more finely around the best one until the fit is within tolerance.']],
        ['What comes out', 'An Excel report, a drawing and a LandXML file for Civil 3D.'],
        ['About this demo', 'A simplified version with made-up points. The 99.25% figure is from the actual tool: points within 0.20 ft on its best field-survey track.'],
      ],
      link: ['Read the full case study', '../rail/'],
    },
  });
}
