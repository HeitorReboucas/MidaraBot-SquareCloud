You are helping me build custom icon images for a Discord roleplay server set in modern-day Japan, slice of life (school, work, city life), which now also has a COMBAT system: street fights, martial arts, modern magic and a few weapons. The visual identity is SOFT VARIED PASTELS (mint, baby blue, lilac, peach, butter yellow, sage, cream, with pink as just one of the tones), unisex, in the old "Amino" aesthetic: kawaii stickers, sparkles and small decorative motifs. Combat icons are drawn in the SAME cute sticker style as everything else: readable, chunky, never gory or realistic.

## Your job
Generate the 21 icons listed in "ICONS TO GENERATE" below, one image file per icon, using your built-in image generation tool (image_gen).
Save them in the project folder `assets/emojis/_bruto/lote69` with the exact file name given for each icon.

## Step 1 - learn the style from what already exists
Before generating anything, open and look at the attached reference images (`assets/emojis/rp_mais.png`, `rp_onyra.png`, `rp_escudo.png`, `rp_destino.png`), and any 2 other `assets/emojis/rp_*.png` you like.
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
   HOW TO SAVE: your image tool ALSO writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy the newest PNG of that folder to `assets/emojis/_bruto/lote69/<file name>` with a shell copy command and check the copied file is over 100 KB. NEVER write the image from base64 inside a command. If the image tool answers usage_limit_reached, stop and list what is missing.
4. Only write inside `assets/emojis/_bruto/lote69`. Do not modify, move or delete any other file in the project.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace the images with SVG, emoji characters or code-drawn shapes.
6. When done, list the files you created and anything you were not happy with.

## ICONS TO GENERATE (file name: the single subject to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art.

### The 5 SCHOOLS of magic (a SET of closed spellbooks: same book shape, only the cover color and the symbol change)
Each one is a closed thick hardcover grimoire standing slightly tilted, with gold corner caps, a cream page edge and ONE simple raised symbol on the cover. No letters.
1. `rp_mag_escola_ataque.png`: ATTACK school: peach-red cover with a cream starburst (impact burst) symbol.
2. `rp_mag_escola_protecao.png`: PROTECTION school: baby-blue cover with a cream simple shield outline symbol.
3. `rp_mag_escola_cura.png`: HEALING school: mint cover with a cream leaf crossing a small plus cross.
4. `rp_mag_escola_controle.png`: CONTROL school: teal-sage cover with a cream spiral symbol.
5. `rp_mag_escola_ilusao.png`: ILLUSION school: lilac cover with a cream half-mask outline (a plain theatre mask shape with eye holes, no expression).

### Spell FORMS (how the spell travels)
6. `rp_mag_forma_toque.png`: touch: a cream hand with the index finger touching a small lilac sparkle burst.
7. `rp_mag_forma_projetil.png`: projectile: a glowing lilac magic orb flying to the right with a tapered sparkly trail.
8. `rp_mag_forma_raio.png`: beam (a straight line): a long straight beam of baby-blue light going diagonally across the canvas, ending in a four-point sparkle. NOT a zigzag lightning bolt.
9. `rp_mag_forma_area.png`: area: a round magic circle on the ground seen in slight perspective (geometric rings and dots, no runes or letters), with small sparkles rising from it.
10. `rp_mag_forma_si.png`: on yourself: a plain faceless person silhouette (cream) surrounded by a soft mint aura outline with sparkles.
11. `rp_mag_forma_arma.png`: on your weapon: a small sword with a lilac magic swirl wrapped around the blade.

### Spell EFFECTS
12. `rp_mag_efeito_empurrar.png`: push: a cream gust of wind pushing a small peach cube to the right, with a thick arrow.
13. `rp_mag_efeito_marca.png`: elemental mark: an ofuda (Japanese paper talisman strip), cream paper with simple lilac geometric lines (no letters, no kanji) and a small sparkle.

### Spell MODIFIERS (a SET of round buttons in the style of `rp_mais.png`: circle with berry outline and shine, LILAC #C39BEA, cream symbol inside; only the symbol changes)
14. `rp_mag_mod_forte.png`: stronger: a thick cream upward arrow with a small burst behind it.
15. `rp_mag_mod_longe.png`: farther: a long cream arrow flying right toward a small dot.
16. `rp_mag_mod_area_maior.png`: bigger area: a small cream ring with four short arrows pointing outward.
17. `rp_mag_mod_rapido.png`: faster: a cream feathered wing.
18. `rp_mag_mod_duradouro.png`: lasts longer: a cream hourglass.
19. `rp_mag_mod_sem_escola.png`: without the school: an open cream padlock.

### Learning magic
20. `rp_mag_professor.png`: a player teaching another: an open book with a wooden teacher's pointer stick resting across it and one sparkle.
21. `rp_mag_mestre.png`: a magic MASTER's teaching: a rolled Japanese scroll (makimono) with dark wooden rods, a lilac tie cord with a tassel, and a small sparkle.

## MANDATORY: finish the whole list
Generate ALL 21 images in this single run. Do NOT end your turn or write a final report until all 21 files exist in the folder. Stopping early with a progress summary counts as failure. The only valid reason to stop is the image tool answering usage_limit_reached.
