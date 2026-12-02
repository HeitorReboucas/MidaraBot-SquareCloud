# Perfil de ícones do projeto (lido pela skill pedir-emoji)

## Tema
a Discord roleplay server set in modern-day Japan, slice of life: school, friendships, romance, work and city life
(cafés, train stations, shrines, beaches, karaoke). Cozy and cute. Since 02/12/2026 there is also a COMBAT system (street
fights, martial arts, modern magic, a few weapons): drawn in the same cute sticker style, never gory or realistic. The visual
identity is SOFT VARIED PASTELS (mint, baby blue, lilac, peach, butter yellow, sage, cream, with pink as just one of
the tones), unisex, in the old "Amino" aesthetic: kawaii stickers, sparkles and small decorative motifs.

## Pasta e nomes
- Pasta dos ícones prontos: `assets/emojis/`
- Pasta bruta (o que o Codex gera, antes do recorte): `assets/emojis/_bruto/`
- Nome dos arquivos: `rp_<nome_em_portugues>.png` (minúsculas, `_`, só letras e números). O `<nome>` é a chave em
  `EMOJIS` (`src/data/emojis.ts`), que diz qual emoji Unicode ele substitui.
- Pedidos ficam em: `docs/pedidos-emoji/<assunto>.md`
- Folha de revisão: `assets/emojis/_revisao_<assunto>.png`

## Estilo (em inglês, vai direto no pedido)
- Cute kawaii sticker icon, a single object centered, filling about 80% of a square 1:1 canvas.
- Bold clean dark-berry outline (#6E1D47), flat pastel colors with soft cel shading (base, shadow, highlight) and one
  small white shine, puffy rounded shapes, and a thin white sticker border outside the outline.
- Colors: the subject's own natural colors (a torii is red-orange, a bridge has its color, a keyboard is grey), always
  slightly pastel. For symbols and interface icons with no natural color, pick from the varied pastels: mint #98E5C1,
  baby blue #A9CFF0, lilac #C39BEA, peach #FFC8A8, butter yellow #FDF1A1, sage #B7CFA6, cream #FFF8EC. Do NOT
  default to pink: pink only if the subject is really pink (sakura, strawberry) or is about love.
- Keep it simple and chunky: no tiny details, no thin lines. Never use pure white as a large fill (use cream #FFF3F8).
- Must stay readable when shrunk to 32 pixels (and ideally 20).
- Transparent background (PNG with alpha): no color, gradient, shadow, glow, floor, frame or checkerboard behind it.
- No text, no letters, no numbers, no watermark.
- Motifs are OPTIONAL: at most one tiny sakura petal, small bow or sparkle, and only if it does not hide the object.
- Hearts ONLY when the heart is the subject (love, like, gift, chocolate, dating). NEVER turn a part of the object
  into a heart (no heart lens, heart keyhole, heart pin, heart check mark, heart screen, heart-shaped palette).

### Coração só onde é o assunto (regra do dono, 25/11/2026)
Coração entra em amor, curtida, presente, chocolate, namoro. Nunca no lugar de uma peça do objeto (lente da
câmera, fechadura, pino do mapa, check do sucesso, tela do videogame). Os antigos foram refeitos no lote 20.

### Rosto só onde faz parte; carinhas são a mascote (regra do dono, 26/11/2026)
- **Objeto não tem rosto** (avião, casa, comida, bebida, lápis, lua...). No pedido: "no face: no eyes, no mouth,
  no blush". Os antigos com rosto de enfeite foram refeitos no lote 25.
- **O rosto faz parte** (raças, bichos, robô, máscaras do teatro): fica.
- **Ícone que é só uma cara** (substitui 😴 🥱 😵 😅 e afins): é a **mascote do servidor**, nunca uma carinha
  genérica. Ela é uma moça demônio em chibi: cabelo rosa comprido e bagunçado com uma mecha branca, chifres de
  carneiro escuros, orelhas caídas rosadas, olho esquerdo (de quem olha) preto com uma cruz branca e o direito
  rosa-vermelho com pupila em anel, laço preto com sininho prateado, blusa gótica cinza com cruzinhas. Referências
  (imagens do dono) em `assets/emojis/_bruto/ref_mascote/` (fora do git); depois do lote 25, use também
  `rp_mascote.png`. Só cabeça e ombros, fofa, nada sexualizado, sem copo na mão.
- **Pessoas genéricas** (grupo, moradores, funcionário, homem/mulher): silhuetas lisas, sem rosto.

### Rosa só onde faz sentido (regra do dono, 25/11/2026; pastéis variados e unissex desde 27/11/2026)
O rosa é UM dos tons do servidor, não a cor padrão: sakura, coração, morango e o que é rosa de verdade. Ícone de
interface ou símbolo sem cor própria (menos, erro, novidade, calendário, conversa, brilho) usa os pastéis variados. Objeto com cor de verdade usa
a cor de verdade: câmera grafite, farmácia branca e azul, hospital branco, mapa de papel, casa bege com
telhado escuro. Nada de pintar de rosa o que não é rosa. Os antigos rosa sem motivo foram repintados no
lote 19 (mesmo desenho, paleta natural).

### Itens de inventário (regra do dono, 25/11/2026)
Item de inventário NÃO precisa ser rosa: usa as cores que fazem sentido para o objeto (maçã vermelha, chave dourada,
garrafa verde, livro azul...). O resto do estilo continua igual (contorno berry, sombreado, brilho, adesivo, legível em
32 px). No pedido, troque a linha da paleta por:
- Colors: the object's own natural colors (what makes sense for it), slightly pastel and soft. Do NOT force pink or
  the pink palette; pink only if the object is really pink. The pastel tones above can be used for small accents.
O motivo pequeno (pétala, laço, brilho, coração) é opcional em item, e na Vibe vale "combina no traço", não "mesmo rosa".

## Vibe (conferir antes de mostrar ao dono)
- Parece adesivo fofo de caderno, não emoji de celular nem clip-art.
- Combina no TRAÇO com os ícones vizinhos (contorno, sombreado, brilho, adesivo), no clima pastel; a cor não precisa
  ser rosa (telas novas e ícones em pastéis variados, pedido do dono de 27/11/2026).
- Lê bem no disco BRANCO do medalhão do banner e no fundo escuro do Discord.
- Japão moderno e cotidiano. **Combate** (desde 02/12/2026, pedido do dono): armas, golpes, magia e condições entram no
  MESMO estilo de adesivo fofo, legíveis e sem sangue realista nem gore (o sangrando é uma gotinha estilizada); fora dos
  ícones do combate continua valendo "nada de arma".
- **Ícones do combate vão por NOME** (`rp_elem_*`, `rp_cond_*`, `rp_mag_*`, `rp_estilo_*`, `rp_tec_*`, `rp_eqp_*`, `rp_luta_*`):
  o combate usa o mesmo emoji Unicode para coisas diferentes (⚡ = Eletrizado, Raio, Eletrocarregado), então eles não entram
  em `EMOJIS` pelo Unicode; o código chama `pngPeloNome`/`emojiPeloNome`.

## Referências
- Enquanto não houver ícones aprovados: mandar com `-i` 2 banners convertidos para PNG (ex.: `boas_vindas` e `tokyo`),
  para o Codex pegar paleta e clima. O primeiro lote DEFINE o estilo: mostre ao dono antes de seguir.
- Depois do primeiro lote aprovado: usar como referência os `rp_*.png` de `assets/emojis/` (cite os que ficam na
  mesma tela do novo).
- NÃO usar como referência: o Twemoji (`node_modules/@twemoji/svg`) — é justamente o "emoji genérico" que estamos
  substituindo.

## Fora dos lotes
- Emojis dos cargos de cor (🍓 🍊 🩵 🖤...): ficam Unicode, por decisão do dono (24/11/2026).
- Nome de canal, categoria e cargo: só aceitam Unicode (limite do Discord).

## Ordem dos lotes (combinada em 24/11/2026; lotes 5 a 8 somados em 25/11/2026)
1. Medalhões dos 21 banners (`emoji` em `src/data/banners.ts`).
2. 12 ícones por TIPO de lugar (`comida`, `doces_e_cafe`, `loja`, `transporte`, `rua`, `vida_noturna`, `lazer`,
   `natureza`, `moradia`, `servicos`, `estudo`, `esporte` em `EMOJIS`). Um ícone vale para todos os lugares
   do tipo, então desenhe o TIPO (ex.: comida = tigela de ramen fumegante com hashi), não um lugar específico.
3. Kit mínimo de texto (8): `sucesso`, `erro`, `aviso`, `ideias`, `ambiente`, `local`, `brilho`, `carta`.
4. Lote 4 (12, texto): `ferramenta` 🛠️🤖, `sino` 🔔, `sirene` 🚨, `parceria` 🤝, `lupa` 🔍🔎👀, `conversa` 💬🫖🌀,
   `coracao` 💗💞, `coroa` 👑💎🏅, `cadeado` 🔒, `festa` 🎉😹, `teatro` 🎭, `camera` 📸.
5. Lote 5 (3, texto): `criar_sala` ➕, `maioridade` 🔞, `relatorio` 📊.
6. Lote 6 (12, texto): `etiqueta` 🏷️, `balanca` ⚖️, `ampulheta` ⏳, `outono` 🍁🍂, `broto` 🌱, `robo` 🤖, `bule` 🫖,
   `memes` 😹, `borboleta` 🦋, `novidade` 🆕, `espiral` 🌀, `diamante` 💎.
7. Lote 7 (16, lugares de lazer e serviços) e lote 8 (18, comida, doces e lojas): um ícone por lugar, pedido
   pelo dono em 25/11/2026 (desfaz em parte o "um por tipo").

## Para fazer depois, se quisermos (anotado em 24/11/2026)
Estes genéricos do texto NÃO têm arte própria: hoje usam a de um emoji parecido que já existe
(mapa `EMOJIS` em `src/data/emojis.ts`). Para dar arte própria a um deles, tire-o da lista do
emoji emprestado, crie a chave nova em `EMOJIS` e peça o desenho.

| genérico | onde aparece | hoje usa |
|---|---|---|
| 🗾 | guia (seção "As cidades") | `mapa` |
| ⭐ | recomendações | `estrela` |
| 📂 🗂️ ✏️ ✍️ 📏 | suporte, arquivo, aprovação, fichas, eventos especiais | `ficha` |
| 🗓️ | planejamento | `calendario` |
| 🍶 | bar, clube, izakaya (aviso 20+) | `vida_noturna` |
| 👍 | sugestões | `sucesso` |
| 📩 | cargos (DM) | `carta` |
| 🔎 👀 | busca por RP, memes | `lupa` (lote 4) |
| 💞 | relações | `coracao` (lote 4) |
| 🏅 | níveis | `coroa` (lote 4) |

Fora isso, o texto não tem mais emoji genérico (só as bolinhas de cor, que ficam Unicode).

## Formato
square, at least 1024x1024, PNG with transparency

## Enviar e ligar no código
- **Banners e ícones grandes**: nada a enviar. Com `assets/emojis/rp_<nome>.png` no disco e o `<nome>` em `EMOJIS`
  (`src/data/emojis.ts`), `src/ui/icone.ts` usa a arte própria no lugar do Twemoji. Rode `npm run banners` (ou
  `npm run banners -- <ids>`), confira as imagens e depois `npm run montar` para atualizar as mensagens fixas.
- **Texto e botões**: emojis do APLICATIVO (não do servidor). `npm run emojis` mostra o plano; `npm run emojis -- executar`
  envia os que faltam (reduz para 128x128, um a cada 6 s) e grava os ids em `src/data/emojis-ids.json`. No código:
  `emTexto("texto com 🌸")` troca o Unicode pelo `<:rp_sakura:id>`; botão: `.setEmoji(emojiDoBot("🌸"))`.
- ⚠️ Nome de canal, categoria e cargo **não aceita** emoji próprio (limite do Discord): lá continua o Unicode.
- Depois: `npm test`.
