# Lote 56: peças do "montar vendo" no trabalho (29/11/2026)

Pedido do dono: o pedido se monta no balcão como o drinque do bar (bubble tea, cafeteria, confeitaria, ramen, floricultura;
`src/ui/montagem-imagem.ts`). As peças com forma própria são estas; copos, xícaras, tigela, bolo e embrulhos são código.
No ar em 29/11/2026 em `assets/minigames/sprites/` (só aparadas: vieram com alfa). Brutas em `assets/minigames/_bruto/montagem/`.

---

You are helping me build small sprite images for "assemble it as you go" minigames (like a Picrew dress-up) in a Discord
roleplay server set in modern-day Japan (cozy, cute slice of life). Each sprite is ONE PART that my code places on top of a
container drawn by code: flower bunches go on top of a bouquet wrapper, ramen toppings go on the broth of a bowl, cake
toppings go on top of a cake.

Generate 13 images with your built-in image generation tool (image_gen), one per sprite, and save them in
`assets/minigames/_bruto/montagem/` with the exact file names below. Do not write anything outside that folder.

Style (same family as the reference icons passed with this request): cute kawaii sticker art, bold clean dark-berry outline
(#6E1D47), soft pastel colors in the object's NATURAL colors with soft cel shading and one small white shine, thin white
sticker border, simple and chunky, readable at 64 px. Transparent background (real PNG alpha, no checkerboard, no shadow, no
floor, no plate, no bowl, no vase). No face, no text. One single subject per image, centered, filling about 80% of a square
canvas (at least 1024x1024).

## Flower bunches (for a bouquet)
Each one: a bunch of 5 to 7 blooms of the flower packed into a rounded dome, seen from the front, with a few leaves and SHORT
green stems coming out at the bottom center (the stems will be hidden inside the wrapping). NO wrapping paper, NO ribbon, NO
vase. The 7 must be clearly different from each other at small size (shape and color).
1. `flor_rosas.png`: red roses (classic spiral rose heads).
2. `flor_jacintos.png`: purple hyacinths (tall cones of many small star-shaped florets).
3. `flor_crisantemos.png`: white chrysanthemums (round pompom heads of many thin petals, cream-white with a soft green-yellow center).
4. `flor_campanulas.png`: blue-violet bellflowers (bell-shaped hanging flowers on arching stems).
5. `flor_girassois.png`: sunflowers (big yellow petals, brown centers).
6. `flor_cravos.png`: pink carnations (ruffled frilly heads).
7. `flor_margaridas.png`: daisies (white petals, yellow centers, smaller and more numerous blooms).

## Ramen toppings (they sit on the soup, the bowl is seen from the front at a 3/4 angle from above)
8. `ramen_ovo.png`: two halves of a soy-marinated ramen egg (light brown white, soft orange jammy yolk), lying side by side.
9. `ramen_milho.png`: a small mound of sweet corn kernels with a square pat of butter melting on top.
10. `ramen_nori.png`: two sheets of nori seaweed (dark green, slightly textured) standing up, slightly fanned, as they lean on
    the back of a ramen bowl.
11. `ramen_cebolinha.png`: a small mound of finely sliced green onion rings (bright and pale green).

## Cake toppings (they sit on top of a round cake, seen from the front)
12. `bolo_morangos.png`: a row of 5 whole fresh strawberries with green tops, standing in a slight arc, as on top of a cake.
13. `bolo_frutas_vermelhas.png`: a small heap of mixed red fruits: raspberries, blueberries and a couple of red currants, with
    one mint leaf.

After EACH image, copy the newest PNG from `$CODEX_HOME/generated_images/<session>/` to the folder with a shell copy command and
check it is over 100 KB. NEVER write the image from base64 inside a command. If you cannot generate real raster images, stop and
say so (no SVG, no code drawing). If the image tool answers usage_limit_reached, stop and list what is missing.

## MANDATORY: finish the whole list
Generate ALL 13 images in this single run, one after the other. Do NOT end your turn or write a final report until all 13 files
exist in the folder. Stopping early with a progress summary counts as failure.
