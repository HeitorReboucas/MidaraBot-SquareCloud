# Lote 39: ícones das telas novas em imagem (27/11/2026)

Saíram da leva de telas em imagem (presente, mesa de troca, premium, pontos, balcão, consumir, aniversário, ingresso do
lazer, baú da missão, análise de ficha e ticket). Ou não têm arte própria (sai Twemoji), ou o Unicode já tem arte com
OUTRO sentido no servidor e a tela fica estranha.

| arquivo | emoji | onde | problema |
|---|---|---|---|
| rp_onsen | ♨️ | ingresso do lazer (Onsen) | usa `rp_natureza` (árvore); hoje forçado a Twemoji (`SO_TWEMOJI` em `src/ui/lazer-imagem.ts`) |
| rp_mirante | 🌌 | ingresso do lazer (Mirante) | idem |
| rp_noite | 🌙 | ingresso do lazer (tipo Noite) | usa `rp_rua`; forçado a Twemoji |
| rp_clube | 🎶 | Clube Neon Heart | mesma arte do coquetel do Bar Midnight Rose (🍸): os dois ingressos ficam iguais |
| rp_ingresso | 🎟️ | missão "Divirta-se num lugar de lazer" (baú do resgate) | usa a arte do Passe de trem |
| rp_hangar | 🛫 | Hangar Haneda (vitrine do balcão) | usa `rp_transporte` (um trem) |
| rp_mal_cheiroso | 🦨 | efeito "Mal cheiroso" no Consumir | sai a mascote (carinha = a mascote: talvez a mascote tampando o nariz) |
| rp_boia | 🛟 | "erros perdoados" na confirmação do ponto | sem arte |
| rp_ataque | ⚔️ | status de combate Ataque (confirmação do ponto) | sem arte |
| rp_iniciativa | ⚡ | status de combate Iniciativa | usa a lata de energético |
| rp_aberto | 🔓 | selo ABERTO do ticket | sem arte |
| rp_sem_origem | ❔ | origem em branco na análise de ficha | sem arte |

Os selos de raridade ⚪🟢🔵🟡 (chip do Consumir) saem em Twemoji, mas ficam bem como bolinhas: não precisam de arte.

## Decidido com o dono (27/11/2026, "pode fazer") e somado aos pedidos da outra sessão

- **rp_mal_cheiroso** já existe (lote 29: a mascote tampando o nariz). Sai da lista.
- **❔** usa a arte do ❓ "Como funciona" (`como_funciona`). Sem desenho.
- **⚡ Iniciativa** passa a 👟 (o ⚡ é o energético e o "Rápido" da cozinha): `rp_iniciativa` = tênis com rastro.
- **🎟️** era o Passe de trem (lote 36). Agora 🎟️ = ingresso do lazer (`rp_ingresso`; o `rp_lazer` é a roda-gigante dos lugares de lazer), e o Passe de trem é 🚃 em tudo
  (item, bilheteria e viagem; o item usava 🎫, que é o ticket do suporte). A arte do cartão IC continua no `rp_passe_de_trem`.
- **💍 Noivado**: o 💍 é o cargo de cor Rose Gold. O status passa a 💟 com arte própria (`rp_noivado`). Onde o texto
  fala da Aliança (o item), o emoji é o 💒 dela.
- **Nefilim** (anjo + demônio) usava 🌗, que é a arte do intersexo. Passa a 🪽 (`rp_nefilim`). Os outros híbridos
  continuam com o emoji de um dos pais (decisão: não vale um ícone por par).
- ♨️ 🌌 🌙 🎶 🛫 saem das listas emprestadas (`natureza`, `rua`, `vida_noturna`, `transporte`) para as chaves próprias.

| arquivo | emoji |
|---|---|
| rp_onsen | ♨️ |
| rp_mirante | 🌌 |
| rp_noite | 🌙 |
| rp_clube | 🎶 |
| rp_ingresso | 🎟️ |
| rp_hangar | 🛫 |
| rp_boia | 🛟 |
| rp_ataque | ⚔️ |
| rp_iniciativa | 👟 |
| rp_aberto | 🔓 |
| rp_noivado | 💟 |
| rp_nefilim | 🪽 |

Referências (-i): rp_cadeado, rp_escudo, rp_ticket, rp_vida_noturna.

```
You are making custom emoji icons for a Discord roleplay server set in modern-day Japan (cozy, cute, kawaii sticker
style). Same family as the attached approved icons. Your job: generate the 12 icons below, one image file each, with
your image generation tool, saved in `assets/emojis/_bruto/` with the exact file names given.

## Style (match the attached approved icons exactly)
- Cute kawaii sticker icon, a single subject centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), soft cel shading (base, shadow, highlight), one small white shine,
  puffy rounded shapes, thin white sticker border outside the outline.
- Colors: the subject's own natural colors, slightly pastel. Do NOT force pink.
- Simple and chunky, readable at 32 pixels. Never pure white as a large fill (use cream #FFF3F8).
- Transparent background (PNG with alpha): nothing behind the icon. No text, no letters, no numbers, no logos.
- Objects have NO face (no eyes, no mouth, no blush). No people. No hearts unless said.
- Each icon must have its own silhouette, different from the attached ones.

## Icons
- rp_onsen.png: hot spring. A round wooden onsen tub of steaming turquoise water with a few smooth grey stones on its
  rim and three soft wavy steam lines rising.
- rp_mirante.png: lookout point at night. A small coin-operated observation binocular viewer on a short post, in
  front of a dark blue night sky circle with a few stars.
- rp_noite.png: night. A butter-yellow crescent moon with two small twinkling stars. No face.
- rp_clube.png: dance club. A shiny silver disco ball hanging from a short chain, with small colored light sparkles
  (pink, blue, purple) around it. Different from a cocktail glass.
- rp_ingresso.png: admission ticket for leisure places. A pastel yellow theme-park ticket stub with a perforated torn
  edge and a tiny ferris wheel printed on it (no text). Different from the attached pink ticket.
- rp_hangar.png: private aircraft hangar. A rounded half-cylinder hangar building, light grey, with its big door
  open and the nose of a small white jet peeking out.
- rp_boia.png: forgiven mistakes. A red and white striped life ring (lifebuoy) with a short rope looped around it.
- rp_ataque.png: attack stat. Two small cute swords crossed in an X, silver blades with gold guards and brown grips.
  Toy-like and friendly, nothing violent.
- rp_iniciativa.png: initiative / acting first. A sporty running sneaker (mint and cream) in motion with three speed
  lines behind it and a tiny yellow spark at the toe.
- rp_aberto.png: OPEN. A golden padlock with its shackle swung open (unlocked). Must match the attached closed padlock
  in style but clearly open.
- rp_noivado.png: engagement. A small open velvet ring box (deep red) with a sparkling diamond ring standing in the
  slot, one star sparkle.
- rp_nefilim.png: nephilim (half angel, half demon). A pair of wings back to back: the left one fluffy white-cream
  angel feathers, the right one dark charcoal bat-like demon wing, with a small soft glow between them. No body.

## Rules
1. ONE image per icon, ONE icon in it. Never a sheet or several variations.
2. After each one, check: same style as the references, transparent background, nothing cropped, readable when
   small, no letters, no face, clearly different from the others. If it fails, regenerate it.
3. Only write inside `assets/emojis/_bruto/`. Do not modify, move or delete any other file, and do not overwrite an
   existing file.
4. If you cannot produce real raster images with an image generation tool, STOP and tell me. No SVG or code drawings.

## MANDATORY: finish the whole list
Do not stop after the first few icons. Keep going until all 12 files exist in `assets/emojis/_bruto/`.
```
