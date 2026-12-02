You are helping me build custom icon images for a Discord roleplay server set in modern-day Japan, slice of life (school, work, city life), which now also has a COMBAT system: street fights, martial arts, modern magic and a few weapons. The visual identity is SOFT VARIED PASTELS (mint, baby blue, lilac, peach, butter yellow, sage, cream, with pink as just one of the tones), unisex, in the old "Amino" aesthetic: kawaii stickers, sparkles and small decorative motifs. Combat icons are drawn in the SAME cute sticker style as everything else: readable, chunky, never gory or realistic.

## Your job
Generate the 17 icons listed in "ICONS TO GENERATE" below, one image file per icon, using your built-in image generation tool (image_gen).
Save them in the project folder `assets/emojis/_bruto/lote70` with the exact file name given for each icon.

## Step 1 - learn the style from what already exists
Before generating anything, open and look at the attached reference images (`assets/emojis/rp_ataque.png`, `rp_dote_instinto_de_combate.png`, `rp_alvo.png`, `rp_mais.png`), and any 2 other `assets/emojis/rp_*.png` you like.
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
   HOW TO SAVE: your image tool ALSO writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy the newest PNG of that folder to `assets/emojis/_bruto/lote70/<file name>` with a shell copy command and check the copied file is over 100 KB. NEVER write the image from base64 inside a command. If the image tool answers usage_limit_reached, stop and list what is missing.
4. Only write inside `assets/emojis/_bruto/lote70`. Do not modify, move or delete any other file in the project.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace the images with SVG, emoji characters or code-drawn shapes.
6. When done, list the files you created and anything you were not happy with.

## ICONS TO GENERATE (file name: the single subject to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art.

### The 10 martial-arts STYLES (each one by the object that identifies it; they sit side by side in a grid, so every silhouette must be different)
1. `rp_estilo_boxe.png`: boxing: a PAIR of red boxing gloves hanging together by their white laces.
2. `rp_estilo_muay_thai.png`: Muay Thai: a mongkon (the sacred Muay Thai headband): a thick rope ring twisted in red, white and gold, with its single tail hanging down at the back.
3. `rp_estilo_kickboxing.png`: kickboxing: one padded shin-and-instep guard (black and baby blue, with velcro straps), standing upright.
4. `rp_estilo_karate.png`: karate: a folded white karate gi with a black belt tied around it in a neat knot with two hanging ends.
5. `rp_estilo_taekwondo.png`: taekwondo: a light wooden breaking board snapped cleanly in two pieces, with a small impact burst between them.
6. `rp_estilo_judo.png`: judo: a BLUE judogi jacket hanging on a wooden hanger, with its thick quilted collar (no belt). Clearly different from the white karate gi.
7. `rp_estilo_jiu_jitsu.png`: Brazilian jiu-jitsu: a coiled black belt with a red bar near one end (the BJJ black belt), rolled up on itself.
8. `rp_estilo_wrestling.png`: wrestling: a sleeveless one-piece wrestling singlet, lilac with navy side stripes, laid flat.
9. `rp_estilo_sambo.png`: sambo: a folded RED sambo jacket (kurtka) with small shoulder flaps and a red belt passed through it.
10. `rp_estilo_mma.png`: MMA: a pair of small open-finger MMA gloves, black with gold trim.

### Technique TYPES (the 17 techniques are grouped into these 7)
11. `rp_tec_soco.png`: punch techniques: a fist wrapped in white hand tape, punching forward with a peach impact burst.
12. `rp_tec_chute.png`: kick techniques: a bare foot (just the foot and ankle) in a high kick with a big curved swoosh arc.
13. `rp_tec_joelho_cotovelo.png`: knee and elbow strikes: a bent elbow (a simple cream arm, no body) striking with a small impact star at the point.
14. `rp_tec_agarrao.png`: grabs: two cream hands gripping the thick lapel of a white gi collar.
15. `rp_tec_projecao.png`: throws: a big curved mint arrow arcing over a small square of tatami mat (green-straw mat with dark border).
16. `rp_tec_finalizacao.png`: submissions: a cream hand tapping a tatami mat, with three short tap lines (the tap-out).
17. `rp_tec_kiai.png`: the battle shout (kiai): a spiky butter-yellow shout burst bubble with shock lines (no letters inside).

## MANDATORY: finish the whole list
Generate ALL 17 images in this single run. Do NOT end your turn or write a final report until all 17 files exist in the folder. Stopping early with a progress summary counts as failure. The only valid reason to stop is the image tool answering usage_limit_reached.
