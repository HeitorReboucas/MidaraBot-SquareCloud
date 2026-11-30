You are helping me build custom icon images for a Discord roleplay server set in modern-day Japan, slice of life: school, friendships, romance, work and city life (cafés, train stations, shrines, beaches, karaoke). Cozy and cute, never fantasy, medieval or combat. The visual identity is SOFT VARIED PASTELS (mint, baby blue, lilac, peach, butter yellow, sage, cream, with pink as just one of the tones), unisex, in the old "Amino" aesthetic: kawaii stickers, sparkles and small decorative motifs.

## Your job
Generate the 2 icons listed in "ICONS TO GENERATE" below, one image file per icon, using your built-in image generation tool (image_gen).
Save them in the project folder `assets/emojis/_bruto/lote62/` with the exact file name given for each icon.

## Step 1 - learn the style from what already exists
Before generating anything, open and look at the reference images: `assets/emojis/rp_diamante.png` (the icon this one replaces), `assets/emojis/rp_sake.png`, `assets/emojis/rp_bebidas.png` and `assets/emojis/rp_vida_noturna.png` (drinks already in the family).
Every new icon must look like it belongs to the same family (same outline, same simplicity, same palette, same lighting).
Do NOT use the Twemoji / phone emoji look as a reference: that generic look is exactly what we are replacing.
Do not redraw or overwrite any existing file.

## Style rules (apply to every icon)
- Cute kawaii sticker icon, a single object centered, filling about 80% of a square 1:1 canvas. Never realistic or photographic.
- Bold clean dark-berry outline (#6E1D47), closed all around the object, flat colors with soft cel shading (base, shadow, highlight) and one small white shine, puffy rounded shapes, and a thin white sticker border outside the outline (like the references).
- Few, large shapes: no tiny details or thin lines. It must read at 32 px (and ideally 20 px) with a strong silhouette.
- Colors: the object's own natural colors: clear glass is a very light lilac-tinted cream (#FFF3F8 / #EDE4F7) with the berry outline; the drink is pink (it really is pink). No large pure-white areas.
- No text, letters, numbers or watermark. No face: no eyes, no mouth, no blush.
- Hearts are NOT part of this object: no heart-shaped glass, heart foam or heart bubbles.
- Transparent background (PNG with real alpha): no color, gradient, shadow, floor or frame behind it.
- NEVER paint a transparency checkerboard into the image: the background must be real alpha transparency.

## Rules for the work
1. ONE image per icon, with ONE single icon in it. Never a sheet, a grid or several variations.
2. Generate them one at a time. After each one, look at it and check: same style as the references, nothing cropped, readable when small. If it fails, regenerate it.
3. Output: square, at least 1024x1024, PNG with transparency.
   HOW TO SAVE: your image tool ALSO writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy the newest PNG of that folder to `assets/emojis/_bruto/lote62/<file name>` with a shell copy command and check the copied file is over 100 KB. NEVER write the image from base64 inside a command. If the image tool answers usage_limit_reached, stop and list what is missing.
4. Only write inside `assets/emojis/_bruto/lote62/`. Do not modify, move or delete any other file in the project.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace the images with SVG, emoji characters or code-drawn shapes.
6. When done, list the files you created and anything you were not happy with.

## What this icon is
"Onyra" is the server's PREMIUM CURRENCY (people buy it with real money). The icon shows up next to numbers ("650 Onyra") in price tags, wallets and shop cards, often at 20-32 px, so it must work like a coin symbol: compact, instantly recognizable, a bit precious and special. The owner wants it to be a small SHOT GLASS WITH A LAYERED PINK DRINK. Design it as an original drawing in our style (do not imitate any specific game's art).

## ICONS TO GENERATE (file name: the single subject to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art.

1. `rp_onyra.png`: a short, chunky shot glass seen slightly from the front (straight sides, a little narrower at the bottom, thick rounded glass base), clear glass with a very light lilac-cream tint. Inside, a layered pink drink filling about three quarters of the glass: a bright raspberry-pink top layer, under it a thick frothy pale-pink cream layer with a few round bubbles, and a lighter, almost clear pale-pink layer at the bottom. One bold white shine streak on the glass and ONE small four-point sparkle near the rim, so it feels precious (a currency). Upright, not tilted, no straw, no garnish.
2. `rp_onyra_b.png`: an ALTERNATIVE of the same idea so the owner can choose: the same chunky shot glass and layered pink drink, but with a small dome of pink foam peeking just above the rim and a tiny glint of a faceted gem-like reflection in the glass (still clearly a glass, not a diamond). One small sparkle. Same outline and style as icon 1.

## MANDATORY: finish the whole list
Generate ALL 2 icons in this single run. Do NOT end your turn or write a final report until all 2 files exist in the folder. Stopping early with a progress summary counts as failure. The only valid reason to stop is the image tool answering usage_limit_reached.
