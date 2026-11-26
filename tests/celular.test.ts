// Celular: tiers dos apps, notificações, MidaraChat (lidas, bloqueio), MidaraMatch (só com os dois),
// MidaraGram (curtidas e comentários avisam o autor), MidaraNews (não lidas) e o ranking do banco.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";
const C = await import("../src/sistemas/celular/dados.ts");
const E = await import("../src/sistemas/economia.ts");
const { ranking } = await import("../src/sistemas/banco.ts");
const { FICHAS } = await import("../src/sistemas/ficha/dados.ts");
const { MOCHILAS } = await import("../src/sistemas/mochila.ts");
const { telaInicial, cartaoDoPost } = await import("../src/sistemas/celular/telas.ts");
const { medirV2, foraDosLimitesV2 } = await import("../src/ui/container.ts");
const sharp = (await import("sharp")).default;

const ficha = (u: string, nome = u) => FICHAS.gravar(u, {
  usuario: u, nome, origem: "oc", aparencia: "x.png", personalidade: "p", historia: "h", cidade: "tokyo", raca: "humano", idade: 25,
  atributos: { corpo: 3, destreza: 3, mental: 3, social: 3 }, potencial: { corpo: 7, destreza: 7, mental: 7, social: 7 }, aprovadaEm: "x", aprovadaPor: "0",
});
const celular = (u: string, id: string) => MOCHILAS.gravar(u, { itens: [{ id, nome: id, emoji: "📱", qtd: 1 }] });
for (const u of ["a", "b", "c"]) ficha(u, u.toUpperCase());

test("tiers: I o essencial; II o social; III o Market; IV a moradia; e os limites de cada um", () => {
  const pode = (id: string) => C.podeUsar("a", C.appPorId(id)!);
  const abertos = () => C.APPS.filter((x) => pode(x.id)).map((x) => x.id).sort();
  celular("a", "celular_basico");
  assert.deepEqual(abertos(), ["chat", "jobs", "map", "pay"]);
  assert.equal(C.maxContatos("a"), 5);
  celular("a", "celular_popular");
  assert.deepEqual(abertos(), ["chat", "gram", "jobs", "map", "match", "news", "pay"]);
  celular("a", "celular_intermediario");
  assert.ok(pode("market") && !pode("home"));
  assert.equal(C.maxAnuncios("a"), 1);
  celular("a", "celular_top");
  assert.ok(pode("home"));
  assert.equal(C.maxAnuncios("a"), 3);
  assert.equal(C.maxContatos("a"), 50);
  celular("b", "celular_top");
  celular("c", "celular_intermediario");
});

test("MidaraChat: número único, e a primeira mensagem só para quem está nos contatos", () => {
  const na = C.numeroDe("a"), nb = C.numeroDe("b");
  assert.match(na, /^090-\d{4}-\d{4}$/);
  assert.notEqual(na, nb);
  assert.equal(C.numeroDe("a"), na, "o número não muda");
  assert.equal(C.mandarMensagem("a", "b", "oi!").ok, false, "sem o contato, não manda");
  assert.equal(C.adicionarPorNumero("a", "090-0000-000x").ok, false);
  assert.equal(C.adicionarPorNumero("a", na).ok, false, "o próprio número");
  assert.deepEqual(C.adicionarPorNumero("a", nb.replace(/-/g, " ")), { ok: true, contato: "b" });
  assert.equal(C.adicionarPorNumero("a", nb).ok, false, "já salvo");
});

test("MidaraChat: não lidas, quem escreve já leu, abrir zera; bloqueio impede os dois", () => {
  const r = C.mandarMensagem("a", "b", "oi!");
  assert.ok(r.ok);
  C.mandarMensagem("a", "b", "tudo bem?");
  assert.equal(C.notificacoes("b").chat, 2);
  assert.equal(C.notificacoes("a").chat, 0, "quem escreveu não tem não lidas");
  C.lerConversa((r as { conversa: string }).conversa, "b");
  assert.equal(C.notificacoes("b").chat, 0);
  assert.equal(C.lerConversa((r as { conversa: string }).conversa, "c"), null, "quem não participa não abre");
  assert.equal(C.mandarMensagem("a", "a", "eu").ok, false);
  assert.equal(C.mandarMensagem("a", "ninguem", "oi").ok, false, "precisa de personagem");
  assert.ok(C.alternarBloqueio((r as { conversa: string }).conversa, "b"));
  assert.equal(C.mandarMensagem("a", "b", "oi?").ok, false, "bloqueado: o outro não manda");
  assert.equal(C.mandarMensagem("b", "a", "oi?").ok, false, "nem quem bloqueou (até desbloquear)");
  assert.equal(C.alternarBloqueio((r as { conversa: string }).conversa, "b"), false);
  assert.ok(C.mandarMensagem("b", "a", "voltei").ok, "quem recebeu responde sem salvar o contato");
});

test("MidaraChat: guarda pelo melhor celular dos dois (top: 200), mas conta todas", () => {
  C.salvarContato("c", "b");
  for (let n = 0; n < 250; n++) C.mandarMensagem("c", "b", `msg ${n}`, 1000 + n);
  const c = C.CONVERSAS.pegar(C.idDaConversa("b", "c"))!;
  assert.equal(c.msgs.length, C.POR_TIER.mensagens[4], "b tem o top de linha");
  assert.equal(c.total, 250);
  assert.equal(C.naoLidas(c, "b"), 250);
});

test("MidaraMatch: só vira match com os dois; quem passou não aparece; abre o chat e avisa o outro", () => {
  for (const u of ["a", "b", "c"]) C.salvarBio(u, `Bio de ${u}`);
  assert.equal(C.decidir("a", "b", true).match, false, "só um curtiu");
  C.decidir("a", "c", false);
  const vistos = new Set(Array.from({ length: 20 }, () => C.proximoPerfil("a")));
  assert.ok(!vistos.has("b") && !vistos.has("c") && !vistos.has("a"), "já decidido e você mesmo não aparecem");
  assert.equal(C.decidir("b", "a", true).match, true);
  assert.deepEqual(C.matchesDe("a"), ["b"]);
  assert.equal(C.notificacoes("a").match, 1);
  const conv = C.CONVERSAS.pegar(C.idDaConversa("a", "b"))!;
  assert.match(conv.msgs.at(-1)!.texto, /match/);
  C.MATCH.gravar("c", { ...C.MATCH.pegar("c")!, ativo: false });
  assert.notEqual(C.proximoPerfil("b"), "c", "perfil pausado não aparece");
});

test("MidaraGram: curtir alterna e avisa o autor só na curtida nova; comentar avisa", () => {
  C.POSTS.gravar("p1", { autor: "a", legenda: "praia!", foto: "foto.png", canal: "1", mensagem: "2", curtidas: [], comentarios: [], em: 1 });
  C.zerarAvisos("a", "gram");
  assert.equal(C.alternarCurtida("p1", "b"), true);
  assert.equal(C.alternarCurtida("p1", "b"), false);
  assert.equal(C.alternarCurtida("p1", "b"), true);
  assert.equal(C.notificacoes("a").gram, 2);
  C.alternarCurtida("p1", "a");
  assert.equal(C.notificacoes("a").gram, 2, "curtir o próprio post não avisa");
  assert.ok(C.comentar("p1", "c", "que lindo"));
  assert.equal(C.comentar("p1", "c", "   "), null);
  assert.equal(C.notificacoes("a").gram, 3);
  assert.equal(C.alternarCurtida("nao-existe", "b"), null);
});

test("MidaraNews: conta as não lidas até abrir", () => {
  C.publicarNoticia({ titulo: "Festival", texto: "Sábado tem matsuri!", tipo: "equipe" }, 5000);
  C.publicarNoticia({ titulo: "Promoção", texto: "A virou chefe", tipo: "auto" }, 6000);
  C.LIDO.gravar("a", { news: 5500 });
  assert.equal(C.notificacoes("a").news, 1);
  C.marcarNewsLido("a", 7000);
  assert.equal(C.notificacoes("a").news, 0);
  assert.equal(C.noticiasRecentes()[0]![1].titulo, "Promoção");
});

test("telas: a tela inicial (imagem retrato) e o post do Gram cabem nos limites do Discord", async () => {
  const inicial = await telaInicial("a", 0xd9659f);
  assert.deepEqual(foraDosLimitesV2(medirV2(inicial.components)), []);
  const m = await sharp(inicial.files![0]!.attachment as Buffer).metadata();
  assert.deepEqual([m.width, m.height], [600, 1000]);
  const post = await cartaoDoPost("p1", C.POSTS.pegar("p1")!, 0xd9659f);
  assert.deepEqual(foraDosLimitesV2(medirV2(post.components)), []);
  const sem = await telaInicial("ninguem", 0xd9659f);
  assert.equal(sem.files, undefined, "sem celular: só o aviso");
});

test("ranking do banco: carteira + conta, do maior para o menor", () => {
  E.prepararEconomia(); // a, b e c recebem o dinheiro inicial (carteira + conta)
  const ini = E.POR_PERSONAGEM.carteira + E.POR_PERSONAGEM.banco;
  E.mover("carteira:b", "banco:b", 200, "deposito", "teste");
  E.mover("carteira:c", "carteira:a", 300, "presente", "teste");
  const r = ranking();
  assert.deepEqual(r.map((x) => [x.usuario, x.total]), [["a", ini + 300], ["b", ini], ["c", ini - 300]]);
});

test("apps em imagem: News, Gram, Match e Map saem no formato de celular (600x1000)", async () => {
  const { desenharNews, desenharGram, desenharMatch, desenharMapa } = await import("../src/ui/apps-imagem.ts");
  const telas = [
    await desenharNews(0xd9659f, "21:45", { titulo: "🎉 Festival", texto: "Sábado tem matsuri.", assinatura: "Equipe Midara", quando: "25/11 21:00" }, ["Outra"], "1/2"),
    await desenharNews(0xffffff, "21:45", null, [], "vazio"),
    await desenharGram(0xd9659f, "21:45", { nome: "A", foto: null, emoji: "🧑", posts: 1, curtidas: 2 }, [{ arquivo: null, curtidas: 2 }]),
    await desenharMatch(0xd9659f, "21:45", { nome: "B", idade: 25, raca: "Elfo", cidade: "Kyoto", bio: "Oi", foto: null, emoji: "🧝" }, "Curta ou passe"),
    await desenharMatch(0x000000, "21:45", null, "Crie seu perfil"),
    await desenharMapa(0xd9659f, "21:45", [{ chave: "tokyo", nome: "Tokyo" }], "tokyo", "1 cidade"),
  ];
  for (const png of telas) {
    const m = await sharp(png).metadata();
    assert.deepEqual([m.format, m.width, m.height], ["png", 600, 1000]);
  }
});

test("MidaraNews no canal: só as que faltam postar, da mais antiga; cartão e anúncio cabem no Discord", async () => {
  const { cartaoDaNoticia, cartaoDoAnuncio } = await import("../src/sistemas/celular/telas.ts");
  const antes = C.noticiasSemPost().length;
  const id = C.publicarNoticia({ titulo: "Matéria", texto: "Texto da matéria do jornal.", tipo: "jornal", autor: "a" }, 9000);
  assert.equal(C.noticiasSemPost().length, antes + 1);
  C.NOTICIAS.gravar(id, { ...C.NOTICIAS.pegar(id)!, canal: "1", mensagem: "2" });
  assert.equal(C.noticiasSemPost().length, antes, "postada não volta");
  const n = await cartaoDaNoticia(C.NOTICIAS.pegar(id)!);
  assert.deepEqual(foraDosLimitesV2(medirV2(n.components)), []);
  const an = await cartaoDoAnuncio("x", { autor: "a", titulo: "Vendo bicicleta", texto: "Seminova, rosa.", preco: 3000, ativo: true, canal: "1", mensagem: "2", em: 1 });
  assert.deepEqual(foraDosLimitesV2(medirV2(an.components)), []);
  assert.ok(JSON.stringify(an.components[0]!.toJSON()).includes("cel:anuncio:quero:x"));
});

test("MidaraGram: apagar a postagem tira o registro (e o post do canal tem o botão Apagar)", async () => {
  const { apagarPostDoGram } = await import("../src/sistemas/celular/telas.ts");
  C.POSTS.gravar("px", { autor: "a", legenda: "oi", foto: null, canal: "1", mensagem: "2", curtidas: [], comentarios: [], em: 1 });
  const p = await cartaoDoPost("px", C.POSTS.pegar("px")!, 0xd9659f);
  assert.ok(JSON.stringify(p.components).includes("cel:gram:apagar:px"));
  assert.equal((await apagarPostDoGram(null, "px"))?.autor, "a");
  assert.equal(C.POSTS.pegar("px"), null);
  assert.equal(await apagarPostDoGram(null, "px"), null, "apagar de novo não faz nada");
});
