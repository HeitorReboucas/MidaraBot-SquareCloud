// TRAILER 2 da atualização de 27/11/2026: SEU PERSONAGEM (raças em carta, subir de nível e distribuir pontos, o hexágono do
// combate, acessórios com sujeira, o dia com missões, o baú e as conquistas, e o Premium). Mesmo motor dos outros trailers;
// as telas são as dos sistemas de verdade, no mundo de demonstração (mundo.ts) com a Akemi.
//
//   npm run trailer:personagem                    -> dados/trailer/27-11 (vida, personagem, cidade)/personagem.mp4 (e -discord.mp4, até 10 MB)
//   npm run trailer:personagem -- --previa 5,20   -> só os quadros desses segundos, em PNG

const M = await import("./mundo.ts");
const { U, COR, imagemDe } = M;
const { img } = await import("./motor.ts");
type Camada = import("./motor.ts").Camada;
type Img = import("./motor.ts").Img;
const { SUAVE, letreiro, mascote: arteDaMascote, placa, renderizar, telaLisa, topo } = await import("./pecas.ts");
const { FICHAS } = await import("../../src/sistemas/ficha/dados.ts");
const { racaPorChave } = await import("../../src/data/racas.ts");
const CR = await import("../../src/sistemas/carta-da-raca.ts");
const { PROGRESSO, xpParaNivel } = await import("../../src/sistemas/progresso.ts") as unknown as { PROGRESSO: { gravar(u: string, v: unknown): void }; xpParaNivel?: (n: number) => number };
const { telaSubiuDeNivel } = await import("../../src/sistemas/aviso-de-nivel.ts");
const { telaPontos } = await import("../../src/sistemas/pontos.ts");
const { telaCombate } = await import("../../src/sistemas/combate-tela.ts");
const { ACESSORIOS } = await import("../../src/sistemas/acessorios-dados.ts");
const { telaAcessorios } = await import("../../src/sistemas/acessorios.ts");
const { telaHoje, telaConquistas } = await import("../../src/sistemas/hoje.ts");
const { telaPremium, rolarPremium } = await import("../../src/sistemas/premium.ts");
const { somarOnyra } = await import("../../src/sistemas/onyra.ts");
const { botao } = await import("../../src/ui/container.ts");
const { abertura, emCores, empilhar, encerramento, sequencia, tela, trocaDeCor } = await import("./cenas.ts");

console.log("Desenhando o personagem...");
const akemi = FICHAS.pegar(U.akemi)!;

// ---- Raças: a vitrine e as cartas ----
const vitrine = await img(await CR.imagemDaVitrine(0xd9659f), "vitrine");
const cartas = await Promise.all([["demonio", "VOCÊ É"], ["anjo", "VOCÊ É"], ["hibrido:anjo+demonio", "HÍBRIDO"]].map(async ([r, s]) => img(await CR.imagemDaCarta(0xd9659f, racaPorChave(r!)!, s), `carta-${r}`)));

// ---- Nível: subiu e distribuir pontos ----
// XP até o nível 12 (n pede 100 × n): 100 + 200 + ... + 1100 = 6.600; um pouco mais para a barra andar.
PROGRESSO.gravar(U.akemi, { xp: 6900, pontosGastos: 0, nivelVisto: 11 });
const subiu = await img(imagemDe(await telaSubiuDeNivel(U.akemi, 11, COR)), "subiu");
const pontos = await img(imagemDe(await telaPontos(akemi, undefined, COR)), "pontos");
void xpParaNivel;

// ---- Combate ----
const voltar = botao({ id: "x", rotulo: "Perfil", emoji: "↩️" });
const combate = await img(imagemDe(await telaCombate(U.akemi, COR, voltar)), "combate");
// A mesma tela em cada cor de cargo (pedido do dono: mostrar que as telas seguem a cor do cargo).
const combateCores = await emCores(async (cor) => imagemDe(await telaCombate(U.akemi, cor, voltar)), "combate");

// ---- Acessórios: limpos e depois um sujo ----
ACESSORIOS.gravar(U.akemi, { espacos: ["colar_de_perolas", "oculos_esportivos", "luvas_de_precisao"], sujeira: { colar_de_perolas: 10, oculos_esportivos: 30, luvas_de_precisao: 40 } });
const aces = await img(imagemDe(await telaAcessorios(U.akemi, COR)), "acessorios");
ACESSORIOS.gravar(U.akemi, { espacos: ["colar_de_perolas", "oculos_esportivos", "luvas_de_precisao"], sujeira: { colar_de_perolas: 10, oculos_esportivos: 30, luvas_de_precisao: 88 } });
const acesSujo = await img(imagemDe(await telaAcessorios(U.akemi, COR)), "acessorios-sujo");

// ---- O dia: Hoje, o baú e as conquistas ----
const hoje = await img(imagemDe(await telaHoje(U.akemi, COR)), "hoje");
const telaDoBau = await telaHoje(U.akemi, COR, {
  tipo: "sucesso", frase: "Missão resgatada!",
  premio: { titulo: "Missão do dia cumprida!", missao: { emoji: "✍️", texto: "Escreva 25 mensagens de RP" }, premios: [{ emoji: "🌟", valor: "+120", rotulo: "XP" }, { emoji: "💴", valor: "+M¥ 300", rotulo: "Mi-Yens na conta" }, { emoji: "💎", valor: "+30", rotulo: "Onyra" }] },
} as never);
const bau = await empilhar(imagemDe(telaDoBau, "recompensa.webp"), imagemDe(telaDoBau, "hoje.webp"), "bau");
const conquistas = await img(imagemDe(await telaConquistas(U.akemi, COR)), "conquistas");

// ---- Premium: a vitrine e a carta revelada ----
FICHAS.gravar(U.akemi, { ...akemi, raca: "humano" } as never);
PROGRESSO.gravar(U.akemi, { xp: 900, pontosGastos: 0, nivelVisto: 4 });
somarOnyra(U.akemi, 1240);
const premiumLoja = await img(imagemDe(await telaPremium(U.akemi)), "premium-loja");
// Uma sorte que tira uma raríssima (as chances estão na tela do Premium).
let rolou = false;
for (const s of [0.99, 0.97, 0.95, 0.9, 0.85, 0.8]) {
  const r = rolarPremium(U.akemi, "raca_premium", undefined, () => s);
  if (r.ok) { rolou = true; break; }
}
if (!rolou) console.log("(o roll do Premium não rolou: a carta sai a vitrine de novo)");
const premiumCarta = await img(imagemDe(await telaPremium(U.akemi)), "premium-carta");
FICHAS.gravar(U.akemi, akemi as never);

// ---- Placas ----
const branco = await telaLisa();
const mascote = await arteDaMascote();
const logo = await letreiro("✿ MIDARA ✿", 150, "#C2407F", 8);
const logoSub = await placa("🧬", "ATUALIZAÇÃO ・ SEU PERSONAGEM", "raças, níveis, combate, acessórios e o seu dia", { tam: 44 });
const logoJp = await letreiro("あなただけのキャラクター ♡", 44, SUAVE, 2);
const cap = {
  vitrine: await placa("🧬", "RAÇAS EM CARTA", "a vitrine aparece antes do sorteio da ficha"),
  carta: await placa("🎴", "VOCÊ É...", "lore, vantagens, desvantagem, atributos e combate"),
  hibrido: await placa("🪽", "HÍBRIDOS TAMBÉM", "filho de anjo com demônio nasce Nefilim"),
  subiu: await placa("🌟", "SUBIU DE NÍVEL!", "o aviso chega só para você, na próxima interação"),
  pontos: await placa("✨", "DISTRIBUA OS PONTOS", "1 ponto a cada 3 níveis, até o potencial"),
  combate: await placa("⚔️", "COMBATE", "o hexágono dos 6 status: a base das lutas que vêm aí"),
  cor: await placa("🎨", "NA COR DO SEU CARGO", "toda tela nova segue a cor que você escolheu"),
  aces: await placa("🎀", "ACESSÓRIOS", "3 espaços: o bônus passa até do potencial"),
  sujo: await placa("🧺", "...MAS SUJAM", "sujo não dá bônus: lave na lavanderia ou em casa"),
  hoje: await placa("📅", "HOJE", "agenda, missões do dia e da semana"),
  bau: await placa("🎁", "RESGATE O BAÚ", "XP, Mi-Yens e Onyra"),
  conquistas: await placa("🏅", "55 CONQUISTAS", "e 26 marcos: casar, virar CEO, o primeiro milhão..."),
  premium: await placa("💎", "PREMIUM", "rolls de raça e de potencial, com as chances à vista"),
  gacha: await placa("🌟", "A CARTA REVELADA", "e você escolhe: fica com o novo ou com o atual"),
};
const fimPlaca = await placa("📔", "ABRA O /perfil", "e veja o que mudou no seu personagem", { tam: 44 });
const fimJp = await letreiro("♡ あなたの物語を紡ごう ♡", 44, SUAVE, 2);

// ---------------- Linha do tempo ----------------

const DURACAO = 70;
function cena(t: number): Camada[] {
  const c: (Camada | null)[] = [];
  const cima: (Camada | null)[] = [];
  c.push(...abertura(t, { mascote, logo, sub: logoSub, jp: logoJp }));

  // Raças (4.5 – 17)
  cima.push(topo(cap.vitrine, t, 4.6, 8.8), topo(cap.carta, t, 8.9, 14.3), topo(cap.hibrido, t, 14.4, 16.8));
  c.push(tela(t, vitrine, 4.6, 9.0, { h: 840 }));
  c.push(...sequencia(t, cartas, 8.9, 2.75, 17.0, { h: 820 }));

  // Nível (17 – 25)
  cima.push(topo(cap.subiu, t, 17.1, 20.8), topo(cap.pontos, t, 20.9, 24.8));
  c.push(...sequencia(t, [subiu, pontos], 17.1, 3.8, 25.0, { h: 800 }));

  // Combate e a cor do cargo (25 – 34.5)
  cima.push(topo(cap.combate, t, 25.1, 28.4), topo(cap.cor, t, 28.5, 34.3));
  c.push(tela(t, combate, 25.1, 28.6, { h: 820 }));
  c.push(...trocaDeCor(t, combateCores, 28.5, 0.95, 34.5, { h: 780, cy: 575 }));

  // Acessórios (34.5 – 42)
  cima.push(topo(cap.aces, t, 34.6, 38.2), topo(cap.sujo, t, 38.3, 41.8));
  c.push(...sequencia(t, [aces, acesSujo], 34.6, 3.7, 42.0, { h: 820 }));

  // O dia (42 – 54)
  cima.push(topo(cap.hoje, t, 42.1, 45.8), topo(cap.bau, t, 45.9, 49.8), topo(cap.conquistas, t, 49.9, 53.8));
  c.push(...sequencia(t, [hoje, bau, conquistas], 42.1, 3.9, 54.0, { h: 830 }));

  // Premium (54 – 64)
  cima.push(topo(cap.premium, t, 54.1, 58.6), topo(cap.gacha, t, 58.7, 63.8));
  c.push(...sequencia(t, [premiumLoja, premiumCarta], 54.1, 4.6, 64.0, { h: 820 }));

  c.push(...encerramento(t, 64, { mascote, logo, fim: fimPlaca, jp: fimJp, branco }));
  return [...c, ...cima].filter((x): x is Camada => x !== null);
}

await renderizar("personagem", DURACAO, cena, "27-11 (vida, personagem, cidade)");
