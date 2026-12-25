# Portfolio

- Home: `index.html`, `js/home.js` (hero track), `js/cell.js` (CalSol viewer). Case study: `rail/index.html`, `js/case.js`. Both use `site.css`.
- 3D page: `3d/index.html` and `3d/style.css`. `js/main.js`: scene, controls, commands. `js/kit.js`: part and material helpers. One file per model: `turret.js`, `table.js`, `rail.js` (3D model and its text).
- `js/fit.js`: track fitting maths shared by all three pages. `js/plan.js`: draws it from above.
- Old links such as `/portfolio/#rail` redirect to `/3d/#rail`, so never use `turret`, `table` or `rail` as section ids on the home page.
- Every claim must match a measured number. Planned turret parts stay marked as planned (`next = true`); flip them when they work.
- Rail tool: keep field survey results (0.20 ft) separate from design point results (0.05 ft). Demo data is synthetic. Never add employer files, data, code, or the names of the employer, clients or locations, here or in commit messages.
- No phone number or graduation year. `assets/Franklin_Kuo_Resume.pdf` is the public version built by `resume/build.sh` in engineering-recruiting: never swap in the regular resume, which has the phone number and employer names.
- After changes, run all six `check.py` parts in parallel and look at `shots/`. `make_stills.py` remakes the two preview images.
