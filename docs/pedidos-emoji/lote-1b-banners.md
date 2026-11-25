# Pedido de emojis: medalhões dos banners (parte 2)

Skill pedir-emoji. O bloco abaixo vai para o Codex.

```
You are helping me build a set of custom emoji icons for a Discord roleplay server set in modern-day Japan,
slice of life: school, friendships, romance, work and city life (cafés, train stations, shrines, beaches,
karaoke). Cozy and cute — never fantasy, medieval or combat. The visual identity is PINK, in the old "Amino"
aesthetic: kawaii stickers, sakura petals, ribbon bows, sparkles and little hearts.

## Your job
Generate 10 icon images listed in "ICONS TO GENERATE" below (10 in total), one image file per icon, using
your image generation tool. Save them in the project folder `assets/emojis/_bruto/` with the exact file name given.

## Step 1 - learn the style
Before generating anything, look at the reference images attached to this request: the banner images and the icons already in `assets/emojis/_bruto/` from the previous batch (match them exactly).
They show the palette and the mood (pastel pink, polka dots, sakura, ribbon bow, dashed "stitch" lines).
Every new icon must look like it belongs to that family. Do NOT copy the default phone emoji (Twemoji, Apple,
Google): replacing those generic emojis is the whole point.

## Style rules (apply to every icon)
- Cute kawaii sticker icon, a single object centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), flat pastel colors with soft cel shading (base, shadow, highlight)
  and one small white shine, puffy rounded shapes, and a thin white sticker border outside the outline.
- Palette: sakura pink #F7A1C4, hot pink #FF4FA3, lavender #C39BEA, cream #FFF3F8, butter yellow #FDF1A1,
  mint #98E5C1; other colors only when the subject needs them, always slightly pastel.
- Keep it simple and chunky: no tiny details, no thin lines. Never use pure white as a large fill (use cream
  #FFF3F8), so it stays visible on a white background.
- Must stay readable when shrunk to 32 pixels (and ideally 20). It will also sit inside a small white disc.
- Transparent background (PNG with alpha). Nothing behind the icon: no color, no gradient, no shadow, no glow,
  no floor, no frame, no checkerboard pattern.
- No text, no letters, no numbers, no watermark.
- Add at least one small motif that does not hide the object: a tiny sakura petal, a small ribbon bow, a
  sparkle or a tiny heart.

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
6. When all icons are done, create `assets/emojis/_revisao_lote-1b.png` showing every new icon on a dark strip (#313338) and on a
   white strip, so I can check them. Then list the files you created and any icon you were not happy with.

## ICONS TO GENERATE (file name: where it is used and the single object to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art. Each one needs a
distinct silhouette, at least three shades per color (base, shadow, highlight), and the kawaii sticker look.

IMPORTANT: design an ORIGINAL icon for this server. Do not redraw the phone emoji in pastel colors: invent your own composition, add the small details described, and give it a personality of its own.
Each icon sits inside a small WHITE round medallion on a pastel banner, and must read at 32 px.

- rp_calendario.png: used for events calendar banner. Draw a flip desk calendar with rings on top and a sakura blossom drawn on the page instead of numbers. It must not look like the default phone emoji.
- rp_escudo.png: used for staff room banner. Draw a rounded pastel shield with a heart emblem in the middle and a small ribbon banner across the bottom (no text). It must not look like the default phone emoji.
- rp_torre_tokyo.png: used for Tokyo city banner. Draw a cute chunky lattice radio tower in hot pink and white, inspired by Tokyo's skyline, with a tiny neon heart at the top. It must not look like the default phone emoji.
- rp_torii.png: used for Kyoto city banner. Draw a red-orange shrine torii gate with a small cherry blossom branch hanging over one side. It must not look like the default phone emoji.
- rp_polvo.png: used for Osaka city banner. Draw a cute round lavender octopus holding a takoyaki ball on a little stick, Osaka street-food vibe (no face expression needed beyond simple dot eyes). It must not look like the default phone emoji.
- rp_ponte.png: used for Yokohama city banner. Draw a short suspension bridge arc over two small waves, with tiny light dots along the cables, port city at dusk feeling. It must not look like the default phone emoji.
- rp_boneco_de_neve.png: used for Sapporo city banner. Draw a chubby snowman wearing a knitted pink scarf and fluffy earmuffs, with two snowflakes beside him. It must not look like the default phone emoji.
- rp_tulipa.png: used for Hanazono home city banner. Draw a pink tulip and a small seashell together in a little pot, seaside flower town feeling. It must not look like the default phone emoji.
- rp_escola.png: used for technical school banner. Draw a small school building with a clock on the front and a cherry tree beside it, pastel and rounded (adult vocational school, no children). It must not look like the default phone emoji.
- rp_capelo.png: used for university banner. Draw a graduation cap with a pink tassel resting on a rolled diploma tied with a ribbon. It must not look like the default phone emoji.

## MANDATORY: finish the whole list
Do not stop after the first few icons and do not hand back a partial report. Keep going until every icon in
the list above exists as its own PNG file in `assets/emojis/_bruto/`, then make the review sheet.
```

## Depois que o Codex terminar

- Recortar: `node .claude/skills/pedir-emoji/recortar.cjs assets/emojis/_bruto assets/emojis` (só os nomes deste lote).
- Conferir a folha de revisão e cada PNG grande; mostrar ao dono.
- Com o ok: `npm run banners` e `npm run montar -- --mensagens` (os ícones trocam sozinhos pelo mapa `EMOJIS`).
