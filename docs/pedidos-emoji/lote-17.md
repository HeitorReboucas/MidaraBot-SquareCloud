# Pedido de emojis: lote 17 (apps do celular e pelúcia)

Skill pedir-emoji. O bloco abaixo vai para o Codex.

```
You are helping me build a set of custom emoji icons for a Discord roleplay server set in modern-day Japan,
slice of life: school, friendships, romance, work and city life (cafés, train stations, shrines, beaches,
karaoke). Cozy and cute — never fantasy, medieval or combat. The visual identity is PINK, in the old "Amino"
aesthetic: kawaii stickers, sakura petals, ribbon bows, sparkles and little hearts.

## Your job
Generate 9 icon images listed in "ICONS TO GENERATE" below (9 in total), one image file per icon, using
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
6. When all icons are done, create `assets/emojis/_revisao_lote-17.png` showing every new icon on a dark strip (#313338) and on a
   white strip, so I can check them. Then list the files you created and any icon you were not happy with.

## ICONS TO GENERATE (file name: where it is used and the single object to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art. Each one needs a
distinct silhouette, at least three shades per color (base, shadow, highlight), and the kawaii sticker look.

IMPORTANT: design an ORIGINAL icon for this server. Do not redraw the phone emoji in pastel colors: invent your own composition, add the small details described, and give it a personality of its own.
These icons appear SMALL inside chat text (about 20 px) and on buttons. Keep them simple, bold and readable.

IMPORTANT for rp_pelucia_nova: it is a NEW file; do NOT touch the existing rp_pelucia.png.

- rp_app_gram.png: used for the 'MidaraGram' photo-sharing app icon on the phone home screen (also the photo feed). Draw a tilted cream-white instant photo (polaroid) showing a tiny colorful landscape (blue sky, green hill, yellow sun), with a small red heart 'like' bubble popping from its corner. It must be clearly different from a camera. It must not look like the default phone emoji.
- rp_app_chat.png: used for the 'MidaraChat' messaging app icon. Draw a single chubby lavender speech bubble with three typing dots and a tiny paper plane tail. It must be clearly different from two overlapping bubbles. It must not look like the default phone emoji.
- rp_noticias.png: used for the 'MidaraNews' news app and every news/announcement line. Draw a folded cream newspaper with a big headline block (grey bars, no letters) and a small pink photo square, slightly tilted. It must not look like the default phone emoji.
- rp_carteira_pay.png: used for the 'MidaraPay' bank app, cards and payments. Draw a mint green bank card with a gold chip, a small heart logo (no text) and a gold coin peeking behind it. It must not look like the default phone emoji.
- rp_trabalho.png: used for the 'MidaraJobs' app, jobs and companies. Draw a warm brown leather briefcase with a gold clasp and a small cream ID badge (crachá) clipped to its handle. It must not look like the default phone emoji.
- rp_mercado.png: used for the 'MidaraMarket' shopping app, shops and the cart. Draw a small orange shopping cart holding a paper bag with a baguette and an apple. It must not look like the default phone emoji.
- rp_match.png: used for the 'MidaraMatch' dating app. Draw two glossy hearts (red-pink and coral) pierced together by a small golden cupid arrow. It must not look like the default phone emoji.
- rp_takoyaki.png: used for the takoyaki food ITEM in the inventory. Draw three round golden-brown takoyaki balls on a small boat-shaped paper tray, with brown sauce, a zigzag of mayonnaise, green aonori flakes and a toothpick. Natural food colors, NOT pink-themed. It must not look like an octopus or the default phone emoji.
- rp_pelucia_nova.png: used for the plush toy ITEM in the inventory and the toy shop. REDRAW of an existing cream/pink teddy as a classic toy. Draw a classic sitting teddy bear with warm honey-brown fur, a lighter tan muzzle and paw pads, shiny black button eyes, one small stitched patch on the belly and a red ribbon bow on the neck. Natural toy colors, NOT pink-themed. It must not look like the default phone emoji.

## MANDATORY: finish the whole list
Do not stop after the first few icons and do not hand back a partial report. Keep going until every icon in
the list above exists as its own PNG file in `assets/emojis/_bruto/`, then make the review sheet.
```

## Depois que o Codex terminar

- Recortar só os 9 deste lote, conferir, `npm run emojis -- executar`, `npm run montar -- --mensagens`, reiniciar o bot.
