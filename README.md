# Midara Bot ・ servidor de RP no Japão moderno

Bot (TypeScript + discord.js v14) que monta e decora um servidor de Roleplay **slice of life** no Japão moderno:
categorias são **cidades**, canais são **lugares físicos**, e a identidade visual é **rosa, estilo Amino**
(ASCII, kaomojis, molduras, divisórias, banners kawaii). Servidor **+18**.

## Começando

Precisa do **Node.js 22.18 ou mais novo** (ele roda TypeScript direto, sem compilar). Confira com `node --version`.

```
npm install
cp .env.example .env    # e preencha com os dados do bot
npm run checar          # confere os tipos
npm test
```

## Comandos

| comando | o que faz |
|---|---|
| `npm start` | liga o bot (precisa ficar ligado para os tickets responderem) |
| `npm run montar:seco` | monta e mede todas as mensagens sem falar com o Discord |
| `npm run montar` | liga o bot e cria/atualiza cargos, categorias, canais, permissões e mensagens fixas |
| `npm run montar -- --mensagens` | só edita as mensagens fixas |
| `npm run comunidade` | ativa a Comunidade, a triagem de regras, as perguntas de entrada (cargos e cor) e a tela de boas-vindas |
| `npm run banners` | redesenha os banners em `assets/banners/` (`-- id1 id2` para só alguns) |
| `npm run emojis` | plano de envio dos emojis próprios (`-- executar` para enviar) |
| `npm test` | regras dos enfeites e da mensagem em container |
| `npm run checar` | confere os tipos (TypeScript); tem que passar antes de commit |

`.env`: `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID` e `DISCORD_CLIENT_SECRET` (OAuth2 do Developer Portal; só a Activity da cozinha usa).

## Hospedar na Square Cloud

`squarecloud.app` já está na raiz (liga com `node src/index.ts`; Node 23.6+ roda `.ts` direto).
- O token e os ids do `.env` vão nas **variáveis de ambiente** do painel (o `.env` não sobe).
- `dados/estado.json` (ids do servidor) está no Git e sobe junto. O banco das fichas e as imagens
  (`dados/midara.db*`, `dados/imagens/`) não: suba pelo gerenciador de arquivos da Square Cloud.
- Ligue o bot num lugar só: duas cópias respondem o mesmo clique.

## Onde está cada coisa

- `src/data/cidades.ts` — as 6 cidades e os 84 lugares de RP (descrição, ambientação, ideias de cena).
- `src/data/estrutura.ts` — todas as categorias e canais, com perfil de permissão.
- `src/data/cargos.ts` — cargos, divisórias, permissões da equipe e as 24 cores de nome.
- `src/mensagens/` — o conteúdo de cada mensagem fixa.
- `src/ui/` — kit de container, enfeites Amino, banner, ícones e cartela de cores.
- `dados/estado.json` — ids criados no servidor (versionado: o bot precisa dele para subir).

## Regras do projeto

Ver `CLAUDE.md`: toda mensagem do bot é **container**; os sistemas (tickets, níveis, etc.) por enquanto só são
**descritos** nos canais.

## Skills

`.claude/skills/`: `container-discord` (como toda mensagem deve ficar), `banner-discord` (capas) e
`pedir-emoji` (emojis próprios para substituir os genéricos dos banners; perfil em `.claude/emojis.md`).
