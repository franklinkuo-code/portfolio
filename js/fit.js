// Track fitting maths, shared by the 3D model, the home page and the case study. All survey points are synthetic.
const TH = 50 * Math.PI / 180, D = 560, STEP = 4; // feet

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

// `bad` shifts a stretch of points sideways, like a bumped instrument.
export function survey(bad = null) { // seeded noise, so every visit shows the same points
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const line = alignment(640, 160), pts = []; let run = 0, next = 10;
  for (let i = 1; i < line.length - 1; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], l = Math.hypot(bx - ax, by - ay);
    while (run + l >= next) {
      const t = (next - run) / l, g = Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()) * .018 + (bad && next >= bad.from && next <= bad.to ? bad.shift : 0);
      pts.push([ax + (bx - ax) * t - (by - ay) / l * g, ay + (by - ay) * t + (bx - ax) / l * g]); next += 10;
    }
    run += l;
  }
  return pts;
}

export function solve(pts, tol = .05) { // repeated sweeps, each finer around the best so far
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
        best = { R, Ls, line, off, rms, tried, inTol: off.filter(o => Math.abs(o) <= tol).length / off.length };
        kept.push(best);
      }
    }
    dR /= 1.7; dE /= 2;
  }
  return { kept, tried };
}
