# Pedido de emojis: lote 30 (casa: cômodos e comida caseira)

Skill pedir-emoji. O bloco abaixo vai para o Codex. Cômodos da moradia (26/11/2026): os 4 pratos da 🍳 Cozinha
(`refeicao_caseira`, `marmita_caseira`, `curry_caseiro`, `nabe`, com emoji Unicode e na lista `AGUARDANDO_ARTE` de
tests/mochila.test.ts até a arte chegar) e 7 cômodos que ainda usam o emoji genérico na planta.

```
You are helping me build a set of custom emoji icons for a Discord roleplay server set in modern-day Japan,
slice of life: school, friendships, romance, work and city life (cafés, train stations, shrines, beaches,
karaoke). Cozy and cute — never fantasy, medieval or combat. The visual identity is PINK, in the old "Amino"
aesthetic: kawaii stickers, sakura petals, ribbon bows, sparkles and little hearts.

## Your job
Generate the 11 icon images listed in "ICONS TO GENERATE" below (11 in total), one image file per icon, using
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
6. When all icons are done, create `assets/emojis/_revisao_lote-30.png` showing every new icon on a dark strip (#313338) and on a
   white strip, so I can check them. Then list the files you created and any icon you were not happy with.

## ICONS TO GENERATE

Four home-cooked dishes (made in the kitchen of the player's house):
- rp_refeicao_caseira.png (a simple home meal: a bowl of white rice with a fried egg on top and a little side
  dish, warm cozy colors; no face).
- rp_marmita_caseira.png (a homemade lunch box wrapped in a cute furoshiki cloth tied with a knot on top, pastel
  checkered cloth; no face).
- rp_curry_caseiro.png (a plate of Japanese curry rice, golden-brown curry with carrot and potato chunks next to
  white rice; no face).
- rp_nabe.png (a clay hot pot (nabe) with the lid half open, steam rising, tofu, mushrooms and greens inside;
  no face).

Seven house rooms (icons for the floor plan of the player's house; each is ONE object that stands for the room):
- rp_comodo_banheiro.png (a small shower head with a few water drops; aqua and cream; no face).
- rp_comodo_cozinha.png (a frying pan with an egg sizzling and a little spatula; no face).
- rp_comodo_escritorio.png (a cozy desk lamp next to a small laptop with a sticker on it; no face).
- rp_comodo_garagem.png (a parking sign: rounded blue square with a white "P" shape drawn as a SHAPE, not text,
  over a tiny garage door; if a letter is unavoidable, use a simple car silhouette instead; no face).
- rp_comodo_spa.png (a steaming wooden ofuro tub with a folded towel and a rubber duck on the edge; no face).
- rp_comodo_adega.png (a small wine rack with three bottles lying on their side, warm wood; no face).
- rp_comodo_heliponto.png (a round helipad seen from above: a circle with a big "H" drawn as a SHAPE of two bars
  and a bridge, lights around it; no face).

## MANDATORY: finish the whole list
Do not stop and do not hand back a partial report. Keep going until every icon exists as its own PNG file in
`assets/emojis/_bruto/`, then make the review sheet.
```

## Depois que o Codex terminar

- Recortar e conferir. Os 4 pratos trocam o Unicode do catálogo (🍚 🥡 🥘 🍲) e saem da lista `AGUARDANDO_ARTE` de
  tests/mochila.test.ts. Os 7 cômodos ligam no emoji de cada um em `src/data/comodos.ts` (🚿 🍳 💻 🅿️ 🧖 🍷 🛬; Quarto,
  Sala, Armazém, Horta e Academia já têm arte: 🛏️ 🛋️ 📦 🌱 🏋️).
- `npm run emojis -- executar`, `npm run montar -- --mensagens`, reiniciar o bot.
