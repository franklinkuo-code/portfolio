// CalSol occupant cell viewer (binary STL, millimetres, Z up).
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';

export async function mount(host) {
  const res = await fetch(new URL('../assets/occupant-cell.stl', import.meta.url));
  if (!res.ok) throw new Error('model ' + res.status);
  const dv = new DataView(await res.arrayBuffer()), n = dv.getUint32(80, true), pos = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) pos[i * 9 + k] = dv.getFloat32(84 + i * 50 + 12 + k * 4, true);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.rotateX(-Math.PI / 2); geo.center(); geo.scale(.001, .001, .001); geo.computeVertexNormals(); geo.computeBoundingSphere();

  const canvas = host.querySelector('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 50), controls = new OrbitControls(camera, canvas);
  scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x7f9bb0, roughness: .6, metalness: .2, flatShading: true, side: THREE.DoubleSide })));
  scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 22), new THREE.LineBasicMaterial({ color: 0x59d8ff, transparent: true, opacity: .55 })));
  scene.add(new THREE.HemisphereLight(0xdff3ff, 0x0a1a2a, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2); key.position.set(3, 4, 5); scene.add(key);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false, autoRotate: !calm, autoRotateSpeed: 1.1 });
  canvas.style.touchAction = 'pan-y';
  const r = geo.boundingSphere.radius, dir = new THREE.Vector3(.75, .35, 1).normalize();
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const f = camera.fov * Math.PI / 360, d = r / Math.sin(Math.min(f, Math.atan(Math.tan(f) * camera.aspect)));
    if (camera.position.lengthSq()) dir.copy(camera.position).normalize();
    camera.position.copy(dir).multiplyScalar(d);
  };
  new ResizeObserver(resize).observe(host); resize();
  let seen = true; new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; }).observe(host);
  renderer.setAnimationLoop(() => { if (seen) { controls.update(); renderer.render(scene, camera); } });
  host.dataset.ready = n;
}
