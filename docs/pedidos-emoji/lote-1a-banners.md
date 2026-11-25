# Pedido de emojis: medalhões dos banners (parte 1)

Skill pedir-emoji. O bloco abaixo vai para o Codex.

```
You are helping me build a set of custom emoji icons for a Discord roleplay server set in modern-day Japan,
slice of life: school, friendships, romance, work and city life (cafés, train stations, shrines, beaches,
karaoke). Cozy and cute — never fantasy, medieval or combat. The visual identity is PINK, in the old "Amino"
aesthetic: kawaii stickers, sakura petals, ribbon bows, sparkles and little hearts.

## Your job
Generate 11 icon images listed in "ICONS TO GENERATE" below (11 in total), one image file per icon, using
your image generation tool. Save them in the project folder `assets/emojis/_bruto/` with the exact file name given.

## Step 1 - learn the style
Before generating anything, look at the reference images attached to this request: the two banner images attached (pastel pink, polka dots, sakura, ribbon bow, dashed stitch lines).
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
6. When all icons are done, create `assets/emojis/_revisao_lote-1a.png` showing every new icon on a dark strip (#313338) and on a
   white strip, so I can check them. Then list the files you created and any icon you were not happy with.

## ICONS TO GENERATE (file name: where it is used and the single object to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art. Each one needs a
distinct silhouette, at least three shades per color (base, shadow, highlight), and the kawaii sticker look.

IMPORTANT: design an ORIGINAL icon for this server. Do not redraw the phone emoji in pastel colors: invent your own composition, add the small details described, and give it a personality of its own.
Each icon sits inside a small WHITE round medallion on a pastel pink banner, and must read at 32 px.

- rp_sakura.png: used for welcome banner of the server. Draw one plump five-petal cherry blossom whose center is a tiny heart, with a short stem tied by a small ribbon, like a welcome badge. It must not look like the default phone emoji.
- rp_pergaminho.png: used for rules banner. Draw a rolled pastel cream scroll, half open, tied with a pink ribbon bow and closed with a small heart-shaped wax seal (no writing). It must not look like the default phone emoji.
- rp_mapa.png: used for server guide banner. Draw a folded pastel map with a dotted path that ends in a heart-shaped pin, tiny sakura petal on the corner (no letters). It must not look like the default phone emoji.
- rp_megafone.png: used for announcements banner. Draw a cute rounded pink megaphone with a ribbon on the handle, little stars and hearts bursting out of the bell. It must not look like the default phone emoji.
- rp_ticket.png: used for support tickets banner. Draw a pastel pink admission ticket with scalloped edges and a heart-shaped punched hole, slightly tilted. It must not look like the default phone emoji.
- rp_laco.png: used for roles banner. Draw a big glossy satin ribbon bow in hot pink with a small blank name tag hanging from the knot. It must not look like the default phone emoji.
- rp_paleta.png: used for name colors banner. Draw a heart-shaped painter's palette with round paint blobs in sakura pink, lavender, mint, butter yellow and baby blue, plus a tiny brush. It must not look like the default phone emoji.
- rp_estrela.png: used for levels/XP banner. Draw a plump smiling-free five-point star in butter yellow with a small upward arrow sparkle on its side, like a level-up badge. It must not look like the default phone emoji.
- rp_ideia.png: used for suggestions banner. Draw a round light bulb glowing softly whose filament is shaped like a heart, with two tiny sparkles. It must not look like the default phone emoji.
- rp_bolo.png: used for birthdays banner. Draw a small two-tier strawberry shortcake with whipped cream, strawberries, one lit candle and a ribbon around the base. It must not look like the default phone emoji.
- rp_ficha.png: used for character sheet banner. Draw a pastel clipboard holding a blank character card with a simple head silhouette, and a pink pencil with a heart eraser (no writing). It must not look like the default phone emoji.

## MANDATORY: finish the whole list
Do not stop after the first few icons and do not hand back a partial report. Keep going until every icon in
the list above exists as its own PNG file in `assets/emojis/_bruto/`, then make the review sheet.
```

## Depois que o Codex terminar

- Recortar: `node .claude/skills/pedir-emoji/recortar.cjs assets/emojis/_bruto assets/emojis` (só os nomes deste lote).
- Conferir a folha de revisão e cada PNG grande; mostrar ao dono.
- Com o ok: `npm run banners` e `npm run montar -- --mensagens` (os ícones trocam sozinhos pelo mapa `EMOJIS`).
