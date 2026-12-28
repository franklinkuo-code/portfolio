import { survey, solve } from './fit.js';
import { plan, play } from './plan.js';

// Track fit in the hero
const pts = survey(), { kept } = solve(pts, .2), draw = plan(document.getElementById('hero-track'), pts);
draw(kept[0]); setTimeout(() => play(kept.length, 2600, i => draw(kept[i])), 500);

// Clips loop on their own unless the visitor asked for less motion
if (matchMedia('(prefers-reduced-motion:reduce)').matches) document.querySelectorAll('video').forEach(v => { v.autoplay = false; v.pause(); });

// CalSol model: three.js is only downloaded when the viewer comes close to the screen
const host = document.getElementById('cell'), status = document.getElementById('cell-status');
new IntersectionObserver((e, o) => {
  if (!e.some(x => x.isIntersecting)) return;
  o.disconnect();
  import('./cell.js').then(m => m.mount(host)).then(() => { status.hidden = true; })
    .catch(() => { status.textContent = 'The 3D model could not load. It needs WebGL turned on in your browser.'; });
}, { rootMargin: '400px' }).observe(host);
