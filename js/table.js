// Folding game table. Dimensions (inches) and linkage maths come from folding-game-table/table.py.
import * as THREE from 'three';
import { Model, box, cyl } from './kit.js';

const S = 0.05, HALF = 48, HEIGHT = 40, PLY = .75, RT = 1.5, RH = 3.5, LEG = 3.5, GAP = .0625;
const ZF = HEIGHT - PLY - RH, PX = RT + GAP + LEG / 2, PZ = HEIGHT - PLY - LEG / 2, PIN = ZF, BX = 9, BL = 9;

export function build() {
  const m = new Model();
  m.part('top', 'Plywood top', 'Two 4 ft × 4 ft halves of 3/4 in plywood form the 4 ft × 8 ft playing surface.');
  m.part('frame', '2×4 frame', 'A 2×4 frame on edge stiffens each half and leaves a pocket for the folded legs.');
  m.part('leg', 'Legs', 'Each leg is two 2×4s glued together and turns on one bolt. The top is rounded so it can swing under the plywood without hitting it.');
  m.part('bolt', 'Pivot bolts', 'One bolt per leg passes through the side rail and acts as the hinge pin.');
  m.part('cross', 'Crosspieces', 'A 2×4 ties each pair of legs together about 20 in up, so both legs fold as one piece.');
  m.part('arm', 'Locking arms', 'Two-bar metal arms go straight to hold each leg open, like a card table. The arm sizes here are estimated.');
  m.part('hinge', 'Centre hinges', 'Three 3 in hinges sit underneath the seam, so the undersides close against each other.');

  const pivots = [], arms = [];
  const body = new THREE.Group(); body.scale.setScalar(S); m.root.add(body);

  function half(side) {
    // Local x: -48 at the table end, 0 at the seam. z: -24..24.
    const h = new THREE.Group(), inner = new THREE.Group();
    h.position.y = PIN; inner.position.y = -PIN;
    h.add(inner); body.add(h);
    if (side) inner.rotation.y = Math.PI;
    const mid = PLY + RH;
    m.add('top', box(HALF, PLY, HALF), inner, [-24, HEIGHT - PLY / 2, 0], [-6, 16, 0]);
    for (const x of [-HALF + RT / 2, -RT / 2]) m.add('frame', box(RT, RH, HALF), inner, [x, HEIGHT - mid + RH / 2, 0], [-6, 5, 0]);
    for (const s of [-1, 1]) m.add('frame', box(HALF - 2 * RT, RH, RT), inner, [-24, HEIGHT - mid + RH / 2, s * (24 - RT / 2)], [-6, 5, 0]);
    const pv = new THREE.Group(); pv.position.set(-HALF + PX, PZ, 0); inner.add(pv); pivots.push(pv);
    const zl = 24 - RT - GAP - LEG / 2;
    // Leg profile: square post with a full round above the bolt.
    const sh = new THREE.Shape();
    sh.moveTo(-LEG / 2, -PZ); sh.lineTo(LEG / 2, -PZ); sh.lineTo(LEG / 2, 0); sh.absarc(0, 0, LEG / 2, 0, Math.PI); sh.lineTo(-LEG / 2, -PZ);
    const legGeo = new THREE.ExtrudeGeometry(sh, { depth: LEG, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -LEG / 2);
    for (const s of [-1, 1]) {
      m.add('leg', legGeo, pv, [0, 0, s * zl], [-6, -8, s * 6]);
      m.add('bolt', cyl(.4, 6.5, 'z', 16), inner, [-HALF + PX, PZ, s * (24 - 2.7)], [-6, 0, s * 18]);
      const z = s * (zl - LEG / 2 - .25);
      const grp = new THREE.Group(); inner.add(grp); m.track('arm', grp, [8, -3, -s * 5]);
      const len = Math.hypot(BX, PZ - (HEIGHT - PLY - .5) - BL) / 2;
      const bars = [0, 1].map(i => {
        const mk = new Model(); mk.parts = m.parts;             // share materials, no extra movement
        const n = m.parts.get('arm').objs.length;
        const b = mk.add('arm', box(len + .75, .75, .25), grp, [0, 0, z - s * i * .26]);
        m.parts.get('arm').objs.length = n;
        return b;
      });
      arms.push({ bars, len });
    }
    m.add('cross', box(RT, RH, 2 * (zl - LEG / 2)), pv, [0, 20 - PZ, 0], [-6, -8, 0]);
    for (const z of [-12, 0, 12]) m.add('hinge', box(1.1, .12, 3), inner, [-.62, ZF + .06, z], [0, -9, 0]);
    return h;
  }
  half(0); const right = half(1);
  for (const z of [-12, 0, 12]) m.add('hinge', cyl(.18, 3, 'z', 12), body, [0, PIN, z], [0, -9, 0]);

  const ease = t => t * t * (3 - 2 * t);
  let legDeg = 0, foldDeg = 0;
  return Object.assign(m, {
    id: 'table', camera: [5.6, 3.6, 6.6], focus: [0, 1.15, 0], motionLabel: 'Open to folded', seconds: 7,
    note: 'Legs fold first, then the table closes.',
    setMotion(t) {
      const a = ease(Math.min(1, t / .45)) * Math.PI / 2, f = ease(Math.max(0, (t - .5) / .5)) * Math.PI;
      legDeg = a * 180 / Math.PI; foldDeg = f * 180 / Math.PI;
      pivots.forEach(p => p.rotation.z = a);
      right.rotation.z = -f;
      body.position.x = f / Math.PI * HALF / 2 * S; // keep the folded table centred
      // Two-bar arm: ends are fixed to the table and the leg; the knee is where two equal bars meet.
      const top = [-HALF + PX + BX, HEIGHT - PLY - .5], low = [-HALF + PX + BL * Math.sin(a), PZ - BL * Math.cos(a)];
      const vx = top[0] - low[0], vy = top[1] - low[1], d = Math.hypot(vx, vy);
      for (const { bars, len } of arms) {
        const h = Math.sqrt(Math.max(0, len * len - d * d / 4));
        const knee = [(top[0] + low[0]) / 2 - vy / d * h, (top[1] + low[1]) / 2 + vx / d * h];
        [[low, knee], [knee, top]].forEach(([p, q], i) => {
          bars[i].position.x = (p[0] + q[0]) / 2; bars[i].position.y = (p[1] + q[1]) / 2;
          bars[i].rotation.z = Math.atan2(q[1] - p[1], q[0] - p[0]);
        });
      }
    },
    update() {},
    readout: () => [['Leg angle', legDeg.toFixed(0) + '°'], ['Table fold', foldDeg.toFixed(0) + '°']],
    info: {
      title: 'Folding game table', meta: 'SolidWorks and woodworking, summer 2026',
      lead: 'A full-size 4 ft × 8 ft game table that folds in half to store in a garage. I checked the fold in SolidWorks before cutting any wood.',
      cad: 'https://claude.ai/artifact/78indqKjLragW1vxJPiqSP',
      specs: [['Playing surface', '4 × 8 ft'], ['Height', '40 in'], ['Weight', '120 lb'], ['Folded thickness', '8.5 in']],
      sections: [
        ['The problem', 'The folded table had to fit a 9 in garage gap, yet still stand solidly when open. It folds to 8.5 in.'],
        ['What I worked out', ['Legs fold into the frame pocket, so they add no thickness.', 'Leg tops are rounded to clear the plywood as they turn, with flat bearing surfaces kept for stability.', 'Jointed arms lock each leg upright.']],
        ['About this model', 'Rebuilt from the finished table’s dimensions. The legs are drawn as solid square posts; the real ones are two 2×4s glued together. The arms, bolts and hinge details are estimated, with the hinges set flush into the frame.'],
      ],
    },
  });
}
