# Audio assets

`chaser-taunt.mp3` contains the short Malayalam line “പഴംപൊരി ഉണ്ടോ ചേട്ടാ”. It is triggered once per run when the enemy is within 4.25 world units, and playback is limited to the first two seconds (the file is about 1.87 seconds long). The generated voice is generic; it is not an imitation of Kalabhavan Mani.

`photo-ayakku.mp3` is the generated Malayalam “ഫോട്ടോ അയക്ക്” chant. It starts when the chaser is within 24 world units; the pause after each line shrinks from about 0.65 seconds at the edge of that range to 0.12 seconds as it gets closer, creating a near-continuous chant. Its volume rises with proximity, and four quieter delayed copies create a stylized hall echo. At 4.25 units, the chant and echoes give way to `chaser-taunt.mp3`, which plays once per run.

The rest of the soundscape—office hum, footsteps, breathing, electrical ticks, door impacts and the jumpscare sting—is synthesized with the Web Audio API. Both voice files are optional: browser playback failures do not block gameplay. Keep future replaceable sounds here and preserve the procedural fallback.
