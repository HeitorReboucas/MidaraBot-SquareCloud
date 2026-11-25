# Pedido de emojis: lote 4 (texto)

Skill pedir-emoji. O bloco abaixo vai para o Codex.

```
You are helping me build a set of custom emoji icons for a Discord roleplay server set in modern-day Japan,
slice of life: school, friendships, romance, work and city life (cafés, train stations, shrines, beaches,
karaoke). Cozy and cute — never fantasy, medieval or combat. The visual identity is PINK, in the old "Amino"
aesthetic: kawaii stickers, sakura petals, ribbon bows, sparkles and little hearts.

## Your job
Generate 12 icon images listed in "ICONS TO GENERATE" below (12 in total), one image file per icon, using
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
6. When all icons are done, create `assets/emojis/_revisao_lote-4.png` showing every new icon on a dark strip (#313338) and on a
   white strip, so I can check them. Then list the files you created and any icon you were not happy with.

## ICONS TO GENERATE (file name: where it is used and the single object to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art. Each one needs a
distinct silhouette, at least three shades per color (base, shadow, highlight), and the kawaii sticker look.

IMPORTANT: design an ORIGINAL icon for this server. Do not redraw the phone emoji in pastel colors: invent your own composition, add the small details described, and give it a personality of its own.
These icons appear SMALL inside chat text (about 20 px) and on buttons. Keep them simple, bold and readable.

- rp_ferramenta.png: used for 'under construction' notes and bot features. Draw a cute pastel wrench and screwdriver crossed, with a small ribbon tied where they cross. It must not look like the default phone emoji.
- rp_sino.png: used for notifications. Draw a round golden-pink hand bell with a ribbon on the handle and two little sound sparkles. It must not look like the default phone emoji.
- rp_sirene.png: used for reports/denúncias button and alerts. Draw a rounded red-pink emergency siren light with soft glow lines and a tiny heart on its base. It must not look like the default phone emoji.
- rp_parceria.png: used for partnerships. Draw two cute pastel hands shaking, with a small heart above them. It must not look like the default phone emoji.
- rp_lupa.png: used for search and review. Draw a magnifying glass with a pink handle and a sparkle on the lens. It must not look like the default phone emoji.
- rp_conversa.png: used for chat channels. Draw two overlapping speech bubbles, one pink and one lavender, with three tiny dots in one. It must not look like the default phone emoji.
- rp_coracao.png: used for love, relationships and members. Draw a glossy plump pink heart with a small white shine and a tiny bow on top. It must not look like the default phone emoji.
- rp_coroa.png: used for titles, levels and staff hierarchy. Draw a small pastel crown with heart-shaped gems and a soft gold-pink tone. It must not look like the default phone emoji.
- rp_cadeado.png: used for privacy and locked things. Draw a rounded pink padlock with a heart-shaped keyhole. It must not look like the default phone emoji.
- rp_festa.png: used for celebrations, fun and memes. Draw a party popper bursting confetti and little stars. It must not look like the default phone emoji.
- rp_teatro.png: used for roleplay. Draw a pair of comedy and tragedy theater masks, pastel pink and lavender, tied by a ribbon. It must not look like the default phone emoji.
- rp_camera.png: used for photos. Draw a cute retro pastel camera with a heart-shaped lens and a strap. It must not look like the default phone emoji.

## MANDATORY: finish the whole list
Do not stop after the first few icons and do not hand back a partial report. Keep going until every icon in
the list above exists as its own PNG file in `assets/emojis/_bruto/`, then make the review sheet.
```

## Depois que o Codex terminar

- Recortar só os 12 deste lote, conferir, `npm run emojis -- executar`, `npm run montar -- --mensagens`, reiniciar o bot.
