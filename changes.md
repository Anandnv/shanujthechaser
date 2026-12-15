# Changes

## 2026-12-15 — Chase, performance, and audio refinement

- Removed a raised decorative panel from the collision set and made A* validate swept-collider clearance on each grid edge, preventing routes from cutting through thin obstacles or leaving the pursuer stuck.
- Added smoke-test regressions for four previously problematic office locations. Also simulated pursuit from all 676 walkable cells; all destinations reached the stationary player within 40 seconds.
- Reduced the render pixel-ratio ceiling, shadow-map resolution, and animated point-light count to lower rendering workload.
- Added the short Malayalam cue “പഴംപൊരി ഉണ്ടോ ചേട്ടാ” at `public/assets/audio/chaser-taunt.mp3`. It plays once per run at close range and is capped at two seconds (the current clip is about 1.87 seconds). The generated voice is generic and does not imitate Kalabhavan Mani.
- Updated the README and audio notes. Preserved the uploaded-photo chaser face.
- Verification passed: `npm run typecheck`, `npm run test`, and `npm run build`.
