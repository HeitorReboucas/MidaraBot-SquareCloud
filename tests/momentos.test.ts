// 💞 Momentos do casal (src/sistemas/momentos.ts + src/ui/momento-imagem.ts): cada momento monta e desenha, e o casamento
// aceito publica a notícia com o `momento` (a rotina do MiNews desenha a foto antes de postar).
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

process.env.MIDARA_BANCO = ":memory:";
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const M = await import("../src/sistemas/momentos.ts");
const { NOTICIAS } = await import("../src/sistemas/celular/dados.ts");
const { RELACOES } = await import("../src/sistemas/relacionamentos.ts");
const R = await import("../src/sistemas/relacionamentos.ts");

const ficha = (u: string, nome: string, raca: string) => FICHAS.gravar(u, {
  usuario: u, nome, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca, idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
} as never);
ficha("m1", "Akemi", "demonio");
ficha("m2", "Rin", "anjo");

test("cada momento monta e desenha deitado", async () => {
  const momentos = [
    M.momentoDoPedido("m1", "m2", "namoro", ["m2"]),
    M.momentoDoStatus("m1", "m2", "noivado"),
    M.momentoDoStatus("m1", "m2", "casamento"),
    M.momentoDoEncontro("m1", "m2", "Karaokê", true, 2, Date.now() + 3600e3),
    M.momentoDoNascimento("m2", "m1", "hibrido:anjo+demonio", "Kurogane"),
  ];
  assert.equal(momentos[2]!.tipo, "casamento");
  assert.equal(momentos[4]!.bebe?.raca, "Nefilim");
  for (const m of momentos) {
    const meta = await sharp(await M.imagemDoMomento(0xd9659f, m)).metadata();
    assert.equal(meta.width, 1200, m.selo);
  }
});

test("o casamento aceito publica a notícia com o momento (a foto sai na hora de postar)", () => {
  const chave = ["m1", "m2"].sort().join(":");
  RELACOES.gravar(chave, { status: "noivado", desde: Date.now() - 4 * 24 * 3600e3 } as never);
  R.PEDIDOS.gravar(chave, { de: "m1", para: "m2", tipo: "casamento", em: Date.now(), precisa: ["m2"], aceitaram: [] });
  const r = R.responder("m2", chave, true);
  assert.ok(r.ok, r.ok ? "" : r.erro);
  const noticia = NOTICIAS.todos().map(([, n]) => n).find((n) => n.momento?.tipo === "casamento");
  assert.deepEqual(noticia?.momento, { tipo: "casamento", a: "m1", b: "m2" });
});
