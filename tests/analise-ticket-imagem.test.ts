// Análise de ficha e tickets em imagem (27/11/2026): o formulário da equipe e a faixa do caso saem no tamanho
// certo em todos os casos (nome longo, híbrido, filho, edição, sem foto, sem potencial; cada tipo de ticket,
// aberto e encerrado), e os cartões continuam um container V2 dentro dos limites, com os mesmos botões, e a
// edição manda a imagem nova no lugar da velha.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MessageFlags } from "discord.js";
import sharp from "sharp";

process.env.MIDARA_BANCO = ":memory:";
const { desenharAnalise, descricaoDaAnalise } = await import("../src/ui/analise-imagem.ts");
const { desenharTicket, ALTURA_DO_TICKET } = await import("../src/ui/ticket-imagem.ts");
const { cartaoDaAnalise, cartaoDaFichaAprovada } = await import("../src/sistemas/ficha/telas.ts");
const { TIPOS_DE_TICKET, cartaoDeAbertura, cartaoDeAlerta, dataBR } = await import("../src/sistemas/tickets.ts");
const { edicao, foraDosLimitesV2, medirV2 } = await import("../src/ui/container.ts");
type Payload = Awaited<ReturnType<typeof cartaoDaAnalise>>;
type DadosDaAnalise = Parameters<typeof desenharAnalise>[0];
type Rascunho = Parameters<typeof cartaoDaAnalise>[0];
type Caso = Parameters<typeof cartaoDeAbertura>[0]["caso"];

const FOTO = new URL("../assets/emojis/rp_mascote.png", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

async function medida(b: Buffer) {
  const m = await sharp(b).metadata();
  return { l: m.width!, a: m.height!, formato: m.format };
}

const ats = (v: number[], p: (number | null)[]) => (["Corpo", "Destreza", "Mental", "Social"] as const).map((nome, i) => ({ nome, emoji: "💪", atual: v[i]!, potencial: p[i]!, teto: v[i]! * 3 }));
const base: DadosDaAnalise = {
  cor: 0xa8577f, tipo: "nova", situacao: "pendente", nome: "Akemi Kurogane", foto: FOTO, emojiSemFoto: "🧑",
  sexo: { emoji: "♀️", nome: "Feminino" }, genero: { emoji: "👩", nome: "Mulher cis" }, idade: 24, faixaDeIdade: "18 a 80 anos",
  raca: { emoji: "🧑", nome: "Humano", detalhe: "sorteio: 80%" }, cidade: { emoji: "🗼", nome: "Tokyo" },
  origem: { emoji: "🌸", texto: "Personagem original (OC)", detalhe: "criado(a) pelo jogador" }, filhoDe: null,
  atributos: ats([3, 3, 3, 3], [7, 9, 4, 6]), mudou: [], mudouEmTexto: [],
};

test("análise em imagem: 1200 de largura e no máximo 820 de altura em todo caso", async () => {
  const casos: Record<string, DadosDaAnalise> = {
    nova: base,
    "nome longo e outra obra": { ...base, situacao: "aprovada", cor: 0x6fd3a8, nome: "Seraphina Alexandrina von Hohenzollern-Kurogane da Silva Sauro",
      origem: { emoji: "🎭", texto: "Frieren (Sousou no Frieren: Beyond Journey's End, temporada 2, parte 3)", detalhe: "personagem de Sousou no Frieren" } },
    "filho híbrido sem foto": { ...base, foto: null, situacao: "recusada", cor: 0xe0475b, filhoDe: ["Akemi Kurogane", "Haru Tanaka"],
      raca: { emoji: "🧝", nome: "Meio-elfo", detalhe: "híbrida: só nasce por linhagem" } },
    "edição com ajustes": { ...base, tipo: "edicao", situacao: "ajustes", cor: 0xc9a0b6, mudou: ["nome", "aparencia", "cidade", "genero", "idade"], mudouEmTexto: ["Nome", "Aparência", "História"] },
    "foto que sumiu e sem potencial": { ...base, foto: "C:/nao/existe.png", atributos: ats([5, 4, 4, 4], [null, null, null, null]), sexo: null, genero: null, idade: null, faixaDeIdade: null, raca: null, cidade: null },
    "potencial alto": { ...base, atributos: ats([5, 5, 5, 5], [15, 15, 15, 15]) },
  };
  for (const [nome, d] of Object.entries(casos)) {
    const m = await medida(await desenharAnalise(d));
    assert.equal(m.formato, "webp", nome);
    assert.equal(m.l, 1200, `${nome}: largura`);
    assert.ok(m.a <= 820, `${nome}: ${m.a} de altura (teto 820)`);
  }
  assert.match(descricaoDaAnalise(casos["filho híbrido sem foto"]!), /filho\(a\) de Akemi Kurogane & Haru Tanaka/);
});

test("ticket em imagem: faixa deitada e baixa para cada tipo, aberto e encerrado", async () => {
  for (const [chave, t] of Object.entries(TIPOS_DE_TICKET)) {
    for (const status of ["aberto", "encerrado"] as const) {
      const m = await medida(await desenharTicket({
        cor: 0xe58bd8, tipo: { emoji: t.emoji, nome: t.nome }, caso: "#48213", quem: "Maximiliana Seraphina Hohenzollern da Silva Oficial",
        abertoEm: "27/11/2026 às 14:32", status, encerrado: status === "encerrado" ? { por: "Moderadora de Nome Bem Comprido Mesmo", em: "28/11/2026 às 09:05" } : null,
      }));
      assert.equal(m.l, 1200, `${chave} ${status}`);
      assert.equal(m.a, ALTURA_DO_TICKET, `${chave} ${status}`);
    }
  }
});

// ---------------- Cartões ----------------

function conferir(nome: string, p: Payload) {
  const q = p as Payload & { content?: unknown; embeds?: unknown };
  assert.ok(q.flags & MessageFlags.IsComponentsV2, `${nome}: sem flag V2`);
  assert.equal(q.content, undefined, `${nome}: tem content`);
  assert.equal(q.embeds, undefined, `${nome}: tem embeds`);
  assert.equal(q.components.length, 1, `${nome}: deve ser UM container`);
  assert.deepEqual(foraDosLimitesV2(medirV2(q.components)), [], nome);
  return q;
}
const json = (p: Payload) => JSON.stringify(p.components[0]!.toJSON());
const nomes = (p: Payload) => (p.files ?? []).map((f) => f.name);

const rascunho = (extra: Partial<Rascunho> = {}): Rascunho => ({
  usuario: "1", tipo: "criacao", status: "pendente", criadoEm: "2026-11-25",
  nome: "Frieren", sexo: "feminino", genero: "mulher", origem: "obra", personagem: "Frieren", obra: "Sousou no Frieren", chavePersonagem: "frieren",
  aparencia: "nao-existe.png", personalidade: "p".repeat(900), historia: "h".repeat(1800), cidade: "tokyo", raca: "elfo", idade: 320,
  atributos: { corpo: 2, destreza: 4, mental: 4, social: 3 }, potencial: { corpo: 4, destreza: 9, mental: 10, social: 5 },
  ...extra,
});

test("cartão da análise: a ficha em imagem, os textos longos embaixo e os mesmos botões", async () => {
  const pendente = conferir("pendente", await cartaoDaAnalise(rascunho(), { parecidos: [] }));
  assert.ok(nomes(pendente).includes("analise.webp"), "sem a imagem da análise");
  const j = json(pendente);
  for (const id of ["ficha:staff:aprovar:1", "ficha:staff:ajustes:1", "ficha:staff:recusar:1"]) assert.ok(j.includes(id), `sem o botão ${id}`);
  // Personalidade e história continuam em texto (inteiras na ficha nova pendente).
  assert.ok(j.includes("p".repeat(900)) && j.includes("h".repeat(1800)), "textos longos fora do container");
  // Os campos curtos ficam só na imagem (o texto não repete a linha "Sexo/Origem").
  assert.ok(!j.includes("**Origem:**"), "origem repetida em texto");
  // A aparência aparece uma vez só (inteira na imagem): nada da cópia "no tamanho original" embaixo.
  assert.ok(!j.includes("tamanho original"), "aparência repetida embaixo da imagem");

  // Filho: os pais vão para a imagem (o texto alternativo diz).
  const filho = conferir("filho", await cartaoDaAnalise(rascunho({ filho: "v1", raca: "hibrido:elfo+humano" }), { parecidos: [], pais: ["Akemi", "Haru"] }));
  assert.match(json(filho), /filho\(a\) de Akemi & Haru/);

  // Decidido: sem botões, com o motivo; a edição da mensagem manda a imagem nova e tira a velha.
  for (const decisao of [
    { tipo: "aprovada", por: "2" },
    { tipo: "recusada", por: "2", motivo: "m".repeat(900) },
    { tipo: "ajustes", por: "2", partes: ["historia", "nome"], motivo: "m".repeat(900) },
  ] as const) {
    const p = conferir(`decidida ${decisao.tipo}`, await cartaoDaAnalise(rascunho({ tipo: "edicao" }), { parecidos: [], antes: { ...rascunho(), nome: "Outra", aprovadaEm: "x", aprovadaPor: "2" } as never, decisao: decisao as never }));
    assert.ok(!json(p).includes("ficha:staff:"), `${decisao.tipo}: ainda com botões`);
    const e = edicao(p) as ReturnType<typeof edicao> & { attachments?: unknown[] };
    assert.deepEqual(e.attachments, [], "a edição não tira o anexo velho");
    assert.ok(e.files?.some((f) => f.name === "analise.webp"), "a edição não manda a imagem nova");
  }
});

test("ficha aprovada: a mesma folha em imagem da análise, só personalidade e história em texto", async () => {
  const ficha = { ...rascunho(), aprovadaEm: "2026-11-25", aprovadaPor: "2" } as unknown as Parameters<typeof cartaoDaFichaAprovada>[0];
  const p = conferir("aprovada", await cartaoDaFichaAprovada(ficha));
  assert.ok(nomes(p).includes("ficha.webp"), "sem a imagem da ficha");
  const j = json(p);
  assert.ok(j.includes("p".repeat(900)) && j.includes("h".repeat(1800)), "personalidade e história inteiras");
  assert.ok(!j.includes("**Origem:**") && !j.includes("Atributos"), "o modelo antigo em texto continua");
  assert.ok(j.includes("<@1>"));
  const filho = conferir("aprovada de filho", await cartaoDaFichaAprovada(ficha, ["Akemi", "Haru"]));
  assert.match(json(filho), /filho\(a\) de Akemi & Haru/);
  const e = edicao(p) as ReturnType<typeof edicao> & { attachments?: unknown[] };
  assert.deepEqual(e.attachments, [], "a edição não tira o anexo velho");
});

test("cartões do ticket: faixa em imagem, a menção e o botão de encerrar", async () => {
  const aberto: Caso = { usuario: "5", tipo: "denuncia", status: "aberto", abertoEm: "2026-11-27T14:32:00Z", nome: "teceemi" };
  const info = { threadId: "123456789012345678", caso: aberto };
  const abertura = conferir("abertura", await cartaoDeAbertura(info));
  assert.ok(nomes(abertura).includes("ticket.webp"));
  assert.ok(json(abertura).includes("<@5>"));
  const botao = (p: Payload) => (p.components[0]!.toJSON().components as { type: number; components?: { custom_id?: string; disabled?: boolean }[] }[])
    .flatMap((c) => c.components ?? []).find((b) => b.custom_id === "ticket:encerrar");
  assert.equal(botao(abertura)?.disabled, false);
  const alerta = conferir("alerta", await cartaoDeAlerta(info, "77"));
  assert.ok(json(alerta).includes("<@&77>") && json(alerta).includes("<#123456789012345678>"));

  const fechado: Caso = { ...aberto, status: "encerrado", encerradoPor: "9", encerradoPorNome: "eeitoo__", encerradoEm: "2026-11-28T12:05:00Z" };
  const info2 = { threadId: info.threadId, caso: fechado };
  const abertura2 = conferir("abertura encerrada", await cartaoDeAbertura(info2));
  assert.equal(botao(abertura2)?.disabled, true, "encerrado: o botão fica desligado");
  const alerta2 = conferir("alerta encerrado", await cartaoDeAlerta(info2, "77"));
  assert.ok(json(alerta2).includes("<@9>"));
  const e = edicao(alerta2) as ReturnType<typeof edicao> & { attachments?: unknown[] };
  assert.deepEqual(e.attachments, []);
  assert.ok(e.files?.some((f) => f.name === "ticket.webp"));
});

test("data do ticket no horário de Brasília", () => {
  assert.equal(dataBR("2026-11-27T14:32:00Z"), "27/11/2026 às 11:32");
  assert.equal(dataBR(undefined), "—");
});
