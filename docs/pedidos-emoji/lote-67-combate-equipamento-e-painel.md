You are helping me build custom icon images for a Discord roleplay server set in modern-day Japan, slice of life (school, work, city life), which now also has a COMBAT system: street fights, martial arts, modern magic and a few weapons. The visual identity is SOFT VARIED PASTELS (mint, baby blue, lilac, peach, butter yellow, sage, cream, with pink as just one of the tones), unisex, in the old "Amino" aesthetic: kawaii stickers, sparkles and small decorative motifs. Combat icons are drawn in the SAME cute sticker style as everything else: readable, chunky, never gory or realistic.

## Your job
Generate the 27 icons listed in "ICONS TO GENERATE" below, one image file per icon, using your built-in image generation tool (image_gen).
Save them in the project folder `assets/emojis/_bruto/lote67` with the exact file name given for each icon.

## Step 1 - learn the style from what already exists
Before generating anything, open and look at the attached reference images (`assets/emojis/rp_ataque.png`, `rp_mais.png`, `rp_escudo.png`, `rp_alvo.png`), and any 2 other `assets/emojis/rp_*.png` you like.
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
   HOW TO SAVE: your image tool ALSO writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy the newest PNG of that folder to `assets/emojis/_bruto/lote67/<file name>` with a shell copy command and check the copied file is over 100 KB. NEVER write the image from base64 inside a command. If the image tool answers usage_limit_reached, stop and list what is missing.
4. Only write inside `assets/emojis/_bruto/lote67`. Do not modify, move or delete any other file in the project.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace the images with SVG, emoji characters or code-drawn shapes.
6. When done, list the files you created and anything you were not happy with.

## ICONS TO GENERATE (file name: the single subject to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art.

### Fight equipment (inventory items: use the object's own natural colors, the pastels only for small accents)
These 14 sit side by side in an equipment grid: each needs its own silhouette. Weapons are drawn diagonally (handle bottom-left, tip top-right) unless said otherwise.
1. `rp_eqp_faca_tatica.png`: a tactical knife: short matte steel-grey blade with a rounded clip point, chunky black rubber handle with finger grooves and a small guard. Clean, no blood.
2. `rp_eqp_bastao_de_beisebol.png`: a wooden baseball bat, light honey wood, with baby-blue grip tape wrapped around the handle and a round knob at the end.
3. `rp_eqp_bo.png`: a bō (long Japanese wooden staff): a long straight dark-wood staff crossing the whole canvas diagonally, with two cream cloth wraps near each end. Must look much longer and thinner than the bat.
4. `rp_eqp_bokken.png`: a bokken (wooden practice sword): a gently curved katana shape made ENTIRELY of pale wood (blade and handle the same wood), with a round black plastic guard (tsuba) disk. No metal at all.
5. `rp_eqp_katana.png`: a katana: long curved silver steel blade with a soft wavy temper line, a round gold guard (tsuba), and a navy handle with a cream diamond wrap pattern. Clearly metal, clearly different from the wooden bokken.
6. `rp_eqp_katana_lendaria.png`: a LEGENDARY katana, the most precious item: same katana shape but with a pearly lilac-white blade, an ornate gold guard shaped like a five-petal sakura flower, a deep purple handle and a small gold tassel hanging from the pommel, with 2 sparkles. Must look rarer than the plain katana at a glance.
7. `rp_eqp_soco_ingles.png`: brass knuckles: a chunky gold-brass bar with four finger rings (the ring holes are transparent), front view, slightly tilted. Not a boxing glove.
8. `rp_eqp_pistola.png`: a compact semi-automatic handgun seen from the side, pointing right, graphite grey with cream grip panels, chunky and rounded (cute toy-like proportions but clearly a handgun). No muzzle flash, no bullets.
9. `rp_eqp_espingarda.png`: a pump-action shotgun seen from the side, long, diagonal: dark grey barrel, warm wood stock and wood pump grip. Much longer than the handgun. No muzzle flash.
10. `rp_eqp_escudo_de_choque.png`: a riot shield: a tall rectangle with rounded corners, translucent baby-blue polycarbonate look (two diagonal white shine stripes), a dark grey rim and a dark horizontal viewport band near the top. Must look nothing like a heraldic knight shield.
11. `rp_eqp_amuleto_do_templo.png`: an omamori (Japanese shrine amulet): a small flat fabric pouch with a rounded top, lilac brocade with a simple gold geometric pattern (no kanji, no letters), and a gold cord tied in a decorative knot on top.
12. `rp_eqp_jaqueta_reforcada.png`: a reinforced jacket: an olive-green bomber jacket shown flat from the front, with quilted padded shoulder and elbow patches and a cream zipper.
13. `rp_eqp_colete_balistico.png`: a bulletproof vest: a navy tactical vest shown flat from the front, with a big chest plate pocket, smaller pouches and grey velcro side straps. No text or badge.
14. `rp_eqp_protecao_de_luta.png`: martial-arts sparring headgear: a red padded head guard with an open face area (the opening shows nothing behind it, transparent), padded cheeks and a chin strap. No head inside, no face.

### Fight control panel (buttons and badges of the live fight)
15. `rp_luta_socar.png`: basic attack: a cream fist punching forward to the right with three short motion lines behind it and a small peach impact star in front.
16. `rp_luta_passar.png`: skip turn: a round button in the style of `rp_mais.png` (circle with berry outline, shine top-left) but baby blue, with a cream "skip" symbol inside: two right-pointing triangles followed by a vertical bar.
17. `rp_luta_render.png`: surrender: a cream-white flag on a short wooden stick, waving, with a small sparkle. Clearly a white flag of truce.
18. `rp_luta_pegar.png`: pick up the weapon again: a cream open hand reaching down to grab the handle of a small sword lying on the ground diagonally, with a small mint upward arrow.
19. `rp_luta_ate_a_morte.png`: "fight to the death" mode: a cute rounded cream skull (simple dark eye holes and nose hole, nothing gory) with a small black ribbon bow on top. Cute, not scary.
20. `rp_luta_ao_vivo.png`: live (real-time) fight: a round peach stopwatch with a butter-yellow lightning bolt on its face (no numbers).
21. `rp_luta_assincrono.png`: asynchronous fight (slow turns of 12 hours): a sage-green turtle walking to the side, carrying a small cream hourglass on its shell. The turtle may have a tiny simple dot eye (it is an animal) but no blush, no smile.
22. `rp_luta_pa.png`: an ACTION POINT token: a butter-yellow hexagon chip with a thick berry outline and a cream double chevron pointing right inside it.
23. `rp_luta_mana.png`: MANA (magic energy): a faceted teardrop-shaped crystal, lilac shading to baby blue, with two small sparkles. Must look like a crystal gem, not a water drop.

These four are a SET: the same drawing, only the cloth color changes (team colors in a fight).
24. `rp_luta_time_vermelho.png`: a hachimaki (Japanese tied headband) seen as a ring with the knot at the side and two short tails fluttering, CORAL #E8737F cloth with a cream circle dot in the front center.
25. `rp_luta_time_azul.png`: the same hachimaki, BLUE #5E92D6 cloth.
26. `rp_luta_time_verde.png`: the same hachimaki, MINT GREEN #5FC79A cloth.
27. `rp_luta_time_amarelo.png`: the same hachimaki, BUTTER YELLOW #F2CF4A cloth.

## MANDATORY: finish the whole list
Generate ALL 27 images in this single run. Do NOT end your turn or write a final report until all 27 files exist in the folder. Stopping early with a progress summary counts as failure. The only valid reason to stop is the image tool answering usage_limit_reached.
