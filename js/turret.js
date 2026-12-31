// The turret as designed in CAD (mosquito-turret/cad/turret.step). Cyan parts work today; amber parts are planned.
import * as THREE from 'three';
import { Model, box, cyl, clip, AMBER, HOLO } from './kit.js';

const S = 1 / 70;                          // CAD millimetres to scene units
const PIVOT = [0, 61.5, 70], BORE = 27.5;  // tilt axis, and how far the laser sits above it (mm)
const WALL = 4.2, EYE = [0, 151, 23];      // target distance is shortened to fit the screen
const HALF_W = (WALL - EYE[2] * S) * Math.tan(25.8 * Math.PI / 180), HALF_H = (WALL - EYE[2] * S) * Math.tan(15.2 * Math.PI / 180);

export function build() {
  const m = new Model();
  m.part('pi', 'Raspberry Pi 5', 'Runs the vision code in Python and OpenCV on Linux. Working today.');
  m.part('cam', 'Webcam', 'Logitech Brio 100. Switching its format from YUYV to MJPG raised it from 5 to 30 fps at 720p.');
  m.part('track', 'Tracking view', 'The tracker finds what moved against a running-average background, then smooths the target’s (x, y).');
  m.part('pan', 'Pan servo', 'An MG90S servo that will turn the head left and right. One has been tested on the bench, but not in the mount.', true);
  m.part('tilt', 'Tilt servo and bracket', 'A second MG90S that will tip the laser up and down.', true);
  m.part('laser', 'Aiming laser', 'Class 2, under 1 mW, in a hardwood pinch clamp so it can be swapped. It will only mark the target, and stays off at startup, when idle and after any crash.', true);
  m.part('driver', 'Servo driver', 'A PCA9685 board that sends steady position signals to the servos. It has driven one servo on the bench.');
  m.part('power', 'Servo power input', 'Where a separate 5 V, 3 A supply plugs in, so servo current never runs through the Pi. Working on the bench.');
  m.part('kill', 'Kill switch', 'A physical switch that cuts servo power no matter what the software is doing. Measured at 0 V when off.');
  m.part('bread', 'Breadboard', 'Will hold the small circuit that switches the laser.', true);
  m.part('post', 'Camera post', 'A braced plywood post. It holds the camera still and above the head, so the head never blocks the view.', true);
  m.part('base', 'Base board', 'A 12 × 10 in plywood board that will hold everything in one fixed position, so the camera-to-angle calibration stays valid.', true);

  const r = new THREE.Group(); r.scale.setScalar(S); m.root.add(r);
  // Boxes are given as CAD ranges [x0, x1], [y0, y1], [z0, z1]. CAD z is up and -y faces the target.
  const at = (id, [a, b], [c, d], [e, f], out, parent = r, o = [0, 0, 0]) =>
    m.add(id, box(b - a, f - e, d - c), parent, [(a + b) / 2 - o[0], (e + f) / 2 - o[1], -(c + d) / 2 - o[2]], out);

  at('base', [-152.4, 152.4], [-127, 127], [0, 19.05], [0, -25, 0]);
  for (const x of [-136.5, 136.5]) for (const z of [-111, 111]) m.add('base', cyl(9.5, 12.7), r, [x, -6.35, z], [0, -25, 0]);
  at('post', [-38.1, 38.1], [0, 19.05], [19.05, 133.35], [0, 25, -30]);
  at('post', [-9.5, 9.5], [19.05, 57.15], [19.05, 95.25], [0, 25, -30]);
  at('cam', [-36.45, 36.45], [-20, 0], [137, 165.3], [0, 62, -30]);
  at('cam', [-17, 17], [0, 29.5], [99.35, 137], [0, 62, -30]);
  m.add('cam', cyl(8.5, 4, 'z'), r, [0, 151, 21], [0, 62, -30]);

  const po = [-60, 25, 0];
  at('pi', [-147, -91], [-30.5, 54.5], [25.4, 27], po);
  for (const [a, b] of [[-145, -129], [-126, -111], [-108, -93]]) at('pi', [a, b], [-33.2, -12], [27, 42.5], po);
  at('pi', [-126, -109], [14, 31], [27, 29.5], po);
  at('pi', [-97, -92], [-5, 47], [27, 35], po);
  at('driver', [105.3, 130.7], [-19.25, 43.25], [25.4, 27], [60, 25, 0]);
  for (const y of [-6, 6, 18, 30]) at('driver', [108, 116], [y - 4.5, y + 4.5], [27, 36], [60, 25, 0]);
  at('bread', [-82.5, 82.5], [63.5, 118.5], [19.05, 27.55], [0, 15, -60]);
  at('kill', [80, 136], [-108.5, -89.5], [19.05, 33], [40, 25, 50]);
  at('kill', [99, 117], [-104, -94], [33, 36.55], [40, 25, 50]);
  at('power', [95, 121], [-63, -49], [19.05, 32.55], [70, 25, 15]);
  m.add('power', cyl(5.5, 10, 'x'), r, [126, 25.8, 56], [70, 25, 15]);

  // Head. The bracket foot stays put; the pan group turns; the tilt group tips inside it.
  at('pan', [-19, 19], [-87, -53], [19.05, 24], [0, 12, 0]);
  m.add('pan', cyl(13, 3), r, [0, 25.5, 70], [0, 12, 0]);
  const O = [0, 0, 70], pan = new THREE.Group(); pan.position.set(...O); r.add(pan);
  at('pan', [-10.65, 21.65], [-76.1, -63.9], [30, 52.5], [0, 30, 0], pan, O);
  at('tilt', [-8, 19.4], [-81, -59], [31, 54], [-45, 45, 0], pan, O);
  at('tilt', [-14, 14.5], [-80.65, -48.35], [55.45, 67.65], [0, 60, 0], pan, O);
  const tilt = new THREE.Group(); tilt.position.set(0, PIVOT[1], 0); pan.add(tilt);
  at('tilt', [-20.5, 15.9], [-87, -53], [78.5, 81.05], [0, 75, 0], tilt, PIVOT);
  for (const [a, b] of [[-20.5, -18], [15.9 - 2.5, 15.9]]) at('tilt', [a, b], [-76, -64], [56.55, 78.5], [0, 75, 0], tilt, PIVOT);
  at('laser', [-12.7, 12.7], [-82.7, -57.3], [81.05, 100.1], [0, 105, 0], tilt, PIVOT);
  m.add('laser', cyl(3.5, 21, 'z'), tilt, [0, BORE, 0], [0, 105, 35]);

  // Target, camera view and aiming beam, in scene units
  const root = m.root, target = new THREE.Group(); root.add(target);
  m.add('track', cyl(.13, .42), target); m.add('track', cyl(.05, .16), target, [0, .28, 0]);
  const line = (color, opacity) => new THREE.LineBasicMaterial({ color, transparent: true, opacity, clippingPlanes: [clip] });
  const eye = new THREE.Vector3(...EYE).multiplyScalar(S);
  const frame = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector3(x * HALF_W, eye.y + y * HALF_H, WALL));
  root.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(frame), line(HOLO, .7)));
  root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(frame.flatMap(f => [eye, f])), line(HOLO, .18)));
  const b = [[-.3, -.36], [.3, -.36], [.3, .5], [-.3, .5]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  target.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(b), line(0xffffff, 1)));
  const beamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const beam = new THREE.Line(beamGeo, line(AMBER, .95)); beam.frustumCulled = false; root.add(beam);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffe0b0 })); root.add(dot);

  let aim = { pan: 0, tilt: 0 }, exploded = 0;
  const pivot = new THREE.Vector3(...PIVOT).multiplyScalar(S), o = BORE * S;
  const baseExplode = m.explode.bind(m);
  return Object.assign(m, {
    id: 'turret', camera: [8.8, 4.8, .5], focus: [0, 1, 1.15], motionLabel: 'Move target', seconds: 9,
    note: 'Drawn from the CAD. Blue parts work on the bench today, amber parts are planned. Aiming is simulated, and the target is drawn closer than it will be.',
    explode(e) { exploded = e; baseExplode(e); beam.visible = dot.visible = e < .02; },
    setMotion(t) {
      const w = t * Math.PI * 2;
      target.position.set(1.25 * Math.sin(w), eye.y - .1 + .4 * Math.sin(2 * w), WALL);
      const d = target.position.clone().sub(pivot), run = Math.hypot(d.x, d.z);
      aim.pan = Math.atan2(d.x, d.z);
      aim.tilt = Math.atan2(d.y, run) - Math.asin(o / Math.hypot(run, d.y)); // the laser sits above the tilt axis
      pan.rotation.y = aim.pan; tilt.rotation.x = -aim.tilt;
      const sp = Math.sin(aim.pan), cp = Math.cos(aim.pan), st = Math.sin(aim.tilt), ct = Math.cos(aim.tilt);
      const from = new THREE.Vector3(-sp * st * o, ct * o, -cp * st * o).add(pivot), way = new THREE.Vector3(sp * ct, st, cp * ct);
      const hit = way.clone().multiplyScalar((WALL - .13 - from.z) / way.z).add(from);
      beamGeo.setFromPoints([from.addScaledVector(way, 13 * S), hit]); dot.position.copy(hit);
    },
    update() {},
    readout: () => {
      // The camera faces +z, so its image x runs opposite to world x.
      const px = (HALF_W - target.position.x) / (2 * HALF_W) * 1280, py = (eye.y + HALF_H - target.position.y) / (2 * HALF_H) * 720;
      return [['Target', `${px.toFixed(0)}, ${py.toFixed(0)} px`], ['Pan', (aim.pan * 180 / Math.PI).toFixed(1) + '°'],
        ['Tilt', (aim.tilt * 180 / Math.PI).toFixed(1) + '°'], ['Laser', exploded < .02 ? 'On (simulated)' : 'Off']];
    },
    info: {
      title: 'Target-tracking laser turret', meta: 'Python, OpenCV, Raspberry Pi 5. In progress since fall 2026',
      lead: 'A camera turret that will find a small moving target and hold a low-power laser dot on it. The vision half works, and one servo has turned on the bench. The mount that aims it gets built next.',
      cad: 'https://claude.ai/artifact/JctZCJVxPT7AgzdZDDhaf1',
      specs: [['Camera speed', '30 fps'], ['Was', '5 fps'], ['Resolution', '1280 × 720'], ['Laser', 'Class 2, <1 mW']],
      sections: [
        ['Working now', ['Live motion tracking that boxes a moving object and outputs its (x, y).', 'YOLO object detection that finds a phone, the stand-in target, at about 10 fps on the Pi.', 'A 6× frame rate gain. The camera’s raw format was limited by USB 2.0 bandwidth, so I switched it to compressed MJPG.', 'One servo driven from Python through a PCA9685, on its own 5 V supply with a kill switch.']],
        ['What I learned', 'Comparing single frames only caught moving edges, so the box jittered. A running-average background captured the whole object. It still merges a hand with the bottle it holds, which is why I added object detection.'],
        ['Next', ['The two-servo pan-tilt mount and camera-to-angle calibration.', 'Closed-loop tracking.']],
      ],
      link: ['See the code on GitHub', 'https://github.com/franklinkuo-code/mosquito-turret'],
    },
  });
}
