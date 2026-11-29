---
name: banner-discord
description: Gera banners de capa kawaii em pastéis (rosa na marca, uma cor por assunto) (1200x300, estética Amino — poá, renda, costura tracejada, sakuras, brilhos, medalhão com laço e o emoji em arte Twemoji, título com japonês) para as mensagens do bot do servidor de RP no Japão moderno, usando só sharp. Usar quando pedirem banner, capa, cabeçalho ou "imagem com título" para boas-vindas, regras, guia, cidades, sistemas, eventos, ficha aprovada, nível ou qualquer porta do servidor.
---

# Banner de capa kawaii/Amino

Técnica: **SVG para o fundo e os enfeites + texto desenhado pelo sharp com fonte própria +
`composite`**. Só depende de `sharp` (sem canvas, sem navegador). O código é
`src/ui/banner.ts` (`desenharBanner`); o catálogo é `src/data/banners.ts`; o gerador é
`scripts/gerar-banners.ts`.

## Estilos por grupo (decisão do dono, 25/11/2026)

Não é mais um estilo só: cada GRUPO de porta tem a cara do que ela é. O estilo vem de `estiloDe`
(fim de `src/data/banners.ts`) e o desenho de `src/ui/banner-estilos.ts` (`desenharCapa`).

| estilo | grupo | cara |
|---|---|---|
| `placa` | cidades | placa de estação: kana, kanji grande, nome, faixa na cor da cidade com as vizinhas (`LINHA`) |
| `livro` | ficha (capítulos, epílogo, editar, em análise) | livro aberto: ícone emoldurado na página esquerda, bolinhas de progresso do capítulo |
| `scrapbook` | cargos, cores, níveis, sugestões, aniversários, ficha aprovada | papel pontilhado, polaroid com o ícone, washi tape, adesivos (cores: polaroids das cores) |
| `cartao` | suporte | cartão de transporte claro com chip e o ícone estampado |
| `cartaz` | eventos (calendário, festivais, escolares, sazonais, especiais: todo banner com cor `eventos`) | fim de tarde de festival: varal de lanternas, pôster com o ícone, fogos e carimbo vermelho (`selo`: um kanji na porta, a data num anúncio) |
| `minimalista` | regras, guia, anúncios, staff | degradê claro, o japonês gigante e bem clarinho ao fundo |
| `bordado` | boas-vindas, escolas, raças | o original abaixo, até ganharem o **cenário ilustrado** (pintura do Codex) |

Banner novo: ponha no grupo certo em `estiloDe`. Nada de tema escuro (`noite`) fora do bordado: o
dono não gostou do escuro no Tokyo.

## Bordado: como fica (camadas, de baixo para cima)

1. **Fundo**: degradê pastel do tema, poá branco, duas manchas de luz.
2. **Renda e costura**: meias-luas no topo e na base, retângulo tracejado na cor do banner, borda
   branca grossa de "adesivo". Cantos transparentes (webp com alfa).
3. **Enfeites** (sakura de 5 pétalas, brilho de 4 pontas, coração) espalhados na **direita** e em
   migalhas nas bordas. Posições sorteadas com **semente = título**: cada banner é diferente e o
   mesmo banner sai sempre igual.
4. **Medalhão**: disco com babados, anel tracejado, o **emoji em arte Twemoji** e um **laço** em
   cima (`src/ui/icone.ts` lê o SVG de `@twemoji/svg`, nada é baixado em tempo de execução).
5. **Texto**: rótulo espaçado em caixa alta entre `✦`, título grande com halo, **japonês ao lado do
   título** (`jp`), resumo em tom suave.

## Temas

| tema | uso | cara |
|---|---|---|
| `sakura` (padrão) | quase tudo | rosa-bebê → lavanda, texto vinho |
| `noite` | vida noturna, Tokyo, eventos à noite | ameixa escuro, texto branco com neon rosa |
| `neve` | Sapporo, inverno, fim de ano | branco-azulado → rosa, texto índigo |

A `cor` de cada banner (costura, laço, pétalas, rótulo) é **a mesma `COR` do container** embaixo.

**Uma cor por assunto** (pedido do dono, 29/11/2026): o rosa é a MARCA e fica na porta de entrada (`info`: boas-vindas,
regras, guia, anúncios, atualização), em Hanazono e no que é carinho (`comunidade`: presente, troca). Cada sistema tem o
seu pastel: `central` menta, `personagens` lilás (ficha, raças), `banco` verde-água, `economia` sálvia (trabalho, lojas,
pontos), `veiculos` pêssego, `staff` azul-acinzentado; cidades pela identidade (Tokyo neon lilás, Kyoto vermelho do torii).
Banner novo: use a cor do assunto dele, nunca rosa por padrão.

## Fluxo

1. Acrescente o banner em `src/data/banners.ts`: `{ rotulo, titulo, jp?, resumo, cor, emoji, tema? }`.
2. `npm run banners` (todos) ou `npm run banners -- id1 id2` → grava `assets/banners/<id>.webp`.
3. **Abra a imagem e confira** antes de usar (ícone some no fundo? texto encolheu demais?).
4. Na mensagem: `cartao(cor, filhos, { banner: "id" })` anexa o arquivo e põe a galeria no topo.

Os banners são **estáticos e versionados em `assets/banners/`**: o bot só anexa o arquivo, não
desenha nada em tempo de execução. (Por que não um link: URL de anexo do Discord expira; o
arquivo local nunca.)

## Quem ganha banner

- **Portas**: boas-vindas, regras, guia, cada cidade, cada sistema (suporte, cargos, cores,
  níveis, sugestões, aniversários), personagens, eventos, staff.
- **Momentos** (quando os sistemas existirem): ficha aprovada, subiu de nível, aniversário.
- **Sem banner**: lugar de RP comum (usa ícone grande à direita), painel que muda a cada clique,
  aviso curto, efêmera, log.
- Texto específico (nome da pessoa, do personagem) fica no **container**, nunca no banner.

## Pontos que dão problema (já resolvidos no código)

- **Fonte**: sempre `fontfile` (`assets/fontes/MPLUSRounded1c-ExtraBold.ttf`, OFL, tem japonês)
  **e** o nome INTERNO da família: `Rounded Mplus 1c ExtraBold` (tabela "name" do .ttf). Com o nome
  comercial ("M PLUS Rounded 1c") o Pango não acha e cai numa serifada (no Windows sempre).
  Sem a fonte o Pango cai numa serifada. Algumas espessuras não carregam; a ExtraBold carrega.
- **Escapar** `& < >` (o texto é markup Pango).
- **Texto comprido**: `caber()` mede e redesenha menor; o halo usa o mesmo tamanho.
- **Símbolos no texto** (♡, ✿, ୨୧) dependem de fonte do sistema: desenhe-os em SVG (como as
  sakuras e o laço), não escreva no texto. O `✦` do rótulo já foi conferido.
- **Emoji sem arte no Twemoji** (`temArte(emoji)` falso): o banner sai sem medalhão, o texto
  começa mais à esquerda.
- **Ícone claro some no disco branco** (ex.: 🤍, 🥛): troque o emoji ou use o tema `noite`.
- **Editar** mensagem trocando o banner: `edicao(payload)` manda `attachments: []`, senão o anexo
  antigo fica junto.

## Créditos

Arte dos emojis: Twemoji (CC-BY 4.0), crédito em `assets/CREDITOS.md`. Fonte: M PLUS Rounded 1c
(SIL OFL 1.1).
