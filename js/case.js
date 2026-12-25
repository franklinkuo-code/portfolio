// The live demo on the case study: fit made-up points, then grade the result like the real tool does.
import { survey, solve } from './fit.js';
import { plan, play, svg } from './plan.js';
const $ = id => document.getElementById(id), TOL = .2, BAR = .98, W = 930, CH = 190, MID = 88, FT = 90; // FT = chart px per foot
const sets = { clean: survey(), bad: survey({ from: 520, to: 700, shift: .7 }) };
let fits, draw, stop = () => {}, bars, pts;

const chart = $('chart'); chart.setAttribute('viewBox', `0 0 ${W} ${CH}`);
function axes() {
  chart.replaceChildren(svg('rect', { class: 'band', x: 0, y: MID - TOL * FT, width: W, height: 2 * TOL * FT }),
    svg('line', { class: 'zero', x1: 0, x2: W, y1: MID, y2: MID }));
  bars = pts.map((_, i) => svg('line', { class: 'bar', x1: (i + .5) * W / pts.length, x2: (i + .5) * W / pts.length, y1: MID, y2: MID }));
  chart.append(...bars);
}
function show(i, final = false) {
  const f = fits[i]; draw(f, TOL); $('step').value = i;
  bars.forEach((b, j) => {
    const o = f.off[j]; b.setAttribute('y2', MID - Math.max(-MID + 2, Math.min(MID - 2, o * FT)));
    b.classList.toggle('miss', Math.abs(o) > TOL);
  });
  const worst = Math.max(...f.off.map(Math.abs)), last = i === fits.length - 1;
  $('radius').textContent = f.R.toFixed(0) + ' ft'; $('spiral').textContent = f.Ls.toFixed(0) + ' ft';
  $('within').textContent = (Math.floor(f.inTol * 1000) / 10).toFixed(1) + '%'; $('worst').textContent = worst.toFixed(2) + ' ft';
  const v = $('verdict'), pass = f.inTol >= BAR; v.className = 'verdict ' + (last ? pass ? 'pass' : 'fail' : '');
  const text = !last ? 'Fitting' : pass ? 'Pass. The file is saved as track.xml.' : 'Fail. The file is renamed track.NOT-APPROVED.xml.';
  if (v.textContent !== text) v.textContent = text;
}
function load(id, animate = true) {
  stop(); pts = sets[id]; fits = solve(pts, TOL).kept; draw = plan($('track'), pts); axes();
  $('step').max = fits.length - 1;
  for (const b of document.querySelectorAll('[data-set]')) b.setAttribute('aria-pressed', b.dataset.set === id);
  if (animate) { show(0); stop = play(fits.length, 2200, show); } else show(fits.length - 1);
}
for (const b of document.querySelectorAll('[data-set]')) b.onclick = () => load(b.dataset.set);
$('step').oninput = e => { stop(); show(+e.target.value); };
load('clean', false);
