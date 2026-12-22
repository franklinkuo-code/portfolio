// Shared helpers: hologram-style materials and the "part" bookkeeping every model uses.
import * as THREE from 'three';
export const HOLO = 0x59d8ff, AMBER = 0xffb454;
export const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100); // hides everything above it (scan-in)

export class Model {
  constructor() { this.root = new THREE.Group(); this.parts = new Map(); this.movers = []; }

  part(id, label, desc, next = false) {
    const color = next ? AMBER : HOLO;
    const p = {
      id, label, desc, next, objs: [], color,
      fill: new THREE.MeshStandardMaterial({ color: next ? 0x4a3414 : 0x12405c, emissive: color, emissiveIntensity: .07,
        roughness: .45, metalness: .3, transparent: true, opacity: next ? .5 : .82, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, clippingPlanes: [clip] }),
      line: new THREE.LineBasicMaterial({ color, transparent: true, opacity: .85, clippingPlanes: [clip] }),
    };
    this.parts.set(id, p);
    return p;
  }

  // Add geometry to a part. `out` is the direction and distance it moves when taken apart.
  add(id, geo, parent = this.root, pos = [0, 0, 0], out = [0, 0, 0]) {
    const p = this.parts.get(id);
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(geo, p.fill);
    mesh.userData.part = id;
    g.add(mesh, new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), p.line));
    g.position.set(...pos);
    parent.add(g);
    this.track(id, g, out);
    return g;
  }

  track(id, obj, out) {
    this.parts.get(id).objs.push(obj);
    this.movers.push({ obj, base: obj.position.clone(), out: new THREE.Vector3(...out) });
  }

  explode(e) { for (const m of this.movers) m.obj.position.copy(m.base).addScaledVector(m.out, e); }

  highlight(id) {
    for (const p of this.parts.values()) {
      const on = p.id === id, other = id && !on;
      p.fill.emissiveIntensity = on ? .6 : .07;
      p.fill.opacity = on ? .95 : (p.next ? .5 : .82) * (other ? .55 : 1);
      p.line.color.set(on ? 0xffffff : p.color);
      p.line.opacity = other ? .4 : .85;
    }
  }

  // World position of a part's first piece, used to anchor its label.
  anchor(id, target) {
    const p = this.parts.get(id);
    return new THREE.Box3().setFromObject(p.objs[0]).getCenter(target);
  }
}
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const cyl = (r, h, axis = 'y', seg = 28) => {
  const g = new THREE.CylinderGeometry(r, r, h, seg);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return g;
};
