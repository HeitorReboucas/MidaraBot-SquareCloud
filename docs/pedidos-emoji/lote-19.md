# Pedido de emojis: lote 19 (repintar antigos)

Skill pedir-emoji. O bloco abaixo vai para o Codex.

```
You are helping me build a set of custom emoji icons for a Discord roleplay server set in modern-day Japan,
slice of life: school, friendships, romance, work and city life (cafés, train stations, shrines, beaches,
karaoke). Cozy and cute — never fantasy, medieval or combat. The visual identity is PINK, in the old "Amino"
aesthetic: kawaii stickers, sakura petals, ribbon bows, sparkles and little hearts.

## Your job
Generate 6 icon images listed in "ICONS TO GENERATE" below (6 in total), one image file per icon, using
your image generation tool. Save them in the project folder `assets/emojis/_bruto/` with the exact file name given.

## Step 1 - learn the style
Before generating anything, look at the reference images attached to this request: the attached approved icons from this server (match their style exactly: outline, shading, palette, sticker border).
They show the palette and the mood (pastel pink, polka dots, sakura, ribbon bow, dashed "stitch" lines).
Every new icon must look like it belongs to that family. Do NOT copy the default phone emoji (Twemoji, Apple,
Google): replacing those generic emojis is the whole point.

## Style rules (apply to every icon)
- Cute kawaii sticker icon, a single object centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), flat pastel colors with soft cel shading (base, shadow, highlight)
  and one small white shine, puffy rounded shapes, and a thin white sticker border outside the outline.
- Colors: THIS BATCH IS NOT PINK-THEMED. Use the colors that make sense for each subject (a demon is dark red and
  purple, an angel is white-cream and gold, an elf has forest greens, a die is ivory, a trash can is grey-blue...),
  slightly pastel and soft. Pink only where it really belongs or as a tiny accent. Keep the same outline, shading,
  shine and sticker border as the references, so the set still looks like the same family.
- Keep it simple and chunky: no tiny details, no thin lines. Never use pure white as a large fill (use cream
  #FFF3F8), so it stays visible on a white background.
- Must stay readable when shrunk to 32 pixels (and ideally 20). It will also sit inside a small white disc.
- Transparent background (PNG with alpha). Nothing behind the icon: no color, no gradient, no shadow, no glow,
  no floor, no frame, no checkerboard pattern.
- No text, no letters, no numbers, no watermark.
- A tiny sparkle or similar motif is OPTIONAL here; never force a sakura or a bow where it does not fit.

## Rules for the work
1. ONE image per icon, with ONE single icon in it. Never a sheet, a grid or several variations.
2. Generate them one at a time. After each one, look at it and check: same style as the references, fully
   transparent background, nothing cropped, readable when small, and clearly different from the other icons.
   If it fails, regenerate it (do not keep a bad one).
3. Output size: square, at least 1024x1024, PNG with transparency.
4. Only write inside `assets/emojis/_bruto/` (and the review sheet below). Do not modify, move or delete any
   other file in the project, and do not overwrite an icon that already exists.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace
   the images with SVG, emoji characters or code-drawn shapes.
6. When all icons are done, create `assets/emojis/_revisao_lote-19.png` showing every new icon on a dark strip (#313338) and on a
   white strip, so I can check them. Then list the files you created and any icon you were not happy with.

## ICONS TO REDRAW (recolor existing approved icons)

These 6 icons already exist and the owner likes their DRAWING, but they are pink for no reason. For each one:
open the existing file listed, keep EXACTLY the same object, shape, pose, outline, shading style and composition,
and change ONLY the colors to the object's natural colors (slightly pastel and soft), unless a change below says
otherwise. Remove decorative sakura/bows that only existed to make it pink. Save as the NEW file name given; never
overwrite the original.

- rp_camera_v2.png (from assets/emojis/rp_camera.png, used for photos): body in charcoal grey and silver, brown leather strap, the heart-shaped lens becomes clear blue glass.
- rp_farmacia_v2.png (from assets/emojis/rp_farmacia.png, pharmacy): a white and teal-blue capsule; the little heart becomes mint green; keep the sparkle.
- rp_hospital_v2.png (from assets/emojis/rp_hospital.png, hospital): white-cream building, light blue roof, blue door, the heart on the front stays red (NO red cross emblem).
- rp_salao_v2.png (from assets/emojis/rp_salao.png, hair salon): a white hair dryer with teal accents and a tortoiseshell-brown comb.
- rp_mapa_v2.png (from assets/emojis/rp_mapa.png, maps and the guide): cream paper map with green land, blue sea, a brown dotted route and a red location pin; remove the pink bow.
- rp_moradia_v2.png (from assets/emojis/rp_moradia.png, homes, hotel and housing): REDESIGN, keep only the size and style. Draw a modern Japanese two-story family house: beige walls, dark blue-grey tiled roof, wooden front door, one window with warm yellow light, a small potted plant. No pagoda, not pink.

## MANDATORY: finish the whole list
Do not stop after the first few icons and do not hand back a partial report. Keep going until every icon in
the list above exists as its own PNG file in `assets/emojis/_bruto/`, then make the review sheet.
```

## Depois que o Codex terminar

- Recortar só os 6 deste lote, conferir, `npm run emojis -- executar`, `npm run montar -- --mensagens`, reiniciar o bot.
