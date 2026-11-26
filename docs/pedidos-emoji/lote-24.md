# Pedido de emojis: lote 24 (os que faltavam, 26/11/2026)

Skill pedir-emoji. O bloco abaixo vai para o Codex. Pedido do dono ("pode mandar o lote 21 inteiro": numerado 24
porque outra sessão já usou 21 a 23). Os 46 emojis do código sem arte nenhuma, mais 5 que usavam arte emprestada
estranha (🚪 porta e 🛏️ cama usavam estudo/moradia; 🛎️ campainha; 🚲 bicicleta e 🍶 sake, itens). Inclui o celular
popular do lote 21 (que nunca foi gerado). Fica de fora: bolinhas de status, setas, 📌/🎧/🔊 (nome de canal), 🏓,
cargos de cor e as peças dos minigames.

Referências (-i): rp_grupo, rp_match, rp_entrada, rp_grafico.

```
You are helping me build a set of custom emoji icons for a Discord roleplay server set in modern-day Japan,
slice of life: school, friendships, romance, work and city life (cafés, train stations, shrines, beaches,
karaoke). Cozy and cute — never fantasy, medieval or combat. The visual identity is PINK, in the old "Amino"
aesthetic, but the icons themselves use the natural colors of each subject.

## Your job
Generate the 51 icon images listed in "ICONS TO GENERATE" below (51 in total), one image file per icon, using
your image generation tool. Save them in the project folder `assets/emojis/_bruto/` with the exact file name given.

## Step 1 - learn the style
Before generating anything, look at the reference images attached to this request: approved icons from this
server (match their style exactly: outline, shading, shine, sticker border). Every new icon must look like it
belongs to that family. Do NOT copy the default phone emoji (Twemoji, Apple, Google): replacing those generic
emojis is the whole point.

## Style rules (apply to every icon)
- Cute kawaii sticker icon, a single object centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), flat pastel colors with soft cel shading (base, shadow, highlight)
  and one small white shine, puffy rounded shapes, and a thin white sticker border outside the outline.
- Colors: THIS BATCH IS NOT PINK-THEMED. Use the colors that make sense for each subject (a medal is gold, a
  bed has a wooden frame, a cabbage is green, a door is brown wood...), slightly pastel and soft. Pink only where
  the description asks for it or as a tiny accent.
- Keep it simple and chunky: no tiny details, no thin lines. Never use pure white as a large fill (use cream
  #FFF3F8), so it stays visible on a white background.
- Must stay readable when shrunk to 32 pixels (and ideally 20).
- Transparent background (PNG with alpha). Nothing behind the icon: no color, no gradient, no shadow, no glow,
  no floor, no frame, no checkerboard pattern. Holes in an object (chain links, rings) must be transparent.
- No text, no letters, no numbers, no watermark. (Simple geometric signs like the male/female symbols are fine.)
- Motifs are OPTIONAL: at most one tiny sparkle, and only if it does not hide the object.
- Hearts ONLY in the two icons that are about a heart (curtida, descurtida). NEVER turn a part of an object
  into a heart (no heart knob, heart pillow, heart medal, heart badge).
- Faces (descansar, cansaco, exaustao, raspando) are one family: the same round soft-peach kawaii face, blushing
  cheeks, only the expression changes.
- Gender badges (genero, masculino, feminino, intersexo, agenero) are one family: the same round enamel pin badge,
  only the color and the sign change.

## Rules for the work
1. ONE image per icon, with ONE single icon in it. Never a sheet, a grid or several variations.
2. Generate them one at a time. After each one, look at it and check: same style as the references, fully
   transparent background, nothing cropped, readable when small, and clearly different from the other icons.
   If it fails, regenerate it (do not keep a bad one).
3. Output size: square, at least 1024x1024, PNG with transparency.
4. Only write inside `assets/emojis/_bruto/` (and the review sheet below). Do not modify, move or delete any
   other file in the project, and do not overwrite an icon that already exists.
5. If you cannot produce real raster images with an image generation tool, STOP and tell me. Do not replace
   the images with SVG, emoji characters or code-drawn shapes.
6. When all icons are done, create `assets/emojis/_revisao_lote-24.png` showing every new icon on a dark strip
   (#313338) and on a white strip. Then list the files you created and any icon you were not happy with.

## ICONS TO GENERATE (file name: where it is used and the single object to draw)

Quality bar: an icon is NOT done if it could be a default phone emoji or stock clip art. Each one needs a
distinct silhouette, at least three shades per color (base, shadow, highlight), and the kawaii sticker look.
Design ORIGINAL icons: do not redraw the phone emoji in pastel colors.

### Character sheet: sex and gender
- rp_genero.png: the "sex and gender" chapter of the character sheet. Two round enamel pin badges overlapping
  side by side: a sky-blue one with the male sign and a rose one with the female sign, both signs in cream.
- rp_masculino.png: "Male". ONE round sky-blue enamel pin badge with a cream male sign (circle with arrow).
- rp_feminino.png: "Female". ONE round rose-pink enamel pin badge with a cream female sign (circle with cross).
- rp_intersexo.png: "Intersex". ONE round lavender enamel pin badge with a cream intersex sign (one circle with
  both an arrow and a cross).
- rp_agenero.png: "Agender". ONE round soft grey enamel pin badge with a plain cream empty circle (no arrow, no cross).
- rp_homem.png: "Man" (gender identity). A simple rounded person silhouette (round head and shoulders, no face),
  short boyish hair shape, sky blue. Same flat simple style as the attached two-person icon, NOT a detailed portrait.
- rp_mulher.png: "Woman". The same simple silhouette, rose pink, with long hair falling past the shoulders.
- rp_fluido.png: "Gender fluid". A single wavy flowing ribbon in soft pastel gradient (pink, lavender, sky blue),
  curling like a wave. Not a rainbow arc, not a spiral.

### Phone apps (chat, gram, match)
- rp_curtida.png: "Like" button on photo posts and dating profiles. One plump classic red heart with a big shine.
  Simple, no arrow, no bow, no ribbon (the existing heart icons have those).
- rp_descurtida.png: "Unlike". The same red heart broken in two halves by a zigzag crack, halves slightly apart,
  a bit faded.
- rp_contatos.png: phone contacts / address book. A small pastel-blue rotary card file (rolodex) with cards; the
  front card shows a simple round person avatar and two grey lines.
- rp_bloquear.png: block a person in the chat. A red octagonal stop sign with a cream horizontal bar, on a short
  grey pole. Not a circle-slash.
- rp_nova_conversa.png: "new conversation" button. A cream speech bubble with a small mint-green round plus badge
  on its corner. No heart, no envelope.
- rp_link.png: "see it in the channel" link buttons. Two chunky interlocked chain links, silver-blue, holes transparent.
- rp_pausar.png: pause the dating profile. A round lavender button with two thick cream vertical bars.
- rp_continuar.png: "continue / refresh" the screen. A round mint-green button with two cream circular arrows chasing each other.
- rp_tela_parada.png: "this screen stopped updating, it is asleep". A pale yellow crescent moon wearing a little
  striped nightcap, eyes closed.
- rp_celular_popular.png: a phone item (tier 2 of 4, budget). A cheap, cute budget smartphone: chunky rounded
  plastic body in candy pink, thick bezels, a small screen showing two or three tiny app squares, one round camera
  dot on top; clearly simpler and plumper than a modern smartphone, and not a flip phone.

### Housing
- rp_descansar.png: "rest" button (sleep to recover energy). The round peach kawaii face sleeping: closed eyes,
  small open mouth, a tiny bubble at the nose.
- rp_mansao.png: mansion (the biggest house type). A big elegant cream western mansion seen from the front, with a
  central entrance with columns, two symmetric wings and a slate-blue roof. A real modern mansion, NOT a castle.
- rp_moradores.png: residents of a home. Two simple rounded figures hugging each other (one peach, one lavender),
  arms around each other, heads leaning together. Clearly a hug, not two people standing side by side.
- rp_planta.png: home quality "simple". A leafy green houseplant (monstera-style leaves) in a terracotta pot.
  Bigger and leafier than a sprout.
- rp_sofa.png: home quality "comfortable / luxury". A cozy two-seat sofa in mustard yellow with two plump cushions.
- rp_despejo.png: "you lost your home" (unpaid tax). A small sad grey house with a boarded-up window and a crooked
  roof, a little worn but not spooky.
- rp_cama.png: bed (rest, hotel rooms, dorm). A single bed with a light wooden frame, a sky-blue blanket and a cream pillow.
- rp_campainha.png: hotel reception. A shiny golden hotel service bell (dome with a small button on top) on a dark wooden base.
- rp_porta.png: door (leave, kick out, enter the house). A closed brown wooden front door with panels and a round
  brass knob, in a door frame.

### Items
- rp_bicicleta.png: bicycle item. A Japanese city bicycle (mamachari) seen from the side, mint-green frame, front
  wire basket, round wheels with transparent gaps between the spokes.
- rp_sake.png: sake drink item. A cream ceramic tokkuri sake bottle with a navy blue band, and a tiny matching
  ochoko cup beside it.

### Newspaper and notices
- rp_caneta.png: "write an article" (journalist). A classic fountain pen, navy body, golden nib, drawn diagonally.
- rp_aviso_oficial.png: official notices from the staff. A small cork bulletin board with two pinned cream papers
  (grey lines, no text). Not a megaphone.

### Jobs and CEO
- rp_funcionario.png: an employee seen by the CEO. A simple rounded person silhouette (no face) wearing a lanyard
  with an ID card on the chest, mint green.
- rp_rebaixar.png: demote. A small chart card (like the attached rising chart) but with three FALLING red bars and
  a curved arrow going down to the right.
- rp_preco.png: change the price of an item. A gold coin with two small arrows beside it, one up and one down.
  No price tag.
- rp_cadeira_ceo.png: "CEO chair is empty". A big empty executive office chair, burgundy leather, high back, on
  wheels.
- rp_trocar_cracha.png: switch between the main job and the part-time job. Two overlapping ID badge cards
  (one mint, one peach) with one small looping arrow around them.
- rp_encerrar.png: end the work shift. A black-and-cream checkered finish flag waving on a short pole.
- rp_hakusai.png: the Nishiki Market company. A fresh napa cabbage (hakusai), green leaves on top and pale cream
  ribs below.

### Bank ranking
- rp_ouro.png: first place. A round gold medal with a small star embossed, hanging from a short red ribbon. No number.
- rp_prata.png: second place. The same medal in silver with a blue ribbon. No number.
- rp_bronze.png: third place. The same medal in bronze with a green ribbon. No number.
- rp_saida.png: money going out in the bank statement. The SAME wooden tray as the attached inbox icon, but with
  the arrow going UP and out of the tray.

### Energy
- rp_cansaco.png: "tired" debuff. The round peach kawaii face yawning, eyes half closed, a small tear.
- rp_exaustao.png: "exhausted" debuff. The round peach kawaii face dizzy, swirl eyes, wobbly mouth.

### Travel
- rp_aviao.png: "arrives immediately" (helicopter and jet travel). A white-and-sky-blue passenger airplane flying
  up and to the right with a short motion trail. Different from a small private jet: a round friendly airliner.
- rp_shinkansen.png: "traveling between cities". The front of a Japanese bullet train (shinkansen) with its long
  rounded nose, white with a blue stripe, seen at three quarters.
- rp_fumaca.png: "off we go!" after leaving. Two puffy cream dust clouds with three speed lines behind them.

### Minigame results
- rp_raspando.png: "barely passed". The round peach kawaii face with a nervous smile and one big sweat drop.
- rp_suor.png: "did badly". Three sky-blue sweat drops splashing.

### Other
- rp_teclado.png: the bot commands section. A small pastel computer keyboard seen at an angle, rounded keys,
  no letters.
- rp_soroban.png: quantity selector when buying. A small wooden Japanese abacus (soroban) with colored beads.

## MANDATORY: finish the whole list
Do not stop after the first few icons and do not hand back a partial report. Keep going until every icon in
the list above (51) exists as its own PNG file in `assets/emojis/_bruto/`, then make the review sheet.
```

## Depois que o Codex terminar

- Recortar só os 51 deste lote, conferir, criar as chaves em `EMOJIS` (tirando 🚪 de estudo, 🛎️🛏️ de moradia,
  🚲 de transporte, 🍶 de vida_noturna), esvaziar `AGUARDANDO_ARTE`, `npm run emojis -- executar`,
  `npm run banners`, `npm run montar -- --mensagens`.
