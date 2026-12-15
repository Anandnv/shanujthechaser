# Audio assets

`chaser-taunt.mp3` contains the short Malayalam line “പഴംപൊരി ഉണ്ടോ ചേട്ടാ”. It is triggered once per run when the enemy is within 4.25 world units, and playback is limited to the first two seconds (the file is about 1.87 seconds long). The generated voice is generic; it is not an imitation of Kalabhavan Mani.

`photo-ayakku.mp3` is a standalone generated Malayalam voice cue saying “ഫോട്ടോ അയക്ക്”. It is an audio asset only and is not currently triggered by gameplay.

The rest of the soundscape—office hum, footsteps, breathing, electrical ticks, door impacts and the jumpscare sting—is synthesized with the Web Audio API. If this optional file or browser audio support is unavailable, gameplay continues without the taunt. Keep future replaceable sounds here and preserve the procedural fallback.
