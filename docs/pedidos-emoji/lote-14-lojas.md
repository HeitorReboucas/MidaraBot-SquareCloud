# Pedido de emojis: lote 14 (itens novos das lojas)

Skill pedir-emoji. Lojas (economia, etapa 3, 25/11/2026): 7 itens novos do catálogo saíram com o emoji
Unicode porque o Codex não estava instalado no PC onde as lojas foram feitas (decisão do dono: "sair com
emoji comum por ora"). Rodar este pedido no PC que tem o Codex. Unissex, cores naturais (regra "Itens de
inventário" do perfil). Referências (`-i`): `rp_onigiri.png`, `rp_suco.png`, `rp_chocolate.png`,
`rp_flores.png` (itens já aprovados, mesma tela da mochila e das lojas).

```
You are helping me build a set of custom emoji icons for a Discord roleplay server set in modern-day Japan,
slice of life: school, friendships, romance, work and city life. Cozy and cute.

## Your job
Generate 7 icon images listed in "ICONS TO GENERATE" below (7 in total), one image file per icon, using
your image generation tool. Save them in the project folder `assets/emojis/_bruto/` with the exact file name.

## Step 1 - learn the style
Before generating anything, look at the reference images attached to this request: APPROVED inventory icons
of this server (onigiri, juice box, chocolate bar, flower bouquet). Every new icon sits next to them in the
same inventory and shop screens: match their style exactly (outline, cel shading, shine, sticker border,
chunky proportions, natural non-pink colors). Do NOT copy the default phone emoji.

## Style rules (apply to every icon)
- Cute kawaii sticker icon, a single subject centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), flat colors with soft cel shading (base, shadow, highlight) and one
  small white shine, puffy rounded shapes, and a thin white sticker border outside the outline.
- Colors: UNISEX. The object's own natural colors, slightly pastel and soft. Do NOT make it pink and do NOT
  use the pink palette (pink only if the object is really pink).
- Keep it simple and chunky: no tiny details, no thin lines. Never use pure white as a large fill (use cream
  #FFF3F8).
- Must stay readable when shrunk to 20-32 pixels (they appear inside chat text and on buttons).
- Transparent background (PNG with alpha). Nothing behind the icon.
- No text, no letters, no numbers, no symbols printed on objects, no watermark.

## Rules for the work
1. ONE image per icon, with ONE single subject in it. Never a sheet, a grid or several variations.
2. Generate them one at a time and check each: same style as the references, fully transparent background,
   nothing cropped, readable when small, clearly different from the others in this list.
3. Output size: square, at least 1024x1024, PNG with transparency.
4. Only write inside `assets/emojis/_bruto/`. Do not modify, move or delete any other file, and do not
   overwrite an icon that already exists.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me.

## ICONS TO GENERATE (file name: what it is and the subject to draw)

Food and drinks (items):
- rp_mochi.png: two round daifuku mochi (soft white-cream rice cakes, one with a light green matcha dusting)
  on a small wooden plate. Not dango (no skewer).
- rp_pao_de_melao.png: a Japanese melon pan: round golden bun with a crisp cookie crust in a grid pattern.
- rp_karaage.png: Japanese fried chicken: three golden crispy karaage pieces with a lemon wedge on a leaf.
- rp_shake_de_proteina.png: a protein shaker bottle (sport shaker with a flip cap), creamy beige drink.
- rp_cerveja.png: a frosty beer mug with golden beer and a fluffy white foam top (adult drink, cozy izakaya).
Gifts (items):
- rp_rosa.png: a single red rose with a green stem and two leaves (one flower, not a bouquet).
- rp_caixa_de_bombons.png: a heart-shaped chocolate box, lid half open, showing round chocolate bonbons.

## MANDATORY: finish the whole list
Do not stop after the first few icons and do not hand back a partial report. Keep going until every icon in
the list above exists as its own PNG file in `assets/emojis/_bruto/`.
```

## Depois que o Codex terminar

1. Recortar e revisar (skill, passo 4); mostrar a folha ao dono.
2. Em `src/data/emojis.ts` (`EMOJIS`, lote 13): `mochi: ["🥮"]`, `pao_de_melao: ["🍞"]`, `karaage: ["🍗"]`,
   `shake_de_proteina: ["🥤"]`, `cerveja: ["🍺"]`, `rosa: ["🌹"]`, `caixa_de_bombons: ["🎁"]`.
3. Tirar os 7 de `AGUARDANDO_ARTE` em `tests/mochila.test.ts` (o teste avisa quando a arte chegou).
4. `npm run emojis -- executar` (para os botões e menus das lojas) e `npm test`.
