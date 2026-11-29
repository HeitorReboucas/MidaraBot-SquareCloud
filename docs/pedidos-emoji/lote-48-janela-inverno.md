# Lote 48: as paisagens da janela no inverno (29/11/2026)

Pedido do dono: "seria legal se tivessem variação no inverno e fora do inverno". As paisagens do lote 44 têm cerejeiras
floridas (primavera/verão); no inverno do Japão (dezembro a fevereiro) a janela usa `<nome>_inverno` com neve nos telhados,
árvores sem folhas e o Fuji branco. Mesma composição da versão de sempre, para o horizonte e a faixa caírem no mesmo lugar.
Sapporo, neve e o túnel não ganham versão (já são de inverno, ou não têm estação).

**Estado (29/11/2026):** o Codex bateu no limite de uso; o dono quis as imagens já, então as 16 saíram por script
(`npm run inverno`) a partir das artes do lote 44. Para trocar pelas do Codex: rodar este pedido, recortar o verde, cortar a
faixa para emendar e gravar por cima dos `_inverno.webp`.

| arquivo | base |
|---|---|
| paisagem/fundo_<cena>_inverno, meio_<cena>_inverno | `_bruto/fundo_<cena>.png`, `_bruto/meio_<cena>.png` |

Cenas: tokyo, yokohama, osaka, kyoto, hanazono, bairro, campo, mar.

Referências (-i): `_bruto/fundo_sapporo.png` e `_bruto/meio_sapporo.png` (o inverno aprovado), `_bruto/meio_tokyo.png`.

```
You are making WINTER versions of landscape layers for the "travel loading screen" of a Discord roleplay server set in
modern-day Japan (cozy, cute). In `assets/janela/paisagem/_bruto/` there are the approved SPRING/SUMMER layers
(`fundo_<scene>.png` = the far background, `meio_<scene>.png` = the moving strip), and `fundo_sapporo.png` /
`meio_sapporo.png` show the approved snowy style (attached). Open each base file before drawing its winter version.

Generate the 16 images below, one file each, with your image generation tool, saved in `assets/janela/paisagem/_bruto/`:
for each scene in tokyo, yokohama, osaka, kyoto, hanazono, bairro, campo, mar:
- `fundo_<scene>_inverno.png`, based on `fundo_<scene>.png`
- `meio_<scene>_inverno.png`, based on `meio_<scene>.png`

## What changes (winter in Japan, daytime)
- KEEP THE SAME COMPOSITION, framing, size and aspect ratio as the base file: the same landmarks and buildings in the same
  places, the horizon at the same height, the strip at the same height and thickness. Same cartoon style: dark-berry
  outlines (#6E1D47), soft cel shading.
- Soft white snow on roofs, ledges, tree branches, hills and the ground; a light cool winter palette (pale blue-grey shadows
  on the snow), but buildings keep their real colors.
- Cherry trees and leafy trees become BARE winter trees with a little snow on the branches (or snowy evergreen pines). No
  pink blossoms anywhere.
- campo: rice paddies become flat snowy fields with the dykes showing; Mount Fuji fully white.
- mar: a colder grey-blue winter sea with white foam, a little snow on the rocks and on the far islands.
- Windows stay light blue glass (the program lights them at night).
- No people, no animals, no vehicles, no text, no letters, no signs with writing, no falling snowflakes (the program draws
  the snowfall).

## Green, exactly like the base files
- fundo: the SKY is PURE FLAT CHROMA GREEN #00FF00, exactly where the base file has it.
- meio: everything above and below the strip is PURE FLAT CHROMA GREEN #00FF00, exactly like the base file. The left and
  right ends should look alike (it will repeat).
- Green is one solid flat color: no gradient, no shading, nothing drawn on it, and nowhere else.

## Rules
1. ONE image per file. Never a sheet or several variations.
2. After each one, check: same composition as its base, green ONLY where asked and perfectly flat, no blossoms, no letters,
   no falling snow. If it fails, regenerate it.
3. HOW TO SAVE: your image tool also writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy
   the newest PNG of that folder to `assets/janela/paisagem/_bruto/<file name>` with a shell copy command and check the
   copied file is over 100 KB. Never write the image from base64 inside a command.
4. Only write the 16 new files. Do not modify, move or delete any other file, and do not overwrite an existing file.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.

## MANDATORY: finish the whole list
Do not stop after a few images to report. Generate all 16 images, then report once at the end with the list of files.
```
