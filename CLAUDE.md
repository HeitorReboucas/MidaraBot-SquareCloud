# Servidor de RP — Japão moderno (Slice of Life)

Bot Discord (**TypeScript** + discord.js v14, ESM) que monta e decora um servidor de Roleplay ambientado
no Japão moderno: categorias são cidades/regiões, canais são lugares físicos, identidade visual
rosa com estética Amino (ASCII, Unicode, kaomojis, divisórias ornamentais).

## TypeScript

- O Node (22.18+) roda os `.ts` direto, sem compilar: `node src/index.ts`. Por isso o código usa só
  sintaxe que dá para apagar (`erasableSyntaxOnly`): **nada de `enum`, `namespace` nem parâmetro
  `private`/`public` no construtor**. Para lista fechada, use união de textos (`"aberto" | "encerrado"`).
- Imports entre arquivos do projeto levam a extensão `.ts` (`from "./cargos.ts"`), e import só de tipo
  usa `import type` / `type X` (`verbatimModuleSyntax`).
- `npm run checar` (tsc, modo `strict`) tem que passar sem erro antes de commit, junto com `npm test`.
- Os tipos de dados ficam junto dos dados: `Lugar`/`Cidade`/`Escola` em `cidades.ts`, `Canal`/`Categoria`
  em `estrutura.ts`, `Cargo` em `cargos.ts`, `Estado` (dados/estado.json) em `estado.ts`, `Ctx`/`Fixa`
  das mensagens em `mensagens/tipos.ts`, `Payload`/`Filho`/`Cor` em `ui/container.ts`.
- Projeto convertido de JavaScript em 24/11/2026, a pedido do dono.

## Regras do projeto

### 1. Toda mensagem do bot vai em container (Components V2) — SEM EXCEÇÃO

Sempre que o bot mandar qualquer coisa num chat (canal, resposta de comando, resposta de botão,
efêmera, DM, aviso de erro, log), a mensagem é **um container** (`MessageFlags.IsComponentsV2`),
montado com o kit `src/ui/container.ts` e no padrão da skill `container-discord`.

- Nunca `content` solto, nunca `embeds`: com a flag V2 o Discord recusa os dois, e sem ela a
  mensagem sai fora da identidade visual.
- Erro e aviso curto também: `cartao("aviso", [aviso("erro", "…")])`.
- Pedido do dono do servidor (24/11/2026). Vale para qualquer código novo e para script avulso
  que poste mensagem.

### 2. Sistemas: primeiro descrever, depois desenvolver

Cada canal de sistema ainda não desenvolvido recebe uma mensagem (em container) explicando
**como o sistema vai funcionar**. Só implementar um sistema quando o dono pedir.

Já funcionam (24/11/2026):
- **Tickets** (`src/sistemas/tickets.ts`, molde do Umamusume): painel no 🎫・suporte com Denúncia, Ficha,
  Parceria e Dúvida (o dono preferiu a denúncia ali, sem canal próprio); cada caso é um tópico privado,
  aviso no 🚨・denúncias da staff, um caso aberto por pessoa. Precisa do bot ligado (`npm start`).
- **Sugestões em fórum**, com tags de status e post-tutorial fixado e trancado.
- **Cargos e cores**: pela Integração nativa (`npm run comunidade`), sem bot.
- **Localização** (cargo por cidade/escola que libera ver a categoria): estrutura pronta, falta o
  sistema de viagem.

Ainda descritos, não desenvolvidos: viagem, níveis, aniversários, voz temporária, logs.
Casas, hotel e semelhantes continuam canais de texto (não virar fórum, pedido do dono).

### 3. Mensagem do bot em canal onde membros escrevem fica fixada

Canais de RP, comunidade e fichas: a conversa empurra a mensagem do bot para cima, então ela vai
**fixada** e a descrição do canal avisa "📌 … nos fixados". Pedido do dono (24/11/2026).

### 4. Escolas têm categoria própria

Escola Técnica Hanazono (18+, em Hanazono) e Universidade Seiran (18+, em Tokyo) são categorias
separadas das cidades (`ESCOLAS` em `src/data/cidades.ts`). Pedido do dono (24/11/2026).

## Skills do projeto

- `container-discord`: como toda tela/mensagem do bot deve ficar (hierarquia, enfeites Amino,
  cores rosa, limites do V2).
- `banner-discord`: capa 1200×300 rosa/kawaii para mensagens de destaque.
- `pedir-emoji`: emojis próprios (Codex) para substituir os genéricos dos banners; perfil em
  `.claude/emojis.md`.
