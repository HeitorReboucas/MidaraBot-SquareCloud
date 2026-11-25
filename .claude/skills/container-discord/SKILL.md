---
name: container-discord
description: Guia visual para montar qualquer mensagem do bot do servidor de RP no Japão moderno em container do Discord (Components V2), na identidade rosa/Amino — hierarquia em 4 níveis, onde entram molduras, divisórias decoradas, kaomojis e marcadores, cor rosa por sistema/cidade, ícone grande à direita, banner de capa, barra de progresso e os limites que falham em silêncio. Usar ao criar ou revisar qualquer mensagem, painel, cartão, aviso, resposta efêmera, mensagem fixa de canal ou descrição de sistema, ou quando pedirem "deixar bonito", "estilo Amino", "decorar", "kaomoji", "moldura", "divisória".
---

# Container do Discord, estilo rosa/Amino

**Regra 1 do projeto (CLAUDE.md): toda mensagem do bot é um container.** Canal, resposta de
comando, clique de botão, efêmera, erro, DM, log: sempre `cartao(...)`. Nunca `content` solto,
nunca embed.

Esta skill diz **como a mensagem deve ficar**. O código mora em:

- `src/ui/container.ts`: `cartao`, `titulo`, `tituloComIcone`, `secao`, `cabecalho`, `secaoComIcone`, `menu`, `fatos`,
  `rodape`, `aviso`, `divisoria`, `respiro`, `barra`/`progresso`/`progressoPct`, `botao`,
  `botaoLink`, `linha`, `bannerDe`, `edicao`, `medirV2`/`foraDosLimitesV2`, e a paleta `COR`.
- `src/ui/enfeites.ts`: `ORNAMENTOS`, `DIVISORIAS`, `MOLDURAS`, `MARCADORES`, `KAOMOJIS`, `CHUVAS`,
  `ARTES` e as funções `moldura`, `lista`, `galhos`, `ornar`, `divisoria`, `kaomoji`, `fancy`,
  `escolher`.
- `src/ui/icone.ts`: `anexos()` (junta os ícones e imagens de uma tela) e `iconeAnexo(emoji)` — a
  arte grande de um emoji (a própria do servidor ou o Twemoji) para a imagem à direita.

## 1. Hierarquia: quatro níveis, nada fora deles

| nível | markdown | helper | uso |
|---|---|---|---|
| 1. Título | `## ˚₊‧ 🌸 Título ‧₊˚` + `-# contexto` | `titulo(emoji, nome, sub?, ornamento?)` | **um** por container, no topo |
| 2. Seção | `**🍰 Nome**` + `-# explicação` | `secao(emoji, nome, corpo?, detalhe?)` | cabeça de cada bloco |
| 3. Conteúdo | texto normal, listas com `♡`/`✿`, fatos `**Cidade:** Tokyo • **Horário:** 24h` | `lista`, `galhos`, `fatos`, `texto` | o que o membro precisa ler |
| 4. Detalhe | `-# texto (˶ᵔ ᵕ ᵔ˶)` | `rodape(frase, humor)` | dica, regra, prazo, assinatura |

- **Título em `##`, nunca `#`** (o H1 esmaga o cartão). Exceção: anúncio de impacto.
- **Seção é negrito com emoji**, não `###`. Toda seção tem emoji na frente.
- **Uma ideia por linha**; parágrafo com mais de ~3 linhas vira lista ou desce para `-#`.
- Número importante em **negrito**. Estado sempre com texto junto do ícone (`aviso(tipo, frase)`).

## 2. Enfeites Amino: onde entram (e onde não)

A identidade pede o servidor **inteiro** decorado, mas enfeite em excesso enterra a informação.
Três intensidades — escolha pela **função** da mensagem:

| intensidade | onde | o que leva |
|---|---|---|
| **Festa** | mensagem fixa de canal: boas-vindas, regras, guia, portas de sistema, cartão de lugar de RP | banner (se for porta), `moldura(...)` ou arte, título com ornamento, divisória decorada entre blocos, marcadores Amino, rodapé com kaomoji |
| **Padrão** | painéis e respostas que a pessoa lê com calma (perfil, ficha, lista de cargos) | título com ornamento, marcadores Amino, rodapé com kaomoji; divisória comum (`divisoria()`) |
| **Discreta** | respostas curtas, efêmeras, erros, confirmações, logs | `aviso(tipo, frase)` (já vem com kaomoji) e no máximo um `-#`; **sem** moldura nem divisória decorada |

Regras dos enfeites:

- **Use só o que está em `enfeites.ts`.** Tudo lá foi escolhido para não quebrar markdown nem virar
  emoji colorido, e os testes (`npm test`) conferem. Enfeite novo entra **lá**, não escrito à mão
  na mensagem.
- **Proibido em enfeite:** `* _ ~ \` | \ < > [ ] #` (markdown: um `*` solto vira itálico e come o
  resto) e caracteres que o Discord troca por emoji (`♥ ❤ ☺ ☁ ☀ ❄ ✨ ⭐ ✉ ☕ ♨`). O coração de
  enfeite é o vazado **♡**.
- **Linhas curtas:** no celular o texto quebra perto de 30 caracteres e a moldura desmonta.
  Divisória/moldura ≤ 26 caracteres; título com ornamento ≤ ~24.
- **Recuo com `RECUO` (espaço braille U+2800)**: o Discord apaga espaço comum no começo da linha.
  Centralizar é sempre aproximado (fonte proporcional), então desenhe para ficar bonito
  **alinhado à esquerda**.
- **Varie**: há 12 divisórias, 8 molduras, 10 ornamentos e kaomojis por humor. Para o mesmo canal
  sair igual em toda edição, escolha por chave estável: `divisoria(null, canal)`,
  `kaomoji("amor", canal)`, `escolher(lista, chave)`. Nunca `Math.random()` (a mensagem
  "pisca" a cada edição).
- **Kaomoji tem humor**: `feliz`, `fofo`, `amor`, `animado`, `timido`, `sono`, `comida`, `tchau`,
  `triste`, `aviso`, `ok`, `gato`, `coelho`, `urso`, `noite`. Erro usa `triste`/`aviso`, nunca
  `feliz`.
- **Lista** usa `lista(itens, "coracao" | "flor" | "fita" | ...)` em vez de `- item` (a bolinha
  cinza do markdown quebra a estética); `galhos(itens)` desenha `┊ ✿ … ╰ ✿ …` para lugares e
  passos.
- **Negrito fancy** (`fancy("MIDARA")` → 𝐌𝐈𝐃𝐀𝐑𝐀) só em moldura de mensagem fixa: leitor de tela
  não lê, então nunca em informação que a pessoa precisa entender. Sem acento (`semAcento`).
- **Divisória decorada custa um componente** (é um TextDisplay). Prefira grudar a divisória no
  começo do texto da seção seguinte (`${divisoria("laco")}\n**🍰 Cardápio**…`) em vez de criar um
  bloco só para ela.

Exemplo de mensagem fixa (intensidade Festa):

```js
cartao("info", [
  texto(moldura("estrela", [`🌸 ${fancy("MIDARA")} 🌸`, "ようこそ!"])),
  titulo("💌", "Bem-vindo(a)!", "Uma cidade japonesa viva, feita de pequenos momentos."),
  divisoria(),
  secao("🗺️", "Por onde começar", galhos(["Leia as regras", "Crie sua ficha", "Escolha sua cidade"])),
  texto(`${divisoria("coracao")}\n-# Qualquer dúvida, abra um ticket ${kaomoji("fofo", "boas-vindas")}`),
], { banner: "boas_vindas" })
```

## 3. Divisória: quando dividir

- **Com linha** (`divisoria()`): entre **todo bloco de assunto** (cabeçalho | conteúdo | aviso |
  botões). Na dúvida, divida: tela sem linha vira parede de texto. Cada bloco da ficha (atributos,
  personalidade, história) tem a sua.
- **Antes da linha de botões ou do menu: divisória** (o bloco de ações fica separado do conteúdo).
- **Sem divisória**: dentro do mesmo assunto — junte as linhas no **mesmo** TextDisplay.
- **Respiro** (`respiro()`): só onde uma linha pesaria (ex.: entre duas linhas de botões seguidas).
- Nunca duas divisórias seguidas, nunca divisória como primeiro ou último filho.
- **Teto do Discord: 40 componentes na mensagem** (contando o container e tudo aninhado, cada botão
  inclusive) e **4.000 caracteres** de texto somados. Não existe teto de filhos por container; "10
  filhos" é só a meta de leitura (`FILHOS_RECOMENDADOS`). Mensagem que cresce com conteúdo: meça
  com `medirV2` + `foraDosLimitesV2` (o `npm run montar:seco` faz isso para todas as mensagens fixas).

## 4. Cor: rosa, uma por sistema ou cidade

A barra lateral diz **de onde** a mensagem é. `COR` tem: `info`, `comunidade`, `central`
(sistemas), `personagens`, `eventos`, `voz`, `staff`, as cidades `tokyo`, `kyoto`, `osaka`,
`yokohama`, `sapporo`, `hanazono`, e os estados `sucesso`, `aviso`, `erro`.

- Escolha pelo **sistema/cidade**, não pelo humor. O cartão da Cafeteria de Tokyo é `tokyo`.
- Só o **resultado** troca a cor (`sucesso` concluído, `erro` falhou, `aviso` recusa neutra).
- Tudo fica na família rosa; cidade nova ou sistema novo ganha cor em `COR` com comentário.

## 5. Imagem grande à direita: o cabeçalho padrão

Emoji no texto sai **pequeno**. O que dá destaque é a imagem à direita (thumbnail) de uma seção.
**Todo cabeçalho de tela ou cartão leva a imagem do assunto à direita** (molde do Umamusume, que o
dono aprovou em 25/11/2026): `tituloComIcone(url, emoji, nome, sub, ornamento, extra)`.

```ts
const a = anexos();                                   // ui/icone.ts: junta ícones e imagens sem repetir
cartao("personagens", [
  tituloComIcone(await a.icone("🧝"), "🧝", "Você é Elfo!", "Sorteado, não se refaz", "coracao", "-# ▰▰▱▱ 2/8"),
  divisoria(),
  secaoComIcone(await a.icone("☕"), "Cafeteria Sakura", corpo, "カフェ・さくら"),   // item com destaque
], { banner: "ficha_raca", anexos: a.lista })
```

- **Que imagem:** a mais pessoal que existir. Personagem com aparência → o **retrato** dele
  (`anexoDaImagem`); senão o ícone da raça, da cidade, do lugar ou do sistema. A arte do ícone é a
  própria do servidor (`assets/emojis/rp_*.png`, skill `pedir-emoji`) e, sem ela, o Twemoji.
- Com imagem, o emoji **sai do título** (a imagem já é o ícone). Sem arte, `tituloComIcone` cai no
  título comum com o emoji: a tela nunca quebra.
- Lista de itens que têm cada um o seu ícone (raças, lugares, cartas): cada item é uma
  `secaoComIcone`, com divisória entre eles.
- **Mande o anexo junto** (`anexos: a.lista`), senão a imagem não aparece. Tela com ícone é `async`.
- Seção com imagem não pode ter botão ao lado (o acessório é um só). Custa **3 componentes**.
- Só fica sem imagem: aviso curto, erro, confirmação de uma linha, e o cartão cuja imagem GRANDE
  já é o assunto (a ficha, com a aparência embaixo do nome: ícone da raça ao lado sobra, dono 25/11/2026).

## 6. Banner de capa

Skill `banner-discord`. Resumo para a tela:

- **Portas** (mensagem principal de um sistema, de uma cidade, boas-vindas, regras, guia, anúncio de
  evento) e **momentos** (ficha aprovada, subiu de nível, aniversário) ganham banner.
- **Fluxo em etapas** (ficha, e o que vier igual): **cada etapa tem o banner dela** ("Capítulo 3 de
  8"), e os momentos (revelação de sorteio, aprovação) têm banner próprio, como o livro da ficha do
  Umamusume. Banner novo entra em `src/data/banners.ts` e sai com `npm run banners -- <ids>`.
- **Sem banner**: aviso curto, resposta efêmera simples, log, quadro de animação (edição rápida).
- `cartao(cor, filhos, { banner: "id" })` anexa `assets/banners/<id>.webp`; se o arquivo não
  existe, a mensagem sai sem capa e não quebra.
- Com banner, o título que só repete o banner sai; o subtítulo vira a primeira linha `-#`.
- Ao **editar** trocando a capa, use `edicao(payload)` (manda `attachments: []`).

## 6b. Mensagem fixa em canal onde os membros escrevem: FIXAR

Em canal de RP, de comunidade ou de fichas, a conversa empurra a mensagem do bot para cima e ninguém
mais a vê (pedido do dono, 24/11/2026). Então:

- A mensagem do bot vai **fixada** (o `montar-servidor` fixa e apaga o aviso "fixou uma mensagem").
- A **descrição do canal** (sempre visível no topo) diz o essencial e termina com
  `📌 … nos fixados`.
- Canal só de leitura (informações, eventos, central) não precisa fixar: nada empurra a mensagem.

## 7. Barra de progresso

`progresso(2, 5)` → `▰▰▰▰▱▱▱▱▱▱ 2/5`; `progressoPct(0.72)` → `▰▰▰▰▰▰▰▱▱▱ 72%`.
**`▰▱`, nunca `■□`** (alturas diferentes) **nem corações** (`♥` vira emoji). Nunca cheia antes de
acabar nem vazia depois de começar. Use em XP de nível, metas de evento, etapas de ficha.

## 8. Botões e selects

- Linha de botões no **fim** do container, **depois de uma divisória**. Uma ação principal
  (`Primary`/`Success`) por tela; destrutiva `Danger`; o resto `Secondary`. Emoji no botão sempre
  que houver.
- Título de etapa que pede algo é uma **pergunta** ("Como seu elfo se chama?", "Onde Hana mora?"),
  com o nome do personagem quando já existe.
- Botão desativado diz o motivo em `-#` acima da linha.

## 9. Roteiro para criar ou melhorar uma mensagem

1. Liste o que ela comunica: título, blocos, ações.
2. Escolha a cor (`COR`) e a **intensidade** de enfeite (Festa / Padrão / Discreta).
3. Monte na hierarquia: (banner) → título → seções separadas por divisória → rodapé → botões.
4. Junte TextDisplays do mesmo assunto; corte texto longo para `-#`.
5. Enfeites só de `enfeites.ts`, escolhidos por chave estável.
6. Se cresce com conteúdo, meça com `medirV2`.
7. `npm test`.

## 10. Padrão de qualidade: confira antes de dar a tela por pronta

Referência visual: as telas do bot do Umamusume (`../umamusume-bot/src/ui/`), aprovadas pelo dono.

- [ ] Cabeçalho com **imagem grande à direita** (retrato, ícone da raça/lugar/sistema), não só emoji
      no título (seção 5).
- [ ] **Banner** se for porta, etapa de fluxo ou momento (seção 6).
- [ ] **Divisória** entre cada bloco e antes dos botões/menu (seção 3).
- [ ] Imagem do personagem **grande** (galeria) onde ela é o assunto; retrato pequeno no canto
      quando é só identificação.
- [ ] Um título por container: um cartão dentro de outra tela (ex.: a ficha no resumo) não ganha
      um segundo título por cima.
- [ ] Título de etapa como pergunta; números importantes em **negrito**; detalhe em `-#`.
- [ ] Dentro dos limites com o texto no **máximo** (teste com `medirV2` usando o maior texto
      possível, não o exemplo curto).
- [ ] Teste que confere banner e imagem à direita, quando a tela é de um sistema (ver
      `tests/ficha.test.ts`), para o padrão não se perder depois.
