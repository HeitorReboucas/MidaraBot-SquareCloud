# Lote 31: ingredientes e temperos da mesa de preparo (26/11/2026)

Pedido do dono ("além de precisar dos ícones dos ingredientes também"). Minigame "Cozinhar com capricho" da 🍳 Cozinha
de casa (`src/sistemas/minigames/jogos-cozinha.ts`, imagem em `src/ui/cozinha-imagem.ts`). São **só imagem** da cena
(pratinhos da mesa, cesta, tábua, panela, tigela, prateleira dos temperos): `assets/emojis/rp_ing_<id>.png`, sem envio
ao Discord e sem entrada em `EMOJIS` (os botões seguem com o emoji Unicode). Sem a arte, a cena usa o Twemoji.

30 ingredientes e temperos; o 🥬 repolho reaproveita `rp_hakusai` (copiado para `rp_ing_repolho.png`), então são 29
desenhos. Objetos, sem rosto, na cor de verdade. As 2 caras da mascote (juíza do prato) vão num pedido à parte
(`lote-31b-mascote.md`), com as referências dela.

| arquivo | emoji | papel |
|---|---|---|
| rp_ing_arroz | 🍚 | receita (refeição, marmita) |
| rp_ing_ovo | 🥚 | receita (refeição) |
| rp_ing_peixe | 🐟 | receita (refeição, nabe) e frigideira |
| rp_ing_frango | 🍗 | receita (marmita) e frigideira |
| rp_ing_brocolis | 🥦 | receita (marmita) |
| rp_ing_cenoura | 🥕 | receita (marmita, curry) |
| rp_ing_batata | 🥔 | receita (curry) |
| rp_ing_cebola | 🧅 | receita (curry) |
| rp_ing_carne | 🥩 | receita (curry) |
| rp_ing_cogumelo | 🍄 | receita (nabe) |
| rp_ing_camarao | 🦐 | receita (nabe) |
| rp_ing_morango ... rp_ing_pessego | 🍓🍫🍌🧀🍎🍋🍇🌽🍆🍅🥒🍑 | distrações da cesta |
| rp_ing_sal ... rp_ing_manteiga | 🧂🌶️🧄🫚🍯🧈 | prateleira dos temperos |

Referências (-i): rp_hakusai, rp_karaage, rp_curry_caseiro, rp_ingredientes.

```
You are making custom icons for a Discord roleplay server set in modern-day Japan (cozy, cute, kawaii sticker style).
These are the RAW INGREDIENTS and SEASONINGS laid out on a kitchen prep table in a cooking minigame: they appear on
little plates, inside a wicker basket, on a cutting board (where they get sliced) and in a pan.
Your job: generate the 29 icons below, one image file each, with your image generation tool, saved in
`assets/emojis/_bruto/` with the exact file names given.

## Style (match the attached approved icons exactly: same outline, shading and stickers)
- Cute kawaii sticker icon, a single object centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), soft cel shading (base, shadow, highlight), one small white shine,
  puffy rounded shapes, thin white sticker border outside the outline.
- Colors: the object's own natural colors, slightly pastel and soft. Do NOT force pink.
- RAW ingredients, as bought at the market: not cooked, not served on a plate, no bowl or basket around them
  (except the rice and the seasonings, described below).
- Simple and chunky, readable at 32 pixels. Never pure white as a large fill (use cream #FFF3F8).
- Transparent background (PNG with alpha): nothing behind the icon. No text, no letters, no numbers, no labels.
- Objects have NO face (no eyes, no mouth, no blush). No hearts. No people. No plate under them.
- Each icon must have its own silhouette: up to 8 of them sit side by side on the table.
- Seen from a slight three-quarter angle, lying flat, so the cutting-board slices look natural (the image is cut
  into vertical strips in the game: keep the object wide and horizontally centered).

## Icons
- rp_ing_arroz.png: raw rice. A small cream rice sack, open at the top, full of white rice grains, a few grains spilling.
- rp_ing_ovo.png: one whole brown-cream hen egg, lying on its side.
- rp_ing_peixe.png: one whole raw fish (saba / mackerel), lying sideways, silver-grey back with dark stripes and a
  pale belly, natural colors. Realistic food colors, NOT a blue cartoon fish, NO face (just a simple round eye dot
  is allowed, no smile).
- rp_ing_frango.png: one raw chicken drumstick, pale pink-beige skin, with the bone end showing.
- rp_ing_brocolis.png: one broccoli floret, green, with a pale green stem.
- rp_ing_cenoura.png: one whole orange carrot lying diagonally, with green leafy top.
- rp_ing_batata.png: one whole brown potato with a few small eyes (spots).
- rp_ing_cebola.png: one whole yellow-brown onion with dry papery skin and a little sprout tip.
- rp_ing_carne.png: one raw beef steak, red with white fat marbling and a fat edge.
- rp_ing_cogumelo.png: two shiitake mushrooms, brown caps with pale cream stems.
- rp_ing_camarao.png: one raw shrimp, curled, grey-pink translucent, with tail. (Raw, not the red cooked one.)
- rp_ing_morango.png: one red strawberry with green leaves on top.
- rp_ing_chocolate.png: a chocolate bar, partly unwrapped, brown squares showing, plain wrapper (no letters).
- rp_ing_banana.png: one yellow banana.
- rp_ing_queijo.png: a wedge of yellow cheese with round holes.
- rp_ing_maca.png: one red apple with a small leaf.
- rp_ing_limao.png: one yellow lemon with a small leaf.
- rp_ing_uva.png: a bunch of purple grapes with a small vine leaf.
- rp_ing_milho.png: one corn cob with yellow kernels, green husk leaves peeled back.
- rp_ing_berinjela.png: one purple eggplant with a green cap (Japanese nasu, slim).
- rp_ing_tomate.png: one red tomato with a green star-shaped stem.
- rp_ing_pepino.png: one green cucumber (Japanese kyuri, slim and bumpy).
- rp_ing_pessego.png: one peach, peach-pink with a leaf.
- rp_ing_sal.png: a glass salt shaker with a silver cap, white salt inside (no letters).
- rp_ing_pimenta.png: one red chili pepper with a green stem, slightly curved.
- rp_ing_alho.png: one garlic bulb, cream with light purple streaks, and one loose clove.
- rp_ing_gengibre.png: one knobbly ginger root, beige-tan, with a cut end showing pale yellow inside.
- rp_ing_mel.png: a round honey pot, golden honey dripping, a wooden honey dipper resting in it (no letters).
- rp_ing_manteiga.png: a block of pale yellow butter on a small paper wrapper, one corner cut.

## Rules
1. ONE image per icon, ONE icon in it. Never a sheet or several variations.
2. After each one, check: same style as the references, transparent background, nothing cropped, readable when
   small, no letters, no face, clearly different from the other icons. If it fails, regenerate it.
3. HOW TO SAVE: your image tool also writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image,
   copy the newest PNG of that folder to `assets/emojis/_bruto/<file name>` with a shell copy command and check the
   copied file is over 100 KB. Never write the image from base64 inside a command.
4. Only write inside `assets/emojis/_bruto/`. Do not modify, move or delete any other file, and do not overwrite
   an existing file.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.
   If the image tool answers usage_limit_reached, stop and list what is missing.

## MANDATORY: finish the whole list
Generate ALL 29 icons in this single run. Do NOT end your turn or write a final report until all 29 files exist in
`assets/emojis/_bruto/`. Stopping early with a progress summary counts as failure.
```
