// TRAILER 3 da atualização de 27/11/2026: UMA CIDADE VIVA (a chegada na estação, a bilheteria, o bilhete e a JANELA da
// viagem, o lazer com os jogos, o balcão das lojas, consumir, a mesa de troca, os aniversários, o gráfico do MiBank e a
// partida). Mesmo motor dos outros trailers; telas de verdade, no mundo de demonstração (mundo.ts).
//
//   npm run trailer:cidade                    -> dados/trailer/27-11 (vida, personagem, cidade)/cidade.mp4 (e -discord.mp4, até 10 MB)
//   npm run trailer:cidade -- --previa 5,20   -> só os quadros desses segundos, em PNG

const M = await import("./mundo.ts");
const { U, COR, imagemDe } = M;
const { L, elastico, entre, img, mix, saida, suave } = await import("./motor.ts");
type Camada = import("./motor.ts").Camada;
type Gif = import("./pecas.ts").Gif;
const { SUAVE, letreiro, mascote: arteDaMascote, placa, quadroDoGif, quadrosDoDesenho, renderizar, telaLisa, topo } = await import("./pecas.ts");
const { abertura, caber, emCores, encerramento, sequencia, tela, trocaDeCor } = await import("./cenas.ts");
const { readFileSync } = await import("node:fs");
const { FICHAS, caminhoDaImagem } = await import("../../src/sistemas/ficha/dados.ts");
const { itemPorId } = await import("../../src/data/itens.ts");
const { telaDestino, telaConfirmar } = await import("../../src/sistemas/viagem-telas.ts");
const { desenharJanela } = await import("../../src/ui/janela-imagem.ts");
const { desenharChegada, desenharPartida } = await import("../../src/ui/recepcao-imagem.ts");
const { dadosDoIngresso } = await import("../../src/sistemas/lazer.ts");
const { desenharIngresso } = await import("../../src/ui/lazer-imagem.ts");
const { desenharKaraoke, desenharPista, desenharBarraca } = await import("../../src/ui/minigame-cenas.ts");
const { COLUNA_DO_PINO, MIRAS } = await import("../../src/sistemas/minigames/jogos-lazer.ts");
const { desenharVitrine, desenharNota } = await import("../../src/ui/loja-imagem.ts");
const { desenharConsumo } = await import("../../src/ui/consumir-imagem.ts");
const { desenharMesa } = await import("../../src/ui/mesa-imagem.ts");
const { desenharProximos } = await import("../../src/ui/aniversario-imagem.ts");
const { desenharLista } = await import("../../src/ui/apps-imagem.ts");

console.log("Desenhando a cidade...");
const foto = (u: string) => caminhoDaImagem(FICHAS.pegar(u)?.aparencia);
const pessoa = (u: string) => ({ nome: FICHAS.pegar(u)!.nome, foto: foto(u) });

// ---- Recepção: a chegada na plataforma e a partida ----
const fotoAkemi = foto(U.akemi) ? readFileSync(foto(U.akemi)!) : null;
const fotoRin = foto(U.rin) ? readFileSync(foto(U.rin)!) : null;
const chegada = await img(await desenharChegada(COR, { nome: "Rin Hoshino", foto: fotoRin, legenda: "Rin Hoshino", numero: 50, data: "27 de novembro" } as never), "chegada");
const partida = await img(await desenharPartida(COR, { nome: "Haru", foto: null, ficou: "3 meses e 2 dias", total: 136, personagem: "Haru Tanaka", data: "27 de nov de 2026" } as never), "partida");
void fotoAkemi;

// ---- Viagem: a bilheteria, o bilhete (nas cores) e a janela ----
const rotas = await img(imagemDe(await telaDestino(U.akemi, "b", COR), "rotas.webp"), "rotas");
const bilhetes = await emCores(async (cor) => imagemDe(await telaConfirmar(U.akemi, "b", "kyoto", "trem", cor), "bilhete.webp"), "bilhete");
const janela = async (id: string, v: Record<string, unknown>): Promise<Gif> => quadrosDoDesenho(await desenharJanela(COR, {
  origem: { chave: "tokyo", nome: "Tokyo" }, destino: { chave: "kyoto", nome: "Kyoto" }, distancia: "longe", progresso: 0.5, hora: 12, emoji: "🚇",
  titulo: "Indo para Kyoto", linha: "Trem ・ chega em 10 min", ...v,
} as never, { soltos: true }), id);
const janelas: { gif: Gif; chip: Awaited<ReturnType<typeof placa>> }[] = [];
for (const [id, emoji, nome, v] of [
  ["j-trem", "🚇", "Trem ・ pelo Fuji, de dia", { janela: "trem" }],
  ["j-tunel", "🚇", "Trem ・ o túnel para Sapporo", { janela: "trem", destino: { chave: "sapporo", nome: "Sapporo" }, distancia: "muito", titulo: "Indo para Sapporo", linha: "Trem ・ chega em 17 min" }],
  ["j-moto", "🏍️", "Moto ・ pelo mar, no pôr do sol", { janela: "moto", emoji: "🏍️", destino: { chave: "sapporo", nome: "Sapporo" }, distancia: "muito", progresso: 0.35, hora: 18, titulo: "Indo para Sapporo", linha: "Moto urbana ・ chega em 30 min" }],
  ["j-taxi", "🚕", "Táxi ・ chegando a Tokyo, à noite", { janela: "taxi", emoji: "🚕", origem: { chave: "yokohama", nome: "Yokohama" }, destino: { chave: "tokyo", nome: "Tokyo" }, distancia: "perto", progresso: 0.9, hora: 22, titulo: "Indo para Tokyo", linha: "Táxi ・ chega em 1 min", taximetro: "M¥ 500" }],
  ["j-jato", "🛩️", "Jato ・ acima das nuvens", { janela: "jato", emoji: "🛩️", destino: { chave: "sapporo", nome: "Sapporo" }, distancia: "muito", progresso: 1, hora: 17, chegou: true, titulo: "Chegou em Sapporo", linha: "Jato particular ・ chegou na hora" }],
] as const) {
  janelas.push({ gif: await janela(id, v), chip: await placa(emoji, nome, null, { tam: 32 }) });
}

// ---- Lazer: o ingresso e os jogos ----
const ingresso = await img(await desenharIngresso(COR, dadosDoIngresso(U.akemi, "tokyo_karaokê-utahime", { ok: true, preco: 350, pago: "carteira" } as never)), "ingresso");
const karaoke = await img(await desenharKaraoke({ trechos: ["Sob as cerejeiras, eu te esperei", "O trem das sete já passou", "E a cidade acendeu pra nós dois", "Canta comigo até amanhecer"], feitos: 2 }), "karaoke");
const boliche = await img(await desenharPista({ emPe: [4, 7, 8, 10], colunaDoPino: COLUNA_DO_PINO, miras: MIRAS, letras: ["A", "B", "C", "D", "E", "F", "G"] }), "boliche");
const barraca = await img(await desenharBarraca({ alvo: "🧸", nome: "Ursinho", acertos: 2, total: 3 }), "barraca");

// ---- O balcão: a vitrine e o cupom ----
const produto = (id: string, estoque = 12) => {
  const it = itemPorId(id)!;
  return { emoji: it.emoji, nome: it.nome, preco: `M¥ ${it.preco!.toLocaleString("pt-BR")}`, estoque, raridade: it.raridade, adulto: !!it.alcool };
};
const saldos = [{ emoji: "💴", texto: "M¥ 1.250" }, { emoji: "🏦", texto: "M¥ 8.400" }];
const loja = { emoji: "🏪", nome: "Konbini 24h", sub: "No balcão ・ Tokyo" };
const vitrine = await img(await desenharVitrine(COR, { ...loja, saldos, produtos: ["onigiri", "katsu_sando", "chocolate", "cupcake", "bolo_de_morango", "melao_premium", "agua"].map((id, n) => produto(id, n === 5 ? 0 : 12)) } as never), "vitrine");
const ks = itemPorId("katsu_sando")!;
const nota = await img(await desenharNota(COR, {
  modo: "orcamento", loja, item: { emoji: ks.emoji, nome: ks.nome, efeito: ks.efeito, raridade: ks.raridade, raridadeNome: "Incomum", estoque: 12 }, total: "M¥ 1.140",
  linhas: [{ rotulo: "Quantidade", valor: "3" }, { rotulo: "Preço de cada", valor: "M¥ 380" }, { rotulo: "Traço da raça", valor: "−M¥ 57" }],
  pagamentos: [{ emoji: "💴", rotulo: "Carteira", saldo: "M¥ 1.250", depois: "M¥ 110", da: true }, { emoji: "🏦", rotulo: "Conta do MiBank", saldo: "M¥ 8.400", depois: "M¥ 7.260", da: true }],
} as never), "nota");

// ---- Consumir ----
const barras = ([["vida", "❤️", "Vida", 96, 96, 142], ["fome", "🍙", "Fome", 18, 58, 100], ["sede", "💧", "Sede", 40, 40, 100], ["energia", "⚡", "Energia", 62, 62, 100], ["higiene", "🧼", "Higiene", 80, 80, 100]] as const)
  .map(([chave, emoji, nome, antes, depois, max]) => ({ chave, emoji, nome, antes, depois, max }));
const consumo = await img(await desenharConsumo(COR, {
  item: { emoji: ks.emoji, nome: ks.nome, raridade: ks.raridade }, titulo: "Você comeu Katsu sando", sub: "sobraram 2 na mochila", chips: [], barras,
  efeitos: [{ emoji: "🌟", titulo: "+10% de XP de RP", sub: "por 3 h", bom: true }, { emoji: "🍙", titulo: "A Fome saiu", sub: "", bom: true }],
} as never), "consumo");

// ---- Mesa de troca ----
const coisa = (id: string, qtd: number) => { const it = itemPorId(id)!; return { emoji: it.emoji, nome: it.nome, qtd, raridade: it.raridade }; };
const mesa = await img(await desenharMesa(COR, {
  fase: "revisao", titulo: "Mesa de troca", sub: "Akemi ⇄ Rin", aviso: null, voce: "a",
  a: { pessoa: pessoa(U.akemi), itens: [coisa("melao_premium", 1), coisa("chocolate", 3)], dinheiro: "M¥ 500", extenso: "quinhentos Mi-Yens", estado: "pronto" },
  b: { pessoa: pessoa(U.rin), itens: [coisa("flores", 1), coisa("cupcake", 4)], dinheiro: null, extenso: null, estado: "confirmou" },
} as never), "mesa");

// ---- Aniversários ----
const hojeData = { ano: 2026, mes: 11, dia: 27 };
const aniversarios = await img(await desenharProximos(COR, {
  hoje: hojeData, total: 6, seu: "3 de dezembro",
  pessoas: [
    { ...pessoa(U.rin), em: 0, data: "27 de novembro", voce: false },
    { ...pessoa(U.akemi), em: 6, data: "3 de dezembro", voce: true },
    { nome: "Haru Tanaka", foto: null, em: 9, data: "6 de dezembro", voce: false },
    { nome: "Sora Miyazaki", foto: null, em: 15, data: "12 de dezembro", voce: false },
    { nome: "Yuki Amane", foto: null, em: 22, data: "19 de dezembro", voce: false },
    { nome: "Mei Sakuraba", foto: null, em: 30, data: "27 de dezembro", voce: false },
  ],
} as never), "aniversarios");

// ---- MiBank: o gráfico ----
let p = 120;
const valores = Array.from({ length: 30 }, (_, k) => (p = Math.max(30, p * (1 + Math.sin(k * 1.7) * 0.12 + 0.02))));
const mibank = await img(await desenharLista(COR, "19:42", { nome: "MiBank", emoji: "📈" }, "🪙 MiCoin", {
  resumo: [{ rotulo: "Preço", valor: `M¥ ${Math.round(p)}` }, { rotulo: "Hoje", valor: "+4,2%", cor: "#3F8F5A" }],
  grafico: { valores, inicio: "30 fechamentos atrás", fim: "agora" }, rotulo: "Mercado e sua posição",
  linhas: [
    { emoji: "📅", titulo: "Na semana", sub: "Desde 7 fechamentos atrás", direita: "+18%", corDireita: "#3F8F5A" },
    { emoji: "🗓️", titulo: "No mês", sub: "Desde 29 fechamentos atrás", direita: "+61%", corDireita: "#3F8F5A" },
    { emoji: "🎢", titulo: "Muito arriscada", sub: "Pode subir ou cair até 25% num dia" },
    { emoji: "💼", titulo: "Você tem 1,5", sub: "Pagou M¥ 220", direita: `M¥ ${Math.round(p * 1.5)}`, destaque: true },
    { emoji: "🌱", titulo: "Resultado se vender agora", sub: "Antes da taxa", direita: "+M¥ 80", corDireita: "#3F8F5A" },
  ],
}), "mibank");

// ---- Placas ----
const branco = await telaLisa();
const mascote = await arteDaMascote();
const logo = await letreiro("✿ MIDARA ✿", 150, "#C2407F", 8);
const logoSub = await placa("🏙️", "ATUALIZAÇÃO ・ UMA CIDADE VIVA", "viagens, lazer, lojas e a vida na cidade", { tam: 44 });
const logoJp = await letreiro("街が生きている ♡", 44, SUAVE, 2);
const cap = {
  chegada: await placa("🛬", "BOAS-VINDAS NA ESTAÇÃO", "quem chega ao servidor ganha o cartão na plataforma"),
  rotas: await placa("🎫", "A BILHETERIA", "o mapa, o tempo e o custo de cada transporte"),
  cor: await placa("🎨", "NA COR DO SEU CARGO", "o bilhete e as telas seguem a cor que você escolheu"),
  janela: await placa("🪟", "OLHE PELA JANELA", "a paisagem muda com o caminho, o transporte e a hora"),
  chat: await placa("🚆", "UM CHAT SÓ DE VOCÊS", "viaje em grupo e faça RP no caminho: fecha na chegada"),
  lazer: await placa("🎟️", "LAZER", "12 lugares vendem entrada: relaxar, diversão e noite"),
  jogos: await placa("🎤", "JOGOS QUE COMBINAM COM O LUGAR", "karaokê, boliche, tiro ao alvo... e em dupla"),
  vitrine: await placa("🛒", "O BALCÃO DA LOJA", "a vitrine com a arte, o preço e o estoque"),
  nota: await placa("🧾", "O CUPOM", "o total, o traço da raça e o que sobra na carteira"),
  consumo: await placa("🍙", "CONSUMIR", "as barras antes e depois, e os efeitos"),
  mesa: await placa("🤝", "MESA DE TROCA", "os dois montam, marcam pronto e trocam"),
  aniver: await placa("🎂", "ANIVERSÁRIOS", "o calendário com quem faz anos"),
  mibank: await placa("📈", "AÇÕES E MICOIN", "o gráfico das cotações no MiBank"),
  partida: await placa("🛫", "E QUEM PARTE...", "o bilhete de despedida, e a ficha fica guardada"),
};
const fimPlaca = await placa("🚃", "ABRA A BILHETERIA E VIAJE", "a cidade está esperando por você", { tam: 44 });
const fimJp = await letreiro("♡ あなたの物語を紡ごう ♡", 44, SUAVE, 2);

// ---------------- Linha do tempo ----------------

const DURACAO = 76;
const PASSO_DA_JANELA = 2.7;

function cena(t: number): Camada[] {
  const c: (Camada | null)[] = [];
  const cima: (Camada | null)[] = [];
  c.push(...abertura(t, { mascote, logo, sub: logoSub, jp: logoJp }));

  // Chegada (4.5 – 9.5)
  cima.push(topo(cap.chegada, t, 4.6, 9.3));
  c.push(tela(t, chegada, 4.6, 9.5, { h: 820 }));

  // Bilheteria e o bilhete nas cores (9.5 – 18.5)
  cima.push(topo(cap.rotas, t, 9.6, 13.8), topo(cap.cor, t, 13.9, 18.3));
  c.push(tela(t, rotas, 9.6, 14.0, { h: 840 }));
  c.push(...trocaDeCor(t, bilhetes, 13.9, 0.75, 18.5, { w: 1500, h: 760, cy: 560 }));

  // A janela (18.5 – 32.5)
  cima.push(topo(cap.janela, t, 18.6, 24.9), topo(cap.chat, t, 25.0, 32.3));
  const a0 = 18.6;
  if (t >= a0 && t < a0 + PASSO_DA_JANELA * janelas.length + 0.2) {
    const k = Math.min(janelas.length - 1, Math.floor((t - a0) / PASSO_DA_JANELA));
    const ini = a0 + k * PASSO_DA_JANELA;
    const fim = a0 + PASSO_DA_JANELA * janelas.length;
    const pe = saida(entre(t, ini, ini + 0.35));
    const ps = suave(entre(t, fim - 0.4, fim));
    const j = janelas[k]!;
    const q = quadroDoGif(j.gif, t - ini, true);
    c.push({ img: q, cx: L / 2 - ps * 300, cy: 575, escala: caber(q, 1560, 800) * mix(0.96, 1, pe), opac: Math.min(1, entre(t, ini, ini + 0.2)) * (1 - ps), sombra: true, sombraId: "janela" });
    c.push({ img: j.chip, cx: L / 2, cy: 1030, escala: elastico(entre(t, ini, ini + 0.35)), opac: 1 - ps, sombra: true });
  }

  // Lazer (32.5 – 42.5)
  cima.push(topo(cap.lazer, t, 32.6, 35.4), topo(cap.jogos, t, 35.5, 42.3));
  c.push(tela(t, ingresso, 32.6, 35.6, { w: 1500 }));
  c.push(...sequencia(t, [karaoke, boliche, barraca], 35.5, 2.35, 42.5, { h: 820 }));

  // Balcão (42.5 – 50)
  cima.push(topo(cap.vitrine, t, 42.6, 46.2), topo(cap.nota, t, 46.3, 49.8));
  c.push(...sequencia(t, [vitrine, nota], 42.6, 3.7, 50.0, { h: 830 }));

  // Consumir, mesa, aniversários (50 – 62)
  cima.push(topo(cap.consumo, t, 50.1, 53.8), topo(cap.mesa, t, 53.9, 57.8), topo(cap.aniver, t, 57.9, 61.8));
  c.push(...sequencia(t, [consumo, mesa, aniversarios], 50.1, 3.9, 62.0, { h: 830 }));

  // MiBank (62 – 66)
  cima.push(topo(cap.mibank, t, 62.1, 65.8));
  c.push(tela(t, mibank, 62.1, 66.0, { h: 880, cy: 590 }));

  // Partida (66 – 70)
  cima.push(topo(cap.partida, t, 66.1, 69.8));
  c.push(tela(t, partida, 66.1, 70.0, { h: 820 }));

  c.push(...encerramento(t, 70, { mascote, logo, fim: fimPlaca, jp: fimJp, branco }));
  return [...c, ...cima].filter((x): x is Camada => x !== null);
}

await renderizar("cidade", DURACAO, cena, "27-11 (vida, personagem, cidade)");
