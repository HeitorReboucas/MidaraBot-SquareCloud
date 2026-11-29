# Lote 57: protótipo do mapa de canal, o 🌸 Parque das Cerejeiras (29/11/2026)

Pedido do dono: um `/mapa` de cada canal de RP, em grade, com **chão próprio em cada canal**, uma arte só para o dia e a noite (a
hora tinge por código, como a janela da viagem) e obstáculos que podem ser destrutíveis, "parecendo natural". Os personagens
entram como token com a aparência da ficha. Antes de fazer todos, um protótipo só, para o dono ver.

- O chão (fixo, sem objetos soltos) sai em `assets/mapas/_bruto/parque-das-cerejeiras/chao.png` e vira
  `assets/mapas/parque-das-cerejeiras/chao.webp` (1600 × 960 = 20 × 12 casas de 80 px).
- Os objetos (compartilhados por todos os mapas) saem em `assets/mapas/_bruto/objetos/` e viram `assets/mapas/objetos/<nome>.png`.
  Os destrutíveis têm a versão quebrada.

---

```
You are generating game map art for a Discord roleplay server set in modern-day Japan (slice of life, cozy, cute).
Generate 12 images and save each as PNG with the exact file name and folder given below.
Do not write or change anything outside `assets/mapas/_bruto/`.

## Style (all 12 images)
- Cozy top-down RPG map art, like a soft anime farming / life-sim game: seen from above with a slight 3/4 tilt
  (you see the tops of things and a little of their front side). Clean lines, soft cel shading, gentle light coming from the
  upper left, soft shadows falling to the lower right.
- The first reference image is a top-down city map from this same project: match its painterly, clean look.
  The second reference shows the general color and line style of the project.
- Soft varied pastels chosen by the place (sage, mint, baby blue, butter yellow, cream, light wood); cherry blossom pink
  only where there are cherry trees and petals, never the whole image.
- It is always a BRIGHT DAYTIME scene with neutral light: the game tints it to sunset and night by code. No dark corners,
  no lights turned on, no night sky.
- NO people, no animals, no text, no letters, no numbers, no logos, no watermark, NO grid lines.

## Image 1: the park ground (save in `assets/mapas/_bruto/parque-das-cerejeiras/`)
1. `chao.png`: landscape 5:3, 1600 x 960 (or larger, same ratio). The whole image is the map of a small neighborhood park in a
   flowery seaside town, "Cherry Blossom Park". The map will be split by code into a 20 x 12 grid of squares, so keep shapes
   roughly aligned to that rhythm (big areas, clear edges). Layout:
   - Top edge and right edge: a row of big cherry trees (round pink canopies) seen from above, forming a border. Their canopies
     fill only the outer row of the map.
   - Upper left quarter: a small pond with lily pads and a few stones on its rim, with a small arched red-wooden bridge crossing
     its narrow part from left to right.
   - A light stone-paved path that enters at the bottom-left corner, curves through the middle of the map and leaves at the
     right side, with fallen cherry petals scattered on it like a carpet.
   - Lower right quarter: an old playground: a two-seat swing set with a wooden frame and a sandbox.
   - Everywhere else: soft grass with a few flower patches and clover. Leave plenty of EMPTY grass and path space, because
     benches, lamps, bins, a vending machine and characters are placed on top later by code.
   - Do NOT draw benches, lamp posts, stone lanterns, trash bins, vending machines or bushes on this image.

## Images 2-12: map objects (save in `assets/mapas/_bruto/objetos/`)
Same top-down 3/4 view, same light and same scale: each object stands on ONE square of the grid (its base fits in a square),
tall objects (the lamp post, the vending machine) may rise above it. TRANSPARENT background, the object alone, centered,
with its own soft contact shadow under it. Square image, around 1024 x 1024.
The "broken" versions must keep the same base position and size as the intact one, so they can be swapped in place.
2. `obj_banco.png`: a wooden park bench with dark sage-green iron legs and armrests, seen from above at 3/4.
3. `obj_banco_quebrado.png`: the same bench smashed: the seat planks split in the middle and sagging, one plank fallen on the
   ground, splinters around.
4. `obj_poste.png`: an old-fashioned park street lamp, dark green cast iron, a single round glass lantern on top (light OFF,
   glass pale cream). Tall and thin.
5. `obj_lanterna_pedra.png`: a Japanese stone lantern (tōrō), light grey stone, a little moss at the base.
6. `obj_lanterna_pedra_quebrada.png`: the same stone lantern toppled: the top pieces fallen on the ground beside the base,
   cracked, small rubble.
7. `obj_lixeira.png`: a round Japanese public trash bin, light wood slats with a mint metal lid.
8. `obj_lixeira_amassada.png`: the same bin knocked over and dented, lid off, a little paper litter spilled.
9. `obj_maquina_bebidas.png`: a Japanese drink vending machine, mint and white body, rows of small bottles and cans behind the
   glass (no text on them), seen from above at 3/4 so the top and the front are visible.
10. `obj_maquina_bebidas_quebrada.png`: the same vending machine broken: glass cracked like a spider web, body dented, a few
    cans rolled on the ground, the panel dark.
11. `obj_arbusto.png`: a round trimmed azalea bush, fresh green with a few small white and lilac flowers.
12. `obj_arbusto_cortado.png`: the same bush slashed down to a low ragged stump, cut leaves and twigs scattered around it.

## MANDATORY: finish the whole list
Generate ALL 12 images, one after the other, before you answer. Do not stop after the first ones, do not ask for confirmation,
do not return a partial report. At the end, list the 12 file names you saved.
```

## Depois que o Codex terminar

- `chao.png` → `assets/mapas/parque-das-cerejeiras/chao.webp` (1600 × 960) e marcar as casas fixas (árvores, lago, ponte,
  balanço) na planta do parque em `src/data/mapas.ts`.
- Objetos: aparar (trim, já vêm com alfa) e salvar em `assets/mapas/objetos/`.
- Prévia (dia, pôr do sol, noite e com objetos quebrados) no canal de teste da staff.

---

## Lote 57b: os objetos PINTADOS na cena (29/11/2026)

O dono achou as figurinhas coladas "ctrl c ctrl v" (a mesma arte repetida, a mesma perspectiva, luz e traço diferentes do
chão). Teste: o Codex edita o próprio chão e pinta os objetos dentro da cena (`chao_completo.png`); depois edita ESSA imagem
quebrando o que é destrutível (`chao_quebrado.png`). O código recorta da versão quebrada só a área do objeto quebrado.

```
You are editing game map art for a Discord roleplay server set in modern-day Japan (slice of life, cozy, cute).
The attached image is the top-down map of a small park ("Cherry Blossom Park"), 1600 x 960. You will make 2 images by EDITING it.
Save both as PNG in `assets/mapas/_bruto/parque-das-cerejeiras/`. Do not write or change anything outside that folder.

## Rules for both images
- Keep the attached image EXACTLY as it is: same size (1600 x 960), same framing, same trees, pond, bridge, path, swing set,
  sandbox, grass, flowers and colors. Only ADD the objects below. Nothing moves, nothing is redrawn, nothing is cropped or zoomed.
- The objects must look PAINTED INTO the scene, in the same brush, line weight, detail level and lighting as the rest of the
  image (light from the upper left, soft shadows to the lower right, grass and petals touching their bases). Each object is
  unique: different angles and small differences (a bench facing the pond, another along the path seen from the side,
  one lamp a little tilted, one bush bigger), never the same copy pasted twice.
- Bright daytime, lights OFF. No people, no animals, no text, no grid.
- Object size: one bench is about as long as the bridge is wide; lamp posts about as tall as a bench is long.

## Image 1: `chao_completo.png` — the park with its objects
Add, at these places (pixels in the 1600 x 960 image, x from the left, y from the top):
- 2 wooden park benches with dark green iron legs: one beside the pond facing it, near (520, 300); one beside the path,
  seen from the side, near (1040, 330).
- 3 old-fashioned dark green lamp posts with a round glass lantern: near (520, 440) beside the path, near (1320, 280),
  and near (280, 840) beside the path at the bottom left.
- 2 Japanese stone lanterns (tōrō) on the pond side: near (440, 220) and near (440, 470).
- 1 mint-and-white drink vending machine near (760, 790), facing down, with small bottles behind the glass (no text).
- 2 round Japanese public trash bins (light wood, mint lid): near (860, 610) next to a bench spot, and near (1400, 540).
- 3 round azalea bushes with small lilac and white flowers: near (640, 230), near (1200, 240) and near (120, 620),
  each a different size.
- 1 more wooden bench near (760, 610), along the path.

## Image 2: `chao_quebrado.png` — the same park after a fight
Edit IMAGE 1 (not the original): keep EVERYTHING identical pixel for pixel, except that these objects are now broken in place:
- every bench: seat planks split and sagging, a plank fallen on the grass, splinters;
- the 2 stone lanterns: toppled, top pieces on the ground beside the base, cracked, a little rubble;
- the 2 trash bins: knocked over and dented, lid off, some paper litter;
- the vending machine: glass cracked like a spider web, body dented, a few cans on the ground, panel dark;
- the 3 bushes: slashed down to ragged stumps with cut leaves around.
The 3 lamp posts stay intact. Trees, pond, bridge, path, swing set, sandbox, grass and flowers stay exactly the same.

## MANDATORY: finish the whole list
Generate BOTH images, Image 2 by editing Image 1, before you answer. Do not stop after the first, do not ask for
confirmation. At the end, list the 2 file names you saved.
```

## Resultado (29/11/2026)

- As figurinhas soltas (primeira parte) o dono recusou: "nítido o ctrl c ctrl v". Foram apagadas; o modo continua no código
  só como reserva (bloco desenhado) para mapa sem arte.
- O 57b deu certo: `chao_completo.png` → `assets/mapas/parque-das-cerejeiras/chao.webp` e `chao_quebrado.png` →
  `chao_quebrado.webp`. Fora dos objetos as duas são idênticas pixel a pixel (diferença média 2,9), então o bot traz da
  quebrada só os pixels do objeto que quebrou (cada pixel que muda é do objeto mais perto). Planta e lâmpadas (`luzes`)
  marcadas olhando a arte com a grade por cima.

---

## Lote 57c: a máquina sai do meio do gramado (29/11/2026)

O dono: "a máquina de vendas sem sentido no meio, mas deixar ali vazio também não é solução". No lugar dela, uma mesa de
piquenique (o gancho do canal: "Piquenique do clube depois da aula"); a máquina vai para a entrada, ao lado da trilha.

```
You are editing game map art for a Discord roleplay server set in modern-day Japan (slice of life, cozy, cute).
The attached image is the top-down map of a small park, 1600 x 960, with its objects already painted in.
You will make 2 images by EDITING it. Save both as PNG in `assets/mapas/_bruto/parque-das-cerejeiras/`.
Do not write or change anything outside that folder.

## Rules for both images
- Keep the attached image EXACTLY as it is: same size (1600 x 960), same framing, same trees, pond, bridge, path, swing set,
  sandbox, benches, lamp posts, stone lanterns, bushes, trash bins, grass and colors. Only make the changes below.
  Nothing else moves, nothing is redrawn, nothing is cropped or zoomed.
- New things must look PAINTED INTO the scene: same brush, line weight, detail and lighting (light from the upper left, soft
  shadows to the lower right, grass and petals touching their bases). Bright daytime, lights off. No people, no animals,
  no text, no grid.

## Image 1: `chao_v2.png`
1. REMOVE the mint drink vending machine that stands alone on the grass (around x 755, y 740) and paint plain grass with a
   few small flowers and petals where it was, matching the lawn around it.
2. In that same open lawn, centered near (760, 760), paint a wooden picnic table with its two attached benches (light wood),
   seen from above at the same 3/4 angle as the other objects, with a small woven picnic basket and a folded checkered
   cloth on the table. About as wide as two park benches side by side.
3. MOVE the vending machine to the park entrance at the bottom left: paint the same mint-and-white drink vending machine
   standing on the grass right beside the stone path, near (420, 860), its front facing the path (toward the left/up),
   about the same size it had before. Keep the lamp post at (300, 800) as it is.

## Image 2: `chao_v2_quebrado.png`
Edit IMAGE 1 (not the original): keep EVERYTHING identical pixel for pixel, except that these objects are broken in place:
- every bench (also the picnic table and its benches): planks split and sagging, a plank fallen on the grass, splinters;
- the 2 stone lanterns: toppled, top pieces on the ground beside the base, cracked, a little rubble;
- the 2 trash bins: knocked over and dented, lid off, some paper litter;
- the vending machine: glass cracked like a spider web, body dented, a few cans on the ground, panel dark;
- the 3 bushes: slashed down to ragged stumps with cut leaves around.
The 3 lamp posts stay intact. Trees, pond, bridge, path, swing set, sandbox, grass and flowers stay exactly the same.

## MANDATORY: finish the whole list
Generate BOTH images, Image 2 by editing Image 1, before you answer. Do not stop after the first, do not ask for
confirmation. At the end, list the 2 file names you saved.
```
