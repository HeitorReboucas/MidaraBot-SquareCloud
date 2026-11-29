# Lote 47: o céu e o que passa perto na janela da viagem (29/11/2026)

Pedido do dono: "faltam assets para os gifs de viagem, tipo para o sol, postes, estrada". Depois do lote 44 (paisagens) e
do 46 (túnel), o que ainda é desenhado por código em `src/ui/janela-imagem.ts` é o céu (`ceu`), a faixa de perto
(`faixaDePerto`: postes, catenária, mureta) e o chão da frente (`chaoDaFrente`: trilho, rua, beira-mar, neve). Arquivos em
`assets/janela/ceu/` e `assets/janela/perto/` (bruto em `_bruto/` de cada um). Fundo em verde chroma, o código tira.
Os fios entre os postes continuam por código (a curva depende da distância entre eles), na cor do contorno.

| arquivo | onde entra |
|---|---|
| ceu/sol | dia, no alto à direita |
| ceu/sol_poente | pôr do sol, metade abaixo do horizonte |
| ceu/lua | noite (as estrelinhas seguem por código) |
| ceu/nuvem_1..3 | dia e pôr do sol (tingidas pela hora) |
| perto/poste_rua | carro, ônibus, táxi, moto, bicicleta: o poste de concreto japonês |
| perto/poste_trem | trem: o mastro da catenária |
| perto/mureta | carro e afins: o guarda-corpo que passa embaixo |
| perto/chao_trilho, chao_rua, chao_estrada, chao_mar, chao_neve | o chão da frente que corre |

Referências (-i): `assets/janela/trem.webp`, `assets/janela/paisagem/fundo_campo.webp`, `meio_bairro.webp` (convertidas).

```
You are making more layers for the "travel loading screen" of a Discord roleplay server set in modern-day Japan (cozy,
cute, slice of life). The screen shows the view through a vehicle's side window, built in layers by a program. The
attached images are APPROVED layers (a train window, a far background and a moving strip): match their style exactly.
Now the program needs the SKY pieces and the things that pass very close to the window. Generate the 14 images below,
one file each, with your image generation tool, saved with the exact file names given (create the folders if needed).

## Style (match the attached art)
- Same cartoon look: clean dark-berry outlines (#6E1D47) on the main shapes, soft cel shading, rounded friendly shapes,
  simple and readable, soft daylight colors (the program tints them for sunset and night).
- Real colors for real things: grey concrete poles, dark grey asphalt, brown sleepers, grey gravel, white snow, beige
  seawall stone. Do NOT paint things pink.
- No face on anything (no eyes, no mouth, no blush on the sun, moon or clouds). No people, no animals, no vehicles, no
  text, no letters, no numbers, no signs with writing, no logos.
- Wherever this request says GREEN, use PURE FLAT CHROMA GREEN #00FF00: one solid flat color, no gradient, no shading, no
  shadow, no glow spilling onto it. Green appears ONLY where it is asked. Nothing green in the objects themselves (no
  grass, no green leaves; use a muted sage/olive for grass, never a bright green).

## A) Sky sprites, in `assets/janela/ceu/_bruto/` (square 1:1, ONE object centered, about 70% of the canvas, GREEN all around)
- sol.png: the daytime sun: a round warm butter-yellow disc with a soft lighter rim and a few short rounded rays.
- sol_poente.png: the setting sun: a big round orange-peach disc, no rays, with two or three thin horizontal haze bands
  crossing its lower half.
- lua.png: a crescent moon, pale cream-yellow, soft craters barely visible.
- nuvem_1.png: a fluffy white cumulus cloud, wide (wider than tall), flat-ish bottom, soft lilac-grey shading underneath.
- nuvem_2.png: a smaller, rounder puffy cloud, same style.
- nuvem_3.png: a long thin stretched cloud, same style.

## B) Things passing close, in `assets/janela/perto/_bruto/`
Posts (PORTRAIT 1:3, the post centered, touching the BOTTOM edge, top of the post near the top, GREEN all around):
- poste_rua.png: a Japanese concrete utility pole seen from the side: grey round concrete pole, one or two crossarms near the
  top with small white insulators, a small grey cylindrical transformer box, a step-bolt or two. No wires (the program
  draws them).
- poste_trem.png: a railway catenary mast seen from the side: a grey steel H-beam or lattice mast, a horizontal
  cantilever arm at the top reaching to one side with small insulators hanging. No wires.

Repeating strips (LANDSCAPE 4:1, the thing fills the image from the LEFT EDGE to the RIGHT EDGE without gaps, and the left
and right ends must match so it tiles seamlessly; seen from the side, flat, like a side-scrolling game):
- mureta.png: a roadside guardrail: a wavy white-grey steel beam on short posts. The band sits in the middle of the image,
  GREEN above it, between the posts and below it.
- chao_trilho.png: railway ground seen from the side: a thin strip of sage grass on top, then the near steel rail, brown
  wooden sleepers and grey gravel down to the bottom edge. Fills the whole image except GREEN at the very top above the
  grass.
- chao_rua.png: a city street edge seen from the side: a low sage grass verge on top, then a light grey concrete curb and
  sidewalk with tile joints down to the bottom edge. GREEN only above the grass.
- chao_estrada.png: a road shoulder seen from the side: dusty sage verge on top, a white painted edge line, dark grey asphalt
  down to the bottom edge. GREEN only above the verge.
- chao_mar.png: a seaside wall seen from the inland side: a beige stone seawall with a flat cap on top, joints and small
  drain holes, down to the bottom edge. GREEN only above the wall (the sea is behind it, the program draws it).
- chao_neve.png: a snowy bank seen from the side: soft rolling white snow on top with blue-lilac shading, a few small snowy
  tufts, down to the bottom edge. GREEN only above the snow.

## Rules
1. ONE image per file. Never a sheet or several variations.
2. After each one, check: same style as the references, green ONLY where asked and perfectly flat, no faces, no letters,
   strips really reach both side edges. If it fails, regenerate it.
3. HOW TO SAVE: your image tool also writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy
   the newest PNG of that folder to the `_bruto/<file name>` given above with a shell copy command and check the copied
   file is over 100 KB. Never write the image from base64 inside a command.
4. Only write inside `assets/janela/ceu/_bruto/` and `assets/janela/perto/_bruto/`. Do not modify, move or delete any other
   file, and do not overwrite an existing file.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.

## MANDATORY: finish the whole list
Do not stop after a few images to report. Generate all 14 images, then report once at the end with the list of files.
```
