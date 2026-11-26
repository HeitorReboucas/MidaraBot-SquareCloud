# Lote 31c: utensílios e móveis da mesa de preparo (26/11/2026)

Pedido do dono ("talvez o problema é tipo a faca que não tem arte própria e essas coisas"): os objetos da cena do minigame
da cozinha, que eram desenhados por código, ganham arte. São **só imagem** da cena (`src/ui/cozinha-imagem.ts`):
`assets/cozinha/<nome>.png`, sem envio ao Discord. Panelas de **inox** e frigideira preta, cor de utensílio de verdade
(o dono não quer rosa nelas). Vista exata pedida em cada um, porque o código põe caldo, ingredientes e chamas por cima.

| arquivo | onde entra |
|---|---|
| mesa | fundo de todas as cenas (deitado, sem borda) |
| tabua, faca | 🔪 cortar |
| cesta, pratinho | 🧺 cesta |
| panela_cima, colher, boca_cima | 🥄 panela |
| tigela | 🧂 temperar |
| panela_lado, tampa, fogao_lado | 🔥 fogo |
| frigideira | 🍳 frigideira |
| prato | prato pronto |

Referências (-i): rp_ing_cenoura, rp_ing_sal, rp_curry_caseiro, rp_cozinha.

```
You are making image pieces for a cooking minigame of a Discord roleplay server set in modern-day Japan (cozy, cute,
kawaii sticker style, same family as the attached icons). These are the KITCHEN TOOLS and the TABLE of the prep
scene. A program places ingredients, broth, steam and flames on top of them, so the camera angle and centering asked
for each piece matter a lot.
Your job: generate the 14 images below, one file each, with your image generation tool, saved in
`assets/cozinha/_bruto/` with the exact file names given (create the folder if needed).

## Style (match the attached approved icons)
- Same cartoon look: bold clean dark-berry outline (#6E1D47), soft cel shading (base, shadow, highlight), one small
  white shine, rounded friendly shapes, simple and chunky.
- NO white sticker border around these pieces (they sit inside a scene).
- Real utensil colors: stainless steel pots in light silver-grey, black frying pan, warm wood, cream ceramic.
  Do NOT make the pots or pans pink. Pink only as a thin accent where said.
- Transparent background (PNG with alpha) for every piece EXCEPT the table (mesa), which fills the whole canvas.
- Empty utensils: no food, no water, no steam, no flames, no hands, no text, no letters, no faces, no hearts.

## Images
- mesa.png: LANDSCAPE canvas (wide, about 3:2). A light warm wooden kitchen table seen exactly from above, horizontal
  planks with soft wood grain, cozy, evenly lit, completely EMPTY, filling the WHOLE canvas edge to edge (no border,
  no frame, no objects, no shadow of objects). It is a background texture.
- tabua.png: a wooden cutting board seen exactly from above, wide rounded rectangle (about 3:2), light wood with a
  darker rim and a small round hanging hole near the right end, empty.
- faca.png: a chef's knife seen from the side, VERTICAL, blade pointing straight DOWN and handle on top, shiny steel
  blade, dark handle with two silver rivets.
- colher.png: a wooden spoon seen from above, HORIZONTAL, the round bowl of the spoon on the LEFT end and the handle
  going to the right.
- cesta.png: a wicker basket seen from the front and slightly above, with one handle arching over the top, empty and
  open at the top, warm tan wicker weave, a small pink ribbon tied on the handle.
- pratinho.png: a small round plate seen exactly from above, cream ceramic with a thin pink rim stripe, empty,
  perfectly round and centered.
- panela_cima.png: a stainless steel cooking pot seen EXACTLY from above, perfectly round and centered, two small
  side handles (left and right), no lid, EMPTY: the inside is a plain flat light silver bottom taking about 75% of
  the width.
- boca_cima.png: one gas stove burner seen exactly from above on a dark grey square cooktop tile: black cast-iron pan
  support grate with four arms over a round burner, centered, no flame.
- tigela.png: a large mixing bowl seen exactly from above, perfectly round and centered, cream ceramic with a thin
  blue rim stripe, empty inside.
- panela_lado.png: the same stainless steel stock pot seen from the SIDE at eye level, two side handles, WITHOUT lid
  (the open top rim shows as a thin flat ellipse), empty, wide and centered.
- tampa.png: the lid of that pot ALONE, seen from the side at eye level: a stainless steel shallow dome lid with a
  round black knob on top, wide and centered.
- fogao_lado.png: the top of a gas stove seen straight from the FRONT at table height: a wide dark grey cooktop slab
  with a black grate in the middle and two small knobs on the front edge, wide horizontal shape (about 3:1), no pot,
  no flames.
- frigideira.png: a black non-stick frying pan seen EXACTLY from above, perfectly round and centered on the left part
  of the canvas, a long black handle going straight to the RIGHT, empty dark grey inside.
- prato.png: a round dinner plate seen exactly from above, cream ceramic with a thin pink rim stripe and a soft inner
  ring, empty, perfectly round and centered.

## Rules
1. ONE image per piece, ONE piece in it. Never a sheet or several variations.
2. After each one, check: same style as the references, the exact camera angle asked, centered, transparent
   background (except mesa), nothing cropped, empty, no letters. If it fails, regenerate it.
3. HOW TO SAVE: your image tool also writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image,
   copy the newest PNG of that folder to `assets/cozinha/_bruto/<file name>` with a shell copy command and check the
   copied file is over 100 KB. Never write the image from base64 inside a command.
4. Only write inside `assets/cozinha/_bruto/`. Do not modify, move or delete any other file, and do not overwrite an
   existing file.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.
   If the image tool answers usage_limit_reached, stop and list what is missing.

## MANDATORY: finish the whole list
Generate ALL 14 images in this single run. Do NOT end your turn or write a final report until all 14 files exist in
`assets/cozinha/_bruto/`. Stopping early with a progress summary counts as failure.
```
