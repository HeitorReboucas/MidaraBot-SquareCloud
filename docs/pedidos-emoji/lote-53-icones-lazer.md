# Lote 53: ícones das telas do lazer-emprego (29/11/2026)

Pedido do dono ("faltaram obviamente ícones desenhados") depois do lote 52 (cenários). São os emojis das cenas e botões dos
jogos novos (`src/sistemas/minigames/jogos-entretenimento.ts` e os opcionais em `jogos-lazer.ts`) que não tinham arte, ou
tinham a arte de OUTRA coisa:

- Ligados ao Unicode em `EMOJIS` (não tinham arte nenhuma): 🛁 banheira, 👘 yukata, 🚡 teleferico, 🎱 bola_de_boliche,
  🛤️ pista_de_boliche, 🥃 copo_de_uisque, 🔊 alto_falante, 💺 poltrona_de_cinema, ✋ barrar e os passos da batida: 🙌 maos_pro_alto,
  👏 palmas, 💃 giro_de_danca, 🦶 pisao, 🕺 pose, ✌️ paz.
- Pelo NOME, só nas cenas (`ARTE_DA_CENA` / `rp:`), porque o Unicode já tem arte de outro sentido: 🔭 binoculo (era a lupa de
  joalheiro), 🪙 ficha_de_fliperama (era o MiCoin), 🧊 gelo (era o isotônico), ⚡ fura_fila (era o energético), 🎧 fones_de_dj
  (era o fone esportivo) e 🐟 racao_de_peixe (era o unajū), no botão "Dar a ração".
- Mirante, zoológico e clube passaram a usar o emoji do lugar, que já tem arte (🌌, 🦒, 🎶).

Brutas em `assets/emojis/_bruto/lote53/`. No ar em 29/11/2026: o Codex nomeou três como `rp_giro`, `rp_som` e `rp_racao`,
que já existiam com outro sentido; entraram como `giro_de_danca`, `alto_falante` e `racao_de_peixe` (só aparados, sem o recorte).

---

You are helping me build custom icon images for a Discord roleplay server set in modern-day Japan, slice of life: school,
friendships, romance, work and city life (cafés, train stations, hot springs, karaoke, a night club, a cinema). Cozy and cute,
never fantasy, medieval or combat.

## Your job
Generate the 21 icons listed in "ICONS TO GENERATE" below, one image file per icon, using your built-in image generation tool
(image_gen). Save them in the project folder `assets/emojis/_bruto/lote53/` with the exact file name given for each icon.

## Step 1 - learn the style from what already exists
Before generating anything, open and look at the reference images passed with this request (existing icons of the same
screens: karaoke, bowling, night life, ice skating). Every new icon must look like it belongs to the same family (same
outline, same simplicity, same palette, same lighting). Do not redraw or overwrite any existing file.

## Style rules (apply to every icon)
- Cute kawaii sticker icon, a single subject centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), flat pastel colors with soft cel shading (base, shadow, highlight) and one small
  white shine, puffy rounded shapes, and a thin white sticker border outside the outline.
- Colors: the subject's own natural colors, always slightly pastel. For symbols and interface icons with no natural color, pick
  from the varied pastels: mint #98E5C1, baby blue #A9CFF0, lilac #C39BEA, peach #FFC8A8, butter yellow #FDF1A1, sage
  #B7CFA6, cream #FFF8EC. Do NOT default to pink.
- Keep it simple and chunky: no tiny details, no thin lines. Never use pure white as a large fill (use cream #FFF3F8).
- Must stay readable when shrunk to 32 pixels.
- Transparent background (PNG with real alpha): no color, gradient, shadow, glow, floor, frame or checkerboard behind it.
- No text, no letters, no numbers, no watermark.
- Objects have NO face: no eyes, no mouth, no blush. People are smooth faceless SILHOUETTES (one flat color, no facial
  features). Hands are just hands.
- No hearts unless the heart is the subject (none here). Motifs optional: at most one tiny sparkle.

## Rules for the work
1. ONE image per icon, with ONE single icon in it. Never a sheet, a grid or several variations.
2. Generate them one at a time. After each one, look at it and check: same style as the references, nothing cropped, readable
   when small, and clearly different from the icons next to it. If it fails, regenerate it.
3. Output: square, at least 1024x1024, PNG with transparency.
   HOW TO SAVE: your image tool ALSO writes the PNG under `$CODEX_HOME/generated_images/<session>/`. After EACH image, copy the
   newest PNG of that folder to `assets/emojis/_bruto/lote53/<file name>` with a shell copy command and check the copied file
   is over 100 KB. NEVER write the image from base64 inside a command. If the image tool answers usage_limit_reached, stop and
   list what is missing.
4. Only write inside `assets/emojis/_bruto/lote53/`. Do not modify, move or delete any other file in the project.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace the images with
   SVG, emoji characters or code-drawn shapes.
6. When done, list the files you created and anything you were not happy with.

## ICONS TO GENERATE (file name: the single subject to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art.

Hot spring inn and observation deck:
- `rp_banheira.png`: a round wooden Japanese bath tub (hinoki ofuro) full of light-blue water with two soft curls of steam
  and a small wooden bucket beside it. Warm light wood.
- `rp_yukata.png`: a folded cotton yukata seen from the front, mint with a simple white wave pattern, a sage obi belt across.
- `rp_teleferico.png`: a single red ropeway gondola cabin hanging from its cable arm, with two windows; the cable is a short
  thick diagonal line.
- `rp_binoculo.png`: a pair of chunky binoculars, baby blue body with dark lenses and a small strap.

Bowling and arcade:
- `rp_bola_de_boliche.png`: a glossy bowling ball (lilac) with three finger holes, seen at a slight angle. NOT a billiard
  8-ball, no number.
- `rp_pista_de_boliche.png`: a short wooden bowling lane in perspective with gutters on both sides and three pins at the end.
- `rp_ficha_de_fliperama.png`: a single arcade token coin, butter yellow, with a star stamped in the middle (no letters), thick
  rim. Must not look like a crypto coin.

Bar and club:
- `rp_copo_de_uisque.png`: a short heavy rocks glass with amber whisky and one big round clear ice ball.
- `rp_gelo.png`: two or three clear pale-blue ice cubes with soft shine, slightly stacked.
- `rp_barrar.png`: a raised open palm in a "stop" gesture (just the hand, cream skin) with a small peach motion arc. No face.
- `rp_fones_de_dj.png`: big over-ear DJ headphones (lilac with mint cushions) with a curly cable. Clearly DJ headphones, not
  earbuds.
- `rp_maos_pro_alto.png`: two hands raised up in the air side by side (palms forward), with two tiny motion lines.
- `rp_palmas.png`: two hands clapping, with three small burst lines between them.
- `rp_giro.png`: a faceless lilac silhouette of a person spinning on one foot, a swirl line around the legs.
- `rp_pisao.png`: a chunky sneaker stomping down on the floor, with a small impact burst under the sole.
- `rp_pose.png`: a faceless mint silhouette of a person in a disco pose, one arm pointing up diagonally.
- `rp_paz.png`: a hand making the peace / V sign, cream skin, with a tiny sparkle.

Cinema, aquarium and theme park:
- `rp_som.png`: a chunky speaker cone (baby blue) with three sound wave arcs coming out of it.
- `rp_poltrona_de_cinema.png`: one plush cinema seat, soft red velvet, with cup holder armrests, seen from the front at a slight
  angle.
- `rp_racao.png`: a small metal feeding bucket full of little silver fish, for feeding penguins and dolphins.
- `rp_fura_fila.png`: a theme park fast-pass ticket (butter yellow, torn edge) with a lightning bolt printed on it. No text.

## MANDATORY: finish the whole list
Generate ALL 21 icons in this single run. Do NOT end your turn or write a final report until all 21 files exist in the folder.
Stopping early with a progress summary counts as failure. The only valid reason to stop is the image tool answering
usage_limit_reached.
