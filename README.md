# Portfolio

Interactive 3D portfolio of three projects: a laser turret, a folding table and a rail alignment tool. Plain HTML, CSS and JavaScript with [Three.js](https://threejs.org) (bundled in `vendor/`), so there is no build step.

- Preview: `node serve.mjs`, then open http://127.0.0.1:8000
- Check: `uv run --no-project --with playwright python check.py turret` (also `table`, `rail`, `page`)
