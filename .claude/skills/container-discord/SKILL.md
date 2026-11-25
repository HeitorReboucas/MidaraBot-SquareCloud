---
name: container-discord
description: Guia visual para montar qualquer mensagem do bot do servidor de RP no Japão moderno em container do Discord (Components V2), na identidade rosa/Amino — hierarquia em 4 níveis, onde entram molduras, divisórias decoradas, kaomojis e marcadores, cor rosa por sistema/cidade, ícone grande à direita, banner de capa, barra de progresso e os limites que falham em silêncio. Usar ao criar ou revisar qualquer mensagem, painel, cartão, aviso, resposta efêmera, mensagem fixa de canal ou descrição de sistema, ou quando pedirem "deixar bonito", "estilo Amino", "decorar", "kaomoji", "moldura", "divisória".
---

# Container do Discord, estilo rosa/Amino

**Regra 1 do projeto (CLAUDE.md): toda mensagem do bot é um container.** Canal, resposta de
comando, clique de botão, efêmera, erro, DM, log: sempre `cartao(...)`. Nunca `content` solto,
nunca embed.

Esta skill diz **como a mensagem deve ficar**. O código mora em:

- `src/ui/container.ts`: `cartao`, `titulo`, `secao`, `cabecalho`, `secaoComIcone`, `fatos`,
  `rodape`, `aviso`, `divisoria`, `respiro`, `barra`/`progresso`/`progressoPct`, `botao`,
  `botaoLink`, `linha`, `bannerDe`, `edicao`, `medirV2`/`foraDosLimitesV2`, e a paleta `COR`.
- `src/ui/enfeites.ts`: `ORNAMENTOS`, `DIVISORIAS`, `MOLDURAS`, `MARCADORES`, `KAOMOJIS`, `CHUVAS`,
  `ARTES` e as funções `moldura`, `lista`, `galhos`, `ornar`, `divisoria`, `kaomoji`, `fancy`,
  `escolher`.
- `src/ui/icone.ts`: `iconeAnexo(emoji)` — a arte grande de um emoji Unicode (Twemoji) para o
  ícone à direita.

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

- **Com linha** (`divisoria()`): entre **assuntos diferentes**.
- **Sem divisória**: dentro do mesmo assunto — junte as linhas no **mesmo** TextDisplay.
- **Respiro** (`respiro()`): antes da linha final de botões, quando o bloco acima é texto corrido.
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

## 5. Ícone grande à direita

```js
const ic = await iconeAnexo("☕");
cartao("tokyo", [secaoComIcone(ic.url, "Cafeteria Sakura", corpo, "カフェ・さくら")], { anexos: [ic.arquivo] })
```

- A arte é o Twemoji do emoji Unicode (nítido em qualquer tamanho). **Mande o anexo junto**, senão
  a imagem não aparece.
- Use para dar destaque: cartão de lugar de RP, categoria de um menu, o item principal de uma tela.
  Não use em toda seção (vira ruído) nem em seção que precisa de botão ao lado (acessório é um só).
- Custa **3 componentes**.

## 6. Banner de capa

Skill `banner-discord`. Resumo para a tela:

- **Portas** (mensagem principal de um sistema, de uma cidade, boas-vindas, regras, guia, anúncio de
  evento) e **momentos** (ficha aprovada, subiu de nível, aniversário) ganham banner.
- **Sem banner**: painel que muda a cada clique, aviso curto, resposta efêmera, log.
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

- Linha de botões no **fim** do container. Uma ação principal (`Primary`/`Success`) por tela;
  destrutiva `Danger`; o resto `Secondary`. Emoji no botão sempre que houver.
- Botão desativado diz o motivo em `-#` acima da linha.

## 9. Roteiro para criar ou melhorar uma mensagem

1. Liste o que ela comunica: título, blocos, ações.
2. Escolha a cor (`COR`) e a **intensidade** de enfeite (Festa / Padrão / Discreta).
3. Monte na hierarquia: (banner) → título → seções separadas por divisória → rodapé → botões.
4. Junte TextDisplays do mesmo assunto; corte texto longo para `-#`.
5. Enfeites só de `enfeites.ts`, escolhidos por chave estável.
6. Se cresce com conteúdo, meça com `medirV2`.
7. `npm test`.
