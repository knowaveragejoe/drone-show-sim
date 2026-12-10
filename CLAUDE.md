# Drone show simulator

A browser tool that previews a drone light show in 3D.

`SPEC.md` is the source of truth for scope, terms, algorithms, and milestones.
Read it before any change.

Status: the simulator plays a storyboard of several formations. A formation can tilt forward and sideways. In its hold it can turn, sway, rock, and roll, all at the same time, and a light chase can run across it. The `animateTransform` elements of an SVG drawing move its parts in the hold, such as the blades of a propeller, and its `animate` elements make animated lights that blink and change color, at an animation speed that the user sets; the animations run whole cycles and end where they started, and the checks follow the parts. Each drone has its own light color: a formation has one color, a two-color gradient, or the colors of an SVG drawing. Targets are evenly spaced: a walk along curves, and farthest point optimization on surfaces. The spacing checks use an ellipsoid around each drone: the minimum spacing across and a larger vertical spacing up and down, for downwash. In the flight to a formation, the lights blend to the new colors, or they show an effect with its own settings: Dark, Glimmer, Starburst, Color wave, Bands, Pulse, Dissolve, or Speed glow. The landing has its own flight lights. A Preview button plays one flight again and again, and a click on a problem in the Checks panel moves the timeline to it and marks its drones. The ? key opens a list of the keyboard shortcuts. Keys 0 to 4 fly the camera to the views of the View menu, and F, or a double-click on a drone, focuses on the selected drone or formation. A click on a drone shows the drone card: what the drone does now, its position, speed, light, and grid cells; it sits under the Checks panel, or at the bottom of the 3D view on a phone. When a direct flight would bring drones too close, the fleet spreads out just enough, crosses, and closes up. The rows of the takeoff grid lift off to a hover layer one after another, and land the same way. The page has undo and redo, and it autosaves the show in the browser. A message at the bottom of the 3D view tells what a change, an undo, or a redo did, with an Undo or a Redo button. It works on phones and tablets: on a phone the sidebar is a sheet at the bottom of the screen, the 3D view takes touch gestures, and a (?) beside a label shows the explanation that a mouse user sees as a tooltip. The storyboard can duplicate a formation, and a grip on each row drags it to a new place. Each storyboard row shows a picture of its formation as the audience sees it, in its light colors. A readout over the timeline tells the time and the flight or the formation under the mouse, or at the playhead while it moves. The Project menu opens two demo shows from the `demos` folder, and it exports the show for real drones as Skybrush CSV files in a ZIP file, or as a VVIZ file for Finale 3D. On a first visit, a welcome card offers Showtime, the demos, and the editor. A project file, an OBJ model, or an SVG drawing that the user drops on the page opens as an import does. The 3D view shows a night sky, a field, hills, and a crowd in an audience area that a faint barrier marks. Its View menu flies the camera to the whole show, or to the selected formation from the front, the side, above, or the audience seat, and Showtime plays the show full screen from the audience seat. Milestone 41 made the planner, the export, the page, and the tests faster with the same results; the Performance section of `SPEC.md` gives the measurements. A GitHub Actions workflow runs the unit tests, the smoke test, and a type check on every push, and it deploys `main` to GitHub Pages only when all three pass. Dependabot keeps the versions of its actions up to date. `SPEC.md` lists the milestones, the known limits, and the future features.

## Hard constraints

- No runtime dependencies: no 3D library and no user interface framework. The type checker is a tool for development only: `npx` gets it, and the page never loads it.
- No build step. Plain JavaScript with native ES modules and JSDoc types.
- Raw WebGL2 for the 3D view.
- All URLs that the page loads are relative, so the site works from a GitHub Pages subpath. Only the link preview tags in the page head hold absolute URLs, because link crawlers need them.
- YAGNI: build only what the current feature needs.

## Conventions

- Units: meters, seconds, degrees.
- Axes: right-handed, Z up. The audience stands on the negative Y axis and looks toward positive Y.
- Put the explanation of a sidebar row in the `title` of the row, not of its control. The help buttons of a touch screen read it there. A test checks this.
- Use the terms from `SPEC.md` in code, interface text, and docs: drone, fleet, shape, target, formation, storyboard, takeoff grid, stop, transition, leg, spread, hold, tilt, turn, swing, sway, rock, roll, moving part, animated light, animation speed, light chase, flight lights, dark level, spark color, glimmer, starburst, color wave, pulse, dissolve, speed glow, color pattern, gradient, step, assignment, flight volume, hover layer, vertical spacing, spacing distance, audience seat, audience area, Showtime, drone card, message, focus, welcome card.
- Math modules stay pure: no DOM and no WebGL. Node runs their tests.
- Never change the project state in place. Each change makes a new state object. The undo history keeps old state objects as its steps.
- Random sampling uses the seeded generator, so results repeat.

## Commands

- Serve: `uv run python -m http.server 8000`, then open `http://localhost:8000/`.
- Unit tests: `npm test`. Needs Node 20 or later. No `npm install`.
- Smoke test: `npm run smoke`. Needs Chrome or Chromium. Set `CHROME_PATH` if the script does not find the browser.
- Type check: `npm run typecheck`. Runs TypeScript 7.0.2 in strict mode on the JSDoc types of `src/`. The first run downloads TypeScript to the npm cache. It writes no files.

## Workflow

- Develop without waiting for the owner to test. Check your own work at three levels:
  1. Run the unit tests after each change to a math module, and the type check after each change to `src/`.
  2. Run the smoke test after each change to the page.
  3. Take a headless browser screenshot only when a change needs a visual check. Do not use the browser for every small change. Keep screenshot scripts out of the repository.
- A check stops everything that it starts. A screenshot script serves the page with `serveSite()` from `tools/serve.js`, as the smoke test does, and closes the server and the browser in a `finally` block. Do not start a server in the background for checks: `python -m http.server` runs until something stops it, and a background job that nobody stops runs until the time limit of the session.
- In the cloud container, Chromium is at `/opt/pw-browsers/chromium` and Playwright is installed globally. WebGL2 runs there through software rendering.
- For a change to the layout, check a phone and a tablet too: Playwright device emulation (`iPhone 13`, `iPhone 13 landscape`, `iPad Mini`) and touch events through `Input.dispatchTouchEvent`. The page must not be wider than the screen.
- Work in milestones. Commit and push after each one.
- In the commit that finishes a milestone, add the milestone to `SPEC.md` and set the same number and the date in `src/version.js`. A test checks the number.
- `main` holds the last finished milestone. After each milestone push, move `main` forward to the work branch (a fast-forward) and push it too.
- The CI workflow (`.github/workflows/ci.yml`) runs on each push. After a push, check its result with the GitHub tools. A push to `main` deploys the site only when every check passes, so a red run on `main` means that the site still shows the milestone before. Fix it on the work branch and move `main` forward again.
- Do not weaken a check, or skip it, to make CI pass.
- A deploy that fails with "No artifacts named github-pages" while every check passed is a delay in GitHub's list of uploads, not a fault in the code. Run the failed jobs again.
- A new module in `src/` needs a `modulepreload` link in `index.html`. A test checks the list.
- Each demo in `demos/` must pass every check, and `src/demos.js` must list it. A test checks both. When a change to the planner breaks a demo, fix the demo or the change.
- When a design or technical decision changes, update `SPEC.md` and this file in the same commit. Update `README.md` when the controls or the commands change.
- Prose style: Simplified Technical English. Short sentences, active voice, one term per concept.
