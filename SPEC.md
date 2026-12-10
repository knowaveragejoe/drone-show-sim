# Drone show simulator: specification

Status: the simulator plays a show of several formations. A formation can tilt, turn, sway, rock, and roll, the animations of an SVG drawing can move its parts and change its lights, its drones can have their own colors, and a light chase can run across it. The Project menu opens two demo shows. The 3D view shows a night sky, a field, hills, and a crowd, and Showtime plays the show full screen from the crowd. `README.md` tells how to run and publish it.

## Purpose

A browser tool that previews a drone light show in 3D.
The drones take off from a ground grid, fly to each formation of a storyboard in turn, and land.

The tool is visual-first.
It uses real units and real drone limits, so a flyable export can come later.

## Terms

The fleet works like a marching band.
A formation is a picture that the band makes on the field.
The storyboard is the list of pictures of the show.
The assignment is the drill chart: it gives each marcher one spot.
A transition is the march between two pictures, and all marchers move on the same count.
When the march would bring two marchers too close, the band first opens its ranks, then crosses, then closes its ranks at the new picture.
In some pictures, a few marchers walk a small figure in place while the others stand still, like the sails of a windmill. Those marchers are a moving part.
Each marcher carries a lantern. The flight lights say what the lanterns do on the march: they stay lit and change color, or the band covers them and uncovers them at the new picture.
In some pictures, a few lanterns blink or change color on the count while the band stands, like the lights of a shop sign. Those lanterns are animated lights.

| Term | Meaning |
|---|---|
| Drone | One aircraft with one colored light. |
| Fleet | All drones in the show. |
| Shape | The geometry that a formation is made from: a built-in shape, an imported OBJ model, or an imported SVG drawing. |
| Candidate cloud | A dense set of points on a shape. The sampler picks targets from it. |
| Target | One position in a formation. Each drone gets one target. |
| Formation | One static picture made of drones: a shape plus its size, position, and color. |
| Storyboard | The ordered list of formations in a show. |
| Takeoff grid | The ground positions where the drones start, and where they land. |
| Hover layer | The takeoff grid lifted straight up to the hover height. The rows of the grid lift off to it one after another, and the fleet flies on from it as from a stop. The landing comes back to it, and the rows descend one after another. |
| Stop | A place where the fleet rests: the takeoff grid or a formation. |
| Transition | The flight from one stop to the next. It has one leg, or more when the fleet spreads out. |
| Leg | One straight flight of the whole fleet. All drones start and stop together. |
| Spread | A grown copy of a stop. When a direct flight brings drones too close, the fleet spreads out, crosses, and closes up. |
| Hold | The time that the fleet stays at a stop. |
| Tilt | A fixed lean of a formation: forward, toward the audience, and sideways, to the right as the audience sees it. Part of its pose, like the yaw. |
| Turn | A slow rotation of a formation about its own axis during its hold, one way. The formation turns as one rigid body. |
| Swing | A rotation back and forth during the hold that ends where it started. There are three swings: sway, rock, and roll. |
| Sway | A swing about the formation's own axis, like a slow head shake. |
| Rock | A swing toward the audience and back, like a nod. |
| Roll | A swing to the left and to the right as the audience sees it. |
| Moving part | Outlines of an SVG drawing that an animation of the drawing moves, such as the blades of a propeller. In the hold, the drones on a moving part follow the animation, and the other drones stay where they are. |
| Animated light | Outlines of an SVG drawing whose color or opacity an animation of the drawing changes, such as the blinking lights at the arm tips of a quadcopter. In the hold, the drones on those outlines change their color and their brightness with the animation. |
| Animation speed | The speed of the animations of a formation, its moving parts and its animated lights, as a share of their speed in the drawing. |
| Light chase | Bright bands that travel across a formation during its hold, like the bulbs of a theater marquee. The drones do not move; only their brightness changes. |
| Flight lights | What the drone lights do in the flight to a formation: they blend to the new colors, or they show an effect: Dark, Glimmer, Starburst, or Color wave. The landing has flight lights of its own, the landing lights. |
| Spark color | The color of the twinkles of a glimmer and of the hot flash of a starburst. |
| Dark level | The brightness of the lights in a flight whose effect turns them down, as a share of full brightness: in a dark flight, between the twinkles of a glimmer, and after the embers of a starburst. 0 turns them off. |
| Audience seat | The place in the crowd where the Audience view and Showtime put the camera: at eye height, 10 m behind the front row of the crowd. |
| Audience area | The part of the field where the crowd stands, with 2 m of room around it. A faint barrier marks its edge. |
| Showtime | A mode that hides the panels and plays the whole show full screen, from the audience seat. |
| Drone card | A small panel over the 3D view that shows the selected drone: what it does, where it is, its speed, its light, and its cells of the takeoff grid. |
| Focus | A move of the camera that keeps its direction and brings the selected drone, or the selected formation, to the middle of the view. |
| Message | A short line at the bottom of the 3D view that tells what a change did, or what an undo or a redo took back. A message about a change of the project has an Undo or a Redo button. |
| Welcome card | The card that the page opens with on a first visit. It offers Showtime, the demos, and the editor. |
| Color pattern | How the drones of a formation get their light colors: one solid color, a gradient, or the drawing colors of an SVG drawing. |
| Gradient | A blend from the formation color to a second color across the formation: rising, across, or outward. |
| Step | One transition and the hold after it. A show is a list of steps. |
| Assignment | The mapping from each drone to one target. The drill chart. |
| Flight volume | The cube that the drones must stay inside. |
| Vertical spacing | The smallest distance between two drones when one is straight above the other. A drone pushes air down (its downwash), so a drone under it needs more room than a drone beside it. |
| Spacing distance | The distance that the spacing checks use: the distance between two drones with the height difference times minimum spacing ÷ vertical spacing. It compares with the minimum spacing. |

Formation, transition, and storyboard are the terms that Skybrush uses.

## Decisions

| Topic | Decision |
|---|---|
| Purpose | Visual-first preview with real units. No flyable export yet. |
| Platform | Browsers with WebGL2 on a computer, a tablet, or a phone. On a phone the sidebar is a sheet at the bottom of the screen, and every control works with touch. |
| Rendering | Raw WebGL2. No 3D library. |
| Language | Plain JavaScript, native ES modules, JSDoc types. No build step. |
| Runtime dependencies | None. |
| Fleet size | 1 to 1,000 drones. Default 100. |
| Shape inputs | Built-in shapes, OBJ models, and SVG drawings. |
| Drone placement | Even spread over the surface of a 3D shape, or along the outlines of a flat shape and of an SVG drawing. |
| Show | Takeoff, 1 to 20 formations in storyboard order, and a landing that the user can turn off. The rows of the takeoff grid lift off to a hover layer one after another, and land the same way, as real shows do. |
| Color | Each drone has its own light color. A formation has a color pattern: one solid color, a gradient of two colors (Rising, Across, or Outward), or, for an SVG drawing, the colors of the drawing. In a transition each drone blends from its old color to its new color. |
| Hold motion | Each formation can have a fixed tilt, forward and sideways. In its hold it can turn, sway, rock, and roll, all at the same time. The turn lets the audience see the depth of the shape. Each swing ends where it started. |
| Moving parts | The `animateTransform` elements of an SVG drawing move its parts in the hold (stage 8a). The drawing file holds the animation, so a text editor or an SVG editor can make one, and a browser can show it. An Animation speed setting scales the speed. The parts start and stop at rest, and they end the hold where they started, so the flights do not change. |
| Animated lights | The `animate` elements of an SVG drawing change the colors and the opacities of its outlines in the hold (stage 9c), with the Drawing colors pattern. They use the clock and the Animation speed of the moving parts. The lights come in at the start of the hold and go out at its end, so the flights show the drawing at rest. They change only the lights, never the flights or the checks. |
| Light chase | Each formation can run a light chase in its hold: Around, Rising, or Across, with a number of bands and a speed. |
| Flight lights | Each formation sets what the lights do in the flight to it: Blend, Dark, Glimmer, Starburst, or Color wave. The landing has its own setting. An effect changes only the lights, never the flights or the checks. |
| Scenery | A night sky with stars, a field, hills on the horizon, and a crowd at the audience line. They show the place and the scale of the show. The editor shows them too, with a faint grid on the field. |
| Showtime | A Showtime button plays the whole show full screen from the audience seat. The camera follows the show. |
| Drone list | A list with live data, in its own sidebar tab. Select a drone to highlight it and its route. |
| Path display | The paths of the current step, faint. The route of the selected drone, bright. A toggle hides the faint paths. |
| Spacing conflict | Markers and readouts warn. A Fit button sets the smallest safe size. |
| Downwash | A vertical spacing, separate from the minimum spacing. The two make an ellipsoid of room around each drone. |
| Crossing conflict | When a direct flight brings drones too close, the fleet spreads out, crosses, and closes up. A setting turns this off. |
| Flight volume | A cube with one size value and a position. The view draws it. A check counts the drones that leave it. |
| Saving | Autosave in browser storage. Export and import of a JSON project file. |
| Demos | Demo shows as project files in the `demos` folder. The Project menu opens them. Each one passes every check. |
| Export for drones | A ZIP file of Skybrush CSV files, one per drone, for the software that flies real drones. |
| Undo | Undo and redo of every change to the project. Quick changes of one field make one step. |
| Tests | Node unit tests for the math. One headless browser smoke test. |
| Hosting | GitHub Pages from the repository root. |

## World model

- Units are meters and seconds. The user interface shows angles in degrees.
- Axes are right-handed with Z up. The ground is the plane `z = 0`.
- The audience stands on the negative Y axis and looks toward positive Y. X points to the right of the audience.
- The takeoff grid is centered on the origin.

### Default settings

| Setting | Default |
|---|---|
| Drone count | 100 |
| Maximum horizontal speed | 8 m/s |
| Maximum climb speed | 3 m/s |
| Maximum descent speed | 3 m/s |
| Maximum acceleration | 4 m/s² |
| Minimum spacing | 2 m |
| Vertical spacing | 3 m |
| Takeoff grid spacing | 3 m |
| Hover height | 10 m |
| Row delay | 0.5 s |
| Flight volume size | 120 m |
| Flight volume position | Centered on the origin, floor on the ground |
| Storyboard | A 40 m sphere, a 100 m heart, and a 50 m torus. Each has its center at 60 m and a hold of 10 s. The sphere turns at 6°/s, the torus at −6°/s. The heart is flat, so it does not turn; it runs a light chase around its outline instead, with 5 bands at 0.25 laps/s, and it rocks 5° toward the audience and back. The torus leans 20° toward the audience, and it has an outward gradient from orange on its inner ring to pink on its outer ring. |
| Landing | On |
| Flight lights and landing lights | Blend, with a dark level of 0 |

The limits are starting values in the range that show design tools use.
They do not come from one drone model.
The user can edit every value.

The default show passes every check with 100 drones.

### Flight volume

The flight volume is a cube with sides along the world axes.
One size value sets its edge length.

`x` and `y` set the center of the cube. `z` sets the height of its floor.
A larger size grows the cube up and out from the middle of its floor.
A cube that stands on the ground then stays on the ground.

The view draws the 12 edges of the cube.
The edges turn red when a drone leaves the cube.

## How the simulator computes a show

A show is a list of steps.
In each step the fleet flies to a stop and then holds there.
The stops are the formations in storyboard order, and then the takeoff grid again when the show ends with a landing.

Each stage below is a pure function of its inputs.
The planner stores the results of the slow stages and runs a stage again only when one of its inputs changes.

### 1. Shape to candidate cloud

Each shape produces 40,000 points in unit space.
In unit space the shape is centered on the origin and its largest extent is 1.
A seeded random number generator makes the points, so the same project always gives the same result.

A shape is a surface or a curve:

- The points of a surface are random and spread evenly over its area.
- The points of a curve are in order along the curve, one curve after the other. The curves are cut into 40,000 slices of equal length, and each slice gets one point at a random place in it. Points that are fully random would leave gaps of about ten times the mean gap. Stage 2 needs points with no large gaps, because each target is one of the points.

Built-in shapes are small generator functions.
There are seven: sphere, cube, torus, disc, ring, helix, and heart.
The sphere, cube, torus, and disc are surfaces. The ring, helix, and heart are curves. A curve finds places of equal length on it from a table of 4,096 straight pieces.
The disc, ring, and heart are flat. They stand upright and face the audience.
An OBJ model is a surface. An SVG drawing is curves.

For an OBJ file, the simulator does these steps:

1. Parse the vertices and faces. Split each face with more than three corners into triangles.
2. Convert the up axis to Z. OBJ files usually use Y up, so Y is the default. The user can select Z.
3. Center the model and scale it to unit size.
4. Pick random points on the triangles. A larger triangle gets more points in proportion to its area.

The parser ignores materials, textures, and normals.

For an SVG file, the simulator does these steps:

1. Read the elements with a small tag reader in plain JavaScript. The reader needs no DOM, so Node can test it.
2. Read the outlines of `path`, `rect` (also with round corners), `circle`, `ellipse`, `line`, `polyline`, and `polygon`.
3. Read all path commands, also arcs and the short forms. Curves and arcs become short straight segments.
4. Apply the `transform` of each element and of its groups.
5. Read the `animateTransform` elements. The outlines under an element whose transform an animation moves are a moving part (stage 8a). Read the `animate` and `animateColor` elements of colors and opacities: they make animated lights (stage 9c). The reader places the drawing as it is at the start of its animations.
6. Skip the contents of elements that the browser does not draw where they stand, such as `defs`, `clipPath`, and `mask`, and elements with `display: none`.
7. Give each outline a color: its stroke color, or its fill color when its stroke has no color. A stroke with a color animation has a color: the first key of the animation that has light. The reader takes `stroke`, `fill`, and `color` (for `currentColor`) from attributes, from the `style` attribute, and from the groups around the element. The `style` attribute wins over an attribute. It reads `#rgb`, `#rrggbb` (also with alpha), `rgb()`, `rgba()`, and the basic CSS color names. An outline with `none`, a gradient, or an unknown value has no color.
8. Center the drawing and scale it to unit size. It stands upright in the XZ plane and faces the audience. SVG y points down, so the reader turns it to point up.
9. Pick points along the outlines, in order, one in each slice of equal length. A longer outline gets more points in proportion to its length. Each point gets the color of its outline. A point on a moving part also gets its place in the frame of the part.

Like a browser, the path reader stops at the first error in path data and keeps what it read before it.
The drones go on the outlines only, also for a filled shape.

### 2. Candidate cloud to targets

Each target is one point of the cloud, so it is on the shape, and it has the color of that point.
The aim is an even spacing: the closest pair of targets should be as far apart as the shape allows. Fit sizes a formation by its closest pair, so a more even spacing gives a smaller formation, shorter flights, and a shorter show.

Think of 40,000 grains of sand on the shape.
The sampler keeps the grains that are as far apart as possible.

**A surface** gets two steps:

1. Farthest point sampling. The sampler starts with one point. At each step it picks the point that is farthest from all picked points.
2. Farthest point optimization. Each pick in turn moves to the point within half the median spacing of it that is farthest from all other picks, when that point is farther than its place now. This repeats until no pick moves, or for 30 passes. It usually stops after about 10 passes.

A move never brings two picks closer than the smallest spacing before it, so the smallest spacing can only grow.
Farthest point sampling alone gives a closest pair of about 0.7 of a perfect hexagonal spacing. The optimization adds 7 to 18 percent. A larger cloud would let it add more, but it would take more time.

**A curve** gets a walk. The walk goes through the points in order and keeps each point that is at least a spacing `s` from every point that it kept before. A bisection finds the largest `s` that keeps one point per drone, to 0.1 percent.
Along a curve, neighbors are then close to `s` apart. Where a curve comes back near itself, at a cusp such as the top and the bottom of the heart, or near another outline, the walk skips the points that are too close. The closest pair of targets is at least `s`. On a ring, a helix, or the heart this is 0.97 to 1.0 of the ideal spacing (the length divided by the drone count). Farthest point sampling alone gave 0.5 to 0.9 on curves: it halves some gaps and leaves the others.

The targets depend on the drone count. A change of count gives new, evenly spread targets.
The planner stores the targets of each shape and drone count.

The farthest point sampler uses a grid of cells, about 8 candidates per cell.
Each candidate keeps its squared distance to its nearest pick. After a pick, no candidate is farther from its nearest pick than the farthest candidate, so a new pick can only change the candidates within that distance of it.
A pick visits only the cells within that distance. Each cell keeps its farthest candidate, so the search for the next pick visits one value per cell.
The picks are the same as those of a plain search of every candidate, also for ties: of candidates at the same distance, the one with the lowest index wins.
The first N picks are the same for every larger N, so the sampler picks only as many as it needs, and picks more from where it stopped.

The optimization and the walk use hashes of grid cells. The walk first checks the point that it kept last, which rejects most points with one distance check.
The optimization keeps a copy of the cloud in cell order, so the points of a cell are next to each other in memory.
A pick that did not move skips the next passes until a pick near it moves, because nothing near it has changed. Most picks stop after a few passes, so most of the work is in the first passes.
Each pick near the moving pick counts once. Two cells can share one list of the hash, so a search can find a pick twice. Before milestone 41 the list of near picks had room for one entry per pick, so the copies could push a pick out of the list. With 10 drones or fewer, a pick could then move onto a neighbor that it did not see, and two picks could even share a point.
At 1,000 drones the optimization takes about 20 to 40 ms per surface (50 to 85 ms before milestone 41), and the walk about 20 to 35 ms per curve.

### 3. Place the formation

The simulator scales each unit point by the formation size. This gives the body of the formation: its points in its own axes, about its center.
It then rotates each point about the center and moves it to the formation center, which is above the origin at the center height.

The rotation has three parts, in this order:

1. The yaw turns the formation about its own vertical axis.
2. The sideways tilt leans its top to the right as the audience sees it: a rotation about the Y axis.
3. The forward tilt leans its top toward the audience: a rotation about the X axis.

So a tilted formation keeps leaning toward the audience while it turns about its own tilted axis.
A rotation keeps every distance between two points, so the tilt does not change the spacing.
The assignment key names the yaw and both tilts, so a tilt change needs new assignments for the transitions before and after the formation.

### 4. Check the spacing

A drone pushes air down. A drone in that downwash, under another drone, gets less lift and shakes. So the room that a drone needs is an ellipsoid: the minimum spacing across, and the vertical spacing up and down.
All spacing checks use the spacing distance: the distance between two drones with the height difference times `k = minimum spacing ÷ vertical spacing`. Two drones are too close when the spacing distance is below the minimum spacing, which is the same as one drone inside the ellipsoid of the other. With the defaults, a drone straight above another needs 3 m, and a drone beside it needs 2 m.
The planner gets the spacing distance from copies of the points with each height times `k`. That scale is linear, so a straight flight on the copies is still straight, all drones still share one progress value, and every exact check of stage 7 and stage 7a works on the copies as it is. A shrink or growth of a stop is still a uniform scale on the copies too.

For each formation, the simulator finds the smallest spacing distance between any two targets.
A grid of cells finds it. Two points that are closer than the cell size are in the same cell or in cells side by side, so the search checks only those pairs. When the closest pair that it finds is not closer than the cell size, a closer pair could be farther apart in the grid, so the search starts again with larger cells. The result is the same as a check of every pair. Below 64 points, the check of every pair is faster, so it is used.
The readout shows this distance in red when it is below the minimum spacing.
A turn about the vertical axis does not change any height difference. A tilt, a rock, a roll, and a turn about a tilted axis do. With a vertical spacing that is not the minimum spacing, the spacing of a formation that leans in its hold is the smallest spacing at up to 24 poses of the hold, about one for each 5° of motion.
A formation that lies flat has no height differences, so the vertical spacing does not change it. An upright curve, such as a ring or the sides of a heart, has drones above one another, so it needs a larger size.
Moving parts change the distances themselves, so the spacing of a formation with moving parts comes from its whole motion in the hold (stage 8a).

Spacing grows in proportion to size.
The Fit button sets the size so that the smallest distance is the minimum spacing.
When the spread is off, Fit adds a margin: the smallest distance is then `√2 × minimum spacing`.
That margin is what stage 6 needs: with it, a direct flight also keeps the minimum spacing.
With the spread on, the margin is not necessary, so Fit makes shapes about 30% smaller.

### 5. Build the takeoff grid

The grid is close to square: the column count is `ceil(sqrt(N))`.
Drone ids run from 1 to N, row by row.

The default grid spacing of 3 m is more than `√2 × 2 m`, so the grid has the same margin as a formation that Fit sets with the spread off.

Real shows do not lift the whole fleet at once. The rows lift off one after another, so no drone waits in the downwash of another near the ground, and the fleet climbs to a low hover height before it flies to the first formation. The simulator does the same:

1. Lift-off: each row of the grid climbs straight up to the hover height, the row nearest the audience first. Row `r` starts `r × row delay` after the first one. Within a row, all drones climb together.
2. The fleet flies from the hover layer to the first formation, as from any stop.
3. For the landing, the fleet flies from the last formation to the hover layer.
4. Touchdown: each row descends straight to the ground, in the same order as at the lift-off. A drone lands in the row of the grid cell that it lands on.

A drone that climbs or descends straight keeps its distance across to every other drone. So in a lift-off and a touchdown, no two drones come closer than the grid spacing, at any vertical spacing, and the planner needs no search for it.
The hover layer is in the air, so unlike the grid on the ground it can spread out (stage 7a). A takeoff to a formation that nearly fills the flight volume can then grow both ends by the same factor.
A hover height of 0 turns this off: the fleet flies straight from the grid, and straight back to it.
On the 60 random shows of stage 7a, the hover layer cut the spreads that leave the flight volume from 9 to 2.

### 6. Assign drones to targets

For each transition, the solver pairs the points of the two stops.
It finds the pairs with the smallest total of squared distances.
It uses the Jonker-Volgenant algorithm, which gives the same result as the Hungarian algorithm in less time.

Squared distance matters.
With this assignment and with all drones on the same count, straight paths stay apart.
If the closest spacing at both stops is `D`, the closest approach in flight is at least `D ÷ √2`.
Skybrush documents the same bound.
The bound holds for the plain distance, because the assignment uses plain squared distances. It does not hold for the spacing distance of a vertical spacing. The exact checks do not need it.

The drones are interchangeable.
A drone goes to the target that the pairs give for the point where it is now.
The landing uses the same rule, so a drone can land on a grid cell that is not the one it started from.

The pairs of a transition depend only on the shapes and the rotations of its two stops:

- They do not depend on which drone is at which point.
- They do not change when a whole stop moves. A shift adds the same amount to the total of every pairing.
- They do not change when a whole stop grows or shrinks. The squared distances expand to `|a|² + |b|² − 2 a·b`, so the best pairing has the largest sum of `a·b`. A uniform scale multiplies that sum by the same positive factor for every pairing.

So the solver works on canonical copies of the two stops: a formation at unit size with its center at the origin, and the takeoff grid at unit spacing with its first cell at the origin.
The planner stores the pairs under a key made from the two shapes, their rotations, and the drone count.
A change of formation size, formation height, grid spacing, or color then needs no new pairs.
A change to one formation's shape or yaw needs new pairs for two transitions only: the one before it and the one after it.
A turning formation is the one exception for size: its turn angle depends on its radius, so a size change moves the pose that the next transition starts from.

Several measures make the solver fast:

| Measure | Effect |
|---|---|
| Canonical copies | A size, height, or spacing change needs no solve. |
| A store of the last 256 results | Undo, redo, and a value set back need no solve. |
| Warm start | A solve that is not in the store starts from the last solution between the same two shapes. It keeps each earlier pair that is still the cheapest of its row, and the solver assigns only the other drones. A small change of drone count then frees only the drones that changed, and a yaw change gets 2 to 5 times faster. The canonical grid keeps each drone at the same cell for every drone count with the same grid width, so the warm start stays good. A warm start from a solution with fewer than 75% of the drones is not used. |
| Row reduction after a warm start | After the warm start, augmenting row reduction assigns most of the free drones, as it does in a cold start. It is much faster than the shortest path search that assigns the rest. |
| A poor warm start starts cold | When more than half of the drones are still free after the row reduction, the warm start is poor, for example after a large turn. The solver then starts cold, which is faster. A yaw change at 1,000 drones takes about 0.3 seconds, not 0.4. |
| Coarse to fine | A cold solve of 400 drones or more first solves a spread sample of a quarter of the drones and targets, in farthest point order. That solution is the warm start of the full solve. This halves the time of a cold solve. |
| Lazy sampling | The farthest point sampler picks only as many targets as there are drones, and picks more when the count grows. |
| Stored pairings | Autosave keeps the pairings of the last plan with the project. On the next page load, they are the warm starts of the first plan, so each solve only checks them. |

The result does not depend on which measures ran.
A tie-break term makes the best pairing unique: each drone and target pair gets an extra cost of up to one part in 100 million of the largest cost, from a fixed hash of the pair.
Geometry often has many pairings with the same total, for example from the flat takeoff grid to a flat shape. Without the term, rounding errors would choose among them, and a warm start could give another pairing than a cold start.
The term is far below any cost difference that matters: less than a millionth of a square meter for a drone of a real show.

Measured on a slow cloud CPU at 1,000 drones:

| Change | Time |
|---|---|
| Size, height, grid spacing, color, chase, undo, redo | 3 to 35 ms |
| A swing angle or swing time | 5 to 40 ms: a new check of the hold |
| Turn rate of a turning formation, size of a turning formation | about 50 ms |
| Drone count by a few drones | 0.45 to 0.6 seconds: new targets for each shape, and warm solves |
| A new shape, a yaw change, or a tilt change | 0.2 to 0.4 seconds |
| A cold plan of the default show | about 0.95 seconds |
| A page open with stored pairings | about 0.3 seconds of planning |

The section Performance gives these times before and after milestone 41.

A slider for drone count, yaw, tilt, or turn rate applies each step of a drag up to 250 drones. Above 250 drones, it applies its value when the user lets go. The other sliders apply each step at every fleet size.

### 7. Plan the motion

In a transition each drone flies a straight line between its two positions.
All drones share one progress value `s`, which goes from 0 to 1.

```
position(t) = from + s(t) × (to − from)
```

`s(t)` is a trapezoid profile: accelerate, cruise, brake.
The simulator picks the fastest profile that keeps every drone inside every limit.

```
For each drone:
  h    = horizontal length of its path
  up   = height gained (0 if it descends)
  down = height lost   (0 if it climbs)
  len  = full length of its path

V = smallest of (maxHorizontalSpeed ÷ h, maxClimbSpeed ÷ up, maxDescentSpeed ÷ down) over all drones
A = smallest of (maxAcceleration ÷ len) over all drones

If V² ≥ A:  duration = 2 ÷ √A          (no cruise phase)
Otherwise:  duration = 1 ÷ V + V ÷ A
```

A term with a zero divisor sets no limit.

A transition with a spread has more than one leg.
Each leg is a straight flight with its own trapezoid profile, and the next leg starts when the last one ends.

In the lift-off and the touchdown each drone has a delay: the start of its row. A drone then follows the shared profile from its own start: `position(t) = from + s(t − delay) × (to − from)`, with `s` 0 before the start. Such a leg lasts the profile plus the longest delay.

Each step starts when the step before it ends: after that step's transition and hold.
The landing has no hold.

Position is a direct function of time.
The timeline can jump to any time with no simulation steps.

### 7a. Spread out to pass

A direct flight between two stops can bring drones closer than the minimum spacing.
Stage 6 gives the reason: the bound `D ÷ √2` is less than `D`.
When this happens and the spread setting is on, the fleet flies the transition in three legs:

1. Spread out: the stop that the fleet leaves grows by a factor.
2. Cross: the fleet flies from the spread of the old stop to the spread of the new stop.
3. Close up: the new stop shrinks to its real size.

A stop that does not need to grow has no spread leg.
The takeoff grid on the ground never grows, so a takeoff or a landing straight from the grid has two legs. The hover layer can grow, so a takeoff from it can have a spread leg at both ends, after the lift-off.

Why this keeps the drones apart:

- A spread is the same shape at a larger size, moved up or down. Stage 6 shows that this does not change the best pairing. So the pairing of the cross is still the best one for its two ends.
- Take two drones. Let `a` be the offset from one to the other at the start of the cross, and `b` at its end. The pairing is the best one, so `a·b ≥ 0`. In flight, the offset is `(1 − s) a + s b`, and its length is at least `|a| |b| ÷ √(|a|² + |b|²)`. So if the spacing is `A` at the start and `B` at the end, the drones stay at least `A B ÷ √(A² + B²)` apart.
- In a spread leg, each drone moves straight away from one point, so the drones only get farther apart. The closest approach of that leg is the spacing of the stop before the spread, and the planner needs no search for it.

How much the stops grow. Let `m` be the minimum spacing plus 1%. The planner tries several spreads, and checks each one: an exact search finds the closest approach of the crossing. Only a spread that keeps `m` in every leg is a candidate.

- Between two formations, both grow by the same factor `f`. The spread points move, but a move is the same for two drones, so it cancels in the offset between them. Every offset in the crossing is then `f` times the offset of the direct flight, and so is the closest approach. So `f = m ÷ (closest approach of the direct flight)` is just enough. In a stress test of random shows, the median unsafe direct flight came to 1.82 m against a minimum spacing of 2 m, so `f` is 1.11.
- In a takeoff or a landing, only the formation grows. Its closest approach then has no simple formula, so a bisection finds the smallest factor that passes the check, to 1% of the size. The upper end of the search always passed the check, so the result passes, even where the closest approach does not grow steadily with the factor.
- The spread of a bound is also a candidate. With spacing `A` at one end of the crossing and `B` at the other, the drones stay at least `A B ÷ √(A² + B²)` apart (see above). So spacings with `1 ÷ A² + 1 ÷ B² ≤ 1 ÷ m²` are always safe. When one stop is wide already, only the other one grows. This spread is often larger than necessary, but it can be faster when only one end must grow.
- Of the candidates, the planner takes the one that keeps the most drones inside the flight volume, and of those the fastest one.
- When every candidate leaves the flight volume, the planner searches spreads that fit in it: one stop grows alone, or one stop grows as far as the volume lets it and the other as far as it must. The room of a stop is the largest factor that keeps it inside the volume. Across, each drone moves straight away from the vertical axis, so each drone limits the factor by its room to the side of the volume. Up and down, the spread point moves to fit, so only the height of the stop against the height of the volume limits it. These searches take longer, so they run only when they can help.
- A stop with crowded points cannot grow, because its spread leg would start too close. The planner does not try it.
- A check in a search only needs to know if the crossing keeps the distance. It stops at the first pair that comes too close, so a check that fails is often fast.

Measured on 60 random shows at tight sizes, against the spread of the bound only:

| Measure | Bound only | Just enough |
|---|---|---|
| Time that the spreads add to the transitions | 1,369 s | 1,015 s |
| Slowest spread flight, against its direct flight | 3.8 × | 2.6 × |
| Spreads that leave the flight volume | 21 | 9 |

A cold plan of a tight show of 1,000 drones takes 10 to 15% longer, for the searches of the takeoff and the landing. The other shows plan in the same time.

The spread point is on the vertical axis through the origin, which is the axis of every formation.
It is at the middle height of the fleet, so the fleet grows evenly up and down.
It moves up or down when the grown fleet would otherwise go below the floor of the flight volume or above its top.
When the grown fleet cannot fit, the floor wins: no drone goes lower than both the floor and the lowest drone before the spread.

The planner uses a spread only when the spread makes the flight safe.
A spread cannot help when a stop has targets that are too close together, or when the takeoff grid spacing is too small.
The planner then keeps the direct flight, and the checks report the problem.
No stop grows to more than 3 times its size.

A spread makes the transition longer, because the fleet flies farther.
The light color blends in the cross leg only: the fleet spreads out in the old color and closes up in the new one.

### 8. Plan the motion in the hold

In its hold a formation can turn, sway, rock, and roll, all at the same time.
Each motion changes one angle of the pose (stage 3): the turn and the sway add to the yaw, the rock adds to the forward tilt, and the roll adds to the sideways tilt.
The formation moves as one rigid body about its center, so the formation spacing holds through the whole hold. Moving parts (stage 8a) are the one exception.

**Turn.** The turn goes one way. It starts and ends at rest.
It uses the same trapezoid profile as a transition: speed up, keep the rate, slow down.
The ramps use the acceleration limit at the target that is farthest from the axis. That target also has the centripetal acceleration `ω² r` of the turn, so the ramps leave room for it: at the end of a ramp the total acceleration is the limit.
When the formation also sways, rocks, or rolls, or has moving parts, the turn ramps use half of the limit, so that the swings and the parts have room.
A short hold has no time to reach the turn rate. The turn then speeds up to the middle of the hold and slows down.

**Swings.** A sway, a rock, or a roll has an angle (the largest angle each way) and a swing time (one full swing, back and forth).
The hold fits a whole number of swings, as near to the swing time as it can, and at least one. So each swing ends where it started.
A swing fades in over its first half swing and fades out over its last half swing:

```
angle(t) = A × sin(2π n t ÷ H) × fade(t)
fade(t)  = smooth(t ÷ R) × smooth((H − t) ÷ R)       R = H ÷ (2n)
smooth(x) = 3x² − 2x³, for x from 0 to 1
```

`A` is the angle, `n` the number of swings, and `H` the hold time. The swing starts and ends at rest.

A formation that turns leaves its hold in a new pose: the same shape at a new yaw.
The next transition starts from that pose.
The assignment key of the next transition names the new yaw, so a change of turn rate needs a new assignment for that transition only.
A sway, a rock, or a roll does not change the pose at the end of the hold, so it needs no new assignment.

### 8a. Move the parts

An SVG drawing can hold `animateTransform` elements. An animation moves the element that holds it, or the element that its `href` names (`#id`). The outlines under an element with a moving transform are one moving part.
When elements with moving transforms are inside one another, the deepest one makes the part, and its transform includes the motions of the elements above it. So a propeller on a turning arm turns with the arm.

How the reader reads an animation:

- It reads `type` (`translate`, `scale`, `rotate`, `skewX`, or `skewY`), `values`, or `from`, `to`, and `by`, and `keyTimes`, `dur`, and `additive`.
- An animation replaces the transform of its element and the animations before it, as in a browser. With `additive="sum"`, it comes after them. An animation with only `by` starts at no change and adds.
- An animation with no `dur`, or with the same value at each key, is a fixed transform: its first value.
- `keyTimes` must have one time per value, start at 0, end at 1, and grow. Otherwise the keys are evenly spaced.
- The drawing stands as it is at the start of its animations. Its center and its unit scale come from that pose.

Every animation loops from the start of the hold:

- When the last value gives the same transform as the first one, as a turn from 0° to 360° does, one cycle is the animation as it is. The next cycle starts where the last one ended, so the turn goes on.
- Otherwise, one cycle goes through the values and back, in two times the duration. A part that slides to one side slides back.

Between its keys, each number of a transform follows a smooth curve: a monotone cubic curve through the keys (PCHIP, with the slopes of Fritsch and Butland). The curve never goes past a key value, and its rate of change has no jumps, so a drone of a part has no jump in its velocity. At a key where a number turns back, it comes to rest.

All parts of a formation share one clock, and its animated lights use the same clock (stage 9c). The clock has the trapezoid profile of a turn: it speeds up from rest, keeps its rate, and slows down to rest. At an animation speed `p` (1 is 100%), one cycle of an animation takes `T = dur ÷ p`, or two times that when it goes forth and back. Each animation runs a whole number of its cycles in the hold:

```
R          = smaller of (H ÷ 2, longest T ÷ 2)     the time of each ramp
n          = larger of (1, round((H − R) ÷ T))      the cycles of one animation
phase(t)   = n × s(t)
```

`H` is the hold time, and `s(t)` is the progress of the clock, from 0 to 1. At the rate of the clock between its ramps, each animation runs at its speed in the drawing, within the rounding to whole cycles.
So every part ends the hold where it started, and the flights to the formation and from it are those of the drawing at rest. An animation speed of 0 stops the parts.

A part moves in the plane of the drawing. The pose of the formation (stage 3) and its hold motion (stage 8) then apply to the moved points, so a part also tilts and turns with its formation.
The targets are picks of the drawing at the start of its animations, and each drone stays on its own point of its part.

A part changes the distances between drones, so the checks follow the parts:

- The flight volume, the lowest drone, the speed, and the acceleration: the hold checks of stage 10 look at the drones at more times. Each cycle of each animation gets one look for each 2° of a full turn. The looks also include the ends of the ramps of the clock, and times on both sides of each key, where the acceleration of a part changes. When only the parts move, the drones that do not move get one look.
- The spacing: the check looks at the drones at least 64 times in each cycle, and joins the places of each drone with straight lines. Between two looks, the drones move along their lines together, so the closest approach of two drones on their lines is exact, as in a transition (stage 7). The true path of a drone bends away from its line by about 1/8 of the change of its move from one look to the next. The check measures that change and takes the bend of both drones of a pair off their closest approach, so the result is on the safe side. It looks more often until the bend is at most 0.25% of the spacing, with at most 4,096 looks. Hashes of grid cells find the pairs: one hash of the drones that do not move, and one of the moving drones at the middle of each interval.
- When the pose does not change the spacing distances, the parts go through the same places in each repeat of the clock, so the spacing check looks at one repeat only. One repeat is the hold divided by the greatest common divisor of the cycles. A rock, a roll, or a turn or sway of a tilted formation changes the heights of the drones, so with a vertical spacing the check looks at the whole hold.

On a quadcopter drawing with four turning blades, the spacing check gave 0.25% less than a search of 3,000 poses of the hold: with no tilt, with a tilt of 30°, and with a rock, two turning blades, and two blades that slide.

A part that turns in an upright drawing moves its drones up and down. With the default climb and descent limits of 3 m/s, the tip of a turning blade can move at 3 m/s at most. In a drawing that lies flat, with a forward tilt of 90°, the parts do not climb, and the tips can move at the horizontal limit of 8 m/s.

### 9. Plan the light chase

A light chase gives each drone a place `u` on the path of the bands, from 0 to 1. One lap of the path is 0 to 1.
The path uses the axes of the formation itself, before its yaw and its tilt, so a turned, tilted, or moving formation keeps its pattern.

| Pattern | Path |
|---|---|
| Around | The angle around the formation center, in the plane that faces the audience. 0 is at the top, and the angle grows clockwise as the audience sees it. On an outline such as the heart or the ring, the bands circle the outline. |
| Rising | The height, from the lowest target (0) to the highest (1). |
| Across | The side position, from the left end as the audience sees it (0) to the right end (1). |

At `held` seconds into the hold, with `bands` bands and a speed of `speed` laps per second:

```
phase      = fraction of ((u − speed × held) × bands)
glow       = phase³              (speed ≥ 0)
             (1 − phase)³        (speed < 0)
level      = dim + (1 − dim) × glow
brightness = 1 − fade × (1 − level)
```

Each band has a bright head and a tail that fades behind it. The head leads in the direction that the band moves.
`dim` is 0.12, so the drones outside a band keep the shape visible.
`fade` grows from 0 to 1 over the first second of the hold, and falls back to 0 over the last second.
Outside a hold, and in a formation with no chase and no animated lights (stage 9c), every light is at full brightness.

The chase uses the targets of the drones, so it does not change the assignment or any check.

### 9a. Color the targets

Each target gets a light color from the color pattern of its formation.

| Pattern | Color |
|---|---|
| Solid | The formation color. |
| Rising gradient | A blend from the formation color at the lowest target to the second color at the highest. |
| Across gradient | A blend from the formation color at the left end, as the audience sees it, to the second color at the right end. |
| Outward gradient | A blend from the formation color at the target nearest the formation center to the second color at the farthest target. On a torus, this colors the inner ring and the outer ring. Every target of a sphere is at the same distance from its center, so a sphere gets the formation color only. |
| Drawing colors | The color of the SVG outline that the target comes from. Only an SVG drawing offers this pattern. |

A gradient uses the same paths as the light chase (stage 9), plus the distance from the center for Outward. The paths use the axes of the formation before its yaw and its tilt, so a turned, tilted, or moving formation keeps its colors, like paint.
When all targets are at one place on the path, for example the height of a flat shape that lies on the ground plane, every target gets the formation color.

A drawing is made for paper or a screen, but a drone light is brightest at full power. So the planner scales each drawing color up until its strongest channel is full: dark red becomes red, and black and gray become white. A target on an outline with no color gets the formation color.

Each drone takes the color of its target, so the colors follow the assignment.
In a transition, each drone blends from its color at the old stop to its color at the new stop, in the cross leg.
Takeoff uses the colors of the first formation, and the landing keeps the colors of the last one.
Colors do not change the assignment or any check.

### 9b. Plan the flight lights

The flight lights of a formation say what the lights do in the transition to it. The landing has flight lights of its own: the landing lights. The takeoff uses the flight lights of the first formation.

The flight lights are an effect and its settings. Each setting serves some effects, and the sidebar shows it only for them. A setting that the chosen effect does not use keeps its value, so a change back to an effect finds its settings again.

| Effect | The lights in the flight |
|---|---|
| Blend | The lights stay at full brightness, and the colors blend from the old stop to the new one (stage 9a). |
| Dark | The lights go down to the dark level, and come back as the fleet arrives. The audience sees the old picture go out and the new picture come on, like a slide change. |
| Glimmer | The lights go down to the dark level, and random twinkles in the spark color flash across the fleet, like glitter. A slow rate and a warm spark color look like fireflies. |
| Starburst | A flash in the spark color travels across the fleet: outward from the middle, or inward from the edge, like an implosion. Each drone flashes when the flash reaches it, then cools to its own color and fades like the ember of a firework, with a flicker, down to the dark level. |
| Color wave | Bands of rainbow colors travel across the fleet in a direction. |
| Bands | Bright bands in the drone colors travel across the fleet in a direction, over the dark level. Outward and inward bands are ripples. |
| Pulse | The whole fleet beats together: it breathes (swells and fades smoothly), beats like a heart (two quick beats and a rest), or strobes (short flashes in the spark color). |
| Dissolve | The lights stay on. Each drone keeps its old color until its own random moment, then shows its new color with a short spark. The old picture dissolves into the new one, drone by drone. |
| Speed glow | Each drone is as bright as it is fast: the fastest drone at full brightness, a drone at rest at the dark level. The fastest drones also move toward the spark color, like hot metal. |

| Setting | Effects | Range | Fallback | Meaning |
|---|---|---|---|---|
| Direction (`burstDirection`) | Starburst | Outward, Inward | Outward | The way of the flash. |
| Direction (`bandDirection`) | Color wave, Bands | Left to right, Right to left, Rising, Falling, Outward, Inward, Spin, All together | Left to right | The way that the bands travel, as the audience sees the fleet. Outward and inward make rings, spin makes spokes that turn clockwise, and all together gives the whole fleet one color at a time. |
| Style (`pulseStyle`) | Pulse | Breathe, Heartbeat, Strobe | Breathe | The shape of each beat. |
| Spark color (`sparkColor`) | Glimmer, Starburst, Pulse, Dissolve, Speed glow | a color | white | The color of a twinkle at its peak, of the hot flash, of a strobe flash, of the spark of a dissolve, and of the fastest drones of a speed glow. A breath and a heartbeat do not use it. |
| Dark level (`darkLevel`) | Dark, Glimmer, Starburst, Bands, Pulse, Speed glow | 0 to 50 % | 0 | The brightness of the lights in the flight: in a dark flight, between twinkles, bands, and beats, after the embers, and of a drone at rest. |
| Twinkle rate (`twinkleRate`) | Glimmer | 0.1 to 6 per s | 1.3 | Twinkles of each drone per second. |
| Flash time (`flashTime`) | Starburst | 0.1 to 3 s | 0.6 | The time that the flash takes to cross the fleet. |
| Ember time (`emberTime`) | Starburst | 0.2 to 5 s | 1 | The time constant of the embers. |
| Bands (`bandCount`) | Color wave, Bands | 0.5 to 8 | 1.5 | The number of bands across the fleet. Spin rounds it to a whole number of spokes, at least 1. |
| Band speed (`bandSpeed`) | Color wave, Bands | 0.05 to 4 per s | 0.5 | The number of bands that pass one drone each second. |
| Band width (`bandWidth`) | Bands | 5 to 90 % | 30 | The share of the space from one band to the next that a band lights. |
| Pulse rate (`pulseRate`) | Pulse | 10 to 300 per min | 60 | Beats per minute. |
| Fade time (`fadeTime`) | all but Blend and Dissolve | 0.1 to 5 s | 1 | The time for the effect to come in and to go out. |

An effect comes in over the first `fade` seconds of the transition and goes out over its last `fade` seconds. So the fleet leaves the old stop with its lights on, and arrives at the new stop with its lights on:

```
fade  = min(fade time, T ÷ 4)
share = min(1, t ÷ fade, (T − t) ÷ fade)
in    = share² × (3 − 2 × share)
```

`t` is the time since the start of the transition, and `T` is the length of the transition. `in` is 0 when the effect is out and 1 when it is fully in.

Each effect gives a color and a brightness per drone. The light of a drone is the blend of the plain light (its blended color at full brightness) and the light of the effect, by `in`.

Dark: `brightness = 1 − in × (1 − dark level)`.

Glimmer cuts the time into slots. A slot lasts `min(0.3 s, 0.8 ÷ rate)`, so a twinkle stays short and at most 80 percent of the time of a drone has a twinkle. Each drone starts its slots at its own random time. In a share `rate × slot` of its slots, the drone twinkles: its light rises and falls once, as `peak × sin⁴(π × place in the slot)`, with a random peak from 0.4 to 1. So each drone twinkles `rate` times per second. A twinkle moves the light toward the spark color, by up to 70 percent at its peak. Between twinkles the light is at the dark level.

Starburst starts at once: it has no fade at the start, because the flash is its start. It goes out over the last `fade` seconds, as the other effects do.

```
reach  = min(flash time, T ÷ 4)         time for the flash to cross the fleet
age    = t − ripple × reach             time since the flash reached the drone
heat   = e^(−age ÷ 0.3 s)               the spark color when hot, the drone color when cool
glow   = e^(−age ÷ min(ember time, T ÷ 6))   the ember fades
flicker = 0.4 + 0.6 × random            a new random number 15 times per second
brightness = dark level + (peak − dark level) × glow × (flicker + heat × (1 − flicker))
peak   = 1 + 0.6 × heat
```

`ripple` is the place of the drone on the way of the flash: for an outward flash, its distance from the middle of the fleet when the flight starts, as a share of the largest distance; for an inward flash, 1 minus that share. It uses the side and the height only, not the depth, so the flash spreads over the picture that the audience sees: on a sphere it starts in the middle of the disk. Before the flash reaches a drone (`age` below 0), the drone keeps its plain light. At its peak the flash is 1.6 times as bright as a light at full brightness.

Color wave: `hue = place × bands − band speed × t`, and the color is the bright rainbow color of the fractional part of the hue, at full brightness. The place of a drone comes from its position at that time, as the audience sees it (side `x` and height `z`), about the mean position of the fleet at that time. `S` is the size of the larger formation of the flight.

| Direction | Place |
|---|---|
| Left to right, Right to left | `±x ÷ S` |
| Rising, Falling | `±z ÷ S` |
| Outward, Inward | `±√(x² + z²) ÷ (S ÷ 2)` |
| Spin | the angle from the top, clockwise, as a share of a full turn |
| All together | 0 |

Across the fleet the places span about 1, so `bands` bands fit across it. A band with one hue travels the way of the direction. As the drones fly, they move through the bands, and the bands move too.

Bands use the same places and phase: `phase = fractional part of (place × bands − band speed × t)`. A drone sees its phase fall, so a band reaches it at `phase = width` and leaves it at 0. The band is bright at its head and fades along its tail:

```
glow       = phase ÷ width   when phase < width, else 0
brightness = dark level + (1 − dark level) × glow
```

The color is the blended color of the drone (stage 9a).

Pulse: `beats = pulse rate ÷ 60 × t`, and `place` is the fractional part of `beats`. The beat is 0 to 1:

| Style | Beat |
|---|---|
| Breathe | `0.5 + 0.5 × cos(2π × place)`: full at the start of each beat, so the fleet leaves the old picture lit |
| Heartbeat | the larger of `e^(−((place − 0.08) ÷ 0.06)²)` and `0.75 × e^(−((place − 0.3) ÷ 0.06)²)`: a strong beat, a softer one, and a rest |
| Strobe | 1 for the first 12 percent of each beat, else 0 |

`brightness = dark level + (1 − dark level) × beat`. A strobe also moves the color to the spark color by `beat`. All drones beat together.

Dissolve has no fade: the lights stay on from start to end. Each drone changes its color at a random moment from 15 to 85 percent of the transition. Before its moment it shows its color at the old stop, and after it, its color at the new stop: there is no blend. A spark marks the moment: `spark = e^(−((t − moment) ÷ 0.1 s)²)`, `brightness = 1 + 0.6 × spark`, and the color moves to the spark color by `spark`.

Speed glow: `ratio = speed ÷ top`, where `speed` is the speed of the drone in the leg that it flies, and `top` is the peak speed of the fastest drone of that leg. `brightness = dark level + (1 − dark level) × ratio`, and the color moves to the spark color by `0.5 × ratio²`. In the cruise of a leg, a drone that flies far is bright and a drone that flies a short way is dim. At the end of a leg all drones slow down, so in a spread the fleet dims a little where it turns.

The random numbers come from a hash of the step, the drone, and the slot, the flicker time, or the dissolve. They are not from a generator with a state, so any time of the show gives the same lights, also after a seek, and the show looks the same each time it plays.

Under every effect but Dissolve, the colors blend as in stage 9a. With a dark level above 0, the faint lights change color in the flight.
The lights of a hold (stage 9) do not change.
Flight lights do not change the flights, the assignment, or any check.

### 9c. Animate the lights of a drawing

An SVG drawing can hold `animate` elements, or the old `animateColor` elements, that change a color or an opacity. In the hold, the drones on those outlines change their color and their brightness with the animation, like the lights of a shop sign. The lights run only with the Drawing colors pattern (stage 9a). With another pattern, the formation has the colors of that pattern, and its moving parts still move.

How the reader reads a light animation:

- `attributeName` names the property. `fill`, `stroke`, and `color` are colors. `opacity`, `fill-opacity`, and `stroke-opacity` are opacities. The reader ignores an animation of any other property.
- It reads `values`, or `from` and `to`, with `keyTimes`, `dur`, and `calcMode`. A color can have each format of stage 1. `none` and `transparent` are black: no light. An opacity is a number from 0 to 1, or a percentage.
- With `calcMode="discrete"`, each value holds until the next key, and the light jumps. Without key times, the `n` values share the cycle: key `k` starts at `k ÷ n`.
- With any other `calcMode`, the light changes on a straight line from each key to the next. Without key times, key `k` is at `k ÷ (n − 1)`.
- `keyTimes` must have one time per value, start at 0, and grow. A straight-line animation must also end at 1, and a discrete one at 1 or before. Otherwise the keys are evenly spaced.
- An animation with no `dur`, or with the same value at each key, is a fixed value: its first value. It acts as a property that does not change.
- An animation with a value that the reader cannot read, such as `currentColor`, does nothing.
- At the end of each cycle, the light jumps back to its first value, as in a browser.

Which animations an outline gets, as in a browser:

- A color property comes from the element of the outline, or else from the nearest group around it that sets the property or animates it. On one element, the last animation of a property wins over its value.
- The outline takes its color from its stroke when the stroke has a color or a color animation, and else from its fill. `currentColor` takes the `color` property, also when an animation changes it.
- Each animated `opacity` of the outline and of the groups around it multiplies the brightness. The `fill-opacity` or `stroke-opacity` of the paint that gives the color multiplies it too, also when it comes from a group.
- An opacity that does not change has no effect. Each light of a drawing is at full brightness (stage 9a).
- Outlines with the same animations share one light.

The color and the brightness of a light come from the values of its animations at one moment:

```
hue    = color ÷ strongest channel of color
level  = strongest channel of color ÷ strongest channel of all keys of its animation
         × (each opacity ÷ largest opacity of its animation)
```

So the brightest key of each animation is full brightness, as stage 9a gives each color of a drawing full brightness. A dark key makes a dim light, not a dark color. The renderer gives each bright light a white core, so a dark color at full brightness does not look dark, but a dim light does.
The light at rest is the first key of the color animation that has light, scaled to full brightness (stage 9a). The flights show the drawing at rest.

The lights use the clock of the moving parts (stage 8a), at the same animation speed. Each animation runs a whole number of its cycles in the hold, so each light ends the hold as it started. When a formation has animated lights but no moving parts, the clock has no ramps: the lights run at their own speed from the start of the hold to its end.

At `held` seconds into a hold of `H` seconds:

```
fade       = min(1, held ÷ 1 s, (H − held) ÷ 1 s)
color      = rest + fade × (hue − rest)          when the light has a hue now
brightness = brightness × (1 − fade × (1 − level))
```

The lights come in over the first second of the hold and go out over the last second, like a light chase. A black value has no hue, so the drone keeps its color at rest and goes dark. The brightness multiplies the brightness of a light chase, so both can run at the same time.
Animated lights change only the lights. They do not change the assignment or any check. The drone card, Showtime, and the export for drones show them.

### 10. Report the checks

The Checks section shows the worst value of the whole show.

| Readout | How it is computed |
|---|---|
| Show duration | The end of the last step. |
| Drones outside volume | Number of drones that leave the flight volume at some time. A drone flies straight legs and the volume is a box, so in a transition the drone stays inside exactly when each end of each leg is inside: its stops, and its spreads. In the hold the check looks at the moving formation many times: the pose changes by at most 2° from one look to the next, each swing gets at least 32 looks, and the looks include the ends of the turn ramps. A drone then leaves its true path by at most 0.015% of its distance from the center between two looks. Moving parts add the looks of stage 8a. A hold gets at most 4,096 evenly spaced looks. A position on a face of the box is inside. |
| Lowest target | Height of the lowest drone of any formation, at any time in its hold. Red when it is below the ground. |
| Closest approach in flight | The smallest value of any transition. The value of a transition is the smallest value of its legs. The value of a direct flight or a cross is exact: for each pair of drones, the relative position moves along a straight segment, and the simulator takes the shortest distance from that segment to zero. The value of a spread leg is the spacing at its small end (stage 7a). Red below the minimum spacing. |
| Peak speed | The largest value of any step. In a leg: longest path × peak rate of `s`. In a hold: the fastest drone at any look. A look finds the velocity and the acceleration of each drone from its positions 1 ms before and after. |

A formation has a problem when one of these is true:

- Its targets are closer than the minimum spacing.
- A drone is below the ground at some time in the hold.
- A drone is outside the flight volume at some time in the hold.
- Drones come closer than the minimum spacing in the transition to it.
- Drones leave the flight volume when they spread out in the transition to it.
- The motion in the hold is faster than the maximum horizontal speed, climbs or descends faster than the climb and descent limits, or accelerates more than the acceleration limit (with 0.1% for rounding).

The storyboard list and the timeline mark each formation that has a problem.
The timeline also marks a landing in which drones come too close, or leave the flight volume when they spread out.

Each problem has a kind and a step: the flight to a formation and its hold, or the landing. A click on a problem in the Checks panel shows it in the 3D view: the timeline moves to a time, and the drones that cause the problem get a mark.

| Problem | Time | Marked drones |
|---|---|---|
| Takeoff grid cells outside the flight volume | The start of the show | The drones on those cells |
| Hover layer outside the flight volume | The end of the lift-off | The drones that are outside at the hover layer |
| Targets too close together | The pose of the hold where the closest pair is closest | That pair |
| Targets below the ground | The pose of the hold where the lowest drone is lowest | Each drone that goes below the ground |
| Targets outside the flight volume | The pose of the hold with the most drones outside | Each drone that is outside at some pose |
| Drones too close in the flight, or in the landing | The moment of the closest approach | The two drones that come closest |
| Drones outside the flight volume in a spread | The end of the leg whose pose has the most drones outside | The drones outside at that pose |
| A motion in the hold that breaks a limit | The start of the hold | None |

The closest pair of a flight comes from the same exact search as the closest approach (stage 7), with heights scaled as in the spacing distance. It searches each leg in which all drones fly together; the lift-off and the touchdown keep the grid spacing. The progress of the closest moment gives its time: the time is found by halving an interval, because the progress grows with the time. The poses of a moving hold are up to 24 times in the hold, about one for each 10° of motion, and with moving parts also the ends of the ramps of their clock and the times of their keys; a still hold has one pose.

## User interface

The 3D view fills the page. Overlays on the view hold the view controls and the checks.
A sidebar sits on the right. Its header holds the title, the Undo and Redo buttons, and the Project menu: New show, Import, Export, Export for drones, and the Demos list.
Under the header, three tabs: Show, Fleet, and Drones.
A transport bar sits under the 3D view.

Each field takes one line: a label, a slider for fields that have one, and a number box with its unit.

The fields are in groups. A click on the title of a group folds the group to its title, and a second click opens it. A chevron shows the state. The browser storage keeps the folded groups, so they stay folded after a reload. The folds are a convenience of one viewer, so they are not part of the project and not undo steps. Every group starts open.

### Layouts

The layout follows the width of the window.

| Window | Layout |
|---|---|
| Wider than 1000 px | The 3D view and the transport bar on the left, the sidebar on the right, 352 px wide. |
| 721 to 1000 px wide | The same, with a sidebar 320 px wide. The transport bar has two lines: the timeline, and under it the buttons, the time, and the speed. The Checks panel sits under the view buttons. When the sidebar title does not fit, it ends with an ellipsis. |
| 720 px wide or less | A phone: the 3D view and the transport bar fill the screen, and the sidebar is a sheet at the bottom. The transport bar has two lines, as above. |

On a window 1000 px wide or less, or 500 px high or less, the Checks panel starts folded, so it does not cover the 3D view. Its status line still shows when a check fails.

The sheet has three heights. The body element has a `data-sheet` value for each:

| Height | What shows |
|---|---|
| `peek` | A handle, the tab bar, Undo, Redo, and the Project menu. The title is left out, to save room. The page opens with this height, so the show is large. |
| `half` | Half of the screen. The 3D view stays in sight above it. |
| `full` | All of the screen except 200 px: the transport bar and a strip of the 3D view. The strip is too small for the hint and the Checks panel, so they hide. |

A tap on the handle opens a sheet at `peek` to `half`, and closes it to `peek` from the other heights. A swipe of at least 24 px up or down on the handle or the tab bar makes the sheet one height taller or shorter. A swipe on a tab changes only the height, not the tab. A tap on a tab opens a sheet at `peek` to `half`. A message under the header, for example a failed import, also opens it to `half`, so the message does not hide. The height changes with a short animation.
The handle and the tab bar act when the finger lifts, not on the click that can follow: a browser can leave out that click, for example when a tap stops the glide of a fast swipe.

On a phone the Project menu opens as a sheet of its own, over the bottom of the screen.

A touch screen (no hover, a coarse pointer) gets larger controls at every width: 36 px controls, 40 px tabs, storyboard rows, and menu items, a 44 px Play button, 32 px rows in the drone list, larger slider knobs, and a playhead 28 px wide with the same thin line. Number boxes and lists use 16 px text, because a phone browser zooms into a box with smaller text when the box takes the focus. The hints on the 3D view and in Showtime name touch gestures instead of the mouse and the keys.

A touch screen shows no tooltips. So on a touch screen, each row of the sidebar that has an explanation, and each readout of the Checks panel, gets a help button beside its label: a question mark in a small ring. A tap on it shows the explanation under the row, and the button turns to the accent color. A second tap hides it, and a tap on another help button shows that explanation instead: one explanation shows at a time, in the sidebar and the Checks panel together. A label beside a help button can take two lines, so that the button does not cut it short. A mouse screen keeps the tooltips and shows no help buttons. On every screen, a screen reader reads the explanation when a control of the row takes the focus.
The explanation is the `title` of the row, not of its control, so that the script finds it.

### Show tab

| Section | Contents |
|---|---|
| Storyboard | One row per formation: a picture of the formation (see Storyboard), number, shape name, and a problem marker. Under the name, a line with the hold time, turn rate, the swings, an "animated" marker when moving parts or animated lights run in the hold, the flight light effect when it is not Blend, and a chase marker. Icon buttons in the section header: add, duplicate, move earlier, move later, remove. Land at the end toggle. Landing lights, shown only when the show lands, with the flight ("3 Torus → Landing"), a Preview button, and the settings of the chosen effect. |
| Formation | The settings of the formation that is selected in the storyboard: shape selector with an OBJ import button, up axis selector, size, center height, yaw, tilt forward, tilt sideways, hold time. Spacing readout and Fit button. |
| Colors and lights | Color, color pattern, flight lights, light chase pattern. For a gradient: the second color. Under the flight lights: the flight that they belong to, for example "1 Sphere → 2 Heart" or "Takeoff → 1 Sphere", with a Preview button, and then the settings of the chosen effect (stage 9b). The name of the flight starts right after its short label, Flight, so that it gets most of the line. When the chase is on: chase bands and chase speed. The Drawing colors pattern is in the list only for an SVG drawing. An imported SVG drawing starts with its drawing colors. A change to a shape that is not an SVG drawing sets Drawing colors back to Solid. |
| Motion in the hold | Turn rate. Sway, rock, and roll, each an angle with a swing time. A swing time shows only when its angle is not 0. Animation speed, shown only for an SVG drawing with moving parts, or with animated lights and the Drawing colors pattern (stages 8a and 9c). |

### Fleet tab

| Section | Contents |
|---|---|
| Fleet | Drone count. Takeoff grid spacing. Hover height. Row delay, shown only when the hover height is not 0. |
| Limits | The four speed and acceleration limits. Minimum spacing. Vertical spacing. Spread out to pass safely toggle (stage 7a). |
| Flight volume | Size. Center X and Y. Floor height. |

### Overlays on the 3D view

| Place | Contents |
|---|---|
| Top left | Paths and Volume toggle buttons. View menu. Showtime button. |
| Top right | The Checks panel: a status line, the five readouts, and a list of problems. A click on the status line folds the panel to one line. Under it, the drone card, while a drone is selected. |
| Top middle | A note while a new plan pauses the page: "Planning the show…" after an imported project file or shape, and "Loading" and the demo name while a demo loads. The page draws the note before it starts the plan. |
| Bottom left | A short hint for the mouse controls. |
| Bottom middle | A message about the last change, with an Undo or a Redo button (see Undo and redo). The message takes the place of the hint while it shows. On a phone it sits above the drone card. |

The status line says "All checks pass", or counts the problems.
The problem list names each one in words, for example "Formation 2: Targets are below the ground."
It shows four problems at most, and a last line counts the rest. A problem takes as many lines as its words need, so no problem is cut short.
Each problem is a button. A click on it moves the timeline to the problem, pauses the show, shows the formation in the sidebar, and marks the drones that cause it (stage 10). For two drones that come too close, it also selects the first of them, so its route shows how they meet. The marks go away at a change of the project, at Escape, at a click on empty space in the 3D view, and in Showtime.

### Storyboard

Each row starts with a picture of its formation: the targets as its hold starts, as a person at the audience seat sees them, in the light colors of the drones, on a dark tile 30 px wide.

- `seatView` in `camera.js` projects the targets: the person looks at the middle of the targets, and each target gets its place across and up the view. So a disc that lies flat looks like a thin ellipse, as it does from the crowd, and a drawing that faces the audience looks as it is drawn.
- The picture fits the targets into the tile with the same scale across and up, and 3 px of room at each edge.
- Each drone is a square dot, one CSS pixel or larger. The dots are smaller when more drones share the picture: 30 px ÷ √count ÷ 2, at most 2.5 px. A dot of 4 device pixels or more leaves out its corners, so it looks round.
- The canvas has the pixel ratio of the screen, at most 3, so the picture is sharp on every screen. The script writes the pixels directly, with no color text to read.
- A picture changes only with its formation, the drone count, and the pixel ratio. The state is never changed in place, so the storyboard draws a picture again only when one of the three is a new value.

The pictures are the marching band from the stands: each one shows the picture that the band makes on the field.

A click on a storyboard row selects that formation.
The Formation section then shows its settings, and the timeline moves to the start of its hold, so the 3D view shows the formation.

Add puts a new formation after the selected one.
The new formation keeps the size and place of the selected one, and gets the next built-in shape and the next color.
Duplicate puts a copy of the selected formation right after it, and selects the copy. The copy has every setting of the formation, also an imported shape. When the formation does not turn in its hold, the flight to the copy takes no time, so the picture stays for both holds. Add and Duplicate are off at 20 formations.
Remove takes the selected formation out. The last formation stays.
Earlier and Later swap the selected formation with its neighbor.

A drag of the grip at the end of a row (six dots) moves that formation to a new place:
- The row follows the pointer, but not past the ends of the list. The rows that it passes slide aside to show where it lands.
- When the pointer lets go, the formation goes there, and the sidebar selects it. The move is one step of the undo history.
- A press on the grip that moves 4 px or less is a click, and selects the row.
- On a touch screen, a drag of the grip does not scroll the sheet. The grip is wider there, for a finger.
- The keyboard uses Earlier and Later, so the grip is not in the accessibility tree.

### Drones tab

The Drones tab holds the drone list: the id, position, and speed of each drone at the current time.
The tab shows the drone count.
The list fills the height of the sidebar.
It draws only the rows that are visible, so 1,000 drones stay fast.
Each frame, it first reads the height and the scroll position of the list, and only then writes. It writes a value only when the value changed. A read after a write makes the browser lay out the page a second time in the same frame.

When the Drones tab opens, the list scrolls to the selected drone.
The left and right arrow keys move between the tabs.

### Undo and redo

Every change to the project is a step that the user can undo: fields, the storyboard, imports, demos, and New show.
A change of the view is not a step: the camera, the timeline, the selection, and the overlays.

| Input | Action |
|---|---|
| Ctrl+Z, or ⌘Z on a Mac | Undo |
| Ctrl+Shift+Z, Ctrl+Y, or ⇧⌘Z | Redo |
| Undo and Redo buttons in the sidebar header | Undo and redo |

In a number box the keys undo the typing in the box, not a step of the project.

Quick changes of the same field make one step. A change merges with the step before it when it changes the same field less than 1 second after the last change of that field.
A slider drag then makes one step, however long it takes.
A change after an undo always starts a new step.

A step stores the project as it was, and the formation that the sidebar edited.
An undo or a redo shows that formation in the sidebar, so the user sees what changed.
The project is never changed in place, so a step is only a reference to an old state.
The history keeps 200 steps. It does not survive a page reload.

Each step has a name, for example "Size of formation 2", "Remove formation 3", or "Open the demo "First light"". The name of a field is its label in the sidebar.

#### Messages

A message at the bottom of the 3D view tells what a change did when the change is hard to see or hard to take back, and what an undo or a redo changed:

| Change | Message |
|---|---|
| Remove a formation | Removed formation 2, Heart. |
| Fit | Fit set the size of formation 2 to 31.5 m. It was 20 m. |
| Import a shape | Formation 2 now has the shape logo.svg. |
| Import a project file | Opened show.droneshow.json. |
| Open a demo | Opened the demo "First light". |
| New show | Started a new show. |
| Undo | Undo: Size of formation 2 |
| Redo | Redo: Size of formation 2 |
| Export | Exported the project to show.droneshow.json. |
| Export for drones | Exported the show for drones to show.vviz. |
| Drop a file that the page cannot open | The page cannot open notes.txt. Drop a project file (.json), an OBJ model (.obj), or an SVG drawing (.svg). |

A failed drop of a file is an error message: it has a red edge and no button, and it hides after 7 seconds.

A message about a change of the project has an Undo button. After an undo the button is Redo, and after a redo it is Undo again, so a second click goes back to where the user was.
The message of an undo or a redo names the change also when the change is in a tab that is not open.
One message shows at a time. A new message takes the place of the old one, with a small pulse. Each change of the project hides the message before it, so the button always acts on the change that the message names.
A message hides after 4 seconds, or after 7 seconds when it has a button. It stays while the pointer or the keyboard focus is on it, and for 2 more seconds after they leave. Escape hides it, and so does Showtime.
The timeline readout shows at the same place. While the readout shows, the message fades out, so that the readout does not cover it, and it comes back when the readout hides, if its time is not over. A message that has the keyboard focus stays.
The message rises into place. When the user asks the system for less motion, it shows at once.
A screen reader reads each message, because the message is in a live region that stays on the page.

### Autosave

The page saves the project in the browser storage (`localStorage`), as the text of a project file.
Under a second key, it also saves the pairings of the last plan, with their column prices, in Base64. The pairings are only a speed-up: the solver checks every pair that it keeps from them, so a stale or broken entry can cost time but never give a wrong plan. A failed save of the pairings shows no message.
On page open, the page plans the saved show before any other show, because another plan would replace the stored pairings with its own.
It saves 0.4 seconds after the last change, so a slider drag saves one time.
It also saves at once when the user hides or leaves the page.

When the page opens, it loads the saved project with the same checks as an import.
If the saved text fails a check, the default show opens, and a message tells why.
If the browser does not store the text, for example because a large OBJ model makes it too long, a message tells the user to use Export.

New show replaces the project with the default show. Undo brings the old show back, and the message of New show has an Undo button for it.

### Demos

The `demos` folder holds demo shows as project files.
The Demos list in the Project menu shows the name of each demo and a line about it.
`src/demos.js` holds the list.

| Demo | Drones | What it shows |
|---|---|---|
| First light | 120 | A short show for a first look, in solid colors and with the default spacings: a sphere and a helix that turn, a ring with a light chase, and a heart that rocks with a light chase. The flight to the heart is dark, so the heart appears like a slide. Then the fleet lands. The ring and the heart stand upright, so the vertical spacing makes them larger, and the fleet spreads out to pass in three transitions and in the landing. |
| The works | 400 | Most features in one show. A disc with an Outward gradient, like a sunrise. A turning sphere with an Across gradient. Saturn, an OBJ model with a forward and a sideways tilt. A turning helix with a Rising gradient. A wireframe cube: an OBJ model of thin tubes along the 12 edges, so the drones sit on the edges. It tilts and turns, and an Outward gradient lights its corners. A quadcopter drawing in its drawing colors that sways, rocks, and rolls: a drone made of drones. A torus that turns and rolls. The word WOW! as a drawing. Three hearts inside each other, with a light chase. Every flight light effect: the fleet glimmers as it takes off, bands ripple out of the disc on the way to the sphere, a rainbow spins on the way to Saturn, the drones glow by their speed on the way to the helix, the helix implodes into the cube, the cube dissolves into the quadcopter, the flight to the torus is dark, the torus bursts like a firework before WOW!, the hearts arrive on a heartbeat, and the fleet lands like a swarm of warm, slow fireflies. The minimum spacing is 1.5 m and the vertical spacing 2.25 m. The fleet spreads out to pass in six transitions and in the landing. |

A click on a demo fetches its file with a relative URL.
The demo then opens like an imported project file: with the same checks, as one undo step, on its first formation, with the camera on the show.
When the file does not load, a message under the header tells why, and the show does not change.

Each demo must pass every check. A test plans each demo and checks that the problem list is empty.
Another test checks that the list in `src/demos.js` and the files in `demos/` match.
To add a demo, export the show, put the file in `demos/`, and add its name, its line, and its file to `src/demos.js`.

### Welcome card

On a first visit, the page opens with the welcome card over the show. A visit is a first visit when the browser storage holds no saved show and no mark of the card.
The card tells in one sentence what the page does, and it offers three ways in:

| Choice | What it does |
|---|---|
| Watch the show | Starts Showtime with the show on the page. |
| Or open a demo | Opens a demo, as the Demos list of the Project menu does. Each demo shows its line. |
| Start editing | Closes the card. |

Under the demos, a tip names the ? key and the drop of a file. On a touch screen, the tip names the help buttons instead.
Each way out of the card sets the mark in the browser storage: a choice, Escape, and a drop of a file. So the card shows one time only. Without browser storage, it shows on each visit.
The keyboard focus starts on Watch the show. While the card is open, it keeps the keys, as a dialog does.
On a screen 500 px high or less and 540 px wide or more, for example a phone on its side, the card puts the demos beside the introduction, so that it fits the screen.

### Drop a file

A file dropped on the page opens like a file from an import button:

| File | What it does |
|---|---|
| Project file (`.json`) | Opens as the show, as Import in the Project menu does. |
| OBJ model (`.obj`) or SVG drawing (`.svg`) | Becomes the shape of the formation that the sidebar shows, as the import button beside the shape does. |

While a file is over the page, an overlay covers the page and tells what each type of file does. A dialog that is open closes, the welcome card too, so that the dialog does not keep the file from the overlay.
The page knows the type of a file from the extension of its name. A file of another type, or more than one file, does not open, and an error message tells why. The error of a failed import shows in an error message too, and in the same box as for the import buttons.
A drop that opens a file is one undo step, and its message has an Undo button, as for an import.
Showtime takes no file: the overlay does not show, and a drop does nothing.

### Selection

A click on a list row or on a drone in the 3D view selects that drone.
The selected drone gets a larger light, a bright route, a highlighted list row, and the drone card.
A click on empty space, the Escape key, or the close button of the drone card clears the selection.

### Drone card

The drone card shows the selected drone at the current time. It changes as the show plays, and it shows the drone that a problem of the Checks panel selects too.

| Part | Content |
|---|---|
| Title | A dot in the light of the drone, as the audience sees it: the color times the brightness, at most full brightness. Then the drone number, as in the drone list, and a close button. |
| Activity | What the drone does now, in words. See below. |
| Position | x and y in meters: x to the right of the audience, y away from the audience, both from the middle of the takeoff grid. |
| Height | The height above the ground, meters. |
| Speed | The speed now, m/s, as in the drone list. |
| Light | The light color as `#rrggbb`, and the brightness in percent. A dark flight shows the dark level. The flash of a starburst and the spark of a dissolve go above 100%. The 3D view draws the selected drone white, so the card is the place to read its light. |
| Takeoff cell | The cell of the takeoff grid that the drone lifts off from, as a row and a column. Row 1 is the row nearest the audience, and column 1 is on the left as the audience sees it. Drone k lifts off from cell k. |
| Landing cell | The cell that the drone lands on, or "No landing" when the show does not land. The landing pairs drones and cells again, so this is often another cell. |

The activity comes from the plan (`droneActivity` in `plan.js`):

| Activity | When |
|---|---|
| On the ground, waiting for its row to lift off | In the lift-off, before the row of the drone starts. |
| Lifting off to the hover layer | In the lift-off, while the row of the drone climbs. |
| At the hover layer, waiting for the other rows | In the lift-off, after the row of the drone is up. |
| Flying to Formation N: shape | In a transition to a formation. ", with a spread" follows when the fleet spreads out to pass. |
| Holding in Formation N: shape | In the hold of a formation, also at the end of a show that does not land. |
| Flying back to land | In the landing, before the touchdown. |
| At the hover layer, waiting for its row to land | In the touchdown, before the row of the drone descends. |
| Landing | In the touchdown, while the row of the drone descends. |
| Landed | After the row of the drone is on the ground. |

The plan keeps the landing cell of each drone (`landingCells`). `gridCell` in `motion.js` gives the row and the column of a cell, with the layout of `takeoffGrid`.
Each frame, the card writes a value only when the value changed, as the drone list does. Showtime hides the card, and it comes back after Showtime when the drone is still selected.

Where the card goes:

| Screen | Place |
|---|---|
| Wider than 720 px | At the top right, under the Checks panel, as wide as the panel. When the panel folds, the card moves up. In a short view, the card gets the height that is left above the bottom of the view and scrolls. |
| 720 px wide or less (a phone) | A strip at the bottom of the 3D view, above the transport bar, with three readouts on each line. It does not cover the middle of the view, where the show is. At `half`, the view is small, so the card shows only its title and the activity; the drone list of the sheet shows the position and the speed. At `full`, it hides. On a phone on its side (560 px high or less), the card shows only its title and the activity, and it hides at `half`. |

Where the hint of the 3D view runs under the card, in a view 1000 px wide or less, or 500 px high or less, the hint hides while the card shows. A user who selected a drone knows the hint already.
On a touch screen each readout gets a help button, as in the Checks panel.

### 3D view controls

| Input | Action |
|---|---|
| Drag | Orbit |
| Wheel | Zoom |
| Right-drag or Shift-drag | Pan |
| Drag with one finger | Orbit |
| Pinch with two fingers | Zoom: fingers that move apart bring the camera closer, by the change of the distance between them |
| Drag with two fingers | Pan: the scene follows the point between the fingers. A pinch and a pan can happen in one gesture. |
| Click or tap | Select the nearest drone. A finger moves more than a mouse, so a tap can move 10 px and a click 4 px. |
| Double-click or double tap on a drone | Focus on that drone. Two clicks or taps on the same drone within 0.5 s make a double-click. |

When one finger lifts after a pinch, the other finger orbits from where it is, with no jump, and its lift is not a tap. A third finger does nothing.

The View menu moves the camera to a view of the whole show or of the selected formation:

| View | Key | Camera |
|---|---|---|
| Whole show | 0 | The frame of a show, as when a show opens (see Showtime). |
| Focus on selection | F | The selected drone, or the selected formation when no drone is selected, from the direction that the camera looks now. |
| Front | 1 | Level with the middle of the formation, from the audience side. |
| Side | 2 | Level with the middle of the formation, from the right side as the audience sees it. |
| Top | 3 | Straight down on the formation (89°, the steepest orbit), with the audience side at the bottom of the view. |
| Audience | 4 | At the audience seat: 160 m in front of the takeoff grid, at eye height, inside the crowd. |

The views of the formation use its targets as its hold starts.
Front, Side, and Top aim at the middle of the box around the targets. The camera stands back until every target fits in three quarters of the view width and of the view height.
Audience aims at the formation with the shot of the Showtime camera (see Showtime).
Focus keeps the azimuth and the elevation of the camera. On a drone, it aims at the drone where the drone is now, and it comes close enough that the view is 30 m high at the drone. A camera that is closer already keeps its distance. On a formation, it aims at the middle of the box around the targets, and it stands back as Front, Side, and Top do.
The menu shows the key of each view beside it, except on a touch screen.
No view changes the field of view of the editor. After a view of the formation, an orbit turns about the middle of the formation.

The camera flies to the view in 0.8 seconds: slow at the start, fast in the middle, and slow at the end.
The target and the angles change evenly, and the azimuth turns the short way around. The distance changes by the same factor in each equal part of the flight, so a flight from far away does not rush at the end.
A drag, a pinch, or the wheel stops the flight where the camera is.
When the system asks for less motion, the camera jumps to the view.
An opened show also stops a flight. Showtime first finishes it at once, so that the editor gets the camera at the new view back after Showtime.
The menu closes after a choice, at a press outside it, and at Escape.

### Showtime

The Showtime button hides the sidebar, the transport bar, and the overlays, and asks the browser for full screen.
The show plays from the takeoff grid. The view hides the grid, the flight volume, the paths, and the selection.
A hint at the bottom says the keys, or on a touch screen, the tap. A round button with a cross at the top right goes back to the editor. The hint, the button, and the pointer hide after 2.5 seconds with no input; a move of the pointer or a touch brings them back. While the show pauses, they stay. At the end of the show, the end card, the button, and the pointer stay.

| Input | Action |
|---|---|
| Space, or a click or a tap on the view | Pause or play, as in a video player. While the show pauses, the hint says "Paused". At the end, a tap plays the show again. |
| Escape, the cross button, or leaving full screen | Back to the editor |

At the end of the show, a card offers "Watch again" and "Back to the editor".
Back in the editor, the camera is where it was before Showtime. The timeline stays where Showtime stopped.

The Showtime camera stands at the audience seat. For each frame it finds a shot (yaw, pitch, and field of view) that shows the drones and the stop that they fly to:

1. The yaw aims at the middle of the points from left to right.
2. When the points leave room, the bottom of the view shows 3° of ground below the horizon, so the heads of the crowd show at the bottom of the view, and the spare room goes above the points.
3. The field of view grows from 30° until the points fit, with 8 percent of the view free at each edge, up to 75°. When the points do not fit with the ground, the ground leaves the view. When they do not fit at all, the shot aims at their middle.
4. The angles are exact only in the middle of the view, so a last check projects every point and widens the view until each one fits.

The camera eases toward the new shot: it closes 63 percent of the gap in 1.2 seconds. The ease depends on time, not on the number of frames.

When a show opens, the camera frames it: on page open, on New show, on an imported project file, and on a demo.
The camera looks from the start direction at the middle between the lowest bottom and the highest top of the formations.
It stays at the start distance, 240 m, or moves back until that span fills three quarters of the view height.
Undo and redo do not move the camera.

### Transport bar

Previous, Play and pause, and Next buttons; the timeline strip with a playhead; the time readout; and the playback speed.
Times show as minutes, seconds, and tenths, for example `1:05.3`.
The Space key toggles play and pause.
Each frame, the time readout, the playhead, and the Play button change only when their value changes. The readout shows tenths of a second, so while the show plays, most frames do not change its text. While the show is paused, a frame writes nothing to them.

Next moves the timeline to the start of the next hold, or to the end of the show after the last one. Previous moves it to the start of the hold that the timeline is in. From less than 1 s after the start of a hold, it goes on to the hold before, as in a music player, and from the first hold it goes to the start of the show. Both keep play and pause as they are. When the timeline lands on a hold, the sidebar shows that formation. The left and right arrow keys do the same, except in a control that uses them: a number box, a slider, a list, or the tabs.
Shift with the left or the right arrow key moves the timeline back or forward 1 s, and Home and End move it to the start and the end of the show. These keys pause the show, as a drag of the playhead does.

The playback speed is 0.5×, 1×, 2×, or 4×. It is part of the view, not of the project, and it starts at 1× on each page load. Showtime plays at the same speed; its hint shows the speed when it is not 1×.

The timeline strip shows the whole show.
Each transition and each hold is one block, and the width of a block shows how long it takes.
A hold block has the number and the color of its formation.
A transition block blends from the color of the old formation to the color of the new one. The block of a flight with an effect shows the effect: a dark flight is dark in the middle, a glimmer has small sparks, a starburst starts with a white flash, a color wave has rainbow bands, bands have white stripes, a pulse has a row of beats, a dissolve goes from the old color to the new one through a scatter of sparks, and a speed glow is brightest in the middle.
A red line under a block marks a problem.

The playhead is a white line with a knob. A drag on the playhead moves the timeline.
The playhead is the thumb of a range input that lies on top of the strip. Only the thumb takes the pointer, so a click on a block reaches the block.
The playhead gives a screen reader the time as the time readout shows it, for example "1:05.3 / 2:01.5" (`aria-valuetext`), not a number of seconds.

A readout over the strip tells about one moment of the show:

| Line | Content |
|---|---|
| First | The time, and the name of the block: a flight as "1 Sphere → 2 Heart", "Takeoff → 1 Sphere", or "3 Torus → Landing", and a hold as "2 Heart". |
| Second | "Flight" or "Hold", and its length. For a flight, also its flight light effect when it is not Blend, and "the fleet spreads out to pass" when it does. The lift-off and the touchdown are legs of their own, so only the other legs count for the spread. |
| Then | The problems of the block, in red, if any. |
| Last | What a click on the block does: preview the flight or the landing, or edit the formation. |

- The mouse: the readout follows the pointer over the strip and tells about the moment under it. A thin white line marks the pointer.
- A drag of the playhead, with the mouse or a finger: the readout follows the playhead, with no line and no last line. A finger does not move without a touch, so only a drag shows the readout on a touch screen.
- A key, or the Previous or the Next button, that moves the playhead: the readout shows at the playhead for 1.5 s, so the user sees where the playhead went.
- The readout stays inside the transport bar. A change of the show while the mouse is over the strip fills the readout again with the new blocks.
- The blocks have no tooltips, so only one box shows.
A click on a hold block selects its formation. A click on a flight block previews that flight, and the sidebar shows the formation that it flies to. A click on the landing block previews the landing.

A preview plays one flight again and again, so the user can see its flight lights while they change them. It starts 1 s before the flight, in the hold before it, and ends 1.5 s after the flight, in the hold after it, so the change of picture shows; the start and the end of the show limit it. At its end it starts again. Pause and play keep the preview, and the playback speed applies. The flight block of the preview has an outline in the accent color, and its Preview button says Stop. The preview stops at a second click on its block or its button, a drag of the playhead, Previous or Next, a click on a storyboard row or a hold block, and Showtime. A change of the project keeps the preview of the same step.

The page opens on the first formation.
Play at the end of the timeline starts again from the takeoff grid.
When the plan changes, the timeline keeps the same moment: the end stays the end, a time in a hold stays in that hold, and a time in a transition keeps its share of that transition.

### Keyboard shortcuts

| Key | Action |
|---|---|
| Space | Play or pause |
| ← and → | The previous or the next formation (see Transport bar) |
| Shift+← and Shift+→ | Back or forward 1 s |
| Home and End | The start or the end of the show |
| 0 | The whole show |
| 1, 2, 3, 4 | The selected formation from the front, the side, above, or the audience seat |
| F | Focus on the selected drone, or on the selected formation |
| Ctrl+Z, and Ctrl+Shift+Z or Ctrl+Y; ⌘Z and ⇧⌘Z on a Mac | Undo and redo |
| Escape | Clear the selection, close a menu, and hide a message. In Showtime, go back to the editor. In a dialog, close it. |
| ? | Show the list of keyboard shortcuts |

The ? key and the Keyboard shortcuts item of the Project menu open a dialog that lists the keys and the mouse controls, in three groups: Playback, Camera, and Edit. On a Mac, the dialog shows the keys of a Mac.
A touch screen has no keyboard, so its Project menu has no Keyboard shortcuts item, and its View menu shows no keys. A keyboard on a tablet still works.
A key works only with no Ctrl, Alt, or ⌘ (undo and redo excepted), and not in a control that uses it: a number box, a slider, a list, or the tabs. A held key does not repeat a view.
In Showtime only Space and Escape work. While a dialog is open, the dialog keeps the keys.
The mouse hint at the bottom of the 3D view ends with "? for all keys".

## Rendering

The view draws these parts in this order:

1. Sky, field, and hills: one triangle that covers the view. Its fragment shader finds the direction of each pixel from the camera axes. Above the horizon it draws a sky that is dark at the top and lighter at the horizon, with the faint glow of a town far behind the show. Below the horizon it finds where the ray meets the ground and draws grass with a faint grain. The light of the show tints the field under it a little. The grass of the audience area is a little lighter, as trodden grass is, and a faint pale barrier, like a rope, marks its edge with square corners. The barrier is 0.25 m wide, but never thinner than about one pixel, so the area shows from every distance. Its edges blend over one pixel, so a far barrier stays a smooth line. Showtime shows it too, but from the audience seat the crowd hides the near ground. The hills stand on a ring 3.5 km from the show, 8 to 170 m high. Far ground and far hills fade into the haze of the horizon. A little noise keeps the dark gradients from showing bands. The shader finds the glow of the town one time for each pixel, for the sky and for the haze. A ray that passes the ring of hills above 175 m, the base height plus the height of each of its waves, cannot meet a hill, so the shader does not compute the shape of the hills for it.
2. Stars: 1,600 points at infinity, above 4°, many dim and a few bright, in faint tints. They fade near the horizon and twinkle a little.
3. Crowd: 1,200 people on the field from the audience line 35 m back, 140 m wide, denser at the front. Each person is one quad that turns about its vertical axis to face the camera. The fragment shader cuts out the outline of a person seen from behind: a head, a neck, sloped shoulders, and the body, with smooth joins. Heights and widths vary, a few people are children, and 5 percent hold up a phone with a lit screen. The show lights the top edges of the people with its mean color. Alpha to coverage smooths the outlines. The crowd is the only solid part: it writes the depth buffer.
4. Ground grid, flight volume, paths, and route: lines with additive blending. They test the depth buffer, so the crowd hides them, and they write no depth.
5. Drones: one `gl.POINTS` draw call with additive blending, also behind the crowd. Each point has the light itself, with a hot white center, and a soft glare around it, like a bright light at night. The light shrinks with distance but has a minimum size, so far drones stay visible. The glare is at least 22 CSS pixels wide. In the editor, a drone whose light is off or nearly off shows as a dull gray dot with no glare, so the user can see where it flies. Showtime shows no dot: the audience does not see a dark drone.

- Ground grid: a line grid on `z = 0`. The editor shows it; Showtime does not.
- Flight volume: one `gl.LINES` draw call for the edges of the cube.
- Brightness: a second buffer holds the brightness of each light, from stages 9 and 9b. The page writes it each frame. 1 is full brightness; the flash of a starburst and the spark of a dissolve go above 1, so their glare grows. The selected drone stays at full brightness.
- Light color: a third buffer holds the color of each light, from stages 9a and 9b. The page writes it each frame. The selected drone is white.
- Paths: one buffer holds one line per drone per leg. The view draws the lines of the current step at low opacity, in the formation color. In a transition between two formations, the path color blends from one formation color to the other, in the cross leg. In a hold, the current step is the one that led to the hold.
- Route: for the selected drone, the view draws its whole route: each leg of each step, and its path in each hold as short straight lines; the pose changes by at most 10° from one line to the next. The part of the current step is brightest.
- Long lines are split into short segments. A software WebGL renderer drops a whole line when one end is behind the camera.
- Camera: a hand-written orbit camera with a perspective projection.
- Marks: each drone that a problem marks gets an amber ring around its light, at least 14 CSS pixels wide, with one draw call for all marked drones. A ring shows on a formation of any color.
- Picking: on a click, the code projects every drone to screen space and takes the nearest one inside 10 pixels. A tap of a finger is less exact, so it takes the nearest one inside 24 pixels.
- The canvas follows `devicePixelRatio`.

## Project file

The project file is JSON with the extension `.droneshow.json`.

```json
{
  "app": "drone-show-sim",
  "version": 2,
  "fleet": {
    "count": 100,
    "maxHorizontalSpeed": 8,
    "maxClimbSpeed": 3,
    "maxDescentSpeed": 3,
    "maxAcceleration": 4,
    "minSpacing": 2,
    "minVerticalSpacing": 3,
    "gridSpacing": 3,
    "hoverHeight": 10,
    "rowDelay": 0.5
  },
  "volume": {
    "size": 120,
    "x": 0,
    "y": 0,
    "z": 0
  },
  "formations": [
    {
      "source": { "type": "builtin", "shape": "sphere" },
      "size": 40,
      "centerHeight": 60,
      "yaw": 0,
      "color": "#66ccff",
      "colorPattern": "solid",
      "secondColor": "#ffffff",
      "holdSeconds": 10,
      "tiltForward": 0,
      "tiltSide": 0,
      "turnRate": 6,
      "swayAngle": 0,
      "swaySeconds": 8,
      "rockAngle": 0,
      "rockSeconds": 8,
      "rollAngle": 0,
      "rollSeconds": 8,
      "animationSpeed": 100,
      "chase": "off",
      "chaseBands": 4,
      "chaseSpeed": 0.5,
      "flightLights": {
        "effect": "blend",
        "burstDirection": "out",
        "bandDirection": "right",
        "pulseStyle": "breathe",
        "sparkColor": "#ffffff",
        "darkLevel": 0,
        "twinkleRate": 1.3,
        "flashTime": 0.6,
        "emberTime": 1,
        "bandCount": 1.5,
        "bandSpeed": 0.5,
        "bandWidth": 30,
        "pulseRate": 60,
        "fadeTime": 1
      },
      "seed": 1
    }
  ],
  "landAtEnd": true,
  "spreadToPass": true,
  "landingLights": { "effect": "blend", "...": "the same settings as flightLights" }
}
```

An OBJ formation stores the full OBJ text, and an SVG formation stores the full SVG text:

```json
{ "type": "obj", "fileName": "whale.obj", "upAxis": "y", "text": "v 0 0 0\n..." }
{ "type": "svg", "fileName": "logo.svg", "text": "<svg ...>...</svg>" }
```

`formations` is the storyboard. It holds 1 to 20 entries, in show order.

The simulator writes version 2 and reads versions 1 and 2.
Version 1 had exactly one formation and no landing.
A file with no `landAtEnd` gets no landing, a file with no `volume` gets the default flight volume, a formation with no `turnRate` does not turn, a formation with no tilt stands upright, a formation with no swing angle does not swing (its swing times get 8 s), a formation with no `animationSpeed` runs its animations at 100% (a file of milestone 47 names it `partSpeed`, and that name loads too), a formation with no `chase` has no light chase, and a formation with no `colorPattern` has one solid color. Older files then load with their old meaning.
`colorPattern` is one of `solid`, `rising`, `across`, `outward`, and `drawing`. A formation that is not an SVG drawing and has `drawing` gets `solid`.
A file with no `spreadToPass` gets the spread. This changes only a transition that is not safe without it.
A file with no `minVerticalSpacing` gets the minimum spacing as its vertical spacing: one spacing in all directions, as before.
A file with no `hoverHeight` gets 0: the fleet flies straight from the takeoff grid and back, as before. A file with no `rowDelay` gets 0.5 s.
`flightLights` and `landingLights` hold the effect and its settings (stage 9b). `effect` is one of `blend`, `dark`, `glimmer`, `starburst`, `wave`, `bands`, `pulse`, `dissolve`, and `speed`. A setting that is not in the file gets its fallback. A file with no flight lights gets `blend`, so its lights stay on, as before. A file from milestones 26 to 29 has the effect as a name only, with `darkLevel` beside it in the formation, and `landingDarkLevel` beside `landingLights`; it loads with those values and the fallbacks of the other settings.

Import checks the `app` name, the `version`, and every value.
It shows a message and changes nothing when a check fails.

## Export for drones

The Project menu item Export for drones saves the show for the software that flies or shows real drones. A dialog chooses one of two formats and a frame rate.

| Format | File | For |
|---|---|---|
| Skybrush CSV | `show-skybrush-csv.zip` | Skybrush Studio for Blender imports it, and from it makes the compiled show file (`.skyc`) that Skybrush Live flies. |
| Finale 3D VVIZ | `show.vviz` | Finale 3D imports it, to add fireworks and music to the drone show, or to make a video. |

Both formats sample the same light: the color of the drone times its brightness, as the 3D view draws it, at most full brightness. A dark drone gives 0, 0, 0. The flash of a starburst and the spark of a dissolve give full brightness.

### Skybrush CSV

| Part | Content |
|---|---|
| ZIP file | `show-skybrush-csv.zip`. One file per drone and no other file, because the importer reads each file as a drone. Each file is compressed with deflate when the browser can, else stored. File names are UTF-8. |
| File name | `Drone 1.csv`, `Drone 2.csv`, and on. The number is the number in the drone list. The importer names each drone after its file. |
| First line | `Time [msec],x [m],y [m],z [m],Red,Green,Blue`. The importer skips it. |
| Other lines | One per frame: the time in whole milliseconds, x, y, and z in meters with two decimals, and red, green, and blue from 0 to 255. |
| Axes | The axes of the simulator: x to the right of the audience, y away from the audience, z up. The middle of the takeoff grid is 0, 0, 0. |
| Frames | One each 1 ÷ frame rate seconds from 0, and one at the end of the show when the last frame comes before it. The frame rate is 4, 10 (the default), or 25 per second. |

The rules of the importer come from its source: the `parse_compressed_csv_zip` function of Skybrush Studio for Blender. It sorts the files by name with numbers in order, skips a first line that starts with `Time [msec]` or `Time_msec`, reads the time and the position as numbers with decimals, and reads the color as whole numbers.

A large show takes some seconds: 1,000 drones at 25 frames per second give 3.6 million lines, about 30 MB in the ZIP file. The export compresses 32 files at the same time.
The export writes the bytes of each CSV file directly, digit by digit, with no text step. The CRC-32 of the ZIP file reads 8 bytes at a time with 8 tables (slicing by 8). Most of the time that is left goes to deflate in the browser.

### Finale 3D VVIZ

The VVIZ format is a JSON file that Finale 3D publishes ("Drone show file format specification (vviz)" on finale3d.com). The export follows that page and its two example files from Verge Aero.

| Part | Content |
|---|---|
| Top | `version` "1.0", `performanceName`, `defaultPositionRate` 10, `defaultColorRate` the frame rate, `timeOffsetSecs` 0, and `performances`. |
| Performance | One per drone. `id` is 0 for the first drone of the drone list, as in the example files. |
| Move | `homeX`, `homeY`, `homeZ`: the position at the start. Then `agentTraversal`: each sample holds `dx`, `dy`, `dz`, the change from the sample before in meters, and `dt` in seconds when the step is more than 1 ÷ 10 s. The reader joins the samples with straight lines. |
| Light | One payload of type `Light`. Its `payloadActions` hold `r`, `g`, `b` from 0 to 255. The first one is the color at the start. Each one after it holds `frames` when the step is more than one frame of the color rate. |
| Axes | As VVIZ defines them: X to the right of the audience, Y up, Z away from the audience. So VVIZ X, Y, Z are the x, z, y of the simulator. The middle of the takeoff grid is 0, 0, 0. |
| Rates | Positions 10 times each second, and the light at 4, 10, or 20 (the default) times each second. Finale 3D recommends 4 to 10 for positions and 4 to 20 for colors. |

A straight move or a steady color needs no samples between its ends. The export keeps a sample only when a straight line from the last kept sample cannot pass within the tolerance of every sample between them: 2 cm for a position, and 1 of 255 for each color channel. The test is the swinging door test: from the last kept sample, a range of slopes stays open while each new sample is within the tolerance, so each sample costs constant work. Each change of position counts from the rounded position of the sample before, so the rounding does not add up.

The default show keeps 12 percent of its position samples and 6 percent of its color samples: 1 MB. The works keeps 20 percent of each: 28 MB. A check that decodes the file by the rules of the format finds each position within 2.5 cm and each color within 1 of the samples. The most color samples in one minute of one drone is 607, under the 1,088 that Finale 3D keeps.

### The dialog

The dialog shows the number of drones and the length of the show, and for Skybrush CSV the number of lines per drone at the chosen frame rate. Each format has its own frame rates, its own line about the file, and its own axes. The dialog warns when the Checks panel lists problems, and when the show does not land. It still exports, because the show can go on in the other software.

## Code layout

```
index.html        page skeleton: canvas, sidebar, transport bar
style.css
package.json      no dependencies; marks the code as ES modules and names the test and check scripts
jsconfig.json     type check settings: strict, for the JSDoc types of src/
README.md         how to run, use, test, and publish the simulator
.nojekyll         tells GitHub Pages to serve the files as they are, when Pages deploys from a branch
.github/workflows/
  ci.yml          checks each push, and deploys main to GitHub Pages when the checks pass
  dependabot.yml  a monthly pull request when an action of the workflow has a new version
docs/
  screenshot.png  picture for the README
  social.png      1200 × 630 picture for link previews
demos/
  *.droneshow.json  demo shows; the Project menu opens them
src/
  main.js         start-up; connects state, plan, renderer, and user interface
  state.js        default state, field limits, project file export and import
  history.js      undo and redo history
  autosave.js     saves the project in browser storage and loads it again
  plan.js         runs the stages from state to plan and stores results that did not change
  rng.js          seeded random number generator
  shapes.js       built-in shape generators
  obj.js          OBJ parser and triangle sampler
  svg.js          SVG reader: path data, basic shapes, transforms, colors, animated transforms and lights, and the outline sampler
  animation.js    the animations of a drawing in the hold: the shared clock, the smooth curve of each moving part and the place of each drone, and the color and the brightness of each animated light
  sample.js       farthest point sampling and optimization, the curve walk, smallest spacing
  assign.js       assignment solver (Jonker-Volgenant algorithm)
  motion.js       takeoff grid, trapezoid timing, closest approach, turn and swing profiles, pose rotation
  mat4.js         matrix helpers for the camera
  export.js       export for drones: samples the show, writes the Skybrush CSV files and the ZIP file, or the VVIZ file
  camera.js       orbit camera, the frame of a show, the audience seat shot and the seat view of the storyboard pictures, the views of the View menu and the flight to them, and mouse and touch input
  demos.js        the list of demo shows
  renderer.js     WebGL2 shaders, buffers, and draw calls: scenery, lines, and lights
  scenery.js      the people of the crowd and the stars
  ui.js           sidebar tabs and controls, storyboard, drone list, transport bar, the sheet on a phone, the messages
  version.js      the milestone number and date that the Project menu shows
test/
  *.test.js       unit tests
tools/
  smoke.js        headless browser smoke test
  serve.js        a local web server that a check starts and closes: the smoke test and screenshot scripts use it
```

`state.js`, `plan.js`, `rng.js`, `shapes.js`, `obj.js`, `svg.js`, `animation.js`, `sample.js`, `assign.js`, `motion.js`, `demos.js`, `scenery.js`, and `export.js` are pure.
They use no DOM and no WebGL, so Node can run their tests.
`camera.js` uses the DOM only in its input function, so Node also tests its other functions, also the math of a pinch and a pan.
`plan.js` also lists the problems of a show in words, so a test can check the demos.

## Tests

Claude builds and checks every change without help from the owner.
The checks have three levels:

1. Unit tests, after each change to a math module.
2. The smoke test, after each change to the page.
3. Screenshots from a headless browser, only when a change needs a visual check. The screenshot scripts are not part of the repository.

Unit tests use the Node built-in test runner.
`npm test` runs `node --test`.
No `npm install` is necessary.

| Module | What the tests check |
|---|---|
| `sample.js` | Target count. The first N picks stay the same for a larger N. Smallest spacing on a known point set. The grid sampler picks the same points as a plain search, for each built-in shape, an SVG drawing, an OBJ model, points on a line, and points with many ties. The walk spaces a ring evenly, keeps the spacing at a sharp corner, and handles small and large counts. The optimization never brings picks closer, gains at least 5 percent on each built-in surface, keeps the picks apart, and repeats. In a fleet of 3 or 10 drones, it never brings picks closer and no two picks share a point. The grid search for the smallest spacing equals a check of every pair. |
| `assign.js` | Each drone gets one target. The total cost equals a brute-force search on small cases, and the plain Hungarian algorithm on larger cases. A warm start from a changed problem, or from a problem of another size, is still optimal. The prices prove the solution optimal. Scaling or moving a point set keeps the best pairing. Cold, warm, and coarse to fine solves of a large fleet with ties give the same pairing. A poor warm start, after a turn of 90°, gives the same pairing as a cold start, for a direct solve and for coarse to fine. |
| `motion.js` | Duration for known cases. No limit is exceeded. Positions at the start and the end. Closest approach equals a dense time scan, and with a limit it stops at a pair below the limit. The closest pair is the pair of the closest approach, at the progress of that moment. The time of a progress value is the inverse of the progress at a time. Turn profile for long and short holds, with room for the centripetal acceleration. A swing fits whole swings in the hold, starts and ends at rest, and stays inside its speed bound. The hold angles add up. The pose rotation equals the three rotations in order, and each tilt leans the right way. |
| `obj.js` | Triangles, faces with four corners, negative indices, up axis. |
| `svg.js` | Each path command, compact numbers and arc flags, smooth curves, arcs on each side, the error rule, each transform and their order, each basic shape, nested groups, skipped elements, namespaces, the orientation and scale of the cloud. Each color format, stroke before fill, the style attribute, colors from groups, `currentColor`, and the color of each cloud point. An animated transform makes a moving part: the fixed transforms under it are in the frame of the part, and those above it are in the transform of the part. An animation that does not come back goes forth and back, with its key times. Add, replace, and an animation with only a change. An animation that does not change, of another attribute, or of an unknown kind is a fixed transform or nothing. An href names the element to move, also later in the file, with the first element of an id. Clock values. The place of each cloud point in the frame of its part. A light animation of each color and opacity property: its values, or from and to, its discrete and straight-line key times, a percentage, `none` as black, and an animation of another property or with a value that the reader cannot read. An animation with no duration or with one value acts as a value. The light of an outline: an animated stroke of a group, a value of the outline that wins over it, an animated fill with the fill-opacity of a group, opacities that multiply, one light for outlines with the same animations. `currentColor` that follows an animated color, and an href that names the element to light. The light of each cloud point. |
| `animation.js` | The clock fits whole cycles of each animation in the hold, finds the repeat, and stops at an animation speed of 0. With lights only, the clock has no ramps; with parts, the lights fit whole cycles of the same clock. The smooth curve goes through each key, repeats each cycle with the change of a full turn, never goes past a key, and comes to rest where a number turns back. The points of a part follow its transform, and the other points stay at rest. The clock starts and ends at rest. The parts of points in a new order. The look times of the checks: each cycle, the ends of the ramps, and both sides of each key. A light value on straight lines, a discrete one, and the jump back to the first value at each cycle. The hue and the level of a light against the brightest key: a dark red, a black value with no hue, a navy, and an opacity only. The lights of points in a new order. |
| `history.js` | Undo and redo, quick changes of one field merge, the time window, an undo ends a merge run, the step limit. |
| `camera.js` | A focus keeps the direction of the camera: on a formation it fits the targets in the frame, and on a drone it aims at the drone and comes close, but no closer than a camera that is close already. The frame of a show: the aim at the middle of the formations, the start direction, the start distance for a short show, and a larger distance for a tall show. The audience seat shot: every point in the view, the horizon in the lower quarter, the narrowest view for a small show, no horizon for a tall show and the middle for a show that does not fit, a turn toward a show to one side. Easing by time and not by frames. The camera eye at the seat, the axes, and the Audience view. The seat view of the storyboard pictures: an upright ring looks almost round and a flat ring looks flat, right is right and up is up, and a point behind the seat is not in the view. Each fixed view, in a wide and in a narrow view: every target in the frame, and the outermost one at its edge. The direction of the front, the side, and the top view, with the audience side at the bottom of the top view. A camera flight: its two ends, the short way around, the distance by equal factors, and an ease that starts and ends at rest. A pinch: fingers apart zoom in, together zoom out, a move together pans, two fingers at one point do not zoom. A pan: the scene follows the pointer, a sideways pan keeps the height, and the target stays above the ground. |
| `scenery.js` | The crowd: its size, its area, the spacing of the people, the clear space at the seat, heights, phones, a denser front. The audience area: every person and the seat inside it, with 2 m of room inside the barrier, and its front edge toward the show. The stars: unit directions above 4°, a few bright ones. Both are the same each time. |
| `demos.test.js` | Each demo has a name, a line, and a relative URL of a file in `demos/`. The list and the folder match. Each demo loads like an imported project file and passes every check. |
| `page.test.js` | The drop overlay covers every other part of the page, and only the overlay takes the pointer. The View menu and the list of shortcuts give each view the key that the script uses. Each readout of the drone card has an explanation on its row. The message box is in a live region that stays on the page. The script draws the storyboard pictures at the size that the style sheet gives them. The module preload list equals the modules that the page imports. Every link that the page loads is relative and is a file. The link preview picture is on the site and has the size that its tags give. The version is the last milestone that is done. The script and the style sheet use the same width for the phone layout, and the style sheet has each height of the sheet. Each explanation in the sidebar is on its row, not on its control. Each readout of the Checks panel has an explanation. |
| `export.js` | Each format starts with one of its own frame rates. The grid of a VVIZ file reaches the end of the show. The kept samples leave out a straight run, keep each corner, leave out a steady value, and keep noise within the tolerance. A VVIZ file read back by the rules of the format: each position within its tolerance with the VVIZ axes, each color within 1, ids from 0, and few light actions for a steady light. The export gives a ZIP file for Skybrush CSV and JSON text for VVIZ. The frame times at each frame rate, with the end of the show as the last frame. Each sample against the position and the light of the planner, the start and the end on the ground. Coordinates with centimeters and no minus sign at zero. The CSV file: the header and the form of each line, each coordinate as the text function writes it, and each time and color in digits, also for edge values. The CRC-32 check value, and the CRC of each length from 0 to 40 against a bitwise CRC. A ZIP file read back field by field: names in UTF-8, the CRC of each file, deflate, the date and the time. The export holds one file per drone and no other file. |
| `autosave.js` | A saved project loads again, one save for many quick changes, the delay, no storage, saved text that is not valid, a failed save. Pairings go through storage unchanged, and a later planner that starts from them gives the same plan. Pairings that are broken are dropped or repaired. |
| `state.js` | A duplicate: a copy of the formation right after it, with the others the same. The label of a shape: the name of a built-in shape, or the name of the imported file. A move: the formation at its new place, the others in their order. Export then import gives the same state. Import rejects bad files. Version 1 files load. A file with no spread setting gets the spread. A file with no vertical spacing has one spacing, and a file with no hover height flies straight from the grid. A file with no color pattern gets one solid color. Drawing colors need an SVG drawing. A file with no flight lights keeps the lights on. A file with only the name of the effect and a dark level beside it keeps both. Flight lights with some settings get the fallbacks of the others. Export then import keeps the flight lights. Import rejects a bad effect, a bad choice (also a pulse style), a bad color, and a number out of range. A file with no animation speed runs the animations at 100%, a file of milestone 47 keeps its part speed as the animation speed, an animation speed out of range is an error, and the animation speed shows only for a drawing with animations. |
| `plan.js` | The activity of a drone in each part of the show: on the ground, lift-off, hover, flight with and without a spread, hold, touchdown, and landed; a direct takeoff with no hover layer, and the end of a show with no landing. The landing cell of each drone is the grid cell that it lands on, and each drone lifts off from its own cell. The row and the column of a grid cell. Problems: the kind and the step of each problem, with the same words as the list of words. A click on a problem: the closest pair of a flight at the moment of its closest approach, the closest pair of a formation, the drones below the ground and the lowest one, the drones outside the flight volume, the start of the hold for a motion; the takeoff, the hover layer, and a spread with the drones outside, and only those. The span of a preview, with its limits at the start and the end of the show. Previous and next: each hold in turn and then the end, the start of the current hold, the hold before from just after a start, the start and the end of the show, a jump from a transition. One formation: targets, even spacing on a curve and on a surface, timeline, checks. Storyboard: one step per formation, no jump between steps, each stop holds every target one time, the closest approach bound, stored results equal fresh results. Hold motion: the end pose of a turn, the turn speed and acceleration, a turn that is too fast, a turn that leaves the flight volume, the route of a drone. Forward and sideways tilt, a sway that ends where it started, a rock below the ground and out of the volume, swings too fast for each limit, patterns that stay on a tilted formation, all motions together. Light chase: the head and the tail of a band, the direction, the repeat time, the fades, the path of each pattern, a path that follows the drones and ignores the yaw. Flight lights: the fade in and out of an effect over the fade time and its share in a short flight, a dark flight that leaves and arrives lit, the dark level and the fade time, the colors that still blend, the landing lights. The hash: it repeats, and it spreads evenly. The six colors of the rainbow. A twinkle in its slot, and the number of twinkles per second at a slow, a middle, and a fast rate. A glimmer over the dark level, whiter at a twinkle, red with a red spark color, the same at the same time, more lit drones at a faster rate. A starburst: the ripple from the middle as the audience sees it, the ring of the flash halfway out, the outer drones not yet reached, the peak, the embers that go dark, the arrival. An inward starburst: the reversed ripple, the outer drones first and in the spark color, longer embers that glow longer. The place of a drone for each band direction. A color wave in four directions: each color against the hue of its place, many hues at once, whole spokes, the old colors at the start and the new ones at the end. A color wave all together: one hue for the fleet, a cycle at the band speed. Bands: the drone colors, each brightness against the phase of its place, about the band width of the drones lit, the whole fleet together. A pulse: the breath, the two beats and the rest of a heartbeat, a strobe flash in the spark color for the whole fleet at the pulse rate. A dissolve: the moments in the middle of the transition, the old or the new color away from a spark, the spark at a moment, the old colors at the start and the new ones at the end. A speed glow: each brightness against the speed of the drone. Hover layer and rows: a straight lift-off in rows with the row delays, the first row higher halfway, a drone that waits at rest, a touchdown in rows onto the grid, the grid spacing in both legs (checked over time), a takeoff to a large formation that fits only with the hover layer, a hover layer outside the flight volume. Spread: the even factor between two formations, the bisection of a takeoff and a landing, no candidate that fails a check, a crossing within 3% of the minimum spacing, the room of a stop in the flight volume, spreads that fit their room, a spread that fits winning over a faster one that leaves the volume, the spread factors of the bound for each kind of stop, the largest spread, the spread point and the volume floor and top, one leg for a safe flight, the minimum spacing in every leg (checked against a full search), legs that join, speed limits, the color blend in the cross, the route corners, no spread when it does not make the flight safe, a spread outside the flight volume. Colors: a solid formation, each gradient against its path (with a yaw), an outward gradient on a sphere, drawing colors at full brightness and the formation color for an outline with no color, the blend of each drone in a transition and through a spread, the colors of the landing. Moving parts: a part turns in the hold, the other drones stay where they are, and the hold ends where it started; the turn shares the acceleration limit; the checks see the speed of a part and a part that leaves the flight volume; the spacing check finds the moment when a part comes close, and a click on the problem marks that pair. Animated lights: the cycles of each light in the hold, the color and the brightness of their drones at moments in the hold, the fade at its ends, the drones with no animated light, no lights with a solid color or at an animation speed of 0, and the same checks as with no lights. |

The smoke test is `npm run smoke`.
It serves the folder, opens the page in headless Chrome or Chromium, and reads a marker.
The page sets `data-smoke="ok"` on the `<html>` element after the first frame.
It sets `data-smoke="error"` on an uncaught error or a WebGL failure.

The smoke test serves the page with `tools/serve.js`: a Node server on a free port that the test closes when it ends, also after a failure. Screenshot scripts use the same server, so no server stays running after a check.
The smoke test uses the `--dump-dom` flag of Chrome, so it needs no npm package. It also turns off the update checks and other background calls of Chrome, because the test needs no network but the page.
It also sets `--virtual-time-budget`. Without that flag, Chrome prints the page before the first frame.
The `CHROME_PATH` environment variable selects the browser binary.

The type check is `npm run typecheck`.
It runs the TypeScript checker on the JSDoc types of `src/`, in strict mode, and writes no files.
`npx` gets one pinned version of TypeScript, so the project still has no dependencies and needs no `npm install`.
The check covers `src/` only. The tests and the smoke test import Node modules, and the types of those modules are a separate package.
Where the checker cannot see a fact that the code knows, a JSDoc cast states it. For example, a step that moves in its hold always has a body.

GitHub Actions runs all three checks on each push and each pull request: the unit tests on Node 20 and on Node 24, the smoke test in the Google Chrome of the runner, and the type check.

## Hosting

GitHub Pages serves the repository root.
The site needs no build.
The CI workflow deploys it: on a push to `main`, after the unit tests, the smoke test, and the type check pass, two jobs publish the repository as it is.
The package job uploads the repository as the site. The deploy job then publishes that upload. It has the Pages permissions, and it runs no code of the repository.
The deploy reads the list of uploads of the run once. Right after an upload, that list can still be empty: in one run, a deploy in the same job as its upload failed with "No artifacts named github-pages", and the same job passed when it ran again. The time between two jobs gives the list time to catch up. When a deploy still fails that way, run the failed job again.
Dependabot (`.github/dependabot.yml`) checks the actions of the workflow each month, and opens one pull request when they have new versions. CI runs on that pull request.
A failed check stops the deploy, so the site keeps the last version that passed.
For this, the Pages source in the repository settings is GitHub Actions.
All URLs that the page loads are relative, so the site works under `/drone-show-sim/`. This includes the demo files, which the page fetches.
`README.md` lists the steps to turn Pages on.

The `main` branch holds the last finished milestone. Work happens on another branch, and `main` moves forward to it after each milestone. Pages serves `main`, so the site shows the last finished milestone.

The page head has these parts for hosting:

| Part | Purpose |
|---|---|
| Module preload | One `<link rel="modulepreload">` per module of the page. Without it, the browser finds the modules one import level at a time: `main.js`, then `plan.js`, then `assign.js`, and so on, one round trip per level. With it, the browser fetches them all at once. A test checks that the list equals the modules that `src/main.js` imports, directly and through other modules. |
| Icon | An inline SVG: three glowing dots on a dark square. It needs no file, so the browser makes no request that ends in a 404. |
| Link preview | Open Graph and Twitter card tags: a title, a description, and `docs/social.png`, a 1200 × 630 picture of the default show. Link crawlers need absolute URLs, so these tags hold the full address of the site. They are the only absolute URLs, and the page does not load them. When the site moves, change them and the `SITE` constant of the page test. |
| Description | A `description` meta tag for search results. |

The version shows in the Project menu: the number of the last milestone that is done, and its date. It comes from `src/version.js`. The commit that finishes a milestone updates that file. A test checks that its number equals the last milestone in this file that is done.
GitHub Pages lets a browser keep each file for 10 minutes, so for a few minutes after a deploy, a browser can show the old version.

A local static server also runs the site: `uv run python -m http.server 8000`.

## Performance

Milestone 41 made the planner, the export, the page, and the tests faster. The results are the same:

- the same pairs from the solver in each plan of the demos and the default show, and the same smallest spacing of each formation (in a rare exact tie between two best pairings, rounding can choose the other one);
- the same picks from the optimization in each compared case with more than 10 drones (90 cases of shapes, models, and counts from 2 to 1,000); with 10 drones, the picks are better, as stage 2 tells;
- the same bytes in each export file;
- the same pixels in the 3D view.

The times are medians on the slow CPU of a cloud container, in Node 22 for the planner and the export. "Before" is milestone 40, measured on the same machine in the same session. Small times, below about 5 ms, change by up to 50 percent from one run to the next.

| Planner | Before | After | Faster |
|---|---:|---:|---:|
| Cold plan, default show, 100 drones | 169 ms | 103 ms | 1.6× |
| Cold plan, The works, 400 drones | 744 ms | 563 ms | 1.3× |
| Cold plan, default show, 1,000 drones | 1,183 ms | 965 ms | 1.2× |
| Page open with stored pairings, The works | 602 ms | 398 ms | 1.5× |
| Page open with stored pairings, default show, 1,000 drones | 408 ms | 279 ms | 1.5× |
| Size change, 1,000 drones | 65 ms | 36 ms | 1.8× |
| Height change, 1,000 drones | 47 ms | 28 ms | 1.7× |
| Hold time change, 1,000 drones | 50 ms | 28 ms | 1.8× |
| Yaw change, 1,000 drones | 421 ms | 311 ms | 1.4× |
| Tilt change, 1,000 drones | about 700 ms | 320 to 360 ms | about 2× |
| Drone count change, 1,000 drones | 957 ms | 572 ms | 1.7× |
| Drone count change, The works | 705 ms | 468 ms | 1.5× |
| Optimization of one surface, 1,000 drones | 51 to 85 ms | 18 to 40 ms | about 2.2× |

| Export | Before | After | Faster |
|---|---:|---:|---:|
| Skybrush CSV, default show, 1,000 drones, 25 frames per second | 4.55 s | 2.77 s | 1.6× |
| Skybrush CSV, The works, 10 frames per second | 2.24 s | 1.51 s | 1.5× |
| VVIZ, default show, 1,000 drones | 1.15 s | 0.84 s | 1.4× |
| VVIZ, The works | 1.85 s | 1.46 s | 1.3× |

The page was measured in headless Chromium at 1280 × 800, with software WebGL (SwiftShader), while the show played with the Drones tab open. Software WebGL draws on the CPU, so the frame rate is far below that of a real graphics card, but a change in it shows a change in the work of the GPU.

| Page | Before | After |
|---|---:|---:|
| First frame, default show | 708 ms | 643 ms |
| First frame, The works | 1,508 ms | 1,320 ms |
| First frame, default show at 1,000 drones | 2,010 ms | 1,810 ms |
| Frame rate, default show | 12.3 per second | 14.2 per second |
| Frame rate, The works | 10.8 per second | 12.7 per second |
| Script time for each frame | 1.4 to 1.5 ms | 0.8 to 1.3 ms |
| Layout time for each frame | 1.7 to 1.9 ms | 0.7 to 1.4 ms |
| Layouts for each frame | 2 | 1 |

At 1,000 drones the frame rate stayed at about 9.5 per second: there, the software WebGL takes most of the frame.

The unit tests (`npm test`) take about 13 s, not 22 s. The tests of the flight lights share one planner, so the transitions that they share are solved one time.

The positions and the lights of each frame were already fast: about 0.015 ms for 1,000 drones. They did not change.

## Milestones

Claude checks each milestone before the next one starts. Each milestone is one or more commits.

| # | Name | Result | Status |
|---|---|---|---|
| 1 | Lights on | Page layout, WebGL2 renderer, orbit camera, ground grid. Drones glow on the takeoff grid. | Done |
| 2 | Shapes | Built-in shapes, sampler, formation controls. Spacing readout and Fit button. | Done |
| 3 | Flight | Assignment, motion plan, limit controls, transport bar, paths, checks readout. | Done |
| 4 | Fleet | Drone list with live data. Selection from the list and from the 3D view. | Done |
| 5 | Files | OBJ import. Project file export and import. | Done |
| 6 | Publish | README and GitHub Pages. | Done |
| 7 | Flight volume | A cube that shows where the drones can fly, with a check. | Done |
| 8 | Storyboard | Several formations in one show, a timeline strip, and a landing. | Done |
| 9 | Slow turn | A formation turns about its vertical axis in its hold. | Done |
| 10 | Tune-up | Three sidebar tabs, overlays on the 3D view, one-line fields, a draggable playhead. | Done |
| 11 | Light chase | Bright bands that travel across a formation in its hold. | Done |
| 12 | SVG import | An SVG drawing as the shape of a formation, with drones on its outlines. | Done |
| 13 | Undo and autosave | Undo and redo of every change. The project saves in the browser. | Done |
| 14 | Performance | Canonical copies, a result store, warm starts, coarse to fine solves, and lazy sampling. | Done |
| 15 | Faster page open | A grid for the sampler, and pairings stored with the autosave. | Done |
| 16 | Spread out to pass | A transition that is not safe as a direct flight spreads out, crosses, and closes up. Fit then needs no flight margin. | Done |
| 17 | Color per drone | Rising, Across, and Outward gradients of two colors, and the colors of an SVG drawing. | Done |
| 18 | Even spacing | A walk along curves, and farthest point optimization on surfaces. Fit makes shapes 9 to 32 percent smaller. | Done |
| 19 | Tilt and swings | A fixed tilt forward and sideways. Sway, rock, and roll in the hold, mixed freely with the turn. Checks sample the motion of each hold. | Done |
| 20 | Hosting polish | Module preload, an icon, a link preview, a version in the Project menu, and a `main` branch. | Done |
| 21 | Demos | Two demo shows in the Project menu: First light and The works. The camera frames a show when it opens. A note on the 3D view while a plan pauses the page. | Done |
| 22 | Showtime | A night sky with stars, a field, hills, and a crowd. A glare around each light. Showtime plays the show full screen from the audience seat, with a camera that follows the show. | Done |
| 23 | Spread just enough | The formations grow only as much as an exact check of the crossing needs. Spreads that fit in the flight volume when the quick ones do not. | Done |
| 24 | Downwash spacing | A vertical spacing. Every spacing check uses an ellipsoid: the minimum spacing across, the vertical spacing up and down. The demos have one too. | Done |
| 25 | Rows and hover layer | The rows of the takeoff grid lift off to a hover layer one after another, and land the same way. The hover layer can spread out. | Done |
| 26 | Flight lights | Each formation sets what the lights do in the flight to it: Blend or Dark, with a dark level. The landing has its own setting. The editor marks dark drones with a gray dot. | Done |
| 27 | Light effects | Three more flight light effects: Glimmer, Starburst, and Color wave. Both demos use flight lights. | Done |
| 28 | Playback and folds | Previous and Next formation buttons and arrow keys. A playback speed. Sidebar groups that fold, and a Colors and lights group. | Done |
| 29 | Phones and touch | On a phone the sidebar is a sheet at the bottom with three heights. Touch gestures in the 3D view, larger controls on a touch screen, a smaller sidebar on a tablet, and Showtime by touch. | Done |
| 30 | Flight light settings | The flight lights become an effect with settings: fade time, twinkle rate, spark color, the direction, flash time, and ember time of a starburst, and the direction, bands, and speed of a color wave. | Done |
| 31 | Light patterns | Four new flight light effects: Bands (also as ripples and spokes), Pulse (breathe, heartbeat, strobe), Dissolve, and Speed glow. The works uses every effect. | Done |
| 32 | Preview and focus | A Preview button and a click on a flight block play one flight again and again. Each set of flight lights names its flight. A click on a problem moves the timeline to it and marks its drones with amber rings. | Done |
| 33 | Checks on every push | A GitHub Actions workflow runs the unit tests on two Node versions, the smoke test, and a strict type check of the JSDoc types. On `main` it deploys the site to GitHub Pages only when every check passes. | Done |
| 34 | Camera views | A View menu on the 3D view: Whole show, and the selected formation from the front, the side, above, and the audience seat. The camera flies to each view, and a drag stops the flight. | Done |
| 35 | Help on touch screens | On a touch screen, each sidebar row with an explanation gets a help button that shows the explanation under the row. Labels beside a help button take two lines. A screen reader reads the explanations on every screen. | Done |
| 36 | Duplicate and drag | A Duplicate button puts a copy of the selected formation right after it. A grip on each storyboard row drags the formation to a new place, with a mouse or a finger. | Done |
| 37 | Checks help and CI upkeep | On a touch screen, each readout of the Checks panel has a help button. The deploy runs in a job of its own, after a package job. Dependabot keeps the actions of the workflow up to date. | Done |
| 38 | Audience area | A faint pale barrier on the field marks the audience area, and its grass is a little lighter. The barrier stays at least one pixel wide, so the area shows from every distance. | Done |
| 39 | Export for drones | The Project menu exports the show as Skybrush CSV files in a ZIP file, for Skybrush Studio for Blender and from there real drones. A dialog sets the frame rate and warns about problems and a show that does not land. | Done |
| 40 | VVIZ export | Export for drones can also save a VVIZ file for Finale 3D. It gives positions 10 times each second and lights at the frame rate, and it leaves out the samples that a straight line between kept samples gives within 2 cm and 1 of 255. | Done |
| 41 | Speed | The planner, the export, the page, and the tests are faster, with the same results: a cold plan 1.2 to 1.6 times, a change at 1,000 drones 1.4 to 2 times, the export 1.3 to 1.6 times, one layout for each frame, not two, and the unit tests 1.7 times. In a fleet of 10 drones or fewer, the optimization no longer misses near picks. The section Performance gives the measurements. | Done |
| 42 | Drone card | A click on a drone shows a card over the 3D view: what the drone does now, its position, height, speed, light, and the grid cells that it lifts off from and lands on. On a computer or a tablet it sits under the Checks panel; on a phone it is a strip at the bottom of the 3D view. A close button clears the selection. | Done |
| 43 | Storyboard pictures and timeline readout | Each storyboard row shows a picture of its formation as the audience sees it, in its light colors, with the name in full and a line of details under it. A readout over the timeline tells the time and the block under the mouse, or at the playhead while a mouse, a finger, or a key moves it. The name of a flight and the problems of the Checks panel are no longer cut short. | Done |
| 44 | Messages with Undo | A message at the bottom of the 3D view tells what a change did when it is hard to see or hard to take back: a removed formation, Fit, an import, a demo, New show, and the exports. The message has an Undo button. Each undo step has a name, so an undo or a redo tells what it changed, with a button that goes back. | Done |
| 45 | Keyboard shortcuts and focus | The ? key and the Project menu open a list of the keyboard shortcuts. New keys: 0 to 4 for the views, F to focus on the selected drone or formation, Home and End, and Shift with an arrow key to move 1 s. A double-click on a drone focuses on it. The View menu shows the keys, and the timeline readout shows where a key or a button moved the playhead. | Done |
| 46 | Welcome card and file drop | A first visit opens with a welcome card: Watch the show, the demos, or Start editing. A project file, an OBJ model, or an SVG drawing dropped on the page opens as an import does, and an overlay tells what each type of file does. A failed drop shows an error message with a red edge. | Done |
| 47 | Moving parts | The `animateTransform` elements of an SVG drawing move its parts in the hold, such as the propellers of a quadcopter. Each animation loops on a smooth curve through its keys, and runs a whole number of cycles in the hold, so the parts end where they started. A Part speed setting scales the speed. The checks follow the parts: the flight volume, the speed, the acceleration, and a spacing check that is exact between its looks, less a bound for the bend of the paths. | Done |
| 48 | Animated lights | The `animate` elements of an SVG drawing change the colors and the opacities of its outlines in the hold, such as lights that blink at the arm tips of a quadcopter. The reader follows the rules of a browser: discrete and straight-line keys, the paint and the opacities that an outline inherits, and `currentColor`. The brightest key of each animation is full brightness. The lights share the clock of the moving parts, run whole cycles in the hold, and fade in and out at its ends. Part speed is now Animation speed, and it scales the lights too. | Done |

## Known limits

- On a surface, the closest pair of targets is about 0.75 to 0.85 of a perfect hexagonal spacing. Each target is a point of the cloud, so the cloud size limits the optimization. A cloud of 80,000 points gave about 0.8 at 1,000 drones, but took about three times as long.
- A cusp or a sharp corner costs spacing: the targets keep away from the other side of the cusp, so the gap at the cusp is larger.
- A change of drone count moves every target a little, so the assignments need new solves.
- A cold plan of a large show, a new shape, a yaw change, or a change of drone count still pauses the page at 1,000 drones: about 0.95 seconds for a cold plan of the default show (a page open with stored pairings plans in about 0.3 seconds), and 0.2 to 0.6 seconds for the others, on a slow CPU. If this is a problem, the next step is to run the planner in a Web Worker.
- Drones fly straight legs. The spread keeps the minimum spacing in a transition, but it makes the transition longer. The formations grow only as much as an exact check needs, but in a takeoff or a landing only the formation can grow, so a formation that nearly fills the flight volume can still leave it. The simulator does not plan a path around a single conflict, and it does not move only the drones that conflict: in a stress test, a median of 19% of the drones took part in the conflicts of an unsafe flight.
- A spread cannot fix a stop whose targets are too close together. It also cannot fix a takeoff when the grid spacing is not more than the minimum spacing.
- A drone can land on a grid cell that is not the one it started from.
- The rows lift off and land in one fixed order, the row nearest the audience first, with one delay for all rows.
- The OBJ importer puts drones on every surface of the model, also on surfaces inside it.
- The SVG importer puts drones on outlines only. It does not fill a filled area. It does not read `text` (fonts), `use`, nested `svg` positions, CSS classes, or units such as percent.
- Drawing colors come from `stroke`, `fill`, and `color` only. CSS classes, gradients, and color names other than the basic ones give no color, and an opacity that does not change has no effect. Each color goes to full brightness, so a drawing that uses dark and light shades of one hue shows one hue.
- An OBJ model has no colors of its own in the simulator. The importer does not read materials.
- A gradient has two colors. The faint flight paths use the formation color, not the color of each drone.
- The flight volume is a cube. It has no rotation and no separate width, depth, and height.
- Fit changes the size only. A large shape with a low center reaches the ground; the Lowest target check shows this.
- The undo history does not survive a page reload. Only the project does.
- A double-click on a drone is two clicks on it within 0.5 s. The page cannot read the double-click time of the system.
- While a file is over the page, the browser does not give its name, so the overlay cannot tell if the page can open the file. A file of another type gets its error message at the drop.
- The spacing of a formation that leans in its hold comes from up to 24 poses, not from every moment of the hold.
- The assignment pairs drones by plain squared distance, not by spacing distance. With a vertical spacing, the bound `D ÷ √2` then does not hold, so more flights need a spread. The exact checks keep each flight safe.
- The ellipsoid is a simple model of downwash. Real downwash is a cone below the drone that also depends on the wind.
- A demo loads with a fetch, so the page must come from a web server. A page opened as a local file cannot load a demo.
- The first plan of The works takes about 1 second on a fast CPU. The page shows a note, but it does not draw while it plans.
- The camera frame looks at the heights of the formations only. A wide formation can be wider than the view.
- The audience seat is always 160 m in front of the takeoff grid. A large show at this distance fills a wide view, and a high formation shows far above the crowd with much empty sky between. Real audiences often stand farther away.
- The people of the crowd are flat outlines that turn to face the camera. From straight above they are thin lines.
- The glare is part of each point, not a bloom of the whole picture. A point whose center leaves the view loses its glare at once.
- The hills are at a fixed distance on a ring, and the scenery has no moon, no clouds, and no shadows.
- A browser can refuse full screen, for example in a frame, or Safari on an iPhone, which gives full screen only to a video. Showtime then runs in the window, with the toolbars of the browser.
- A touch screen shows the explanations of the sidebar rows and of the Checks panel readouts through their help buttons, but not the tooltips of the buttons and the storyboard rows. Those are only in this file and in the README. The timeline readout shows on a touch screen only while a finger drags the playhead, not for a tap on a block.
- A storyboard picture shows the formation as its hold starts. It does not show the turn, the swings, the moving parts, the animated lights, the light chase, or the flight lights.
- The SVG reader reads `animateTransform`, and `animate` and `animateColor` of colors and opacities. It does not read `animateMotion`, `set`, an `animate` of a shape attribute such as `r` or `d`, CSS animations, or scripts. It loops every animation from the start of the hold, so it does not read `begin`, `end`, `repeatCount`, `repeatDur`, `fill`, `restart`, or `accumulate`. Its parts move on smooth curves, so for a part it does not read `calcMode` or `keySplines`: a discrete animation does not jump, and a paced one keeps its keys evenly spaced in time. A light reads `calcMode="discrete"`, but not `keySplines`: a spline or a paced light changes on straight lines.
- A light animation with `to` and no `from`, or with `by` in place of `to`, does nothing, and a light does not read `additive`. A light animation with `currentColor` in its values does nothing.
- Animated lights run only with the Drawing colors pattern. They fade in over the first second of the hold and out over the last second, so a blink in those seconds is weaker.
- A light jumps back to its first value at the end of each cycle, as in a browser. A light that changes smoothly through the whole loop needs the same first and last value.
- An animated light changes only the color and the brightness of its drones. A drone light has no width, so a `stroke-width` animation does nothing.
- An animation that does not come back to its start goes forth and back. A browser jumps back to the start instead.
- The center and the scale of a drawing come from the drawing at the start of its animations. A part that moves out past the other outlines makes the formation larger than its size. The flight volume check follows the part.
- Each drone stays on its own point of its part. A part that grows spreads its drones apart, and a part that shrinks brings them closer. The spacing check finds the second case.
- A part moves in the plane of its drawing. In an upright drawing, a part that turns climbs and descends, so the climb and descent limits keep it slow: with the defaults, the tip of a turning blade can move at 3 m/s at most.
- The parts move only in the hold. In the flights, a drone of a part flies to its place at the start of the animations, and from it.
- The checks of the moving parts look at the hold many times, not at every moment. The spacing check is exact between its looks, less a bound for the bend of the paths. The other checks can miss a peak between two looks by a little: each cycle gets one look for each 2° of a full turn.
- The layout follows the width of the window only. A phone turned on its side is wider than 720 px, so it gets the sidebar layout with a short 3D view. A large touch screen gets the touch controls with the layout of its width.
- In a sheet at `half`, the 3D view is small on a phone: about a third of the screen. A sheet at `full` leaves only a strip of it.
- On a phone, the drone card shows its readouts only with the sheet at `peek`. In a short view, for example a phone on its side with the sidebar layout, the card covers a part of the view, and its last readouts scroll.
- Browser storage holds about 5 MB per site. A show with a large OBJ model can be too large for autosave. Export still works.
- A flight light effect fades in and out over fixed times, at most 1 s each. The whole fleet fades together, also when the rows of the takeoff grid lift off one after another.
- The embers of a starburst cool to the color of each drone; they have no color of their own. A color wave uses the rainbow only, not the colors of the formations. Bands and a pulse use the drone colors only.
- A pulse beats from the start of the transition. It does not follow music, and it does not line up with the beats of other flights.
- The flash of a starburst spreads by the side and the height of each drone. The takeoff grid lies flat on the ground, so a starburst at the takeoff spreads to the left and the right only.
- The flight lights are lights only. A real starburst in a drone show often flies the drones outward too; here the drones fly their planned paths.
- A light chase has three patterns, and a fixed dim level and tail length. The Around pattern follows an outline well when the outline goes once around the formation center, as the heart and the ring do. On a helix it is a sweep, not a chase along the curve.
- The checks of a hold look at the motion many times, not at every moment. Between two looks a drone can leave its path by up to 0.015% of its distance from the center. A very long hold with a fast motion reaches the limit of 4,096 looks; its checks are then coarser.
- A swing time snaps to fit a whole number of swings in the hold, so a swing can be faster or slower than the time that the user sets.
- In a short hold the turn does not reach its turn rate. No readout shows the rate that it reaches.
- A drag of a storyboard row does not scroll the list. When the storyboard is taller than the screen, the Earlier and Later buttons move a formation past the rows that are out of view.
- The export for drones holds the position and the light at fixed frames, and the drone software makes the flight between them. A light that changes faster than half the frame rate, such as a fast strobe, can fall between two frames. The export has no yaw and no pyro.
- The VVIZ export has no pyro payloads and no heading. The VVIZ page does not say if the first light action is at the start or one frame later. The export puts it at the start, as the example files suggest.
- A turn moves the end pose of a formation. The transition after it then needs a new assignment, which at 1,000 drones costs the same pause as other changes.

## Future features

- Drones that flow along an outline, so the drones themselves move, not only the lights.
- More shape inputs: point lists and GLB models. Each one is a new source of candidate clouds. The stages after stage 1 do not change.
- Filled SVG areas: drones spread over the inside of a filled shape, not only on its outline.
- Edge placement.
- Gradients with more than two colors.

## Out of scope

- Wind, battery, GPS error, and drone failure.
- Music sync and pyrotechnics.
- Control of real drones.
- A server. The site is static files only.
