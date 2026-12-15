# Audio assets

The game currently synthesizes its office hum, distant/approaching footsteps, breathing, electrical ticks, door clunks, and jumpscare stingers with the Web Audio API, so it works offline without downloaded audio.

This folder is kept as the drop-in location for future replaceable audio files. If you add recorded sounds, update `src/systems/AudioManager.ts` to load them; keep the generated effects as a no-file fallback so unsupported or missing audio never blocks a run.
