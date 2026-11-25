// Aniversários: datas, 29 de fevereiro, fuso de Brasília e telas dentro dos limites.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MessageFlags } from "discord.js";
import {
  cartaoDeParabens, cartaoDoMes, dataEmTexto, diasAte, fazAniversario, hojeEmBrasilia, painelDeAniversarios, telaProximos, validarData,
  type Aniversario,
} from "../src/sistemas/aniversarios.ts";
import { foraDosLimitesV2, medirV2, type Payload } from "../src/ui/container.ts";

test("valida dia conforme o mês", () => {
  assert.deepEqual(validarData("25", 11), { ok: true, valor: { dia: 25, mes: 11 } });
  assert.deepEqual(validarData("29", 2), { ok: true, valor: { dia: 29, mes: 2 } });
  assert.equal(validarData("30", 2).ok, false);
  assert.equal(validarData("31", 4).ok, false);
  assert.equal(validarData("0", 1).ok, false);
  assert.equal(validarData("abc", 1).ok, false);
  assert.equal(validarData("10", 13).ok, false);
});

test("29 de fevereiro comemora no dia 28 em ano não bissexto", () => {
  const a = { dia: 29, mes: 2 };
  assert.ok(fazAniversario(a, { ano: 2027, mes: 2, dia: 28 }));
  assert.ok(!fazAniversario(a, { ano: 2028, mes: 2, dia: 28 }));
  assert.ok(fazAniversario(a, { ano: 2028, mes: 2, dia: 29 }));
});

test("o dia vira à meia-noite de Brasília, não de Londres", () => {
  // 25/11 às 23h30 em Brasília = 26/11 às 02h30 UTC.
  assert.equal(hojeEmBrasilia(new Date("2026-11-26T02:30:00Z")).chave, "2026-11-25");
  assert.equal(hojeEmBrasilia(new Date("2026-11-26T03:00:00Z")).chave, "2026-11-26");
});

test("dias até o próximo aniversário", () => {
  const hoje = { ano: 2026, mes: 11, dia: 25 };
  assert.equal(diasAte({ dia: 25, mes: 11 }, hoje), 0);
  assert.equal(diasAte({ dia: 26, mes: 11 }, hoje), 1);
  assert.equal(diasAte({ dia: 24, mes: 11 }, hoje), 364);
  assert.equal(dataEmTexto({ dia: 1, mes: 3 }), "1 de março");
});

async function conferir(nome: string, pp: Payload | Promise<Payload>) {
  const p = (await pp) as Payload & { content?: unknown; embeds?: unknown };
  assert.ok(p.flags & MessageFlags.IsComponentsV2, nome);
  assert.equal(p.content, undefined, nome);
  assert.equal(p.embeds, undefined, nome);
  assert.equal(p.components.length, 1, nome);
  assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), [], nome);
}

test("telas de aniversário são um container dentro dos limites", async () => {
  const ctx = { c: () => "<#1>", r: () => "<@&1>" };
  const muitos: [string, Aniversario][] = Array.from({ length: 200 }, (_, i) => [`${100000000000000000n + BigInt(i)}`, { dia: (i % 28) + 1, mes: 11, marcadoEm: "" }]);
  await conferir("painel", painelDeAniversarios(ctx));
  await conferir("próximos", telaProximos(muitos, "1", new Date("2026-11-25T12:00:00Z")));
  await conferir("próximos vazio", telaProximos([], "1"));
  await conferir("parabéns", cartaoDeParabens("1", "Hana", "https://cdn.discordapp.com/embed/avatars/0.png"));
  await conferir("mês cheio", cartaoDoMes(11, muitos));
  await conferir("mês vazio", cartaoDoMes(2, []));
});
