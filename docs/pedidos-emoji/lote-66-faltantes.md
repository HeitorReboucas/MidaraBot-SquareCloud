You are helping me build custom icon images for a Discord roleplay server set in modern-day Japan, slice of life: school, friendships, romance, work and city life. The visual identity is SOFT VARIED PASTELS (mint, baby blue, lilac, peach, butter yellow, sage, cream, with pink as just one of the tones), unisex, in the old "Amino" aesthetic: kawaii stickers, sparkles and small decorative motifs.

## Your job
Generate the 30 icons listed in "ICONS TO GENERATE" below, one image file per icon, using your built-in image generation tool (image_gen).
Save them in the project folder `assets/emojis/_bruto/lote66/` with the exact file name given for each icon.

## Step 1 - learn the style from what already exists
Before generating anything, open and look at the attached reference images (`assets/emojis/rp_mais.png`, `rp_onyra.png`, `rp_ticket.png`, `rp_erro.png`), and any 2 other `assets/emojis/rp_*.png` you like.
Every new icon must look like it belongs to the same family (same outline, same simplicity, same lighting).
Do NOT use the Twemoji / phone emoji look as a reference: that generic look is exactly what we are replacing.
Do not redraw or overwrite any existing file.

## Style rules (apply to every icon)
- Cute kawaii sticker icon, a single object centered, filling about 80% of a square 1:1 canvas. Never realistic or photographic.
- Bold clean dark-berry outline (#6E1D47), closed all around the object, flat colors with soft cel shading (base, shadow, highlight) and one small white shine, puffy rounded shapes, and a thin white sticker border outside the outline (like the references).
- Colors: the subject's own natural colors (jeans are denim blue, a bus stop sign is blue and white, the sun is butter yellow), slightly pastel. For interface symbols with no natural color, use the varied pastels: mint #98E5C1, baby blue #A9CFF0, lilac #C39BEA, peach #FFC8A8, butter yellow #FDF1A1, sage #B7CFA6, cream #FFF8EC. Do NOT default to pink.
- Few, large shapes: no tiny details or thin lines. It must read at 32 px (and ideally 20 px) with a strong silhouette.
- No text, letters, numbers or watermark (no "SOS", no "2x", no "P"). No face on objects: no eyes, no mouth, no blush. People are plain faceless silhouettes.
- Hearts only if the heart is the subject (none here). Never turn a part of an object into a heart or star unless asked below.
- No weapons, blood or gore.
- Transparent background (PNG with real alpha): no color, gradient, shadow, floor or frame behind it.
- NEVER paint a transparency checkerboard into the image: the background must be real alpha transparency.

## Rules for the work
1. ONE image per icon, with ONE single icon in it. Never a sheet, a grid or several variations.
2. Generate them one at a time. After each one, look at it and check: same style as the references, nothing cropped, readable when small, clearly different from the other icons of this list. If it fails, regenerate it.
3. Output: square, at least 1024x1024, PNG with transparency.
   HOW TO SAVE: your image tool ALSO writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy the newest PNG of that folder to `assets/emojis/_bruto/lote66/<file name>` with a shell copy command and check the copied file is over 100 KB. NEVER write the image from base64 inside a command. If the image tool answers usage_limit_reached, stop and list what is missing.
4. Only write inside `assets/emojis/_bruto/lote66/`. Do not modify, move or delete any other file in the project.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace the images with SVG, emoji characters or code-drawn shapes.
6. When done, list the files you created and anything you were not happy with.

## ICONS TO GENERATE (file name: the single subject to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art.

### Map and time of day (the channel map screen)
1. `rp_bloqueado.png`: "you can't go there": a short striped road barrier (peach and cream stripes) on two little legs, with one small traffic cone beside it.
2. `rp_por_do_sol.png`: sunset: a half sun sinking behind a small row of low city rooftops, peach and lilac sky band behind (the sky band is part of the round icon shape, not a background).
3. `rp_sol.png`: daytime: a round butter-yellow sun with short rounded rays. No face.

### Premium shop (things bought with the premium currency)
4. `rp_destino.png`: a character's FATE (a big rare power drawn on tarot-like cards): a single tarot card standing upright, lilac back with a shooting star and a few tiny stars on it, a soft sparkle at one corner.
5. `rp_pacote_de_destinos.png`: a PACK of 10 fate cards: a small fan of three lilac tarot cards (same back as the card above) tied with a butter-yellow ribbon bow.
6. `rp_slot_de_destino.png`: an extra SLOT to store a second fate card: a small cream wooden drawer box, half open, with a lilac tarot card peeking out of it.
7. `rp_dotes.png`: "Dotes" (natural talents you collect): a chunky mint jigsaw puzzle piece with one small sparkle.
8. `rp_fragmento.png`: a "fragment" currency of the fate system: a small baby-blue crystal SHARD (an irregular broken splinter of crystal, clearly a broken piece, not a cut gem), with one sparkle.
9. `rp_roll_premium.png`: the "premium race roll" (re-roll your character's race with better odds): a golden capsule toy ball (gachapon capsule), half lilac and half cream, with a small crown-shaped sparkle on top.
10. `rp_bilhete_xp.png`: a "double XP" ticket: a mint paper ticket with notched edges and a big star with an upward arrow on it.
11. `rp_bilhete_ganhos.png`: a "double earnings" ticket: a peach paper ticket with notched edges and a stack of two gold coins on it (different from the mint XP ticket at a glance).
12. `rp_boost.png`: server boost (people who support the server): a small pastel lilac rocket lifting off with a short sparkly trail. Do not copy the Discord Nitro logo.
13. `rp_ajuda.png`: "ask an admin for help": a raised open hand (simple cream glove-like hand, no arm detail) next to a small speech bubble with three dots.

### Navigation buttons (scrolling a list, cancel)
These four are a SET: the same round button style as `rp_mais.png` (circle with berry outline, cream symbol inside, shine top-left) but in baby blue like `rp_menos.png`; only the symbol changes.
14. `rp_topo.png`: go to the TOP: a cream double chevron pointing up inside the round button.
15. `rp_subir.png`: scroll UP: a cream single chevron pointing up inside the round button.
16. `rp_descer.png`: scroll DOWN: a cream single chevron pointing down inside the round button.
17. `rp_fim.png`: go to the END: a cream double chevron pointing down inside the round button.
18. `rp_cancelar.png`: cancel / close: the same round button but PEACH (#FFC8A8), with a cream X inside (thick rounded bars). Must look different from `rp_erro.png` (the red X on a cloud).

### Votes
19. `rp_votacao.png`: a poll: a cream ballot box with a lilac paper ballot being dropped into the slot on top.

### Minigames
20. `rp_suspeito.png`: a suspect in a police line-up: a plain faceless grey-blue silhouette bust wearing a fedora hat and a coat collar. No face at all.
21. `rp_depoimento.png`: a witness statement: a small desk interview microphone on a stand, with a little sound-wave bubble next to it.
22. `rp_livro_vermelho.png`: a closed hardcover book with a soft red cover and a cream page edge, a small bookmark ribbon.
23. `rp_livro_verde.png`: the same closed hardcover book but with a sage-green cover (clearly the same family as the red one).
24. `rp_ponto_de_onibus.png`: a Japanese bus stop: a round blue-and-white sign on a pole with a small timetable plate below (no text on it, just lines).
25. `rp_jeans.png`: a folded pair of denim jeans with orange stitching and a copper button.
26. `rp_la.png`: wool fabric: a fluffy cream yarn ball with two wooden knitting needles stuck in it.
27. `rp_seda.png`: silk fabric: a soft flowing lilac silk scarf with a glossy sheen, loosely folded.
28. `rp_linho.png`: linen fabric: a neatly folded stack of natural beige linen cloth with a tiny sprig of flax flowers on top.
29. `rp_alfaiataria.png`: tailoring: a dark navy suit jacket (blazer) on a wooden hanger.
30. `rp_perolas.png`: bubble tea tapioca pearls: a small spoon full of glossy dark-brown tapioca pearls.

## MANDATORY: finish the whole list
Generate ALL 30 icons in this single run. Do NOT end your turn or write a final report until all 30 files exist in the folder. Stopping early with a progress summary counts as failure. The only valid reason to stop is the image tool answering usage_limit_reached.
