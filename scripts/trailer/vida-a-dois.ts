// TRAILER 1 da atualização de 27/11/2026: VIDA A DOIS (relações, presentes, encontros, pedido, casamento, filhos, árvore e
// ships). Mesmo motor dos trailers de 26/11 (motor.ts, pecas.ts): Full HD, sakuras e a música Apple Cider. As telas são as
// dos sistemas de verdade, num mundo de demonstração (mundo.ts) com a Akemi e a Rin.
//
//   npm run trailer:vida                    -> dados/trailer/27-11 (vida, personagem, cidade)/vida-a-dois.mp4 (e -discord.mp4, até 10 MB)
//   npm run trailer:vida -- --previa 5,20   -> só os quadros desses segundos, em PNG

const M = await import("./mundo.ts");
const { U, COR, relacao, imagemDe } = M;
const { L, elastico, entre, img, suave } = await import("./motor.ts");
type Camada = import("./motor.ts").Camada;
type Img = import("./motor.ts").Img;
const { SUAVE, letreiro, mascote: arteDaMascote, placa, renderizar, telaLisa, topo } = await import("./pecas.ts");
const R = await import("../../src/sistemas/relacionamentos-telas.ts");
const Mo = await import("../../src/sistemas/momentos.ts");
const { ARVORE, GESTACOES, VAGAS } = await import("../../src/sistemas/familia.ts");
const { PEDIDOS, ENCONTROS, shippar } = await import("../../src/sistemas/relacionamentos.ts");
const { PROGRESSO } = await import("../../src/sistemas/progresso.ts");
const { FICHAS } = await import("../../src/sistemas/ficha/dados.ts");
const { dadosDoIngresso } = await import("../../src/sistemas/lazer.ts");
const { desenharIngresso } = await import("../../src/ui/lazer-imagem.ts");
const { imagemDoPresente } = await import("../../src/sistemas/trocas.ts");
const { desenharMateria } = await import("../../src/ui/redes-imagem.ts");
const { abertura, emCores, encerramento, sequencia, tela, trocaDeCor } = await import("./cenas.ts");

console.log("Desenhando a vida a dois...");
const par = (a: string, b: string) => [a, b].sort().join(":");
const agora = Date.now();
const DIA = 86400e3;

// ---- Relações (a lista, com um pedido e um convite esperando) ----
relacao(U.akemi, U.rin, "interesse", 330, { ship: "AkeRin" });
PEDIDOS.gravar(par(U.mei, U.akemi), { de: U.mei, para: U.akemi, tipo: "amizade", em: agora, precisa: [U.akemi], aceitaram: [] });
ENCONTROS.gravar(par(U.rin, U.akemi), { de: U.rin, para: U.akemi, canal: "0", lugar: "Karaokê Utahime", ate: agora + 3600e3, aceito: false } as never);
const relacoes = await img(imagemDe(await R.telaRelacoes(U.akemi, COR)), "relacoes");
// A mesma tela em cada cor de cargo (pedido do dono: mostrar que as telas seguem a cor do cargo).
const relacoesCores = await emCores(async (cor) => imagemDe(await R.telaRelacoes(U.akemi, cor)), "relacoes");
PEDIDOS.apagar(par(U.mei, U.akemi));

// ---- A escada: da amizade ao casamento ----
const ESCADA: ["amizade" | "interesse" | "namoro" | "noivado" | "casamento", number][] = [["amizade", 160], ["interesse", 330], ["namoro", 540], ["noivado", 780], ["casamento", 960]];
const degraus: Img[] = [];
for (const [s, p] of ESCADA) {
  relacao(U.akemi, U.rin, s, p, { ship: "AkeRin", ...(s === "casamento" ? { sobrenome: "Kurogane" } : {}) });
  degraus.push(await img(imagemDe(await R.telaPar(U.akemi, U.rin, COR)), `par-${s}`));
}
ENCONTROS.apagar(par(U.rin, U.akemi));

// ---- Presente ----
// Os itens saem da mochila de quem dá (a imagem usa a arte de cada um).
const { MOCHILAS, mochilaDe } = await import("../../src/sistemas/mochila.ts");
MOCHILAS.gravar(U.akemi, { ...mochilaDe(U.akemi), itens: [{ id: "flores", nome: "Buquê de flores", emoji: "💐", qtd: 1 }, { id: "chocolate", nome: "Chocolate", emoji: "🍫", qtd: 2 }, { id: "bolo_de_morango", nome: "Bolo de morango", emoji: "🍰", qtd: 1 }] } as never);
const oferta = { de: U.akemi, para: U.rin, itens: [{ tipo: "item" as const, nome: "Buquê de flores", qtd: 1 }, { tipo: "item" as const, nome: "Chocolate", qtd: 2 }, { tipo: "item" as const, nome: "Bolo de morango", qtd: 1 }], bilhete: "Para a minha anja favorita ♡" };
const presenteFechado = await img((await imagemDoPresente(oferta, "fechado", { titulo: "Um presente para Rin", sub: "de Akemi Kurogane" })).arquivo.attachment as Buffer, "presente-fechado");
const presenteEntregue = await img((await imagemDoPresente(oferta, "entregue", { titulo: "Presente entregue!", sub: "a afinidade subiu", chips: [{ emoji: "💗", texto: "+48 de afinidade" }] })).arquivo.attachment as Buffer, "presente-entregue");

// ---- Encontro: o ingresso em dupla e as respostas ----
relacao(U.akemi, U.rin, "interesse", 420, { ship: "AkeRin" });
const ingresso = await img(await desenharIngresso(COR, dadosDoIngresso(U.akemi, "tokyo_karaokê-utahime", { ok: true, preco: 700, pago: "carteira" } as never, U.rin)), "ingresso");
const encontros = await Promise.all([0, 1, 2, 3].map(async (n) => img(await Mo.imagemDoMomento(COR, Mo.momentoDoEncontro(U.akemi, U.rin, "Karaokê Utahime", true, n, agora + 2 * 3600e3)), `encontro${n}`)));

// ---- Pedido, namoro e casamento ----
relacao(U.akemi, U.rin, "interesse", 520, { ship: "AkeRin" });
const pedido = await img(await Mo.imagemDoMomento(COR, Mo.momentoDoPedido(U.akemi, U.rin, "namoro", [U.rin])), "pedido");
relacao(U.akemi, U.rin, "namoro", 540, { ship: "AkeRin" });
const namoro = await img(await Mo.imagemDoMomento(COR, Mo.momentoDoStatus(U.akemi, U.rin, "namoro")), "namoro");
relacao(U.akemi, U.rin, "casamento", 960, { ship: "AkeRin", sobrenome: "Kurogane" });
const casamentoPng = await Mo.imagemDoMomento(COR, Mo.momentoDoStatus(U.akemi, U.rin, "casamento"));
const casamento = await img(casamentoPng, "casamento");
const { writeFileSync } = await import("node:fs");
const pathMod = await import("node:path");
const fotoNews = pathMod.join(process.env.MIDARA_IMAGENS!, "news-casamento.webp");
writeFileSync(fotoNews, casamentoPng);
const materia = await img(await desenharMateria(COR, {
  titulo: "💒 Casamento na cidade", texto: "Akemi Kurogane e Rin Hoshino se casaram. Felicidades ao casal!", secao: "Automático", assinatura: "MiNews", quando: "hoje",
  retrato: null, emoji: "📰", foto: fotoNews,
}), "materia");

// ---- Família: gestação, nascimento, filhos esperando e a árvore ----
GESTACOES.gravar(par(U.akemi, U.rin), { de: U.rin, para: U.akemi, aceito: true, desde: agora - 3 * DIA, nasce: agora + 4 * DIA, mae: U.akemi });
const gestacao = await img(imagemDe(await R.telaPar(U.akemi, U.rin, COR)), "gestacao");
GESTACOES.apagar(par(U.akemi, U.rin));
const nascimento = await img(await Mo.imagemDoMomento(COR, Mo.momentoDoNascimento(U.akemi, U.rin, "hibrido:anjo+demonio", "Kurogane")), "nascimento");
VAGAS.gravar("demo1", { pais: [U.akemi, U.rin], raca: "hibrido:anjo+demonio", sobrenome: "Kurogane", criada: agora, mae: U.akemi });
VAGAS.gravar("demo2", { pais: [U.haru, U.mei], raca: "humano", criada: agora - DIA });
const vagas = await img(imagemDe(await R.telaVagas(U.akemi, COR)), "vagas");
PROGRESSO.gravar(U.yuki, { xp: 20000, pontosGastos: 0 } as never);
const assumir = await img(imagemDe(await R.telaConfirmarVaga(U.yuki, "demo1", COR)), "assumir");
// A árvore: os pais das duas (NPC), a filha (Hikari) e a irmã da Rin.
const npc = (id: string, nome: string, raca: string, pais: string[] = []) => ARVORE.gravar(`npc:${id}`, { pais, nome, raca, npc: true } as never);
npc("daichi", "Daichi Kurogane", "demonio");
npc("yoru", "Yoru Kurogane", "demonio");
npc("seiji", "Seiji Hoshino", "anjo");
npc("hana", "Hana Hoshino", "anjo");
ARVORE.gravar(U.akemi, { pais: ["npc:daichi", "npc:yoru"] });
ARVORE.gravar(U.rin, { pais: ["npc:seiji", "npc:hana"] });
npc("aoi", "Aoi Hoshino", "anjo", ["npc:seiji", "npc:hana"]);
FICHAS.gravar("900000000000000010", { ...FICHAS.pegar(U.yuki)!, usuario: "900000000000000010", nome: "Hikari Kurogane", raca: "hibrido:anjo+demonio", aparencia: "", idade: 18 } as never);
ARVORE.gravar("900000000000000010", { pais: [U.akemi, U.rin], sobrenome: "Kurogane" } as never);
const arvore = await img(imagemDe(await R.telaFamilia(U.akemi, COR)), "arvore");

// ---- Ships ----
for (const fa of [U.haru, U.sora, U.ren, U.yuki, U.mei]) shippar(fa, U.akemi, U.rin);
for (const fa of [U.akemi, U.sora, U.yuki]) shippar(fa, U.haru, U.mei);
for (const fa of [U.mei, U.haru]) shippar(fa, U.sora, U.ren);
const ships = await img(imagemDe(await R.telaRanking(COR)), "ships");

// ---- Placas ----
const branco = await telaLisa();
const mascote = await arteDaMascote();
const logo = await letreiro("✿ MIDARA ✿", 150, "#C2407F", 8);
const logoSub = await placa("💞", "ATUALIZAÇÃO ・ VIDA A DOIS", "relações, encontros, casamento e família", { tam: 44 });
const logoJp = await letreiro("ふたりの物語 ♡", 44, SUAVE, 2);
const cap = {
  relacoes: await placa("💞", "RELAÇÕES", "todo mundo que importa, com a afinidade em corações"),
  cor: await placa("🎨", "NA COR DO SEU CARGO", "toda tela nova segue a cor que você escolheu"),
  escada: await placa("🪜", "DA AMIZADE AO CASAMENTO", "um passo de cada vez: cada um é um pedido aceito"),
  presente: await placa("🎁", "PRESENTES SOBEM A AFINIDADE", "pelo /dar: 2 por semana, e no aniversário vale o dobro"),
  encontro: await placa("🌸", "ENCONTROS", "convide para um lugar e troquem RP lá: um responde ao outro"),
  pedido: await placa("💌", "O PEDIDO", "a resposta chega pelo MiChat"),
  sim: await placa("💑", "E O SIM", "o ship de vocês ganha nome"),
  casamento: await placa("💒", "CASAMENTO", "e a notícia sai no MiNews"),
  filho: await placa("👶", "UM FILHO", "7 dias de gestação: a barra enche na relação"),
  nasceu: await placa("🍼", "NASCEU!", "anjo com demônio dá Nefilim: as raças se misturam"),
  vagas: await placa("🔄", "ASSUMIR UM FILHO", "os pais decidem quem assume: troca de personagem com herança"),
  arvore: await placa("🌳", "A ÁRVORE DA FAMÍLIA", "pais, irmãos, sogros e filhos ligados por papel"),
  ships: await placa("🏆", "SHIPS", "torça pelo seu casal favorito"),
};
const chipsEscada = await Promise.all([["🤝", "Amizade"], ["💓", "Interesse"], ["💑", "Namoro"], ["💟", "Noivado"], ["💒", "Casamento"]].map(([e, n]) => placa(e!, n!, null, { tam: 34 })));
const fimPlaca = await placa("💞", "ABRA O /perfil → 💞 RELAÇÕES", "e comece a sua história a dois", { tam: 44 });
const fimJp = await letreiro("♡ あなたの物語を紡ごう ♡", 44, SUAVE, 2);

// ---------------- Linha do tempo ----------------

const DURACAO = 72;
function cena(t: number): Camada[] {
  const c: (Camada | null)[] = [];
  const cima: (Camada | null)[] = [];

  c.push(...abertura(t, { mascote, logo, sub: logoSub, jp: logoJp }));

  // ---- Relações e a cor do cargo (4.5 – 10.5) ----
  cima.push(topo(cap.relacoes, t, 4.6, 7.3), topo(cap.cor, t, 7.4, 10.3));
  c.push(tela(t, relacoes, 4.6, 7.6));
  c.push(...trocaDeCor(t, relacoesCores, 7.4, 0.52, 10.5, { h: 780, cy: 575 }));

  // ---- A escada (10.5 – 19) ----
  cima.push(topo(cap.escada, t, 10.6, 18.8));
  c.push(...sequencia(t, degraus, 10.6, 1.55, 19.0, { cy: 570, h: 800 }));
  if (t >= 10.6 && t < 19) {
    const k = Math.min(degraus.length - 1, Math.floor((t - 10.6) / 1.55));
    const pc = elastico(entre(t, 10.6 + k * 1.55, 10.95 + k * 1.55));
    c.push({ img: chipsEscada[k]!, cx: L / 2, cy: 1022, escala: pc, opac: 1 - suave(entre(t, 18.6, 19)), sombra: true });
  }

  // ---- Presente (19 – 25) ----
  cima.push(topo(cap.presente, t, 19.1, 24.8));
  c.push(...sequencia(t, [presenteFechado, presenteEntregue], 19.1, 2.9, 25.0));

  // ---- Encontro (25 – 33) ----
  cima.push(topo(cap.encontro, t, 25.1, 32.8));
  c.push(tela(t, ingresso, 25.1, 27.9, { cy: 590, w: 1500 }));
  c.push(...sequencia(t, encontros, 27.8, 1.25, 33.0));

  // ---- Pedido e o sim (33 – 40) ----
  cima.push(topo(cap.pedido, t, 33.1, 36.4), topo(cap.sim, t, 36.5, 39.8));
  c.push(...sequencia(t, [pedido, namoro], 33.1, 3.4, 40.0));

  // ---- Casamento e a notícia (40 – 47) ----
  cima.push(topo(cap.casamento, t, 40.1, 46.8));
  c.push(tela(t, casamento, 40.1, 44.0));
  c.push(tela(t, materia, 43.6, 47.0, { deDireita: true, w: 1500, h: 840 }));

  // ---- Filho e nascimento (47 – 54) ----
  cima.push(topo(cap.filho, t, 47.1, 50.4), topo(cap.nasceu, t, 50.5, 53.8));
  c.push(...sequencia(t, [gestacao, nascimento], 47.1, 3.4, 54.0, { h: 820 }));

  // ---- Assumir e a árvore (54 – 62) ----
  cima.push(topo(cap.vagas, t, 54.1, 57.8), topo(cap.arvore, t, 57.9, 61.8));
  c.push(...sequencia(t, [vagas, assumir], 54.1, 1.9, 58.0, { h: 820 }));
  c.push(tela(t, arvore, 57.9, 62.0, { h: 820 }));

  // ---- Ships (62 – 66) ----
  cima.push(topo(cap.ships, t, 62.1, 65.8));
  c.push(tela(t, ships, 62.1, 66.0, { h: 820 }));

  c.push(...encerramento(t, 66, { mascote, logo, fim: fimPlaca, jp: fimJp, branco }));
  return [...c, ...cima].filter((x): x is Camada => x !== null);
}

await renderizar("vida-a-dois", DURACAO, cena, "27-11 (vida, personagem, cidade)");
