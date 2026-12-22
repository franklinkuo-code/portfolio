// Concept model of the turret. Cyan parts work today; amber parts are planned.
import * as THREE from 'three';
import { Model, box, cyl, clip, AMBER, HOLO } from './kit.js';

export function build() {
  const m = new Model();
  m.part('pi', 'Raspberry Pi 5', 'Runs the vision code in Python and OpenCV on Linux. Working today.');
  m.part('cam', 'Webcam', 'Logitech Brio 100. Switching its format from YUYV to MJPG raised it from 5 to 30 fps at 720p.');
  m.part('track', 'Tracking view', 'The tracker finds what moved against a running-average background, then smooths the target’s (x, y).');
  m.part('pan', 'Pan servo', 'An MG90S servo that will turn the head left and right.', true);
  m.part('tilt', 'Tilt servo and bracket', 'A second MG90S that will tip the laser up and down.', true);
  m.part('laser', 'Aiming laser', 'Class 2, under 1 mW. It will only mark the target, and stays off at startup, when idle and after any crash.', true);
  m.part('driver', 'Servo driver', 'A PCA9685 board that will send steady position signals to both servos.', true);
  m.part('power', 'Servo power supply', 'A separate 5 V, 3 A supply, so servo current never runs through the Pi.', true);
  m.part('kill', 'Kill switch', 'A physical switch that will cut servo power no matter what the software is doing.', true);
  m.part('base', 'Base plate', 'Holds everything in one fixed position, so the camera-to-angle calibration stays valid.', true);

  const r = m.root;
  m.add('base', box(4.4, .1, 2.6), r, [0, .05, 0], [0, -.35, 0]);
  // Raspberry Pi: board, processor, ports, pins
  const pi = [-1.35, .22, .45], po = [-1.1, .25, .7];
  m.add('pi', box(1.36, .05, .9), r, pi, po);
  m.add('pi', box(.3, .07, .3), r, [pi[0] - .1, .28, pi[2]], po);
  for (const z of [-.28, 0, .28]) m.add('pi', box(.3, .24, .22), r, [pi[0] + .58, .36, pi[2] + z], po);
  m.add('pi', box(.95, .12, .09), r, [pi[0] - .15, .3, pi[2] - .38], po);
  // Camera on a fixed post
  m.add('cam', cyl(.05, 1.5), r, [-1.35, .85, -.75], [-.8, .7, -.5]);
  m.add('cam', box(.95, .4, .34), r, [-1.35, 1.75, -.75], [-.8, .7, -.5]);
  m.add('cam', cyl(.13, .12, 'z'), r, [-1.35, 1.75, -.53], [-.8, .7, -.5]);
  // Electronics
  m.add('driver', box(.95, .05, .42), r, [1.45, .2, .85], [.9, .2, .8]);
  m.add('driver', box(.2, .07, .2), r, [1.45, .26, .85], [.9, .2, .8]);
  m.add('power', box(.8, .4, .55), r, [1.6, .32, -.75], [1, .2, -.7]);
  m.add('kill', box(.42, .22, .42), r, [1.75, .22, .1], [1.3, .5, 0]);
  m.add('kill', cyl(.16, .16), r, [1.75, .42, .1], [1.3, .5, 0]);
  // Pan and tilt head
  m.add('pan', box(.42, .5, .24), r, [.2, .36, 0], [0, .15, 0]);
  m.add('pan', cyl(.1, .1), r, [.2, .66, 0], [0, .15, 0]);
  const pan = new THREE.Group(); pan.position.set(.2, .74, 0); r.add(pan);
  m.add('tilt', box(.8, .05, .4), pan, [0, 0, 0], [0, .55, 0]);
  for (const x of [-.38, .38]) m.add('tilt', box(.05, .75, .3), pan, [x, .38, 0], [Math.sign(x) * .25, .55, 0]);
  m.add('tilt', box(.24, .24, .5), pan, [.54, .55, 0], [.7, .55, 0]);
  const tilt = new THREE.Group(); tilt.position.set(0, .55, 0); pan.add(tilt);
  m.add('laser', box(.6, .3, .3), tilt, [0, 0, 0], [0, 1.05, 0]);
  m.add('laser', cyl(.09, .7, 'z'), tilt, [0, 0, .4], [0, 1.05, .3]);

  // Target, camera view and aiming beam
  const WALL = 4.2, target = new THREE.Group(); r.add(target);
  m.add('track', cyl(.13, .42), target); m.add('track', cyl(.05, .16), target, [0, .28, 0]);
  const line = (color, opacity) => new THREE.LineBasicMaterial({ color, transparent: true, opacity, clippingPlanes: [clip] });
  const frame = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector3(-.1 + x * 2.05, 1.75 + y * 1.153, WALL));
  const eye = new THREE.Vector3(-1.35, 1.75, -.47);
  r.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(frame), line(HOLO, .7)));
  r.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(frame.flatMap(f => [eye, f])), line(HOLO, .18)));
  const b = [[-.3, -.36], [.3, -.36], [.3, .5], [-.3, .5]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  target.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(b), line(0xffffff, 1)));
  const beamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const beam = new THREE.Line(beamGeo, line(AMBER, .95)); beam.frustumCulled = false; r.add(beam);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffe0b0 })); r.add(dot);

  let aim = { pan: 0, tilt: 0 }, exploded = 0;
  const pivot = new THREE.Vector3(.2, 1.29, 0), muzzle = new THREE.Vector3();
  const baseExplode = m.explode.bind(m);
  return Object.assign(m, {
    id: 'turret', camera: [6.6, 4, -5.2], focus: [0, 1.15, 1.4], motionLabel: 'Move target', seconds: 9,
    note: 'Concept model. Blue parts work today, amber parts are planned. Aiming is simulated.',
    explode(e) { exploded = e; baseExplode(e); beam.visible = dot.visible = e < .02; },
    setMotion(t) {
      const w = t * Math.PI * 2;
      target.position.set(-.1 + 1.5 * Math.sin(w), 1.7 + .5 * Math.sin(2 * w), WALL);
      const d = target.position.clone().sub(pivot);
      aim.pan = Math.atan2(d.x, d.z); aim.tilt = Math.atan2(d.y, Math.hypot(d.x, d.z));
      pan.rotation.y = aim.pan; tilt.rotation.x = -aim.tilt;
      muzzle.copy(d).normalize().multiplyScalar(.75).add(pivot);
      const hit = d.normalize().multiplyScalar((WALL - .13 - pivot.z) / d.z).add(pivot);
      beamGeo.setFromPoints([muzzle, hit]); dot.position.copy(hit);
    },
    update() {},
    readout: () => {
      const px = (target.position.x + .1 + 2.05) / 4.1 * 1280, py = (1.75 + 1.153 - target.position.y) / 2.306 * 720;
      // The camera faces +z, so its image x runs opposite to world x.
      return [['Target', `${(1280 - px).toFixed(0)}, ${py.toFixed(0)} px`], ['Pan', (aim.pan * 180 / Math.PI).toFixed(1) + '°'],
        ['Tilt', (aim.tilt * 180 / Math.PI).toFixed(1) + '°'], ['Laser', exploded < .02 ? 'On (simulated)' : 'Off']];
    },
    info: {
      title: 'Target-tracking laser turret', meta: 'Python, OpenCV, Raspberry Pi 5. In progress since fall 2026',
      lead: 'A camera turret that will find a small moving target and hold a low-power laser dot on it. The vision half works; the moving half is next.',
      specs: [['Camera speed', '30 fps'], ['Was', '5 fps'], ['Resolution', '1280 × 720'], ['Laser', 'Class 2, <1 mW']],
      sections: [
        ['Working now', ['Live motion tracking that boxes a moving object and outputs its (x, y).', 'A 6× frame rate gain. The camera’s raw format was limited by USB 2.0 bandwidth, so I switched it to compressed MJPG.']],
        ['What I learned', 'Comparing single frames only caught moving edges, so the box jittered. A running-average background captured the whole object. It still merges a hand with the bottle it holds, which is why object detection comes next.'],
        ['Next', ['YOLO object detection.', 'Pan-tilt servos and camera-to-angle calibration.', 'Closed-loop tracking with a hardware kill switch.']],
      ],
      link: ['See the code on GitHub', 'https://github.com/franklinkuo-code/mosquito-turret'],
    },
  });
}
