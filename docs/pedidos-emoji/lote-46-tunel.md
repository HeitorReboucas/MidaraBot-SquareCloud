# Lote 46: o túnel da janela da viagem (27/11/2026)

Pedido do dono: o túnel (trem que vai muito longe, para ou de Sapporo, no meio da viagem) era a única cena da janela ainda
desenhada por código. Ganha as duas camadas como as outras paisagens (lote 44): `fundo_tunel` (a parede ao fundo) e
`meio_tunel` (a faixa que passa, com as luminárias). Dentro do túnel a hora não muda nada: a arte não é tingida.

| arquivo | camada |
|---|---|
| paisagem/fundo_tunel | a parede de concreto do túnel, parada |
| paisagem/meio_tunel | (não usada: o dono preferiu só a parede do fundo correndo, sem faixa na frente) |

Referências (-i): `assets/janela/paisagem/fundo_tokyo.webp` e `meio_tokyo.webp` (convertidas) e `assets/janela/trem.webp`.

```
You are making two more LANDSCAPE layers for the "travel loading screen" of a Discord roleplay server set in modern-day
Japan (cozy, cute). The attached images are the approved layers of a city scene and the train window they are seen
through: match that style exactly. This time the train is inside a long railway TUNNEL (the undersea tunnel to Hokkaido).
Generate the 2 images below, one file each, with your image generation tool, saved in `assets/janela/paisagem/_bruto/`.

## Style
- Same cartoon look as the attached layers: clean dark-berry outlines (#6E1D47) on the main shapes, soft cel shading,
  rounded friendly shapes, simple and readable.
- A dark tunnel, but cozy, not scary: deep blue-grey and charcoal concrete, lit by warm orange-amber lamps.
- No people, no trains, no text, no letters, no signs with writing, no numbers.

## Images
- fundo_tunel.png: LANDSCAPE 16:9, filling the WHOLE canvas edge to edge (no green here). The far wall of a railway tunnel
  seen from the side through a train window: dark curved concrete wall, a few thick cables and pipes running horizontally,
  soft warm light glowing from the left and right edges. Calm, evenly dark, so moving lamps can pass in front.
- meio_tunel.png: LANDSCAPE 3:2. A single HORIZONTAL BAND, about 45% of the image height, centered vertically, going from the
  LEFT EDGE to the RIGHT EDGE without gaps, like a row in a side-scrolling game: tunnel wall segments (concrete ribs) with
  round orange-amber wall lamps glowing between them, a cable tray along the bottom of the band. EVERYTHING ABOVE AND BELOW
  THE BAND IS PURE FLAT CHROMA GREEN #00FF00 (one solid flat color, no gradient, no shading, nothing drawn on it). The left
  and right ends should look alike (it will repeat).

## Rules
1. ONE image per file. Never a sheet or several variations.
2. After each one, check: same style as the references, green ONLY where asked and perfectly flat, no letters. If it
   fails, regenerate it.
3. HOW TO SAVE: your image tool also writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy
   the newest PNG of that folder to `assets/janela/paisagem/_bruto/<file name>` with a shell copy command and check the
   copied file is over 100 KB. Never write the image from base64 inside a command.
4. Only write those two files. Do not modify, move or delete any other file, and do not overwrite an existing file.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.

## MANDATORY: finish the whole list
Generate both images, then report once at the end with the list of files.
```
