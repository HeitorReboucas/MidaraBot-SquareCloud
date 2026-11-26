# Lote 32: pratos novos da cozinha (26/11/2026)

Pedido do dono ("pode fazer mais receitas"). Seis receitas novas da 🍳 Cozinha de casa (`RECEITAS` em `src/data/comodos.ts`,
itens em `src/data/itens.ts`), feitas pelo "Cozinhar com capricho" ou do jeito rápido. Itens da mochila: arte em
`assets/emojis/rp_<id>.png` e a chave em `EMOJIS`, como os pratos do lote 30.

| arquivo | emoji | receita |
|---|---|---|
| rp_tamagoyaki | 🥞 | nível 1: ovo, cebola, cenoura (frigideira) |
| rp_missoshiro | 🥣 | nível 1: cebola, cogumelo, repolho (panela/fogo) |
| rp_gyudon | 🍖 | nível 2: arroz, carne, cebola (frigideira) |
| rp_legumes_salteados | 🥗 | nível 2: repolho, cenoura, cebola, cogumelo (frigideira) |
| rp_gyoza | 🥟 | nível 3: repolho, carne, cebola, cenoura (frigideira) |
| rp_tempura | 🍤 | nível 4: camarão, cenoura, batata, cogumelo (frigideira) |

Referências (-i): rp_curry_caseiro, rp_refeicao_caseira, rp_nabe, rp_marmita_caseira.

```
You are making custom emoji icons for a Discord roleplay server set in modern-day Japan (cozy, cute, kawaii sticker
style). These are HOME-COOKED DISHES that players make in their home kitchen, same family as the attached dish icons.
Your job: generate the 6 icons below, one image file each, with your image generation tool, saved in
`assets/emojis/_bruto/` with the exact file names given.

## Style (match the attached approved dish icons exactly)
- Cute kawaii sticker icon, a single dish centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), soft cel shading (base, shadow, highlight), one small white shine,
  puffy rounded shapes, thin white sticker border outside the outline.
- Colors: the food's own natural colors, appetizing, slightly pastel. Dishes and bowls in natural ceramic colors
  (cream, white-blue, dark brown lacquer). Do NOT force pink.
- Simple and chunky, readable at 32 pixels. Never pure white as a large fill (use cream #FFF3F8).
- Transparent background (PNG with alpha): nothing behind the icon. No text, no letters, no numbers.
- Food has NO face (no eyes, no mouth, no blush). No hearts. No people. No hands.
- Each icon must have its own silhouette, clearly different from the attached dishes and from each other.

## Icons
- rp_tamagoyaki.png: Japanese rolled omelette (tamagoyaki): a yellow rectangular rolled-egg block cut into three thick
  slices showing the spiral layers, on a small rectangular cream plate, with a tiny green leaf garnish.
- rp_missoshiro.png: miso soup: a dark red-brown lacquer soup bowl with light brown miso soup, small white tofu cubes,
  green seaweed and green onion slices floating, a little steam.
- rp_gyudon.png: beef bowl (gyudon): a wide cream donburi bowl of white rice topped with thin simmered beef slices and
  soft onion, a small pile of pink pickled ginger on the side, a little steam.
- rp_legumes_salteados.png: stir-fried vegetables (yasai itame): a round white-blue plate with stir-fried cabbage,
  carrot sticks, onion and mushrooms, glossy and colorful, a little steam.
- rp_gyoza.png: pan-fried gyoza dumplings: five pleated half-moon dumplings with golden-brown crispy bottoms in a row
  on a rectangular cream plate, with a tiny dish of dark dipping sauce.
- rp_tempura.png: tempura: two big golden fried shrimp tempura with crispy batter and red tails, plus a slice of
  fried sweet potato, on a small bamboo tray with folded white paper.

## Rules
1. ONE image per icon, ONE icon in it. Never a sheet or several variations.
2. After each one, check: same style as the references, transparent background, nothing cropped, readable when
   small, no letters, no face, clearly different from the other dishes. If it fails, regenerate it.
3. HOW TO SAVE: your image tool also writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image,
   copy the newest PNG of that folder to `assets/emojis/_bruto/<file name>` with a shell copy command and check the
   copied file is over 100 KB. Never write the image from base64 inside a command.
4. Only write inside `assets/emojis/_bruto/`. Do not modify, move or delete any other file, and do not overwrite an
   existing file.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.

## MANDATORY: finish the whole list
Generate ALL 6 icons in this single run before writing any final report.
```
