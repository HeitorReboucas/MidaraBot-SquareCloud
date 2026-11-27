# Lote 35: acessórios (tiers e marcas, 26/11/2026; no ar em 27/11/2026)

Pedido do dono: acessórios com tiers (☆ Comum, ✦ De marca, ❀ Grife, ♛ Luxo) por atributo e marca (`src/data/itens.ts`).
Os que o emoji Unicode ainda não tem arte estão em `AGUARDANDO_ARTE` (tests/mochila.test.ts). Os de **luxo** e alguns
outros caíram num emoji que já tem arte de OUTRA coisa (📿 🏅 ⭐ ⏳ 🌙 🔍 ⏱️ 💎): pedir arte própria e trocar o emoji
no catálogo. Estilo sticker kawaii (`.claude/emojis.md`); o luxo com brilho dourado, a grife com detalhe em rosa.
Arte em `assets/emojis/rp_<id>.png` e a chave em `EMOJIS` (src/data/emojis.ts).

| arquivo | emoji | item | estilo | tier |
|---|---|---|---|---|
| rp_laco_de_cetim | 🪢 | Laço de cetim | formal | ☆ Comum |
| rp_broche_de_fita | 🎗️ | Broche de fita | formal | ☆ Comum |
| rp_gravata_de_seda | 👔 | Gravata de seda | formal | ✦ De marca |
| rp_chapeu_de_aba | 👒 | Chapéu de aba | formal | ✦ De marca |
| rp_anel_de_prata | 💍 | Anel de prata | formal | ❀ Grife |
| rp_relogio_social | 🕰️ | Relógio social | formal | ❀ Grife |
| rp_colar_de_perolas | 📿 | Colar de pérolas Tsukiyo | formal | ♛ Luxo |
| rp_faixa_de_cabeca | 🎽 | Faixa de cabeça | esportivo | ☆ Comum |
| rp_bone_esportivo | 🧢 | Boné esportivo | esportivo | ☆ Comum |
| rp_munhequeira | 🤾 | Munhequeira | esportivo | ✦ De marca |
| rp_oculos_esportivos | 🕶️ | Óculos esportivos | esportivo | ✦ De marca |
| rp_relogio_de_corrida | ⌚ | Relógio de corrida | esportivo | ❀ Grife |
| rp_fones_esportivos | 🎧 | Fones esportivos | esportivo | ❀ Grife |
| rp_pulseira_de_titanio | 🏅 | Pulseira de titânio Fūjin | esportivo | ♛ Luxo |
| rp_broche_de_estrela | ⭐ | Broche de estrela | intelectual | ☆ Comum |
| rp_oculos_de_leitura | 👓 | Óculos de leitura | intelectual | ☆ Comum |
| rp_broche_de_coruja | 🦉 | Broche de coruja | intelectual | ✦ De marca |
| rp_oculos_de_armacao_fina | 🤓 | Óculos de armação fina | intelectual | ✦ De marca |
| rp_monoculo_de_cristal | 🧐 | Monóculo de cristal | intelectual | ❀ Grife |
| rp_pingente_de_ampulheta | ⏳ | Pingente de ampulheta | intelectual | ❀ Grife |
| rp_oculos_de_ouro | 🌙 | Óculos de ouro Gekkō | intelectual | ♛ Luxo |
| rp_presilha_de_cabelo | 🪮 | Presilha de cabelo | trabalho | ☆ Comum |
| rp_oculos_de_protecao | 🥽 | Óculos de proteção | trabalho | ☆ Comum |
| rp_luvas_de_precisao | 🧤 | Luvas de precisão | trabalho | ✦ De marca |
| rp_bandana_de_trabalho | 🧣 | Bandana de trabalho | trabalho | ✦ De marca |
| rp_lupa_de_joalheiro | 🔍 | Lupa de joalheiro | trabalho | ❀ Grife |
| rp_relogio_de_bolso | ⏱️ | Relógio de bolso | trabalho | ❀ Grife |
| rp_anel_de_artesao | 💎 | Anel de artesão Meijin | trabalho | ♛ Luxo |

Emojis trocados em 26/11/2026 (os 8 que caíam na arte de outra coisa, mais o anel de prata, cujo 💍 é do cargo Rose Gold,
e o relógio de corrida, que dividia o ⌚ com o relógio de pulso do lote 34): anel de prata 💠, colar de pérolas 🦪,
relógio de corrida ⏲️, pulseira de titânio 🎖️, broche de estrela 🌠, pingente de ampulheta ⌛, óculos de ouro 🌝, lupa de
joalheiro 🔭, relógio de bolso 🕓, anel de artesão 🔷.

Referências (-i): rp_alianca, rp_acessorios, rp_bolsa, rp_relogio_de_pulso (do lote 34, se já existir).

```
You are making custom emoji icons for a Discord roleplay server set in modern-day Japan (cozy, cute, kawaii sticker
style): ACCESSORIES that characters wear, in four tiers. Same family as the attached approved icons.
Your job: generate the 28 icons below, one image file each, with your image generation tool, saved in
`assets/emojis/_bruto/` with the exact file names given.

## Style (match the attached approved icons exactly)
- Cute kawaii sticker icon, a single accessory centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), soft cel shading (base, shadow, highlight), one small white shine,
  puffy rounded shapes, thin white sticker border outside the outline.
- Colors: the accessory's own natural colors (silver, gold, leather, fabric...), slightly pastel. Do NOT force pink.
- Tier look: "common" = simple materials; "brand" = cleaner, a small metal detail; "designer" = a small pink accent
  (a stitch, a gem or a ribbon); "luxury" = gold details and a couple of tiny golden sparkles.
- Simple and chunky, readable at 32 pixels. Never pure white as a large fill (use cream #FFF3F8).
- Transparent background (PNG with alpha): nothing behind the icon. No text, no letters, no numbers, no logos.
- NO face, no people, no hands, no hearts. Each icon must have its own silhouette.

## Icons
Formal:
- rp_laco_de_cetim.png (common): a satin ribbon bow in deep navy with long tails.
- rp_broche_de_fita.png (common): a ribbon rosette brooch, burgundy, with two short tails and a pin.
- rp_gravata_de_seda.png (brand): a silk necktie, wine red with thin diagonal stripes, neatly knotted.
- rp_chapeu_de_aba.png (brand): a wide-brim straw sun hat with a black ribbon band.
- rp_anel_de_prata.png (designer): a silver ring with a small pink gem.
- rp_relogio_social.png (designer): an elegant dress watch, slim silver case, white face, black leather strap, a tiny pink jewel at 12.
- rp_colar_de_perolas.png (luxury): a round strand of glossy cream pearls with a gold clasp, golden sparkles.
Sporty:
- rp_faixa_de_cabeca.png (common): a terry-cloth sports headband, bright blue, seen as a loop.
- rp_bone_esportivo.png (common): a baseball cap, white with a red brim.
- rp_munhequeira.png (brand): a pair of terry-cloth wristbands, one teal one white.
- rp_oculos_esportivos.png (brand): wraparound sports sunglasses with a mirrored blue lens.
- rp_relogio_de_corrida.png (designer): a chunky digital running watch, black rubber strap, a blank glowing green screen (no numbers), a pink side button.
- rp_fones_esportivos.png (designer): a pair of wireless sports earbuds with ear hooks, white and pink.
- rp_pulseira_de_titanio.png (luxury): a sleek titanium link bracelet, grey metal with gold accents, golden sparkles.
Intellectual:
- rp_broche_de_estrela.png (common): a small yellow enamel star brooch with a pin.
- rp_oculos_de_leitura.png (common): simple round reading glasses with a tortoiseshell frame.
- rp_broche_de_coruja.png (brand): a little owl-shaped brooch in bronze metal with two round amber stones as eyes (a jewel, not a cartoon face).
- rp_oculos_de_armacao_fina.png (brand): thin rectangular metal-frame glasses, silver.
- rp_monoculo_de_cristal.png (designer): a round crystal monocle with a gold rim and a thin chain, a small pink gem on the rim.
- rp_pingente_de_ampulheta.png (designer): a tiny hourglass pendant on a delicate silver chain, pink sand.
- rp_oculos_de_ouro.png (luxury): elegant round gold-framed glasses with a small crescent moon charm on one temple, golden sparkles.
Work:
- rp_presilha_de_cabelo.png (common): a hair claw clip, tortoiseshell brown.
- rp_oculos_de_protecao.png (common): clear safety goggles with an elastic orange strap.
- rp_luvas_de_precisao.png (brand): a pair of fitted work gloves, grey with dark grip fingertips.
- rp_bandana_de_trabalho.png (brand): a folded paisley bandana, navy blue, tied as a headband loop.
- rp_lupa_de_joalheiro.png (designer): a jeweler's loupe: a small black eyepiece magnifier with a folding cover, a pink gem reflected in the lens.
- rp_relogio_de_bolso.png (designer): a silver pocket watch, open lid, white face with plain hands (no numbers), a short chain.
- rp_anel_de_artesao.png (luxury): a thick gold signet ring set with a big blue square gem, golden sparkles.

## Rules
1. ONE image per icon, ONE icon in it. Never a sheet or several variations.
2. After each one, check: same style as the references, transparent background, nothing cropped, readable when
   small, no letters, no face, clearly different from the others. If it fails, regenerate it.
3. Only write inside `assets/emojis/_bruto/`. Do not modify, move or delete any other file, and do not overwrite an
   existing file.
4. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.

## MANDATORY: finish the whole list
Do not stop after the first few icons. Keep going until all 28 files exist in `assets/emojis/_bruto/`.
```
