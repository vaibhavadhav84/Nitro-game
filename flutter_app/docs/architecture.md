# Architecture

## Flutter

`lib/main.dart` launches a landscape Flutter shell. Each feature under `lib/features` uses a common stage and controls from `lib/core`. A Riverpod notifier owns the profile. The garage has a live rotating car behind its Flutter overlays. Menus send configuration changes to the same WebView. During racing, Flutter releases pointer handling to the game surface so multiple fingers can steer and brake at once.

`lib/services/profile.dart` stores credits, car selection, upgrades, paint, control preferences, event ratings and personal bests in the local SharedPreferences entry `apex-tide.v1`. A result is accepted only from the running race state. Replay samples are separate WebView local storage entries keyed by circuit.

## Local engine boundary

`lib/game_bridge/engine.dart` defines the replaceable RaceEngine interface. LocalEngine loads the packaged HTML with no network requests. Flutter sends JSON through `window.receive`. The engine replies through `Apex.postMessage`. An alternative engine can implement the same viewport and message contract without replacing the menu or progression logic.

| Direction | Messages | Purpose |
|---|---|---|
| Engine to Flutter | ready, studioReady, started | Handshake, rendered showroom, race ready |
| Flutter to engine | studio, rotate | Car, paint, framing and orbit |
| Flutter to engine | race | Vehicle, circuit, mode, upgrade, difficulty, settings |
| Flutter to engine | tilt, touch, pause, resume, quality | Sensors, fallback, lifecycle and quality |
| Engine to Flutter | finish | Seconds, position, knockdowns, tricks, drift metres |
| Engine to Flutter | quit, error | Return to menu or show a retry screen |

## Racing

The editable source is under `engine/src`. The simulation in `sim.js` advances at 120 Hz independently of the display. It uses a track-relative model with continuous longitudinal and lateral velocities, speed-dependent steering, grip, slip, braking, wall response and vehicle separation. Height follows inclines or a gravity-driven flight arc. Orientation is constrained and tricks are stabilized before contact, so free tumbling and overturned cars are excluded. Racing-line assistance follows the road's tangent. Steering determines lateral position, ramp approach and corner speed. This is an arcade simulation.

`course.js` samples a closed spline by arc length. The renderer and collision code share lane and height calculations, fork widths, gates and ramp distances. Rival decisions consider upcoming curvature, traffic, available boost and difficulty. Car tuning is in `tuning.json`. Keep the Flutter garage display values and time targets synchronized when retuning. The selector outlines in `lib/features/race/paths.dart` are sampled from the courses.

`car.js` generates the vehicle bodies, wheels, light strips and exhaust. `world.js` builds roads, lighting, the showroom, procedural textures, skyline and landscape. `main.js` updates the views, cameras, recorded ghost and race state. `hud.js` handles input and instruments. `audio.js` synthesizes sound with Web Audio. `effects.js` manages an instanced particle pool.

## Performance limits

Rendering targets 60 FPS in normal racing and 30 FPS in low mode and menus. The renderer limits pixel count, uses lower detail for opponents, skips distant vehicles and instances wheels, scenery and particles. Low mode reduces road and palm detail, texture resolution and particles, disables dynamic shadows and replaces the reflective showroom floor. Rendering pauses with the page hidden. The Flutter host requests reduced quality on memory pressure.

This build uses runtime lighting, reflections, procedural materials and ordinary visibility culling. It has no Unity lightmap baking, dedicated occlusion bake, platform-specific GPU texture compression or thermal feedback loop. Physical-device performance and prolonged-session stability are unverified.
