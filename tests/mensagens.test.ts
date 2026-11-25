// Regra 1 do projeto: toda mensagem do bot é um container (Components V2),
// sem `content` nem `embeds`, e dentro dos limites do Discord.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MessageFlags } from "discord.js";
import { TODOS_OS_CANAIS } from "../src/data/estrutura.ts";
import { mensagensDoCanal } from "../src/mensagens/index.ts";
import { aviso, barra, cartao, foraDosLimitesV2, medirV2, progresso } from "../src/ui/container.ts";
import type { Ctx } from "../src/mensagens/index.ts";

const ctx: Ctx = { c: () => `<#1>`, r: () => `<@&1>` };

test("toda mensagem fixa é container, sem content nem embeds, dentro dos limites", async () => {
  let total = 0;
  for (const canal of TODOS_OS_CANAIS) {
    for (const fn of mensagensDoCanal(canal, ctx)) {
      // Lido como objeto solto: o teste confere o que vai de verdade para o Discord.
      const p = (await fn()) as Awaited<ReturnType<typeof fn>> & { content?: unknown; embeds?: unknown };
      total++;
      assert.ok(p.flags & MessageFlags.IsComponentsV2, `${canal.nome}: sem flag V2`);
      assert.equal(p.content, undefined, `${canal.nome}: tem content`);
      assert.equal(p.embeds, undefined, `${canal.nome}: tem embeds`);
      assert.equal(p.components.length, 1, `${canal.nome}: deve ser UM container`);
      assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), [], canal.nome);
    }
  }
  assert.ok(total > 100, `só ${total} mensagens`);
});

test("cartão efêmero leva as duas flags", () => {
  const p = cartao("aviso", [aviso("erro", "Algo deu errado.")], { efemera: true });
  assert.ok(p.flags & MessageFlags.Ephemeral);
  assert.ok(p.flags & MessageFlags.IsComponentsV2);
});

test("barra nunca cheia antes de acabar nem vazia depois de começar", () => {
  assert.equal(barra(0.97), "▰▰▰▰▰▰▰▰▰▱");
  assert.equal(barra(0.01), "▰▱▱▱▱▱▱▱▱▱");
  assert.equal(progresso(2, 5), "▰▰▰▰▱▱▱▱▱▱ 2/5");
});

test("todo lugar de RP tem ícone próprio mapeado (banner ou tipo de lugar)", async () => {
  const { nomeDoEmoji, EMOJIS } = await import("../src/data/emojis.ts");
  const sem = TODOS_OS_CANAIS.filter((c) => c.lugar && !nomeDoEmoji(c.lugar.emoji)).map((c) => c.nome);
  assert.deepEqual(sem, [], "lugares sem ícone no mapa");
  // Cada Unicode aponta para UM nome só.
  const vistos = Object.values(EMOJIS).flat().map((e) => e.replace(/\ufe0f/g, ""));
  assert.equal(new Set(vistos).size, vistos.length, "emoji repetido em dois nomes do mapa");
  // Toda chave do mapa tem a arte no disco (assets/emojis/rp_<nome>.png).
  const { arteDoEmoji } = await import("../src/data/emojis.ts");
  const semArte = Object.entries(EMOJIS).filter(([, lista]) => !arteDoEmoji(lista[0]!)).map(([nome]) => nome);
  assert.deepEqual(semArte, [], "chave do mapa sem rp_<nome>.png");
});
