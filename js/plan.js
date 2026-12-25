// Draws a track fit from above as SVG. Used by the home page and the case study.
const NS = 'http://www.w3.org/2000/svg';
export const svg = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text) e.textContent = text;
  return e;
};
const H = 470, y = v => H - 24 - v; // feet, north up
const path = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('L');

export function plan(host, pts) {
  host.setAttribute('viewBox', `0 0 930 ${H}`);
  const ties = svg('path', { class: 'ties' }), rails = svg('path', { class: 'rails' }), gap = svg('path', { class: 'railgap' });
  const bend = svg('path', { class: 'bend' });
  const dots = svg('g', { class: 'dots' }), marks = pts.map(p => svg('circle', { cx: p[0], cy: y(p[1]), r: 2.1 }));
  dots.append(...marks); host.replaceChildren(ties, rails, gap, bend, dots);
  return (fit, tol) => {
    const d = path(fit.line); for (const e of [ties, rails, gap]) e.setAttribute('d', d);
    bend.setAttribute('d', path(fit.line.filter(p => p[2] > 0)));
    if (tol) marks.forEach((m, i) => m.classList.toggle('miss', Math.abs(fit.off[i]) > tol));
  };
}

// Plays `show(i)` from the first fit to the last, once. Returns a function that stops it.
export function play(count, ms, show, done = () => {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { show(count - 1); done(); return () => {}; }
  let id, t0; const step = t => {
    t0 ??= t; const k = Math.min(1, (t - t0) / ms); show(Math.round((count - 1) * k));
    if (k < 1) id = requestAnimationFrame(step); else done();
  };
  id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
}
