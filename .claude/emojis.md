# Perfil de ícones do projeto (lido pela skill pedir-emoji)

## Tema
a Discord roleplay server set in modern-day Japan, slice of life: school, friendships, romance, work and city life
(cafés, train stations, shrines, beaches, karaoke). Cozy and cute, never fantasy, medieval or combat. The visual
identity is PINK, in the old "Amino" aesthetic: kawaii stickers, sakura petals, ribbon bows, sparkles and little hearts.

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
- Palette: sakura pink #F7A1C4, hot pink #FF4FA3, lavender #C39BEA, cream #FFF3F8, butter yellow #FDF1A1,
  mint #98E5C1; other colors only when the subject needs them (a torii is still red-orange, a bridge still has its color),
  always slightly pastel.
- Keep it simple and chunky: no tiny details, no thin lines. Never use pure white as a large fill (use cream #FFF3F8).
- Must stay readable when shrunk to 32 pixels (and ideally 20).
- Transparent background (PNG with alpha): no color, gradient, shadow, glow, floor, frame or checkerboard behind it.
- No text, no letters, no numbers, no watermark.
- Motifs (use at least one, small, without hiding the object): a tiny sakura petal, a small ribbon bow, a sparkle, a
  tiny heart.

## Vibe (conferir antes de mostrar ao dono)
- Parece adesivo fofo de caderno, não emoji de celular nem clip-art.
- Combina com os banners (`assets/banners/*.webp`): mesmo rosa, mesmo clima pastel.
- Lê bem no disco BRANCO do medalhão do banner e no fundo escuro do Discord.
- Japão moderno e cotidiano: nada de fantasia, arma ou combate.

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

## Ordem dos lotes (combinada em 24/11/2026: 41 emojis no total)
1. Medalhões dos 21 banners (`emoji` em `src/data/banners.ts`).
2. 12 ícones por TIPO de lugar (`comida`, `doces_e_cafe`, `loja`, `transporte`, `rua`, `vida_noturna`, `lazer`,
   `natureza`, `moradia`, `servicos`, `estudo`, `esporte` em `EMOJIS`). Um ícone vale para todos os lugares
   do tipo, então desenhe o TIPO (ex.: comida = tigela de ramen fumegante com hashi), não um lugar específico.
3. Kit mínimo de texto (8): `sucesso`, `erro`, `aviso`, `ideias`, `ambiente`, `local`, `brilho`, `carta`.
4. Lote 4 (12, texto): `ferramenta` 🛠️🤖, `sino` 🔔, `sirene` 🚨, `parceria` 🤝, `lupa` 🔍🔎👀, `conversa` 💬🫖🌀,
   `coracao` 💗💞, `coroa` 👑💎🏅, `cadeado` 🔒, `festa` 🎉😹, `teatro` 🎭, `camera` 📸.

## Para fazer depois, se quisermos (anotado em 24/11/2026)
Estes genéricos do texto NÃO têm arte própria: hoje usam a de um emoji parecido que já existe
(mapa `EMOJIS` em `src/data/emojis.ts`). Para dar arte própria a um deles, tire-o da lista do
emoji emprestado, crie a chave nova em `EMOJIS` e peça o desenho.

| genérico | onde aparece | hoje usa |
|---|---|---|
| 🗾 | guia (seção "As cidades") | `mapa` |
| 🏷️ | sugestões, aprovação de fichas | `ticket` |
| ⭐ | recomendações | `estrela` |
| 📂 🗂️ ✏️ ✍️ 📏 | suporte, arquivo, aprovação, fichas, eventos especiais | `ficha` |
| 🗓️ ⏳ | planejamento, criação de fichas | `calendario` |
| ⚖️ | regras (punições), moderação | `escudo` |
| 🍶 | bar, clube, izakaya (aviso 20+) | `vida_noturna` |
| 🎵 | comunidade (canal Música) | `vida_noturna` |
| 🌱 🍁 🍂 | níveis, calendário, eventos sazonais | `natureza` |
| ➕ | voz "Criar Sala" | `moradia` |
| 📊 | relatórios | `estudo` |
| 👍 | sugestões | `sucesso` |
| 🔞 | boas-vindas, regras | `aviso` |
| 🆕 🦋 | atualizações, níveis | `brilho` |
| 📩 | cargos (DM) | `carta` |
| 🤖 | sugestões (tag Bot) | `ferramenta` (lote 4) |
| 🔎 👀 | busca por RP, memes | `lupa` (lote 4) |
| 🫖 🌀 | chat geral, conversas, off-topic | `conversa` (lote 4) |
| 💞 | relações | `coracao` (lote 4) |
| 💎 🏅 | níveis, chat da equipe | `coroa` (lote 4) |
| 😹 | memes | `festa` (lote 4) |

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
