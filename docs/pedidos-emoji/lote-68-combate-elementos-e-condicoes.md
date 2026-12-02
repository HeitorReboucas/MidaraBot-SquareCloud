You are helping me build custom icon images for a Discord roleplay server set in modern-day Japan, slice of life (school, work, city life), which now also has a COMBAT system: street fights, martial arts, modern magic and a few weapons. The visual identity is SOFT VARIED PASTELS (mint, baby blue, lilac, peach, butter yellow, sage, cream, with pink as just one of the tones), unisex, in the old "Amino" aesthetic: kawaii stickers, sparkles and small decorative motifs. Combat icons are drawn in the SAME cute sticker style as everything else: readable, chunky, never gory or realistic.

## Your job
Generate the 38 icons listed in "ICONS TO GENERATE" below, one image file per icon, using your built-in image generation tool (image_gen).
Save them in the project folder `assets/emojis/_bruto/lote68` with the exact file name given for each icon.

## Step 1 - learn the style from what already exists
Before generating anything, open and look at the attached reference images (`assets/emojis/rp_fogo.png`, `rp_mais.png`, `rp_alvo.png`, `rp_onyra.png`), and any 2 other `assets/emojis/rp_*.png` you like.
Every new icon must look like it belongs to the same family (same outline, same simplicity, same lighting).
Do NOT use the Twemoji / phone emoji look as a reference: that generic look is exactly what we are replacing.
Do not redraw or overwrite any existing file.

## Style rules (apply to every icon)
- Cute kawaii sticker icon, a single subject centered, filling about 80% of a square 1:1 canvas. Never realistic or photographic.
- Bold clean dark-berry outline (#6E1D47), closed all around the subject, flat colors with soft cel shading (base, shadow, highlight) and one small white shine, puffy rounded shapes, and a thin white sticker border outside the outline (like the references).
- Colors: the subject's own natural colors (a wooden bat is wood, a katana blade is steel), slightly pastel. For symbols with no natural color, use the varied pastels: mint #98E5C1, baby blue #A9CFF0, lilac #C39BEA, peach #FFC8A8, butter yellow #FDF1A1, sage #B7CFA6, cream #FFF8EC. Do NOT default to pink.
- Few, large shapes: no tiny details or thin lines. It must read at 32 px (and ideally 20 px) with a strong silhouette.
- No text, letters, numbers, kanji or watermark. No face on objects: no eyes, no mouth, no blush. People are plain faceless silhouettes.
- Hearts only if the heart is the subject. Never turn a part of an object into a heart or star unless asked below.
- Weapons are allowed in this list, drawn cute and clean: no blood, no gore, no wounds, no muzzle flash, no bullets flying.
- Transparent background (PNG with real alpha): no color, gradient, shadow, floor or frame behind it. Holes in the object (rings, handles) are transparent too.
- NEVER paint a transparency checkerboard into the image: the background must be real alpha transparency.

## Rules for the work
1. ONE image per icon, with ONE single icon in it. Never a sheet, a grid or several variations.
2. Generate them one at a time. After each one, look at it and check: same style as the references, nothing cropped, readable when small, clearly different from the other icons of this list. If it fails, regenerate it.
3. Output: square, at least 1024x1024, PNG with transparency.
   HOW TO SAVE: your image tool ALSO writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy the newest PNG of that folder to `assets/emojis/_bruto/lote68/<file name>` with a shell copy command and check the copied file is over 100 KB. NEVER write the image from base64 inside a command. If the image tool answers usage_limit_reached, stop and list what is missing.
4. Only write inside `assets/emojis/_bruto/lote68`. Do not modify, move or delete any other file in the project.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace the images with SVG, emoji characters or code-drawn shapes.
6. When done, list the files you created and anything you were not happy with.

## ICONS TO GENERATE (file name: the single subject to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art.

### The 9 magic ELEMENTS (a SET: same base shape, only color and symbol change)
Each element is a round glossy ORB (a smooth sphere with a thick berry outline, cel shading and a big shine top-left) with ONE simple solid cream symbol inside. Same orb size on all 9.
1. `rp_elem_fogo.png`: peach-red orb, cream flame symbol.
2. `rp_elem_agua.png`: baby-blue orb, cream water drop with a small wave under it.
3. `rp_elem_raio.png`: butter-yellow orb, cream zigzag lightning bolt.
4. `rp_elem_gelo.png`: pale icy cyan orb, cream six-point snowflake.
5. `rp_elem_vento.png`: mint orb, three cream swirling gust lines.
6. `rp_elem_terra.png`: warm ochre-brown orb, a cream mountain shape (two peaks).
7. `rp_elem_natureza.png`: sage-green orb, a cream two-leaf sprout.
8. `rp_elem_luz.png`: cream orb glowing butter-yellow, a radiant butter-yellow four-point star burst.
9. `rp_elem_sombra.png`: deep indigo-purple orb, a lilac crescent moon.

### STATUS BADGES (conditions shown tiny on top of a fighter's token)
All 29 are a SET: a round medallion badge with a thick colored RING and a cream inner disc, with ONE simple symbol inside in its natural colors. Same badge size and ring thickness on all. The ring color tells the type: BAD conditions coral ring #F2A0A0, GOOD conditions mint ring #98E5C1, REACTION states lilac ring #C39BEA.
No faces anywhere (no emoji faces): only objects and symbols.

Bad (coral ring):
10. `rp_cond_molhado.png`: wet: three blue water droplets falling.
11. `rp_cond_queimando.png`: burning: a small orange flame.
12. `rp_cond_congelado.png`: frozen: a pale blue ice cube block with a frosty corner.
13. `rp_cond_eletrizado.png`: shocked: a yellow zigzag spark with two tiny sparks.
14. `rp_cond_enraizado.png`: rooted: green vines curling up from the bottom of the disc.
15. `rp_cond_agarrado.png`: grabbed: a beige rope tied in a tight knot.
16. `rp_cond_derrubado.png`: knocked down: a thick downward arrow hitting a ground line, with two small dust puffs.
17. `rp_cond_desarmado.png`: disarmed: a small sword tumbling away, with curved motion lines.
18. `rp_cond_sangrando.png`: bleeding: ONE stylized ruby-red droplet with a cream shine (cute, simple, no gore).
19. `rp_cond_envenenado.png`: poisoned: a small round flask with bubbling green liquid and two bubbles above.
20. `rp_cond_atordoado.png`: stunned: three butter-yellow stars circling on a small orbit ring.
21. `rp_cond_lento.png`: slowed: a snail shell spiral (peach shell, no snail body face) with a short slow trail.
22. `rp_cond_cego.png`: blinded: a dark grey cloth blindfold band tied in a knot with two tails.
23. `rp_cond_silenciado.png`: silenced (cannot cast spells): a speech bubble with a zipper closed across it.
24. `rp_cond_fraco.png`: weakened: a small dumbbell with a crack in the middle and a small down arrow.
25. `rp_cond_amedrontado.png`: frightened: a big blue manga "cold sweat" drop with three short shiver lines.
26. `rp_cond_confuso.png`: confused: a lilac tangled scribble loop (like a messy knotted line).
27. `rp_cond_encantado.png`: charmed: a pink heart with a small swirl and two sparkles around it.
28. `rp_cond_marcado.png`: marked (easier to hit): a red crosshair target reticle (circle with four ticks).
29. `rp_cond_exausto.png`: exhausted: a horizontal battery that is almost empty (one small red bar left).

Good (mint ring):
30. `rp_cond_fortalecido.png`: empowered: a golden dumbbell with a small mint upward arrow.
31. `rp_cond_acelerado.png`: hastened: a sneaker with a small white wing on the heel and speed lines.
32. `rp_cond_protegido.png`: protected: a translucent baby-blue bubble dome with a shine.
33. `rp_cond_regenerando.png`: regenerating: a mint plus cross with a circular renewal arrow around it.
34. `rp_cond_focado.png`: focused: a small cream lotus flower on top of two concentric lilac rings.
35. `rp_cond_oculto.png`: hidden: a faceless person silhouette drawn as a dashed outline, half faded.
36. `rp_cond_inspirado.png`: inspired: a shining butter-yellow star with three small sparkles.

Reaction states (lilac ring):
37. `rp_cond_eletrocarregado.png`: electro-charged: a blue water drop with a small yellow lightning bolt inside it.
38. `rp_cond_supercondutor.png`: superconductor: a pale blue snowflake crossed by a small yellow lightning bolt.

## MANDATORY: finish the whole list
Generate ALL 38 images in this single run. Do NOT end your turn or write a final report until all 38 files exist in the folder. Stopping early with a progress summary counts as failure. The only valid reason to stop is the image tool answering usage_limit_reached.
