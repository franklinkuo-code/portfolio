# Portfolio

Franklin Kuo's engineering portfolio: https://franklinkuo-code.github.io/portfolio/

- `/` home page with the projects
- `/rail/` rail alignment case study with a live fitting demo
- `/3d/` interactive 3D models of the turret, table and rail tool

Plain HTML, CSS and JavaScript with [Three.js](https://threejs.org) (bundled in `vendor/`), so there is no build step.

- Preview: `node serve.mjs`, then open http://127.0.0.1:8000
- Check: `uv run --no-project --with playwright python check.py home` (also `case`, `page`, `turret`, `table`, `rail`)
