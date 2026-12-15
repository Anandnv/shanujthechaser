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

Vite is configured to bind on `0.0.0.0` for the hosted preview. No backend, API key, external game service, or audio download is required.

## Controls

### PC

- **WASD** or **arrow keys** — move
- **Mouse** — look around (click the game view to capture the pointer; drag-to-look is the fallback)
- **Shift** — sprint while stamina remains
- **Space** — jump
- **Escape** — pause / resume

### Mobile

- Rotate to **landscape** for the intended layout; the game can be continued in portrait.
- Bottom-left virtual stick — move
- Swipe the right side — look around
- Hold **Sprint** — run; tap **Jump** — jump
- Pause from the on-screen button

Movement and camera touch input are independent, so the stick and look swipe can be used at the same time. Browser scrolling and touch gestures are disabled during play.

## Gameplay

- Select **Normal**, **Hard**, or **Nightmare** before starting.
- Explore connected office wings, a long central corridor, meeting spaces, server/records areas, reception, elevators, windows, workstations, furniture, and a stairwell.
- The pursuer follows a grid A* route and replans as you move. Player and pursuer both collide with walls and furniture; the enemy does not teleport.
- Walk to recover stamina. Sprint bursts create space, but the chaser accelerates with distance and elapsed time.
- Survival time is saved as a local best in `localStorage`. Restart resets the player, enemy, timer and stamina without refreshing the page.
- The caught sequence brings the photographed face close, shakes/desaturates the scene, plays a generated stinger and then shows survival time plus a restart/main-menu choice.

## Face asset and replacing it

`public/assets/chaser_face.png` was cut from the clearest uploaded close-up portrait. The source pixels (hair, face, beard, ears and chin) remain photographic; the background was removed with a soft foreground mask. It is a 975 × 1425 transparent PNG, centered with padding, and displayed on a billboard using its original aspect ratio. It was not replaced with a generated face.

To use a different approved crop, place a transparent PNG at the same path and keep the complete head with its native aspect ratio. The game loads it from `/assets/chaser_face.png` for both the in-world billboard and scare/game-over screens. The uploaded originals are not copied into this repository.

## Audio

No audio files were supplied. The soundscape is synthesized in `src/systems/AudioManager.ts` using Web Audio: low office hum, distant and approaching footfalls, breathing, electrical ticks, door impacts, and a jumpscare sting. The chaser drone and breathing use an HRTF panner positioned at the enemy, so sound direction follows the chase. Missing or blocked Web Audio is caught safely; the gameplay still runs. The volume/mute controls are available in the HUD and settings screen. `public/assets/audio/README.md` documents where future replaceable recordings can go.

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
