---
name: pedir-emoji
description: Pede ao Codex (plugin do VS Code) emojis/ícones próprios para o servidor de RP no Japão moderno, no estilo sticker kawaii rosa (Amino) definido em .claude/emojis.md, recorta, confere numa folha de revisão e liga no projeto — trocando o emoji genérico (Twemoji) dos banners e ícones grandes pela arte própria e, se for o caso, enviando como emoji do aplicativo para usar em texto e botões. Usar quando pedirem um emoji ou ícone novo, para substituir os emojis genéricos dos banners, refazer um emoji, ou quando uma mensagem usar emoji genérico onde caberia um próprio.
---

# Pedir emoji/ícone ao Codex

Quem desenha é o Codex (extensão do VS Code), chamado daqui pela linha de comando. Quem decide o que
desenhar, confere e entrega é você. Tudo que é deste projeto (tema, estilo, paleta, pastas, envio) está no
**perfil de ícones `.claude/emojis.md`** — leia antes de começar.

Como os emojis próprios entram no projeto:
- `src/data/emojis.ts` → `EMOJIS`: `nome` (sem `rp_`) → emojis Unicode que ele substitui.
- `assets/emojis/rp_<nome>.png` → a arte. Com ela no disco, **banners e ícones grandes trocam sozinhos**
  (`src/ui/icone.ts` prefere a arte própria ao Twemoji); basta `npm run banners`.
- `src/data/emojis-ids.json` → ids dos emojis do aplicativo (para texto e botões), gravados por `npm run emojis`.

## 1. Antes de pedir

- Veja se já existe: `ls assets/emojis` e `EMOJIS` em `src/data/emojis.ts`. Se existir, só acrescente o
  Unicode na lista dele e avise que não precisou de desenho novo.
- **Substituir os genéricos dos banners**: a lista é o `emoji` de cada banner em `src/data/banners.ts` (e as
  cidades em `src/data/cidades.ts`). Todos já têm nome em `EMOJIS`. Faça em lotes pequenos (4 a 6) para
  conferir o estilo antes de gastar o resto.
- **O primeiro lote define o estilo do projeto**: ainda não há ícone aprovado. Mande os banners como
  referência (seção Referências do perfil) e mostre o resultado ao dono antes do segundo lote.
- Para cada ícone decida ONDE aparece (qual banner, ao lado de quais outros) e O QUE desenhar: um objeto só,
  com silhueta própria, que não se confunda com os vizinhos. Lembre que no banner ele fica num **disco branco
  pequeno**: objeto claro demais some (use creme e contorno forte).
- Nome do arquivo: `rp_<nome>` com o mesmo `<nome>` de `EMOJIS`.

## 2. Montar o pedido

Copie `modelo-pedido.md` (nesta pasta) para `docs/pedidos-emoji/<assunto>.md` e preencha:
- `{{QUANTOS}}`: "ONE icon image" ou "N icon images"; `{{TOTAL}}`: o número;
- `{{REFERENCIAS}}`: as imagens que vão com `-i` e os ícones vizinhos na mesma tela;
- `{{ICONES}}`: uma linha por ícone, `- rp_nome: where it is used. Draw ... It must not look like ...`;
- `{{REVISAO}}`: `assets/emojis/_revisao_<assunto>.png`.
O pedido vai em **inglês**, entre cercas ``` no arquivo, seguido de uma seção "Depois que o Codex terminar"
dizendo quais banners regerar. Mantenha a seção final "MANDATORY: finish the whole list" do modelo.

## 3. Chamar o Codex (em segundo plano: gerar imagem leva minutos)

Referências PNG (o Codex lê PNG; os banners são webp):
```bash
S=<scratchpad>
node -e "const s=require('sharp');for(const b of ['boas_vindas','tokyo'])s('assets/banners/'+b+'.webp').png().toFile('$S/ref-'+b+'.png')"
```

```bash
mkdir -p assets/emojis/_bruto
CODEX="$(ls -d ~/.vscode/extensions/openai.chatgpt-*/bin/*/codex* 2>/dev/null | grep -E 'codex(\.exe)?$' | tail -1)"
awk '/^```$/{n++; next} n==1' docs/pedidos-emoji/<assunto>.md > $S/pedido.txt
"$CODEX" exec -C "C:/Users/Pichau/Desktop/midara-bot" -s workspace-write --skip-git-repo-check \
  -c features.image_generation=true \
  -i $S/ref-boas_vindas.png -i $S/ref-tokyo.png \
  -o $S/resposta.txt - < $S/pedido.txt > $S/log.txt 2>&1
```

- `run_in_background` e espere a notificação; depois leia `resposta.txt` e confira a pasta `_bruto/`.
- ⚠️ **Nunca duas rodadas ao mesmo tempo** (o Codex pega o PNG mais novo gerado; duas rodadas trocam os
  arquivos). Antes de chamar, confira que não há `codex.exe exec` rodando.
- **"Sem ferramenta de imagem" pode ser passageiro**: tente de novo; se persistir, peça ao dono para testar
  uma imagem na extensão ou refazer o login. **Nunca aceite SVG ou desenho feito por código.**
- `usage_limit_reached`: pare e diga o que faltou.
- Não gere pela API da OpenAI sem o dono autorizar (é cobrado à parte).

## 4. Recortar e conferir

Da raiz do projeto:
```bash
node .claude/skills/pedir-emoji/recortar.cjs assets/emojis/_bruto assets/emojis [rp_nome ...]
node .claude/skills/pedir-emoji/folha-revisao.cjs assets/emojis/_revisao_<assunto>.png assets/emojis/rp_a.png ...
```
`recortar.cjs` apaga fundo e xadrez desenhado, centraliza e devolve 512×512 com 6% de margem (passe só os
nomes refeitos, para não sobrescrever um recorte ajustado à mão). `folha-revisao.cjs` mostra cada ícone grande,
em 64 px e em 32 px no fundo do Discord.

Olhe a folha com `Read` e **abra cada PNG grande**. Confira:
- passa em cada item da seção **Vibe** do perfil;
- nada cortado, lê em 32 px, não parece emoji de celular;
- sobrou xadrez, halo claro ou texto? Furos do objeto ficaram transparentes?
- **no banner**: gere só os banners afetados numa pasta de teste e olhe. O ícone some no disco branco?

O que falhar volta ao Codex **antes** de mostrar ao dono (nova chamada explicando o que corrigir e
autorizando sobrescrever **só** aquele arquivo). Mostre a folha ao dono com o caminho dela.

## 5. Entregar (só com o ok do dono)

1. **Banners**: `npm run banners -- <ids afetados>` → confira as imagens → `npm run montar` (edita as
   mensagens fixas com a capa nova).
2. **Texto/botões** (se o ícone também vai em mensagem): `npm run emojis` (plano) e
   `npm run emojis -- executar` (envia o que falta e grava `src/data/emojis-ids.json`). Use `emTexto(...)` ou
   `emojiDoBot(...)` no código.
3. `npm test`.

## Regras

- O Codex só escreve em `assets/emojis/_bruto/` e na folha de revisão; você, no código e em `EMOJIS`.
- Nunca sobrescreva ícone existente sem o dono pedir.
- Para trocar um emoji do aplicativo já enviado sem deixar o bot sem ícone: suba `rp_<nome>_n`, troque o id
  no `emojis-ids.json`, atualize as mensagens, e só então apague o antigo.
- Nome de canal, categoria e cargo só aceita emoji Unicode: emoji próprio não entra lá.
- Discord não mostra emoji personalizado no TEXTO de um botão, só no campo de ícone.
- Toda mensagem que anunciar os emojis novos sai em container (CLAUDE.md, regra 1).
