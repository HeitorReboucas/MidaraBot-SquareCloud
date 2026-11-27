# Lote 42: as janelas da viagem (27/11/2026)

Pedido do dono: durante a viagem aparece uma tela de "loading" com a vista da janela do passageiro, diferente por meio
de transporte (`src/ui/janela-imagem.ts`). A paisagem (céu, cidade, Fuji, mar, túnel, neve) é desenhada por código e
PASSA por trás; o Codex faz só o INTERIOR de cada transporte, com o vidro pintado de verde chroma `#00FF00`, que o código
troca pela paisagem. São **só imagem** da cena: `assets/janela/<nome>.png`, sem envio ao Discord. Sem a arte, entra a
moldura desenhada por código.

| arquivo | transporte |
|---|---|
| trem | 🚇 Trem (shinkansen) |
| onibus | 🚌 Ônibus |
| taxi | 🚕 Táxi (o taxímetro é escrito pelo código no canto de cima à direita) |
| carro | 🚗 Sedã |
| compacto | 🚙 Carro compacto |
| minivan | 🚐 Minivan |
| luxo | 🏎️ Esportivo de luxo |
| helicoptero | 🚁 Helicóptero |
| jato | 🛩️ Jato particular (a asa é desenhada pelo código) |
| moto | 🏍️ Moto, 🛵 scooter e 🛞 esportiva (a esportiva ganha a viseira escura pelo código) |
| bicicleta | 🚲 Bicicleta (só o primeiro plano: guidão, campainha e cestinha) |

Referências (-i): `assets/cozinha/mesa.png`, `assets/cozinha/panela_lado.png`, `assets/emojis/rp_carro.png`, `assets/emojis/rp_jato.png`.

```
You are making background art for a "travel loading screen" of a Discord roleplay server set in modern-day Japan
(cozy, cute, slice of life). While a character travels, the screen shows the view through the PASSENGER SIDE WINDOW of
the vehicle. A program draws the moving landscape (sky, city, Mount Fuji, sea, snow) BEHIND your image and shows it
through the window glass. So you draw ONLY the INSIDE of each vehicle, and the window glass must be a flat chroma key.
Your job: generate the 11 images below, one file each, with your image generation tool, saved in
`assets/janela/_bruto/` with the exact file names given (create the folder if needed).

## Style (match the attached approved art)
- Same cartoon look as the attached pieces: bold clean dark-berry outline (#6E1D47), soft cel shading (base, shadow,
  highlight), rounded friendly shapes, simple and chunky, cozy. Not realistic, not photo, not 3D render.
- Real interior colors (cream, beige, grey, fabric, leather, metal). Do NOT paint everything pink: pink only as a tiny
  accent (a small ribbon, a sakura charm) where it fits.
- No people, no hands, no faces, no animals, no text, no letters, no numbers, no logos.

## Every image
- LANDSCAPE 16:9 canvas, the interior fills the WHOLE canvas edge to edge (no border, no frame around the picture).
- Camera: sitting in the passenger seat and looking SIDEWAYS straight at the window (not forward through a windshield).
- THE WINDOW GLASS IS PURE FLAT CHROMA GREEN #00FF00: one solid flat color, no landscape, no reflection, no gradient,
  no shine, no glare, no shading on the green. Window frames, curtains and mirrors drawn ON TOP of the glass stay in
  their own colors. Green appears ONLY in the glass, nowhere else in the image.
- The window opening sits in the upper and middle part of the image. The BOTTOM 18% of the canvas is plain interior
  (wall, door panel, sill) with NO important detail, because a progress card is placed there.

## Images
- trem.png: inside a Japanese bullet train (shinkansen): a wide window with big rounded corners and a dark grey rubber
  gasket, a light cream wall, a pleated beige window blind rolled up at the top of the window, a narrow sill under the
  window with a paper coffee cup on it, and on the far right edge part of the seat back in navy blue fabric with a white
  headrest cover.
- onibus.png: inside a Japanese city bus: a long side window split by thin grey metal frames into two panes, the upper
  part of the left pane is a small sliding pane, a yellow handrail bar running along the top of the image, a yellow
  vertical pole on the right edge, and on the pillar next to it a yellow box with a round purple "stop" push button.
  Warm ivory walls, beige lower panel.
- taxi.png: the back seat of a Japanese taxi: the rear door window (vertical front edge, rounded top, the back edge
  slanting down like a sedan), a dark grey door panel with a silver door handle, and on the left edge part of the
  front seat back with a white lace seat cover. Leave the top-right corner as plain dark ceiling (a meter is drawn there
  by the program).
- carro.png: the passenger seat of a family sedan: the front passenger door window (front edge slanting like the
  windshield pillar, on the LEFT), dark grey fabric door panel, armrest with two window switches, and the outside side
  mirror visible in the lower-left corner of the window, in pearl white with its mirror glass showing a plain light
  blue sky (not green).
- compacto.png: the same view in a small cute kei car: a smaller window, rounder shapes, light grey and cream door
  panel, a tiny side mirror in the lower-left corner of the window (mirror glass light blue, not green).
- minivan.png: inside a family minivan, looking at the big side window next to the sliding door: tall window, low sill,
  light grey interior, a grab handle above the window.
- luxo.png: the passenger seat of a luxury sports car: a long LOW window (wide and short), burgundy leather door panel
  with tan stitching, a polished wood trim strip under the window, a small sporty side mirror in the lower-left corner
  (mirror glass light blue, not green).
- helicoptero.png: inside a small helicopter cabin: a big rounded bubble side window that curves at the edges, a thick
  dark frame bar crossing it vertically near the middle, dark grey interior, a headset hanging on a hook in the
  top-left corner, the top edge of a dark instrument panel with a few round dials along the bottom of the window.
- jato.png: the cabin of a private jet: a warm cream curved wall with ONE big oval airplane window in the middle (thick
  cream plastic bezel), the window shade pulled down a little at the top, and the edges of two more oval windows cut
  by the left and right borders of the image. Soft beige leather seat top at the bottom.
- moto.png: looking sideways from inside a motorcycle helmet: the dark padded inside of the helmet frames the view as a
  big rounded opening (the visor), with soft black padding and a thin grey visor rim. Only the visor opening is green.
- bicicleta.png: riding a bicycle, open air, no window: ONLY the foreground, in the lower part: the right handlebar
  with a black grip and a small golden bell coming in from the bottom-left corner, and the edge of a woven wicker front
  basket with a tiny pink ribbon in the bottom-right corner. EVERYTHING ELSE (the whole sky and landscape area, at
  least the top 70% of the canvas) is PURE FLAT CHROMA GREEN #00FF00.

## Rules
1. ONE image per file, ONE vehicle in it. Never a sheet or several variations.
2. After each one, check: same style as the references, sideways passenger view, the glass is ONE flat #00FF00 with no
   landscape or reflection inside, green nowhere else, the bottom 18% plain, no people, no letters. If it fails,
   regenerate it.
3. HOW TO SAVE: your image tool also writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image,
   copy the newest PNG of that folder to `assets/janela/_bruto/<file name>` with a shell copy command and check the
   copied file is over 100 KB. Never write the image from base64 inside a command.
4. Only write inside `assets/janela/_bruto/`. Do not modify, move or delete any other file, and do not overwrite an
   existing file.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.

## MANDATORY: finish the whole list
Do not stop after a few images to report. Generate all 11 images, then report once at the end with the list of files.
```
