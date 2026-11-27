# Lote 34: comidas, bebidas e presentes novos (26/11/2026; no ar em 27/11/2026)

Pedido do dono (20+ comidas, 20+ bebidas, 15+ presentes; `src/data/itens.ts`, leva de 26/11/2026). 53 itens
estão com emoji Unicode e na lista `AGUARDANDO_ARTE` de tests/mochila.test.ts até a arte chegar. Arte em
`assets/emojis/rp_<id>.png` e a chave em `EMOJIS` (src/data/emojis.ts), como os pratos do lote 30/32.

| arquivo | emoji |
|---|---|
| rp_taiyaki | 🎏 |
| rp_yakisoba | 🍝 |
| rp_okonomiyaki | 🫓 |
| rp_katsu_sando | 🥪 |
| rp_nikuman | 🫔 |
| rp_udon | 🫕 |
| rp_yakiniku | 🥩 |
| rp_edamame | 🫛 |
| rp_senbei | 🍘 |
| rp_kare_pan | 🥯 |
| rp_morangos | 🍒 |
| rp_pessego_branco | 🍐 |
| rp_melao_premium | 🍈 |
| rp_sorvete | 🍦 |
| rp_kakigori | 🍧 |
| rp_pudim | 🍮 |
| rp_cupcake | 🧁 |
| rp_donut | 🍩 |
| rp_waffle | 🧇 |
| rp_pizza | 🍕 |
| rp_yaki_imo | 🍠 |
| rp_unaju | 🐟 |
| rp_caranguejo | 🦀 |
| rp_ramune | 🫧 |
| rp_calpis | 🥛 |
| rp_matcha_latte | 🌿 |
| rp_leite_com_mel | 🍯 |
| rp_suco_de_laranja | 🫙 |
| rp_suco_de_maca | 🍎 |
| rp_agua_de_coco | 🥥 |
| rp_limonada | 🍋 |
| rp_milkshake | 🍨 |
| rp_refrigerante | 🥫 |
| rp_iogurte_de_beber | 🍼 |
| rp_cha_de_jasmim | 🌼 |
| rp_sakura_latte | 💮 |
| rp_highball | 🥂 |
| rp_champanhe | 🍾 |
| rp_chuhai | 🍹 |
| rp_isotonico | 🧊 |
| rp_energetico_duplo | 🔋 |
| rp_sopa_de_milho | 🌽 |
| rp_marcador_de_livro | 🔖 |
| rp_grou_de_papel | 🕊️ |
| rp_caixa_de_balas | 🍬 |
| rp_chaveiro | 🗝️ |
| rp_leque | 🪭 |
| rp_omamori | 🧿 |
| rp_girassois | 🏵️ |
| rp_ingressos_de_cinema | 🎞️ |
| rp_perfume | 🪷 |
| rp_pelucia_gigante | 🐻 |
| rp_relogio_de_pulso | ⌚ |

Emojis trocados em 26/11/2026 (os antigos eram dos cargos de cor): morangos 🍒, pêssego 🍐, matcha 🌿, suco de laranja 🫙,
girassóis 🏵️, perfume 🪷. O relógio de pulso sai como `rp_relogio_de_pulso` (`rp_relogio` já é o despertador).

Referências (-i): rp_onigiri, rp_bubble_tea, rp_chocolate, rp_pelucia, rp_tamagoyaki.

```
You are making custom emoji icons for a Discord roleplay server set in modern-day Japan (cozy, cute, kawaii sticker
style): food, drinks and small gifts that players buy in shops. Same family as the attached approved item icons.
Your job: generate the 53 icons below, one image file each, with your image generation tool, saved in
`assets/emojis/_bruto/` with the exact file names given.

## Style (match the attached approved icons exactly)
- Cute kawaii sticker icon, a single subject centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), soft cel shading (base, shadow, highlight), one small white shine,
  puffy rounded shapes, thin white sticker border outside the outline.
- Colors: the subject's own natural colors, appetizing, slightly pastel. Do NOT force pink.
- Simple and chunky, readable at 32 pixels. Never pure white as a large fill (use cream #FFF3F8).
- Transparent background (PNG with alpha): nothing behind the icon. No text, no letters, no numbers, no logos.
- Food and objects have NO face. No hearts unless the object is a heart. No people, no hands.
- Each icon must have its own silhouette, clearly different from the attached icons and from each other.

## Icons
- rp_taiyaki.png: fish-shaped golden waffle cake (taiyaki), crispy brown pattern, a bit of red bean paste peeking out.
- rp_yakisoba.png: stir-fried yakisoba noodles on a plate with cabbage, pink pickled ginger and green aonori flakes.
- rp_okonomiyaki.png: round savory okonomiyaki pancake on a small iron plate, brown sauce zigzag, white mayo lines, bonito flakes.
- rp_katsu_sando.png: katsu sando: thick golden pork cutlet between two crustless white bread slices, cut in half showing the layers.
- rp_nikuman.png: white fluffy steamed bun (nikuman) with the twisted top, on a small paper square, a little steam.
- rp_udon.png: bowl of thick udon noodles in light broth with a fish cake slice, green onion and a fried tofu pouch.
- rp_yakiniku.png: yakiniku: marbled beef slices sizzling on a small round grill net, a little smoke.
- rp_edamame.png: small bowl of bright green edamame pods sprinkled with salt.
- rp_senbei.png: two round rice crackers (senbei), golden-brown with soy glaze, one wrapped with a strip of nori.
- rp_kare_pan.png: karē pan: golden panko-crusted fried bread bun, one bite showing brown curry filling.
- rp_morangos.png: a small clear plastic punnet of big glossy red strawberries.
- rp_pessego_branco.png: a premium white peach, pale pink, nested in a white foam net wrap.
- rp_melao_premium.png: a premium Japanese musk melon, green netted skin, T-shaped stem, sitting in a small wooden gift box.
- rp_sorvete.png: a soft-serve ice cream cone, vanilla swirl on a waffle cone.
- rp_kakigori.png: kakigōri shaved ice in a glass bowl, fluffy snow with strawberry syrup and a little condensed milk.
- rp_pudim.png: Japanese custard pudding (purin) with dark caramel top on a small plate, slightly wobbly.
- rp_cupcake.png: a cupcake with pastel frosting swirl and a cherry on top, paper cup.
- rp_donut.png: a ring donut with chocolate glaze and colorful sprinkles.
- rp_waffle.png: a square golden waffle with a pat of butter melting and a drizzle of syrup.
- rp_pizza.png: a single slice of pepperoni pizza with stretchy cheese.
- rp_yaki_imo.png: roasted sweet potato (yaki-imo) broken in half showing yellow inside, purple skin, in a paper bag.
- rp_unaju.png: unajū: a black lacquer box of rice topped with glossy grilled eel fillets, lid leaning beside.
- rp_caranguejo.png: a big red Hokkaido king crab leg cluster on a plate with a lemon wedge.
- rp_ramune.png: a Ramune soda bottle: light blue glass with the marble at the neck, bubbles.
- rp_calpis.png: a glass of milky white Calpis soda with ice cubes and a blue-dotted label vibe (no text).
- rp_matcha_latte.png: a cup of matcha latte, bright green with milk foam leaf art.
- rp_leite_com_mel.png: a warm mug of milk with a small honey dipper resting on it, honey drip.
- rp_suco_de_laranja.png: a glass of orange juice with an orange slice on the rim and a straw.
- rp_suco_de_maca.png: a small carton or glass of apple juice next to a red apple.
- rp_agua_de_coco.png: an open green coconut with a straw.
- rp_limonada.png: a tall glass of lemonade with lemon slices and ice, striped straw.
- rp_milkshake.png: a tall milkshake glass with whipped cream, a cherry and a straw.
- rp_refrigerante.png: a cold soda can with water droplets, plain colorful design (no logo, no text).
- rp_iogurte_de_beber.png: a small bottle of drinkable yogurt, white with a foil cap (no text).
- rp_cha_de_jasmim.png: a glass teapot or cup of pale golden jasmine tea with a jasmine flower floating.
- rp_sakura_latte.png: a cup of pink sakura latte with foam and a cherry blossom on top.
- rp_highball.png: a tall highball glass with amber whisky soda, ice and a lemon slice.
- rp_champanhe.png: a champagne bottle popping with a little foam, beside one champagne flute.
- rp_chuhai.png: a glass of fizzy chūhai with ice and a grapefruit or lemon slice.
- rp_isotonico.png: a sports drink plastic bottle, light blue and white, cold with droplets (no text).
- rp_energetico_duplo.png: a tall energy drink can with a bold lightning bolt design, double size (no text).
- rp_sopa_de_milho.png: a small warm can of corn potage soup with steam, a corn cob motif (no text).
- rp_marcador_de_livro.png: a pretty fabric bookmark with a tassel.
- rp_grou_de_papel.png: an origami paper crane (orizuru), folded colorful paper.
- rp_caixa_de_balas.png: a small gift tin of wrapped candies, a few candies around it.
- rp_chaveiro.png: a cute keychain charm with a small plush pendant on a metal ring.
- rp_leque.png: a Japanese folding fan, open, with a painted wave or flower pattern.
- rp_omamori.png: a Japanese omamori amulet: small embroidered fabric pouch with a cord knot (no readable text).
- rp_girassois.png: a bouquet of bright sunflowers wrapped in kraft paper with a ribbon.
- rp_ingressos_de_cinema.png: two movie tickets crossed over a small film reel.
- rp_perfume.png: an elegant glass perfume bottle with lavender liquid and a lavender sprig.
- rp_pelucia_gigante.png: a giant fluffy teddy bear plush sitting, with a bow.
- rp_relogio_de_pulso.png: a classy wristwatch with a leather strap and a round face.

## Rules
1. ONE image per icon, ONE icon in it. Never a sheet or several variations.
2. After each one, check: same style as the references, transparent background, nothing cropped, readable when
   small, no letters, no face, clearly different from the others. If it fails, regenerate it.
3. HOW TO SAVE: your image tool also writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image,
   copy the newest PNG of that folder to `assets/emojis/_bruto/<file name>` with a shell copy command and check the
   copied file is over 100 KB. Never write the image from base64 inside a command.
4. Only write inside `assets/emojis/_bruto/`. Do not modify, move or delete any other file, and do not overwrite an
   existing file.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.

## MANDATORY: finish the whole list
Do not stop after the first few icons. Keep going until every icon above exists as its own PNG in
`assets/emojis/_bruto/`, then list the files you created and any icon you were not happy with.
```

## Depois que o Codex terminar

- Recortar, conferir, ligar a chave de cada `rp_<id>` em `EMOJIS`, tirar os ids da lista `AGUARDANDO_ARTE`,
  `npm run emojis -- executar`, `npm run montar -- --mensagens`, reiniciar o bot.

**Refeitos no lote 37** (pedido do dono): `rp_pelucia_gigante` e `rp_chaveiro` com rostinho, como a 🧸 aprovada (`lote-37-relacoes.md`).
