# Lote 44: as paisagens da janela da viagem (27/11/2026)

Pedido do dono: "a paisagem da janela da viagem, a cidade, ser com assets do Codex". A janela (`src/ui/janela-imagem.ts`)
monta a vista em camadas; o Codex faz as duas camadas de PAISAGEM de cada cena, e o código continua com o céu (pela hora:
dia, pôr do sol, noite com lua e estrelas), o que passa rápido (postes, fios, mureta, ondas, flocos de neve) e o túnel.
O pôr do sol e a noite saem da mesma arte, tingida pelo código. Arquivos em `assets/janela/paisagem/` (bruto em `_bruto/`).

- `fundo_<cena>`: o que fica parado ao longe (o marco da cidade, a serra, o Fuji, o mar), com o CÉU em verde chroma.
- `meio_<cena>`: a faixa do meio que passa devagar (a fileira de prédios, casas, arrozais...), numa faixa horizontal com
  verde em cima e embaixo. O código recorta a faixa e emenda as pontas para dar a volta.

| cena | quando aparece |
|---|---|
| tokyo, yokohama, osaka, kyoto, sapporo, hanazono | começo (cidade de saída) e fim (cidade de chegada) |
| bairro | caminho perto (mesma região) |
| campo | caminho longe (Kanto ↔ Kansai): arrozais e o Monte Fuji |
| mar | caminho muito longe (↔ Sapporo) |
| neve | o trecho do caminho que chega perto de Sapporo |

Referências (-i): `assets/celular/cidades/tokyo.webp` (convertida), `assets/cozinha/mesa.png`, `assets/emojis/rp_torii.png` se existir.

```
You are making LANDSCAPE art for a "travel loading screen" of a Discord roleplay server set in modern-day Japan (cozy,
cute, slice of life). While a character travels, the screen shows the view through a vehicle's side window, and a program
builds that view in layers: it draws the SKY itself (day, sunset or night) and moves things in front. Your job is the
landscape layers. Generate the 20 images below, one file each, with your image generation tool, saved in
`assets/janela/paisagem/_bruto/` with the exact file names given (create the folder if needed).

## Style (match the attached art)
- Same cartoon look as the attached pieces: clean dark-berry outlines (#6E1D47) on the main shapes, soft cel shading,
  rounded friendly shapes, simple and readable, soft pastel daylight colors (the program tints them for sunset and night).
- Real colors for real things (grey and beige buildings, green hills, blue sea, white snow, red Tokyo Tower). Do NOT paint
  everything pink: pink only for cherry trees and small accents.
- No people, no animals, no vehicles, no text, no letters, no signs with writing, no logos.
- Wherever this request says GREEN, use PURE FLAT CHROMA GREEN #00FF00: one solid flat color, no gradient, no shading, no
  clouds, no sun, no birds. Green appears ONLY where it is asked, nowhere else.

## A) The 10 far backgrounds: `fundo_<scene>.png`
LANDSCAPE 16:9. The SKY (everything above the skyline) is GREEN. A soft, slightly hazy (far away) landscape: its horizon
line sits at about 55% of the image height; tall landmarks rise above it into the green; below the horizon the ground (or
sea) continues, plain and calm, down to the bottom edge. The middle of the image is where the eye goes.
- fundo_tokyo.png: the Tokyo skyline: Tokyo Skytree (very tall white needle tower) and the red-and-white Tokyo Tower among
  many grey-blue skyscrapers.
- fundo_yokohama.png: Yokohama bay: the tall Landmark Tower, a big ferris wheel by the water and the calm harbor in front.
- fundo_osaka.png: Osaka Castle (white walls, green roofs, gold ornaments) on its stone base, with city buildings behind.
- fundo_kyoto.png: a five-story wooden pagoda and old tiled roofs, green mountains around, a small red torii.
- fundo_sapporo.png: snowy mountains, the red-orange Sapporo TV tower with a small clock box, snowy roofs and white ground.
- fundo_hanazono.png: a small countryside town: green rolling hills, a little clock tower, many pink cherry trees.
- fundo_bairro.png: a quiet suburb far away: low houses with dark tiled roofs, trees, soft hills behind.
- fundo_campo.png: Mount Fuji big and centered (snowy cap), blue-green hills, flat green rice fields reaching the bottom.
- fundo_mar.png: the open sea: a calm blue sea from the horizon down to the bottom edge, two small far islands.
- fundo_neve.png: a snowy plain: white fields, snowy pine forests and white mountains far away.

## B) The 10 moving strips: `meio_<scene>.png`
LANDSCAPE 3:2. A single HORIZONTAL BAND of things seen from the side, like a row in a side-scrolling game, about 40% of
the image height, centered vertically, going from the LEFT EDGE to the RIGHT EDGE without gaps, its bottom edge a straight
flat ground line. EVERYTHING ABOVE AND BELOW THE BAND IS GREEN. The left and right ends should look alike (it will repeat).
- meio_tokyo.png: a row of mid-rise city buildings and shops with many windows, small rooftop details.
- meio_yokohama.png: harbor warehouses in red brick, cranes, a promenade with lamp posts.
- meio_osaka.png: busy city buildings, shop fronts with awnings and lanterns (no letters).
- meio_kyoto.png: traditional wooden machiya houses with tiled roofs and paper lanterns.
- meio_sapporo.png: snowy city buildings and houses, snow on every roof.
- meio_hanazono.png: small cute town houses and cherry trees.
- meio_bairro.png: suburb houses with tiled roofs, little gardens, trees, a few cherry trees.
- meio_campo.png: flat green rice paddies with water shine, a few farmhouses and clumps of trees.
- meio_mar.png: a rocky coast with waves, small rocks and a few seabirds' rocks (no birds), sea foam.
- meio_neve.png: snowy fields with a few snowy farmhouses and snowy pine trees.

## Rules
1. ONE image per file. Never a sheet or several variations.
2. After each one, check: same style as the references, green ONLY where asked and perfectly flat, no sky drawn (the
   program draws it), no people, no letters. If it fails, regenerate it.
3. HOW TO SAVE: your image tool also writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image,
   copy the newest PNG of that folder to `assets/janela/paisagem/_bruto/<file name>` with a shell copy command and check
   the copied file is over 100 KB. Never write the image from base64 inside a command.
4. Only write inside `assets/janela/paisagem/_bruto/`. Do not modify, move or delete any other file, and do not overwrite
   an existing file.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.

## MANDATORY: finish the whole list
Do not stop after a few images to report. Generate all 20 images, then report once at the end with the list of files.
```
