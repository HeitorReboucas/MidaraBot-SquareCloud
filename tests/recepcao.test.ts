// 🛎️ Recepção v2 (27/11/2026): a chegada (plataforma + placa da estação) e a partida (bilhete carimbado) em imagem,
// deitadas e dentro dos limites; o cartão cabe no V2 com o anexo, marca só quem entrou e tem os atalhos; o tempo por
// extenso; e a coleção "recepcao" protegida do reset.
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

process.env.MIDARA_BANCO = ":memory:";
const R = await import("../src/ui/recepcao-imagem.ts");
const E = await import("../src/sistemas/entradas.ts");
const { PROTEGIDAS } = await import("../src/sistemas/reset.ts");
const { foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");

const FOTO = "assets/emojis/rp_mascote.png";
const LONGO = "Ren Takahashi da Silva Montenegro de Alcântara";

async function deitada(nome: string, png: Buffer | Promise<Buffer>) {
  const m = await sharp(await png).metadata();
  assert.ok(m.width! > m.height!, `${nome}: deitada (${m.width} × ${m.height})`);
  assert.ok(m.height! <= 820, `${nome}: altura ${m.height} passa de 820`);
}

test("chegada: nova, de volta com selo, marco, nome comprido e foto ruim", async () => {
  const bytes = await sharp(FOTO).png().toBuffer();
  await deitada("nova", R.desenharChegada(0xf06ba8, { nome: "Hana", foto: bytes, legenda: "Hana", numero: 37, data: "27 de novembro" }));
  await deitada("volta", R.desenharChegada(0xf06ba8, { nome: LONGO, foto: FOTO, legenda: "Akemi Kurogane", selo: bytes, numero: 1000, data: "27 de novembro", volta: { vezes: 3, fora: "1 ano e 11 meses" } }));
  await deitada("foto ruim", R.desenharChegada(0xf06ba8, { nome: "🌸✨", foto: Buffer.from("não é imagem"), legenda: "x", selo: null, numero: 2, data: "1 de janeiro", volta: { vezes: 1, fora: null } }));
});

test("partida: com e sem personagem, nome comprido", async () => {
  await deitada("partida", R.desenharPartida(0xf06ba8, { nome: LONGO, foto: FOTO, ficou: "3 meses e 2 dias", total: 136, personagem: LONGO, data: "27 de nov de 2026" }));
  await deitada("partida sem nada", R.desenharPartida(0xf06ba8, { nome: "Hana", foto: null, ficou: null, total: 1, personagem: null, data: "1 de jan de 2027" }));
});

test("marcos: os números redondos", () => {
  for (const n of [10, 25, 50, 100, 200, 1000, 1250]) assert.ok(R.ehMarco(n), `${n} é marco`);
  for (const n of [1, 11, 99, 150, 1100]) assert.ok(!R.ehMarco(n), `${n} não é marco`);
});

test("duração por extenso", () => {
  const h = 3_600_000;
  const d = 24 * h;
  assert.equal(E.duracao(10 * 60_000), "menos de uma hora");
  assert.equal(E.duracao(h), "1 hora");
  assert.equal(E.duracao(5 * h), "5 horas");
  assert.equal(E.duracao(d), "1 dia");
  assert.equal(E.duracao(12 * d), "12 dias");
  assert.equal(E.duracao(30 * d), "1 mês");
  assert.equal(E.duracao(92 * d), "3 meses e 2 dias");
  assert.equal(E.duracao(365 * d + 125 * d), "1 ano e 4 meses");
});

const cabe = (nome: string, p: { components: Parameters<typeof medirV2>[0]; files?: unknown[] }, anexo: string) => {
  assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), [], nome);
  assert.ok((p.files as { name: string }[] | undefined)?.some((f) => f.name === anexo), `${nome}: anexo ${anexo}`);
};

test("cartões: imagem anexada, cabe no V2, marca só quem entrou e tem o botão dos guias", async () => {
  const base = { id: "111", nome: LONGO, usuario: "hana_*", avatar: "https://cdn.discordapp.com/embed/avatars/0.png", total: 100, guildId: "999" };
  const nova = await E.cartaoDeEntrada({ ...base, fotoAvatar: null });
  cabe("chegada", nova, "chegada.webp");
  assert.deepEqual((nova as { allowedMentions?: { users?: string[] } }).allowedMentions?.users, ["111"]);
  assert.ok(JSON.stringify(nova.components).includes("guia:menu"), "botão Abrir os guias");
  const volta = await E.cartaoDeEntrada({ ...base, volta: { vezes: 2, fora: "12 dias" }, personagem: { nome: "Akemi", retrato: FOTO, cidade: "Tokyo", cargos: true } });
  cabe("volta", volta, "chegada.webp");
  assert.match(JSON.stringify(volta.components), /Akemi/);
  const saida = await E.cartaoDeSaida({ ...base, ficou: "3 dias", personagem: "Akemi" });
  cabe("partida", saida, "partida.webp");
  assert.ok(!(saida as { allowedMentions?: unknown }).allowedMentions || !JSON.stringify(saida.components).includes("<@111>"), "a saída não marca");
});

test("a recepção lembra de quem passou e não é apagada pelo reset", () => {
  assert.ok(PROTEGIDAS.has("recepcao"));
});
