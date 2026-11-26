# Lote 22: mapa ilustrado do MidaraMap (celular)

Onde entra: o fundo do app 🗺️ MidaraMap (/celular), dentro da tela de celular em pé (1:2). O código
desenha por cima os pinos e os nomes das cidades; a arte não pode ter texto nem pino.

Depois que o Codex terminar: recortar para `assets/celular/mapa.png` (sem fundo transparente: é o mapa
inteiro, com o mar), olhar onde ficou cada marco e acertar as posições em `PINOS` (src/ui/apps-imagem.ts).

```
Create ONE illustration image and save it as a PNG file at:
assets/celular/_bruto/mapa_japao.png
(create the folders if they do not exist). Do not write any other file.

Use the image generation tool. Do NOT draw it with code, SVG or HTML.

WHAT IT IS
A cute illustrated MAP OF JAPAN for a phone app screen in a cozy slice-of-life roleplay server set in modern-day Japan.
It is the background of the in-game map app. The bot will draw the city pins and city names on top of it later,
so the art itself must have NO text, NO letters, NO numbers, NO pins, NO markers, NO labels.

FORMAT
- Portrait, tall: 1024 x 1536 (2:3). The whole canvas is the map (sea included); no frame, no border, no margin,
  no phone, no paper edge, no shadow around it.
- Japan placed on a diagonal so it fills the tall canvas: Hokkaido in the upper right, Honshu curving from the
  middle right down to the lower left, Shikoku and Kyushu in the lower left. Keep the real, recognizable shapes,
  simplified and rounded (no tiny islands, no jagged coast). Leave a little sea around the land on every side.

STYLE (match the attached references: the pink kawaii banners and the sticker icon)
- Kawaii sticker illustration: bold clean dark-berry outline (#6E1D47) on the coastlines and landmarks, flat
  pastel colors with soft cel shading, puffy rounded shapes.
- Sea: soft pastel blue (around #CFE8F5) with a few gentle white wave curls and tiny sparkles. Calm and clean.
- Land: natural pastel colors, NOT pink: soft green fields, cream beaches, a few rounded pale-green hills and a
  small snowy Mount Fuji west of Tokyo. Pink is only for a few sakura trees and petals.
- Cozy, delicate, readable when small. Big calm areas of land near each landmark (the bot puts a pin there).

SIX SMALL LANDMARK STICKERS (one per city, small, sitting on the land at the real place of the city;
they must be easy to tell apart and not cover each other):
- Sapporo (Hokkaido, west-central): a small white clock tower with snow on the roof and a tiny snowman.
- Tokyo (Kanto, on Tokyo Bay): Tokyo Tower in red-orange and white.
- Yokohama (just south-west of Tokyo, on the bay): a small Ferris wheel by the water.
- Hanazono (a fictional town just north-west of Tokyo, inland): a small field of colorful flowers.
- Kyoto (Kansai, inland): a red-orange torii gate with a tiny pagoda.
- Osaka (Kansai, south-west of Kyoto, on the bay): a small white-and-green Japanese castle.

EXTRAS (optional, tiny, at most 4 in total): a little ferry boat on the sea, a couple of fluffy clouds, a few
sakura petals, a small compass rose WITHOUT letters.

NEVER: text, letters, kanji, numbers, map labels, pins, dotted routes, legend, border, frame, watermark,
checkerboard, a phone around it, dark or saturated colors, realistic satellite look.

MANDATORY: finish the whole list. Generate the image, save it at the exact path above, and answer with the path
and one sentence saying where each of the six landmarks ended up (top/middle/bottom, left/right).
```
