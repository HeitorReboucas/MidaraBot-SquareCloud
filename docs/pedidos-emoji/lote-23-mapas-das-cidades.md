# Lote 23: mapas das cidades (MidaraMap, vista de satélite)

Onde entra: ao escolher uma cidade ou escola no 🗺️ MidaraMap (/celular), a tela mostra o mapa daquele lugar
visto de cima, "tipo Google satélite" (pedido do dono, 26/11/2026), num celular DEITADO; o código desenha por
cima os pinos numerados de cada lugar (`PINOS_DA_CIDADE` em src/ui/mapa-cidade.ts) e a legenda ao lado.

Depois que o Codex terminar: converter para `assets/celular/cidades/<chave>.webp` e acertar a posição dos pinos.

```
Create EIGHT images and save each one as a PNG file in the folder:
assets/celular/_bruto/cidades/
(create the folder if it does not exist). File names are given below. Do not write any other file.

Use the image generation tool for every image. Do NOT draw them with code, SVG or HTML.

WHAT THEY ARE
Top-down AERIAL / SATELLITE VIEWS of places in a cozy slice-of-life roleplay server set in modern-day Japan,
like the satellite layer of a map app seen from straight above. The bot draws numbered pins on top later, so the
art must have NO text, NO letters, NO kanji, NO numbers, NO pins, NO markers, NO labels, NO map UI.

FORMAT (every image)
- Landscape: 1536 x 1024 (3:2). The whole canvas is the aerial view; no frame, no border, no margin, no phone,
  no compass, no legend, no shadow around it.
- Straight top-down (orthographic, 90 degrees), NOT isometric, NOT tilted.

STYLE (same for all eight, so they look like one app)
- A soft, slightly painterly satellite photo: real-looking roofs, streets, trees, water and shadows, but cleaned
  up and gentle, with a warm pastel grade (a little pink in the light, soft greens, clear turquoise water).
  Daytime, sunny, no clouds over the city. Readable when small: clear big blocks, clear roads, clear water.
- Leave calm, distinct spots for each place listed below, spread over the WHOLE canvas (not all in the center),
  each one recognizable from above. The bot puts one pin on each.

THE EIGHT IMAGES

1) tokyo.png: central Tokyo. Dense city blocks and skyscrapers; a big scramble crossing with zebra stripes in the
   middle-left (Shibuya) with a large train station next to it; railway lines crossing the city; a big shopping
   mall with a glass roof; leafy Harajuku streets near a forest park; an electronics district with colorful
   roofs (Akihabara); a red-and-white Tokyo Tower; the neon nightlife district (Shinjuku) in the upper part; Tokyo
   Bay in the lower right with the runways of Haneda airport and a hangar on reclaimed land.

2) kyoto.png: Kyoto. The Kamo river running top to bottom with a bike path along it; a low old town of wooden
   machiya roofs and narrow lanes (Gion); a long tunnel of red torii gates climbing a wooded hill (Fushimi Inari)
   in the lower right; a green bamboo forest in the left; a pink sakura garden with a pond; a tea field and tea
   house; a long covered market street; a bus terminal with parked buses in front of a big station.

3) osaka.png: Osaka. A canal crossing the city with bright riverside buildings and a bridge (Dotonbori); a wide
   tree-lined avenue (Midosuji); a big station complex (Umeda); a white-and-green castle in a moat park in the
   upper right; an amusement park with a Ferris wheel and roller coaster; a retro district with a tall tower
   (Shinsekai); a bowling alley and game center roofs; a taxi stand; a small police station.

4) yokohama.png: Yokohama. A large bay with a long white suspension bridge across the water on the right; the
   modern waterfront (Minato Mirai) with a big Ferris wheel and tall towers; an elegant grand hotel with a garden;
   an aquarium with curved roofs by the sea; a shopping street (Motomachi); a car dealership/garage with cars in
   rows; a hospital with a helipad; a bank tower; harbor piers with boats.

5) sapporo.png: Sapporo in winter. Snow on roofs and parks; a strict grid of streets; the long Odori park strip
   crossing the city with snow sculptures; an outdoor ice rink; a big station; a zoo with enclosures and trees;
   the forested Mount Moiwa in the lower left with a lookout; a hot-spring resort (onsen) in a snowy valley with
   steaming pools; part of a big blue lake (Shikotsu) in a corner.

6) hanazono.png: Hanazono, a small fictional coastal town near Tokyo. Calm residential streets with small houses
   and gardens; a few low apartment blocks; a big park full of pink cherry trees with paths; a small train station
   with one line; a convenience store and a laundromat on a corner; a pharmacy; a town hall with a plaza; a sandy
   beach with turquoise sea along one side (bottom or right).

7) colegio.png: Hanazono Technical School campus (a Japanese school seen from above). The main school building
   (U or L shape) with a rooftop terrace; the front gate with a path and cherry trees; a courtyard with flower beds;
   an indoor gym with a big roof; a sports field with a running track and a soccer pitch; an outdoor swimming pool;
   a smaller annex building; bike parking.

8) universidade.png: Seiran University campus in Tokyo. A central lawn with paths and big trees; a grand main
   building with a clock tower; a round-roofed auditorium; a large library; research lab buildings; a cafeteria
   with outdoor tables; a sports arena; a student dormitory block; a small cafe.

NEVER: text, letters, kanji, numbers, signs you can read, map labels, pins, icons, UI, dotted routes, legend,
border, frame, watermark, compass, checkerboard, tilt or isometric angle, night, clouds covering the ground.

MANDATORY: finish the whole list. Generate all eight images, save each one at the exact path, and answer with the
eight paths and, for each image, one short line saying where the main places ended up (top/middle/bottom,
left/center/right).
```
