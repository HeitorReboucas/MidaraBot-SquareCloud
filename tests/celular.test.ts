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
  assert.deepEqual([m.width, m.height], [528, 1168], "celular em pé, sem margem em volta");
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

test("apps em imagem: em pé saem em 528x1168 (sem margem); a conversa e o mapa da cidade saem deitados", async () => {
  const { desenharNews, desenharGram, desenharMatch, desenharMapa, desenharPost, desenharComentarios, desenharLista, desenharAnuncio, desenharImovel } = await import("../src/ui/apps-imagem.ts");
  const { desenharConversa } = await import("../src/ui/chat-imagem.ts");
  const telas = [
    await desenharNews(0xd9659f, "21:45", { titulo: "🎉 Festival", texto: "Sábado tem matsuri.", assinatura: "Equipe Midara", quando: "25/11 21:00" }, ["Outra"], "1/2"),
    await desenharNews(0xffffff, "21:45", null, [], "vazio"),
    await desenharGram(0xd9659f, "21:45", { nome: "A", foto: null, emoji: "🧑", posts: 1, curtidas: 2 }, [{ arquivo: null, curtidas: 2, numero: 1 }], { inicio: 0, total: 1 }),
    await desenharPost(0xd9659f, "21:45", { autor: "A", retrato: null, emoji: "🧑", onde: "Tokyo", foto: null, legenda: "oi", curtidas: 1, curtiu: true, comentarios: [{ nome: "B", texto: "lindo" }], totalDeComentarios: 1, posicao: "1 de 1" }),
    (await desenharComentarios(0xd9659f, "21:45", "A", [{ nome: "B", texto: "lindo", quando: "agora", retrato: null, emoji: "🧝" }], { inicio: 0, total: 1 })).png,
    await desenharMatch(0xd9659f, "21:45", { nome: "B", idade: 25, raca: "Elfo", cidade: "Kyoto", bio: "Oi", foto: null, emoji: "🧝" }, "Curta ou passe"),
    await desenharMatch(0x000000, "21:45", null, "Crie seu perfil"),
    await desenharMapa(0xd9659f, "21:45", [{ chave: "tokyo", nome: "Tokyo" }], "tokyo", "1 cidade", "tokyo"),
    await desenharLista(0xd9659f, "21:45", { nome: "MidaraChat", emoji: "🗨️" }, "Conversas", { resumo: [{ rotulo: "x", valor: "1" }], linhas: [{ emoji: "💬", titulo: "B", sub: "oi", selo: 2 }], posicao: { inicio: 0, total: 30 } }),
    await desenharLista(0xd9659f, "21:45", { nome: "MidaraChat", emoji: "🗨️" }, "Conversas", { linhas: [], vazio: { emoji: "💬", frase: "Nada" } }),
    await desenharAnuncio(0xd9659f, "21:45", { titulo: "3× Onigiri", emoji: "🍙", preco: "M¥ 50", texto: "fresquinhos", efeito: "+fome", vendedor: "A", retrato: null, emojiDoVendedor: "🧑", quando: "agora", estado: "À venda" }),
    await desenharImovel(0xd9659f, "21:45", { nome: "Mansão Luxo", emoji: "🏰", resumo: "Grande.", preco: "M¥ 4.200.000", cidade: "Kyoto", bau: 200, moradores: 8, iptu: "M¥ 3.000/semana", venda: "50%", saldo: "M¥ 10", podePagar: false, aviso: "Você já tem uma mansão." }),
  ];
  for (const png of telas) {
    const m = await sharp(png).metadata();
    assert.deepEqual([m.format, m.width, m.height], ["png", 528, 1168]);
  }
  const msgs = Array.from({ length: 30 }, (_, n) => ({ minha: n % 2 === 0, sistema: false, texto: `mensagem ${n}`, quando: "21:00" }));
  const conv = { nome: "B", numero: "090-0000-0000", retrato: null, emoji: "🧝", hora: "21:45", msgs };
  const fim = await desenharConversa(0xd9659f, conv, { ate: 30 });
  const m = await sharp(fim.png).metadata();
  assert.ok(m.width! > m.height!, "deitada");
  assert.equal(fim.ate, 30);
  assert.ok(fim.de > 0 && fim.de < 30, "não cabe tudo: mostra as últimas");
  const comeco = await desenharConversa(0xd9659f, conv, { de: 0 });
  assert.equal(comeco.de, 0);
  assert.ok(comeco.ate < 30);
  // O mapa de cada cidade e escola: deitado, e todo lugar tem pino.
  const { desenharMapaDaCidade, PINOS_DA_CIDADE } = await import("../src/ui/mapa-cidade.ts");
  const { CIDADES, ESCOLAS } = await import("../src/data/cidades.ts");
  for (const r of [...CIDADES, ...ESCOLAS]) {
    for (const l of r.lugares) assert.ok(PINOS_DA_CIDADE[r.chave]?.[l.slug], `pino de ${r.chave}/${l.slug}`);
  }
  const mapa = await sharp(await desenharMapaDaCidade(0xd9659f, { chave: "tokyo", nome: "Tokyo", jp: "東京", aqui: true, hora: "21:45", lugares: CIDADES[0]!.lugares.map((l) => ({ slug: l.slug, emoji: l.emoji, nome: l.titulo })) })).metadata();
  assert.deepEqual([mapa.width, mapa.height], [1168, 648]);
});

test("MidaraChat: visualizada (lida pelo total) e a conversa avisa quem está com ela aberta", () => {
  C.salvarContato("a", "b");
  const avisos: string[] = [];
  const parar = C.aoMudarConversa((id) => avisos.push(id));
  const r = C.mandarMensagem("a", "b", "oi, viu?");
  assert.ok(r.ok);
  const id = C.idDaConversa("a", "b");
  let c = C.CONVERSAS.pegar(id)!;
  const k = c.msgs.length - 1;
  assert.equal(C.vistaPor(c, k, "b"), false, "b ainda não abriu");
  C.lerConversa(id, "b");
  c = C.CONVERSAS.pegar(id)!;
  assert.equal(C.vistaPor(c, k, "b"), true, "b abriu: visualizada");
  assert.ok(avisos.filter((x) => x === id).length >= 2, "avisou na mensagem e na leitura");
  const antes = avisos.length;
  C.lerConversa(id, "b");
  assert.equal(avisos.length, antes, "abrir de novo sem nada novo não avisa");
  parar();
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

test("MidaraGram: seguir alterna, avisa só no seguir, conta seguidores; o perfil tem Seguir e o post do canal, Perfil", async () => {
  const { telaPerfilGram } = await import("../src/sistemas/celular/telas.ts");
  C.zerarAvisos("c", "gram");
  assert.equal(C.alternarSeguir("a", "c"), true);
  assert.ok(C.segue("a", "c") && !C.segue("c", "a"));
  assert.equal(C.alternarSeguir("b", "c"), true);
  assert.deepEqual(C.seguidoresDe("c").sort(), ["a", "b"]);
  assert.equal(C.notificacoes("c").gram, 2);
  assert.equal(C.alternarSeguir("b", "c"), false, "seguir de novo deixa de seguir");
  assert.equal(C.notificacoes("c").gram, 2, "deixar de seguir não avisa");
  assert.deepEqual(C.seguidoresDe("c"), ["a"]);
  assert.equal(C.alternarSeguir("a", "a"), null, "a si mesmo(a), não");
  assert.equal(C.alternarSeguir("a", "ninguem"), null, "precisa de personagem");
  const json = (p: { components: { toJSON(): unknown }[] }) => JSON.stringify(p.components.map((c) => c.toJSON()));
  const perfil = await telaPerfilGram("b", 0xd9659f, "c");
  assert.ok(json(perfil).includes("cel:gram:sg:c"));
  assert.deepEqual(foraDosLimitesV2(medirV2(perfil.components)), []);
  assert.ok(!json(await telaPerfilGram("c", 0xd9659f, "c")).includes("cel:gram:sg:"), "no próprio perfil não tem Seguir");
  C.POSTS.gravar("ps", { autor: "c", legenda: "oi", foto: null, canal: "1", mensagem: "2", curtidas: [], comentarios: [], em: 1 });
  const post = await cartaoDoPost("ps", C.POSTS.pegar("ps")!, 0xd9659f);
  assert.ok(json(post).includes("cel:gram:perfil:ps"));
  assert.deepEqual(foraDosLimitesV2(medirV2(post.components)), []);
  C.POSTS.apagar("ps");
});

test("navegação do celular: 🏠 Início na última linha; rolagem com IDs diferentes e só quando não cabe", async () => {
  const N = await import("../src/sistemas/celular/nav.ts");
  const ultima = (p: { components: { toJSON(): unknown }[] }) => {
    const c = p.components[0]!.toJSON() as { components: { type: number; components?: { custom_id?: string }[] }[] };
    const linhas = c.components.filter((x) => x.type === 1);
    return (linhas.at(-1)?.components ?? []).map((x) => x.custom_id);
  };
  const nav = N.navegacao({ id: "x:voltar" }).toJSON() as { components: { custom_id?: string }[] };
  assert.deepEqual(nav.components.map((x) => x.custom_id), ["x:voltar", "cel:inicio"]);
  assert.equal(N.rolagem("x:l", 0, 5, 8), null, "cabe tudo: sem rolagem");
  const r = N.rolagem("x:l", 0, 20, 8)!.toJSON() as { components: { custom_id?: string }[] };
  const ids = r.components.map((x) => x.custom_id);
  assert.equal(new Set(ids).size, 4, "quatro IDs diferentes mesmo no topo");
  assert.deepEqual(ids, ["x:l:0:t", "x:l:0:s", "x:l:4:d", "x:l:12:f"]);
  // As telas de entrada dos apps que vêm de outros sistemas também terminam com o Início.
  const { telaBanco } = await import("../src/sistemas/banco.ts");
  const { telaHome } = await import("../src/sistemas/moradia-telas.ts");
  const { telaDoTrabalho } = await import("../src/sistemas/trabalho.ts");
  const { telaApp } = await import("../src/sistemas/compras.ts");
  const { telaClassificados } = await import("../src/sistemas/celular/market.ts");
  for (const p of [await telaBanco("a", undefined, 0xd9659f), await telaHome("a", 0xd9659f, null), await telaDoTrabalho("a", 0xd9659f), await telaApp("a", 0xd9659f), await telaClassificados("a", 0xd9659f, 0)]) {
    assert.ok(ultima(p).includes("cel:inicio"), `sem Início: ${JSON.stringify(ultima(p))}`);
    assert.deepEqual(foraDosLimitesV2(medirV2(p.components)), []);
  }
});

test("MidaraMarket: anuncia um item da mochila e outra pessoa compra direto (conta → conta, item junto)", async () => {
  const K = await import("../src/sistemas/celular/classificados.ts");
  const { mochilaDe } = await import("../src/sistemas/mochila.ts");
  MOCHILAS.gravar("a", { itens: [{ id: "celular_top", nome: "x", emoji: "📱", qtd: 1 }, { id: "onigiri", nome: "Onigiri", emoji: "🍙", qtd: 3 }] });
  assert.equal(K.validarAnuncio("a", { item: "onigiri", qtd: 4, preco: 50, texto: "" }).ok, false, "mais do que tem");
  assert.equal(K.validarAnuncio("a", { item: "onigiri", qtd: 3, preco: 0, texto: "" }).ok, false, "preço zero");
  const v = K.validarAnuncio("a", { item: "onigiri", qtd: 3, preco: 50, texto: "fresquinhos" });
  assert.ok(v.ok);
  C.ANUNCIOS.gravar("an1", { ...(v as { anuncio: Omit<import("../src/sistemas/celular/dados.ts").Anuncio, "canal" | "mensagem"> }).anuncio, canal: "1", mensagem: "2" });
  assert.equal(K.vendaveis("a").find((x) => x.id === "onigiri"), undefined, "o que está anunciado não anuncia de novo");
  assert.equal(K.comprarAnuncio("a", "an1").ok, false, "o próprio anúncio");
  E.mover("carteira:c", "banco:c", 100, "deposito", "teste");
  const contaA = E.saldoDe("banco:a");
  const contaC = E.saldoDe("banco:c");
  const r = K.comprarAnuncio("c", "an1");
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(E.saldoDe("banco:a"), contaA + 50);
  assert.equal(E.saldoDe("banco:c"), contaC - 50);
  assert.equal(mochilaDe("c").itens.find((x) => x.id === "onigiri")?.qtd, 3);
  assert.equal(mochilaDe("a").itens.find((x) => x.id === "onigiri"), undefined);
  assert.equal(C.ANUNCIOS.pegar("an1")?.comprador, "c");
  assert.equal(K.comprarAnuncio("b", "an1").ok, false, "vendido não vende de novo");
  // Vendedor sem o item na hora: não compra e o anúncio fecha.
  C.ANUNCIOS.gravar("an2", { autor: "a", titulo: "1× Onigiri", texto: "", preco: 10, ativo: true, canal: "1", mensagem: "3", em: 1, item: "onigiri", qtd: 1 });
  const sem = K.comprarAnuncio("b", "an2");
  assert.equal(sem.ok, false);
  assert.equal(C.ANUNCIOS.pegar("an2")?.ativo, false);
  assert.equal(E.saldoDe("banco:a"), contaA + 50, "ninguém pagou nada");
});

test("📖 Guia das cidades: todo lugar tem seção, a página do lugar sai em pé e as telas cabem no V2", async () => {
  const { SECAO_DO_LUGAR } = await import("../src/data/guia.ts");
  const { CIDADES, ESCOLAS } = await import("../src/data/cidades.ts");
  const G = await import("../src/sistemas/celular/guia.ts");
  const { desenharLugar } = await import("../src/ui/apps-imagem.ts");
  const regioes = [...CIDADES, ...ESCOLAS];
  const chaves = regioes.flatMap((r) => r.lugares.map((l) => `${r.chave}_${l.slug}`));
  assert.deepEqual(chaves.filter((k) => !SECAO_DO_LUGAR[k]), [], "lugar sem seção no guia");
  assert.deepEqual(Object.keys(SECAO_DO_LUGAR).filter((k) => !chaves.includes(k)), [], "seção de lugar que não existe");
  // O que o lugar oferece sai dos sistemas.
  const tokyo = CIDADES.find((c) => c.chave === "tokyo")!;
  const servicos = (slug: string) => G.servicosDoLugar(tokyo, tokyo.lugares.find((l) => l.slug === slug)!).map((s) => s.emoji);
  assert.deepEqual(servicos("estação-de-shibuya"), ["🎫", "💼"], "a estação não é loja: o Passe é na bilheteria");
  assert.deepEqual(servicos("shopping-hoshizora").slice(0, 1), ["🛒"]);
  assert.deepEqual(servicos("bar-midnight-rose"), ["🍸"]);
  assert.deepEqual(servicos("cruzamento-de-shibuya"), ["🌸"]);
  const lugar = await sharp(await desenharLugar(0xd9659f, "21:45", {
    emoji: "🚉", titulo: "Estação de Shibuya", jp: "渋谷駅", cidade: "Tokyo", secao: "Serviços", topico: "O ponto de encontro.",
    cena: "Muita gente.", servicos: [{ emoji: "🎫", texto: "Bilheteria" }], ganchos: ["Esperar alguém", "Pegar o trem errado"],
  })).metadata();
  assert.deepEqual([lugar.width, lugar.height], [528, 1168]);
  for (const r of regioes) {
    const telas = [await G.telaGuia("a", 0xd9659f, null, r)];
    for (const l of r.lugares) telas.push(await G.telaLugar(0xd9659f, null, r, l));
    for (const t of telas) assert.deepEqual(foraDosLimitesV2(medirV2(t.components)), [], `${r.chave}: tela fora dos limites`);
  }
});

test("papel de parede: cor pessoal por padrão, catálogo e só as PRÓPRIAS fotos do Gram; o que some volta para a cor", async () => {
  const P = await import("../src/sistemas/celular/papel.ts");
  assert.equal(P.papelEscolhido("a"), "cor");
  assert.equal(P.papelDaTela("a"), null, "cor pessoal: sem arquivo");
  const opcoes = P.opcoesDePapel("a");
  assert.equal(opcoes[0]!.papel, "cor");
  for (const o of opcoes.filter((x) => x.papel.startsWith("arte:"))) assert.ok(o.arquivo, `arte ${o.papel} existe`);
  assert.equal(P.escolherPapel("a", "arte:nao-existe").ok, false);
  // Post de outra pessoa não vira papel de parede.
  C.POSTS.gravar("pb", { autor: "b", legenda: "do b", foto: null, canal: "1", mensagem: "2", curtidas: [], comentarios: [], em: 1 });
  assert.equal(P.escolherPapel("a", "gram:pb").ok, false);
  const arte = opcoes.find((x) => x.papel.startsWith("arte:"));
  if (arte) {
    assert.ok(P.escolherPapel("a", arte.papel).ok);
    assert.equal(P.papelDaTela("a"), arte.arquivo);
  }
  assert.ok(P.escolherPapel("a", "cor").ok);
  assert.equal(P.papelEscolhido("a"), "cor");
  // Escolhido e depois sumiu (post apagado): a tela volta para a cor pessoal.
  P.PAPEIS_DE_PAREDE.gravar("a", { papel: "gram:sumiu" });
  assert.equal(P.papelDaTela("a"), null);
  C.POSTS.apagar("pb");
});
