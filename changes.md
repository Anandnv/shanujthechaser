# Changes

## 2026-12-15 — Expand first-person chase presentation

- Added visible first-person sleeves, hands, legs, and shoes with gait sway and jump/catch reactions while retaining the uploaded-photo chaser.
- Densified the lit city skyline outside the glass and shifted room lighting toward brighter pools with deeper hallway shadows.
- Reworked the catch beat into an impact flash, gradual monochrome drain, camera roll, and near-floor collapse before game-over.
- Kept the user’s Malayalam chant and added closer, near-continuous repetition to match the supplied chase overview.
- Added regression coverage for the dense skyline and verified `npm run typecheck`, `npm run test`, `npm run build`, and `git diff --check`.

## 2026-12-15 — Add repeating Malayalam chaser chant

- Wired `photo-ayakku.mp3` to repeat within 24 world units; the pause after each line shrinks from about 0.65 seconds to 0.12 seconds, creating a near-continuous chant that grows louder as the pursuer approaches.
- Added four delayed, quieter voice layers for a playful hall echo. At 4.25 units, the chant gives way to the existing “പഴംപൊരി ഉണ്ടോ ചേട്ടാ” cue, once per run.
- Kept all voice playback optional and added smoke checks for proximity gain and chant cadence.
- Verification passed: `npm run typecheck`, `npm run test`, `npm run build`, and `git diff --check`.

## 2026-12-15 — Add standalone Malayalam voice cue

- Generated `public/assets/audio/photo-ayakku.mp3` with the spoken line “ഫോട്ടോ അയക്ക്”.
- Documented it as a standalone audio asset; existing gameplay audio behavior is unchanged.
- Verification passed: `npm run typecheck`, `npm run test`, `npm run build`, and `git diff --check`.

## 2026-12-15 — Smooth desktop mouse look

- Routed pointer-down handling through the window so it still attaches when the lazy-loaded canvas mounts after controls; request raw/unadjusted pointer movement with a standard-lock fallback and retain drag-to-look when lock is unavailable.
- Smoothed incoming mouse/touch look deltas over a short time constant while preserving total rotation, and memoized the 3D canvas so frequent HUD telemetry updates do not reconcile the scene.
- Added smoke coverage for eased mouse-look deltas and updated desktop control guidance.
- Verification passed: `npm run typecheck`, `npm run test`, and `npm run build`.

## 2026-12-15 — Portrait mobile and lighting update

- Removed the landscape-only rotation overlay so touch gameplay starts and continues in portrait orientation.
- Reworked the mobile joystick and action cluster to scale with available viewport size, keep the stick response proportional to its actual bounds, and respect device safe areas. Repositioned HUD and look zones for portrait and short landscape screens.
- Increased ambient, directional, ceiling-fixture, and point lighting; distributed the limited set of point lights across rooms and hallways and raised scene exposure for better visibility.
- Updated mobile setup notes and README feature details.
- Verification passed: `npm run typecheck`, `npm run test`, and `npm run build`.

## 2026-12-15 — Chase, performance, and audio refinement

- Removed a raised decorative panel from the collision set and made A* validate swept-collider clearance on each grid edge, preventing routes from cutting through thin obstacles or leaving the pursuer stuck.
- Added smoke-test regressions for four previously problematic office locations. Also simulated pursuit from all 676 walkable cells; all destinations reached the stationary player within 40 seconds.
- Reduced the render pixel-ratio ceiling, shadow-map resolution, and animated point-light count to lower rendering workload.
- Added the short Malayalam cue “പഴംപൊരി ഉണ്ടോ ചേട്ടാ” at `public/assets/audio/chaser-taunt.mp3`. It plays once per run at close range and is capped at two seconds (the current clip is about 1.87 seconds). The generated voice is generic and does not imitate Kalabhavan Mani.
- Updated the README and audio notes. Preserved the uploaded-photo chaser face.
- Verification passed: `npm run typecheck`, `npm run test`, and `npm run build`.
