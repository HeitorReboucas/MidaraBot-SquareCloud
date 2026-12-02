You are helping me build custom icon images for a Discord roleplay server set in modern-day Japan, slice of life (school, work, city life), which now also has a COMBAT system: street fights, martial arts, modern magic and a few weapons. The visual identity is SOFT VARIED PASTELS (mint, baby blue, lilac, peach, butter yellow, sage, cream, with pink as just one of the tones), unisex, in the old "Amino" aesthetic: kawaii stickers, sparkles and small decorative motifs. Combat icons are drawn in the SAME cute sticker style as everything else: readable, chunky, never gory or realistic.

## Your job
Generate the 6 icons listed in "ICONS TO GENERATE" below, one image file per icon, using your built-in image generation tool (image_gen).
Save them in the project folder `assets/emojis/_bruto/lote71` with the exact file name given for each icon.

## Step 1 - learn the style from what already exists
Before generating anything, open and look at the attached reference images (`assets/minigames/clientes/barman.png`, `cliente_ayaka.png`, `cliente_senhor.png`, `cliente_goro.png`), and any 2 other `assets/emojis/rp_*.png` you like.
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
   HOW TO SAVE: your image tool ALSO writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy the newest PNG of that folder to `assets/emojis/_bruto/lote71/<file name>` with a shell copy command and check the copied file is over 100 KB. NEVER write the image from base64 inside a command. If the image tool answers usage_limit_reached, stop and list what is missing.
4. Only write inside `assets/emojis/_bruto/lote71`. Do not modify, move or delete any other file in the project.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace the images with SVG, emoji characters or code-drawn shapes.
6. When done, list the files you created and anything you were not happy with.

## ICONS TO GENERATE (file name: the single subject to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art.

### The 6 MAGIC MASTERS (character portraits, NOT icons)
IMPORTANT, these override the icon style rules above: these are PORTRAITS in the EXACT style of the attached `assets/minigames/clientes/*.png` (anime half-body bust sticker, waist up, soft cel shading, thin white sticker border, transparent background, the character slightly turned, one hand raised in a gesture). They HAVE faces: friendly adult faces (all clearly adults, 30s to 60s), nothing sexualized. Modern Japan: modern clothes with a touch of their magic, no fantasy armor, no wizard hats. One small magic effect near their hand in their school color. No text.
1. `mestre_kagura.png`: Mestra Kagura, Kyoto, master of PROTECTION magic: a calm woman in her 40s, long black hair in a low ponytail tied with a red-and-white paper ribbon, a modern shrine-keeper look (white top with red wide hakama-style trousers), one hand raised with a small translucent baby-blue hexagon barrier in front of her palm. Serene smile.
2. `mestre_raiden.png`: Mestre Raiden, Tokyo, master of ATTACK magic: a sharp man in his 30s, spiky dark navy hair with one lighter streak, a black modern jacket over a grey hoodie, a confident grin, small crackling butter-yellow sparks around his raised fist.
3. `mestre_hotaru.png`: Mestra Hotaru, Hanazono (a seaside town), master of HEALING magic: a gentle woman in her 50s, soft brown hair in a bun with a sakura hairpin, a mint cardigan over a cream blouse, warm kind smile, a soft mint glow with tiny floating lights (like fireflies) in her cupped hands.
4. `mestre_kuroe.png`: Mestra Kuroe, Osaka, master of ILLUSION magic: a playful woman in her 30s, short bob of dark plum hair, a stylish black-and-lilac outfit with a scarf (theatre director look), a sly smile with one finger near her lips, a lilac half-mask made of smoke floating beside her other hand.
5. `mestre_umi.png`: Mestre Umi, Yokohama (port city), master of CONTROL magic: a broad, relaxed man in his 60s, grey beard and short grey hair, a navy pea coat with a sea-captain feel, a small teal swirl of water circling his open palm.
6. `mestre_yuki.png`: Mestra Yuki, Sapporo (snowy north), master of ATTACK magic with ice: a cool woman in her 40s, straight silver-white bob, a pale blue winter coat with a white fur collar, a calm composed face, three small ice shards floating above her palm.
Make the six clearly different people (hair color, age, build, clothes), each readable at 128 px.

## MANDATORY: finish the whole list
Generate ALL 6 images in this single run. Do NOT end your turn or write a final report until all 6 files exist in the folder. Stopping early with a progress summary counts as failure. The only valid reason to stop is the image tool answering usage_limit_reached.
