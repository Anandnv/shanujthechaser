# NEXTBOT: THE OFFICE HUNT

A playable first-person 3D office chase game built with React, TypeScript, Vite, Three.js and React Three Fiber. Your friend’s uploaded photograph is the actual transparent billboard texture used by the chaser at `public/assets/chaser_face.png`.

## Run it locally

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local Vite URL. Production build and preview:

```bash
npm run build
npm run preview
```

Vite is configured to bind on `0.0.0.0` for the hosted preview. No backend, API key, or external game service is required; optional voice clips are bundled under `public/assets/audio/`.

## Controls

### PC

- **WASD** or **arrow keys** — move
- **Mouse** — look around (click the game view to lock the pointer; drag if pointer lock is unavailable)
- **Shift** — sprint while stamina remains
- **Space** — jump
- **Escape** — pause / resume

### Mobile

- **Portrait and landscape are both playable.** Touch controls resize and reposition for the viewport and safe areas.
- Bottom-left virtual stick — move
- Swipe the open right side — look around
- Hold **Sprint** — run; tap **Jump** — jump
- Pause from the on-screen button

Movement and camera touch input are independent, so the stick and look swipe can be used at the same time. Browser scrolling and touch gestures are disabled during play.

## Gameplay

- Select **Normal**, **Hard**, or **Nightmare** before starting.
- Explore connected office wings, a long central corridor, meeting spaces, server/records areas, reception, elevators, windows, workstations, furniture, and a stairwell. The glass perimeter looks onto a denser night skyline; brighter room/window-side light pools contrast with dimmer hallway corners.
- The pursuer follows an A* route with both blocked-cell and swept-collider edge checks, and replans as you move. Player and pursuer collide with walls and furniture; the enemy does not teleport.
- First-person forearms, hands, pant legs, and shoes stay near the bottom of the view, swaying with the walk/sprint cycle and lifting on jumps.
- Walk to recover stamina. Sprint bursts create space, but the chaser accelerates with distance and elapsed time.
- Survival time is saved as a local best in `localStorage`. Restart resets the player, enemy, timer and stamina without refreshing the page.
- A catch lands with a quick impact flash, then drains the scene to monochrome as the camera rolls and falls to near floor level; the uploaded-photo chaser stays in view before the results screen.

## Face asset and replacing it

`public/assets/chaser_face.png` was cut from the clearest uploaded close-up portrait. The source pixels (hair, face, beard, ears and chin) remain photographic; the background was removed with a soft foreground mask. It is a 975 × 1425 transparent PNG, centered with padding, and displayed on a billboard using its original aspect ratio. It was not replaced with a generated face.

To use a different approved crop, place a transparent PNG at the same path and keep the complete head with its native aspect ratio. The game loads it from `/assets/chaser_face.png` for both the in-world billboard and scare/game-over screens. The uploaded originals are not copied into this repository.

## Audio

The office hum, distant and approaching footfalls, breathing, electrical ticks, door impacts, and jumpscare sting are synthesized in `src/systems/AudioManager.ts`. The chaser drone and breathing use an HRTF panner positioned at the enemy. Within 24 world units, the chaser repeatedly chants “ഫോട്ടോ അയക്ക്”; it gets louder and repeats faster as it approaches, with four quieter delayed copies adding a hall echo. At 4.25 units, the chant gives way to “പഴംപൊരി ഉണ്ടോ ചേട്ടാ” from `public/assets/audio/chaser-taunt.mp3`, once per run and capped at the first two seconds. The generated close-range voice is generic and does not imitate Kalabhavan Mani. Missing or blocked audio is handled without stopping gameplay. Volume/mute controls are available in the HUD and settings screen.

## Project layout

```text
src/
  components/
    DesktopControls.tsx
    Enemy.tsx
    GameCanvas.tsx
    GameMenu.tsx
    HUD.tsx
    MobileControls.tsx
    OfficeEnvironment.tsx
    Player.tsx
  systems/
    AudioManager.ts
    CollisionSystem.ts
    GameManager.ts
    OfficeMap.ts
    Pathfinding.ts
    PointerLock.ts
  App.tsx
  main.tsx
public/assets/
  chaser_face.png
  audio/
```

## Checks

```bash
npm run typecheck
npm run test
npm run build
```

This is a client-only game. To deploy, build the static site and publish the generated `dist/` directory with any static host. Keep the `/assets/chaser_face.png` path intact.
