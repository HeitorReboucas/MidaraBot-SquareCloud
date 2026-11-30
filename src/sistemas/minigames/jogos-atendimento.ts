// Minigames de ATENDIMENTO, lote 1 (pedido do dono, 27/11/2026: "os jogos têm que fazer sentido"). Antes eram "copiar o
// que está escrito" (o cliente dizia exatamente o que escolher) ou uma ordem FIXA (decora uma vez e acabou). Agora:
//   - Cafeteria, Bubble tea, Confeitaria, Floricultura, Boutique e Galeria: o cliente fala DO JEITO DELE ("sou intolerante
//     a lactose", "vou visitar uma amiga no hospital") e o cardápio diz o que serve para quê (a nota de cada opção). Pelo
//     menos uma parte é sempre indireta; a dificuldade do cargo põe mais (1 + dificuldade).
//   - 🍵 Casa de chá: a tabela da casa (temperatura e tempo de cada chá); no cargo acima o cliente descreve o chá, e no topo
//     às vezes pede "mais forte" (+30 s).
//   - 🛫 Hangar: a inspeção antes do voo (leituras com o limite ao lado): achar o item fora do limite, ou liberar. O cargo
//     acima confere mais itens; no topo entra o peso a bordo, que é preciso somar.
//   - 🧺 Lavanderia: a tabela de cuidados por tecido; a etiqueta diz o tecido, e no cargo acima ela foi cortada e o cliente
//     descreve o tecido.
// Cada um desenha a CENA em imagem (src/ui/minigame-cenas.ts, pedido do dono no mesmo dia): o balcão com a pessoa, o balão da
// fala e o quadro (cardápio, tabela da casa), ou a prancheta do hangar; os menus e botões ficam embaixo.
// Bubble tea, cafeteria, confeitaria, ramen e floricultura MONTAM o pedido no balcão a cada escolha (`objeto`,
// src/ui/montagem-imagem.ts; pedido do dono, 29/11/2026, como o drinque do bar).
// Os jogos se registram no motor como os de jogos.ts (a chave é o id da empresa).

import { ButtonStyle } from "discord.js";
import { botao, linha, menu, texto } from "../../ui/container.ts";
import { embaralhar, escolher, registrarJogos, type Jogo, type Sorte } from "./motor.ts";
import { comCena, entre, mesmoConjunto, outroNome, respostaDe, retratoDoNome, umaDe } from "./jogos.ts";
import { desenharBalcao, desenharPrancheta, desenharPrateleira } from "../../ui/minigame-cenas.ts";
import { desenharBolo, desenharBubbleTea, desenharBuque, desenharCafe, desenharRamen } from "../../ui/montagem-imagem.ts";

const rotulo = (espera: string) => espera.replace(/^\S+\s/, "");
const primeiroNome = (nome: string) => nome.split(" ")[1] ?? nome;

// ---------------- Molde: o pedido do jeito do cliente ----------------

/** Uma opção do cardápio: a `nota` aparece no menu; as `frases` são como o cliente pede SEM dizer o nome; `art` é o artigo
 *  ("uma" bolinha, "uns" óculos; sem ele, "um"), para a fala não sair com "um(a)". */
export interface OpcaoDoPedido { nome: string; nota?: string; frases?: readonly string[]; art?: "um" | "uma" | "uns" }
/** `principal`: a parte que é o coração do jogo (a flor na floricultura): é a primeira a ser pedida de jeito indireto. */
export interface CampoDoPedido { chave: string; espera: string; opcoes: readonly OpcaoDoPedido[]; diz: (nome: string, art: "um" | "uma" | "uns") => string; principal?: boolean }
/** "um mordedor", "uma bolinha", "uns óculos". */
const umDe = (n: string, art: "um" | "uma" | "uns") => `${art} **${n.toLowerCase()}**`;
/** "no papel de presente", "na caixa com laço", "nos óculos". */
const noDe = (n: string, art: "um" | "uma" | "uns") => `${art === "uma" ? "na" : art === "uns" ? "nos" : "no"} **${n.toLowerCase()}**`;
/** `extra`: um nome sorteado por rodada para a fala e o quadro (o drinque da casa de quem visita o bar). */
export interface PedidoFalado { alvo: Record<string, string>; indiretas: Record<string, string>; cliente: string; extra?: string }

/** Quantas partes o cliente pede de jeito indireto: 1 no primeiro cargo, +1 por nível de dificuldade. */
export const indiretasPara = (dificuldade = 0) => 1 + dificuldade;

/** O lugar na cena: o emoji e o título do quadro, e a cor. */
export interface CenaDoPedido { emoji: string; quadro: string; cor: string; cenario: string }

/**
 * `verbo`: como a fala apresenta o que é dito direto (padrão "Quero"; o barman que dita a receita diz "Vai").
 * Para quando é VOCÊ do outro lado do balcão (o drinque de quem visita o bar): `falante` fixo (nome e retrato) no lugar do
 * cliente sorteado, `extras` (um nome sorteado por rodada, que `abre` e `quadro` recebem), `rodape` e `errado` (a frase do erro).
 */
export function pedidoDoJeitoDele(o: {
  nome: string; instrucao: string; abre: string | ((extra: string) => string); campos: readonly CampoDoPedido[]; servir: [string, string]; cena: CenaDoPedido; verbo?: string;
  falante?: { nome: string; retrato: string }; extras?: readonly string[]; quadro?: (extra: string) => string; rodape?: string; errado?: string;
  /** Uma peça no balcão que muda com o que já foi escolhido nos menus (o drinque sendo montado): a cena redesenha a cada escolha. */
  objeto?: (escolhas: Readonly<Record<string, string>>) => Promise<Buffer>;
}): Jogo<PedidoFalado> {
  const jogo = moldeDoPedido(o);
  CAMPOS_DO_PEDIDO.set(jogo, o.campos);
  return jogo;
}

/** Os menus de cada jogo do molde (o teste da montagem percorre as opções). */
export const CAMPOS_DO_PEDIDO = new WeakMap<Jogo<PedidoFalado>, readonly CampoDoPedido[]>();

/** Texto riscado que vale no menu do Discord (sem markdown): o traço combinante em cada letra. */
export const riscado = (t: string) => [...t].map((c) => `${c}̶`).join("");

/**
 * Intuição Extraordinária (Dote, 30/11/2026): a opção errada que aparece riscada na 1ª rodada. Sai do campo pedido de jeito
 * indireto (o difícil) e é a mesma em toda vez que a tela redesenha (escolhida pelos dados da rodada, não pela sorte).
 */
export function opcaoRiscada(campos: readonly CampoDoPedido[], d: PedidoFalado): { campo: string; nome: string } | null {
  const campo = campos.find((c) => d.indiretas[c.chave]) ?? campos[0];
  const erradas = campo?.opcoes.filter((x) => x.nome !== d.alvo[campo.chave]) ?? [];
  if (!campo || !erradas.length) return null;
  const semente = [...JSON.stringify(d.alvo) + d.cliente].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  return { campo: campo.chave, nome: erradas[semente % erradas.length]!.nome };
}

function moldeDoPedido(o: Parameters<typeof pedidoDoJeitoDele>[0]): Jogo<PedidoFalado> {
  const abre = (d: PedidoFalado) => (typeof o.abre === "function" ? o.abre(d.extra ?? "") : o.abre);
  return {
    nome: o.nome,
    instrucao: o.instrucao,
    // Ler a fala, achar a nota e escolher em cada menu: 10 s + 5 s por menu.
    segundosExtra: 10 + 5 * o.campos.length,
    sortear(sorte, antes, dificuldade = 0) {
      // Os campos que podem ser pedidos de jeito indireto (têm opção com frases); deles, sai o número da dificuldade.
      const podem = embaralhar(o.campos.filter((c) => c.opcoes.some((x) => x.frases?.length)), sorte).sort((a, b) => Number(!!b.principal) - Number(!!a.principal));
      const indiretos = new Set(podem.slice(0, indiretasPara(dificuldade)).map((c) => c.chave));
      const alvo: Record<string, string> = {};
      const indiretas: Record<string, string> = {};
      for (const c of o.campos) {
        const lista = indiretos.has(c.chave) ? c.opcoes.filter((x) => x.frases?.length) : c.opcoes;
        const op = escolher(lista, sorte);
        alvo[c.chave] = op.nome;
        if (indiretos.has(c.chave)) indiretas[c.chave] = escolher(op.frases!, sorte);
      }
      const extra = o.extras ? escolher(o.extras.filter((x) => x !== antes?.extra), sorte) : undefined;
      return { alvo, indiretas, cliente: o.falante?.nome ?? outroNome(sorte, antes?.cliente), ...(extra ? { extra } : {}) };
    },
    corpo(d, ctx) {
      const diretos = o.campos.filter((c) => !d.indiretas[c.chave]).map((c) => c.diz(d.alvo[c.chave]!, c.opcoes.find((x) => x.nome === d.alvo[c.chave])?.art ?? "um"));
      const fala = [abre(d), diretos.length ? `${o.verbo ?? "Quero"} ${diretos.join(", ")}.` : "", ...o.campos.flatMap((c) => d.indiretas[c.chave] ?? [])].filter(Boolean).join(" ");
      const pronto = o.campos.every((c) => ctx.escolhas[c.chave]);
      const riscar = ctx.riscar ? opcaoRiscada(o.campos, d) : null;
      const quem = o.falante ? o.falante.nome : primeiroNome(d.cliente);
      const lugar = o.quadro ? { ...o.cena, quadro: o.quadro(d.extra ?? "") } : o.cena;
      // O quadro mostra o que tem nota (é ela que resolve o pedido indireto).
      const notas = o.campos.flatMap((c) => {
        const itens = c.opcoes.flatMap((x) => (x.nota ? [{ nome: x.nome, nota: x.nota }] : []));
        return itens.length ? [{ titulo: rotulo(c.espera), emoji: c.espera.split(" ")[0]!, itens }] : [];
      });
      return comCena(
        async () => desenharBalcao({
          lugar, cliente: quem, pessoa: o.falante?.retrato ?? retratoDoNome(d.cliente), fala, notas, ...(o.rodape ? { rodape: o.rodape } : {}),
          ...(o.objeto ? { objeto: await o.objeto(ctx.escolhas), chaveDaBase: `${o.nome}:${JSON.stringify(d)}` } : {}),
        }),
        `${quem} pede: ${fala.replace(/\*\*/g, "")} ・ ${notas.map((s) => `${s.titulo}: ${s.itens.map((i) => `${i.nome} (${i.nota})`).join(", ")}`).join(" ・ ")}`,
        [texto(`💬 **${quem}:** "${fala}"\n-# A nota de cada opção (no menu) diz para que ela serve.`)],
        [
          ...o.campos.map((c) => menu(`mg:m:${c.chave}`, c.espera, c.opcoes.map((x) => {
            const riscada = riscar?.campo === c.chave && riscar.nome === x.nome;
            return { valor: x.nome, rotulo: riscada ? riscado(x.nome) : x.nome, descricao: riscada ? "✖ Essa não é" : x.nota, padrao: ctx.escolhas[c.chave] === x.nome };
          }))),
          linha(botao({ id: "mg:ok", rotulo: o.servir[0], emoji: o.servir[1], estilo: ButtonStyle.Success, desativado: !pronto })),
        ],
        `${o.nome}:${JSON.stringify(d)}${o.objeto ? `:${JSON.stringify(ctx.escolhas)}` : ""}`,
      );
    },
    julgar(d, r) {
      const errado = o.campos.find((c) => umaDe(r, c.chave) !== d.alvo[c.chave]);
      return errado ? { fim: true, certo: false, motivo: `${rotulo(errado.espera)}: ${o.errado ?? `não era isso que ${primeiroNome(d.cliente)} pediu`}` } : { fim: true, certo: true };
    },
  };
}

// ---------------- ☕ Cafeteria ----------------

const cafeteria = pedidoDoJeitoDele({
  nome: "O café do cliente", instrucao: "Monte o café do jeito que o cliente pediu. Ele nem sempre diz o nome: leia as notas do cardápio.",
  abre: "Oi, bom dia!", servir: ["Servir", "☕"], cena: { emoji: "☕", quadro: "Cardápio da casa", cor: "#D9905F", cenario: "cafeteria" }, objeto: desenharCafe,
  campos: [
    { chave: "base", espera: "☕ Bebida", diz: (n) => `um **${n.toLowerCase()}**`, opcoes: [
      { nome: "Latte", nota: "Café e leite vaporizado: o mais suave", frases: ["Quero o mais suave, só café e leite vaporizado."] },
      { nome: "Cappuccino", nota: "Espuma alta", frases: ["Gosto de bastante espuma, bem alta!"] },
      { nome: "Mocha", nota: "Café com chocolate", frases: ["Quero café com chocolate junto."] },
      { nome: "Matcha latte", nota: "Chá verde com leite: sem café", frases: ["Hoje nada de café: quero o verdinho com leite."] },
    ] },
    { chave: "leite", espera: "🥛 Leite", diz: (n) => `leite **${n.toLowerCase()}**`, opcoes: [
      { nome: "Integral", nota: "O mais cremoso", frases: ["O leite mais cremoso que tiver."] },
      { nome: "Desnatado", nota: "Menos gordura", frases: ["Tô de olho na gordura do leite."] },
      { nome: "Aveia", nota: "Sem lactose", frases: ["Sou intolerante a lactose.", "Leite de vaca me faz mal."] },
    ] },
    { chave: "calda", espera: "🍯 Calda", diz: (n) => (n === "Sem calda" ? "**sem calda**" : `calda de **${n.toLowerCase()}**`), opcoes: [
      { nome: "Caramelo" }, { nome: "Baunilha" },
      { nome: "Avelã", nota: "Sabor de castanha", frases: ["Uma calda com gostinho de castanha."] },
      { nome: "Sem calda", nota: "Zero açúcar", frases: ["Estou de dieta: nada de açúcar."] },
    ] },
    { chave: "tamanho", espera: "🥤 Tamanho", diz: (n) => `tamanho **${n.toLowerCase()}**`, opcoes: [
      { nome: "Pequeno", nota: "Um golinho", frases: ["Só um golinho, tô com pressa."] },
      { nome: "Médio" },
      { nome: "Grande", nota: "O maior da casa", frases: ["Vou estudar a noite toda: o maior que tiver!"] },
    ] },
  ],
});

// ---------------- 🧋 Bubble tea ----------------

const bubbleTea = pedidoDoJeitoDele({
  nome: "O bubble tea do pedido", instrucao: "Prepare o bubble tea do jeito que a pessoa pediu. Leia as notas do cardápio.",
  abre: "Oi! Um bubble tea, por favor.", servir: ["Selar o copo", "🧋"], cena: { emoji: "🧋", quadro: "Cardápio do bubble tea", cor: "#B98AD6", cenario: "bubble_tea" }, objeto: desenharBubbleTea,
  campos: [
    { chave: "cha", espera: "🍵 Chá", diz: (n) => (n === "Só leite" ? "**só leite, sem chá**" : `chá **${n.toLowerCase()}**`), opcoes: [
      { nome: "Preto", nota: "O mais encorpado", frases: ["Quero o chá mais encorpado."] },
      { nome: "Verde" }, { nome: "Oolong" },
      { nome: "Jasmim", nota: "Perfume de flor", frases: ["Algo com perfume de flor."] },
      { nome: "Só leite", nota: "Sem chá: zero cafeína", frases: ["Não posso tomar cafeína."] },
    ] },
    { chave: "sabor", espera: "🍑 Sabor", diz: (n) => `sabor **${n.toLowerCase()}**`, opcoes: [
      { nome: "Taro", nota: "Fica roxinho", frases: ["Quero o que fica roxinho!"] },
      { nome: "Morango" },
      { nome: "Manga", nota: "Tropical", frases: ["Me lembra praia: um sabor tropical!"] },
      { nome: "Maracujá", nota: "Azedinho", frases: ["Gosto de azedinho."] },
      { nome: "Caramelo" },
    ] },
    { chave: "perolas", espera: "⚫ Pérolas", diz: (n) => (n === "Sem pérolas" ? "**sem pérolas**" : `pérolas: **${n.toLowerCase()}**`), opcoes: [
      { nome: "Tapioca", nota: "As bolinhas pretas clássicas", frases: ["Do jeito clássico, com as bolinhas pretas."] },
      { nome: "Popping de morango", nota: "Estouram na boca", frases: ["Com as bolinhas que estouram na boca!"] },
      { nome: "Gelatina de coco", nota: "Cubinhos de coco", frases: ["Algo com coco no fundo."] },
      { nome: "Sem pérolas", nota: "Nada para mastigar", frases: ["Tô de aparelho nos dentes: nada para mastigar."] },
    ] },
  ],
});

// ---------------- 🍰 Confeitaria ----------------

const confeitaria = pedidoDoJeitoDele({
  nome: "A encomenda", instrucao: "Anote a encomenda do bolo. O tamanho sai do número de pessoas: veja quantas cada um serve.",
  abre: "Oi! Queria encomendar um bolo.", servir: ["Anotar a encomenda", "📝"], cena: { emoji: "🍰", quadro: "Encomendas", cor: "#E58FA8", cenario: "confeitaria" }, objeto: desenharBolo,
  campos: [
    { chave: "massa", espera: "🍰 Massa", diz: (n) => `massa de **${n.toLowerCase()}**`, opcoes: [
      { nome: "Pão de ló" }, { nome: "Chocolate" }, { nome: "Baunilha" },
      { nome: "Red velvet", nota: "Massa vermelha", frases: ["A massa tem que ser vermelhinha por dentro!"] },
      { nome: "Massa de arroz", nota: "Sem glúten", frases: ["A aniversariante é celíaca: não pode glúten."] },
    ] },
    { chave: "cobertura", espera: "🍓 Cobertura", diz: (n) => `cobertura de **${n.toLowerCase()}**`, opcoes: [
      { nome: "Chantilly", nota: "A mais leve", frases: ["Uma cobertura leve, que não pese."] },
      { nome: "Ganache" }, { nome: "Morango" },
      { nome: "Glacê", nota: "Lisa: dá para escrever em cima", frases: ["Quero escrever o nome dela em cima do bolo."] },
      { nome: "Frutas vermelhas" },
    ] },
    { chave: "tamanho", espera: "📏 Tamanho", diz: (n) => `tamanho **${n.toLowerCase()}**`, opcoes: [
      { nome: "Pequeno", nota: "Serve até 8 pessoas", frases: ["Vão ser 6 pessoas.", "Somos 5 em casa."] },
      { nome: "Médio", nota: "Serve até 15 pessoas", frases: ["A festa vai ter 12 convidados.", "Somos 10 da turma."] },
      { nome: "Grande", nota: "Serve até 25 pessoas", frases: ["Convidei 22 pessoas!", "Vem a família toda: umas 20 pessoas."] },
    ] },
  ],
});

// ---------------- 💐 Floricultura: a linguagem das flores ----------------

const floricultura = pedidoDoJeitoDele({
  nome: "Linguagem das flores", instrucao: "Cada flor quer dizer uma coisa (veja a nota): monte o buquê certo para o momento do cliente.",
  abre: "Boa tarde! Queria um buquê.", servir: ["Entregar o buquê", "💐"], cena: { emoji: "💐", quadro: "A linguagem das flores", cor: "#7DB86C", cenario: "floricultura" }, objeto: desenharBuque,
  campos: [
    { chave: "flor", espera: "💐 Flor", principal: true, diz: (n) => `**${n.toLowerCase()}**`, opcoes: [
      { nome: "Rosas vermelhas", nota: "Amor", frases: ["Vou me declarar hoje à noite!", "É o nosso aniversário de namoro."] },
      { nome: "Jacintos roxos", nota: "Pedir desculpas", frases: ["Briguei com a minha melhor amiga e quero fazer as pazes.", "Esqueci o aniversário dela... preciso me desculpar."] },
      { nome: "Crisântemos brancos", nota: "Luto", frases: ["É para o velório do avô de um amigo."] },
      { nome: "Campânulas", nota: "Gratidão", frases: ["Quero agradecer a professora que me ajudou o ano todo."] },
      { nome: "Girassóis", nota: "Admiração", frases: ["Minha irmã ganhou o campeonato: quero mostrar que admiro ela!"] },
      { nome: "Cravos", nota: "Mães", frases: ["É para a minha mãe, no Dia das Mães."] },
      { nome: "Margaridas", nota: "Melhoras", frases: ["Vou visitar uma amiga no hospital."] },
    ] },
    { chave: "embrulho", espera: "🎀 Embrulho", diz: (n) => `embrulhadas em **${n.toLowerCase()}**`, opcoes: [
      { nome: "Papel kraft" }, { nome: "Celofane" }, { nome: "Caixa" }, { nome: "Laço de cetim" },
      { nome: "Papel branco sem laço", nota: "Sóbrio, sem enfeite", frases: ["Precisa ser bem sóbrio, sem enfeite nenhum."] },
    ] },
  ],
});

// ---------------- 👗 Boutique Harajuku ----------------

const boutique = pedidoDoJeitoDele({
  nome: "O visual da ocasião", instrucao: "Ajude a cliente a escolher o acessório e a cor certos para a ocasião dela (veja as notas).",
  abre: "Oi! Preciso de ajuda com um acessório.", servir: ["Embrulhar o visual", "🛍️"], cena: { emoji: "👗", quadro: "Guia de estilo", cor: "#D97DB8", cenario: "boutique" },
  campos: [
    { chave: "peca", espera: "👗 Peça", principal: true, diz: umDe, opcoes: [
      { nome: "Gravata", art: "uma", nota: "Vai com terno", frases: ["Vou de terno e falta algo no colarinho."] },
      { nome: "Chapéu", nota: "Protege do sol", frases: ["Vai ser ao ar livre, com sol forte na cabeça."] },
      { nome: "Lenço", nota: "Leve, para o pescoço", frases: ["Vai ventar e quero algo leve no pescoço."] },
      { nome: "Broche", nota: "Prende na lapela", frases: ["Quero algo brilhante para prender no casaco."] },
      { nome: "Óculos", art: "uns", nota: "Para o rosto: ar intelectual", frases: ["Quero algo para o rosto, com cara de intelectual."] },
    ] },
    { chave: "cor", espera: "🎨 Cor", diz: (n) => `na cor **${n.toLowerCase()}**`, opcoes: [
      { nome: "Preto", nota: "Black tie", frases: ["O convite diz \"black tie\"."] },
      { nome: "Branco", nota: "Festa de dia, na praia", frases: ["É uma festa na praia, de dia."] },
      { nome: "Rosa" },
      { nome: "Bordô", nota: "Combina com vinho", frases: ["Quero combinar com o meu vestido cor de vinho."] },
      { nome: "Azul-marinho", nota: "Tema náutico", frases: ["O tema da festa é marinheiro."] },
    ] },
  ],
});

// ---------------- ♦️ Galeria Midōsuji ----------------

const galeria = pedidoDoJeitoDele({
  nome: "Cliente VIP", instrucao: "Atenda a cliente VIP: a peça, o metal e a embalagem certos para o que ela contou (veja as notas).",
  abre: "Boa noite. Vim buscar um presente especial.", servir: ["Entregar a peça", "♦️"], cena: { emoji: "♦️", quadro: "Coleção Midōsuji", cor: "#9F86D9", cenario: "joalheria" },
  campos: [
    { chave: "joia", espera: "♦️ Peça", principal: true, diz: umDe, opcoes: [
      { nome: "Colar", nota: "Para vestido decotado", frases: ["É para usar com um vestido decotado."] },
      { nome: "Anel", nota: "Pedido de casamento", frases: ["Vou pedir minha namorada em casamento!"] },
      { nome: "Pulseira", art: "uma" },
      { nome: "Relógio", nota: "Para quem vive atrasado", frases: ["Ele vive atrasado: quero que nunca mais perca a hora."] },
      { nome: "Brinco", nota: "Orelha furada", frases: ["Ela acabou de furar as orelhas!"] },
    ] },
    { chave: "metal", espera: "✨ Metal", diz: (n) => `em **${n.toLowerCase()}**`, opcoes: [
      { nome: "Ouro" },
      { nome: "Ouro rosé", nota: "Tom rosado", frases: ["Ela ama tudo rosadinho."] },
      { nome: "Prata", nota: "O mais em conta da loja", frases: ["Quero o metal mais em conta da loja."] },
      { nome: "Platina", nota: "O mais raro e caro", frases: ["Dinheiro não é problema: o metal mais raro da loja."] },
      { nome: "Titânio", nota: "Hipoalergênico", frases: ["Ela tem alergia a bijuteria e a qualquer metal comum."] },
    ] },
    { chave: "caixa", espera: "🎁 Embalagem", diz: noDe, opcoes: [
      { nome: "Estojo de veludo" },
      { nome: "Caixa laqueada", art: "uma", nota: "Artesanato japonês", frases: ["Ela coleciona artesanato japonês."] },
      { nome: "Sacola da grife", art: "uma", nota: "A marca à vista", frases: ["Quero que todo mundo veja de que loja é."] },
      { nome: "Furoshiki de seda", nota: "Pano amarrado, tradicional", frases: ["Embrulhe num pano, do jeito tradicional."] },
    ] },
  ],
});

// ---------------- 🍵 Casa de chá: o chá no ponto ----------------

export const TEMPOS_DO_CHA = ["30 s", "1 min", "1 min e meio", "2 min", "2 min e meio"] as const;
export const TEMPERATURAS_DO_CHA = [60, 70, 80, 85, 90, 95] as const;
export const CHAS: readonly { nome: string; como: string; temp: number; tempo: number; pedidos: readonly string[] }[] = [
  { nome: "Gyokuro", como: "o mais doce, da sombra", temp: 60, tempo: 3, pedidos: ["Quero o chá mais adocicado da casa, o que cresce longe do sol."] },
  { nome: "Kabusecha", como: "meia-sombra", temp: 70, tempo: 2, pedidos: ["Quero um no meio-termo entre o sencha e o gyokuro."] },
  { nome: "Sencha", como: "o verde do dia a dia", temp: 80, tempo: 1, pedidos: ["O chá verde de todo dia, por favor.", "Quero o chá verde mais comum do Japão."] },
  { nome: "Genmaicha", como: "com arroz tostado", temp: 85, tempo: 1, pedidos: ["Aquele com arroz tostado, que tem cheiro de pipoca!"] },
  { nome: "Bancha", como: "folha grande, tardia", temp: 90, tempo: 0, pedidos: ["Quero o de folha grande, colhida no fim da estação."] },
  { nome: "Hojicha", como: "torrado, sem cafeína", temp: 95, tempo: 0, pedidos: ["Quero o marronzinho torrado, que quase não tem cafeína."] },
];
interface Cha { cha: number; pedido: string; forte: boolean; pessoas: number; cliente: string }
/** O tempo certo do pedido (índice em TEMPOS_DO_CHA): o do chá, +30 s se pediu mais forte. */
export const tempoDoPedido = (d: Cha) => CHAS[d.cha]!.tempo + (d.forte ? 1 : 0);
const casaDeCha: Jogo<Cha> = {
  nome: "O chá no ponto",
  segundosExtra: 20,
  instrucao: "O cliente descreve o chá: ache na tabela e prepare na **temperatura** e no **tempo** certos. Mais forte: +30 s; **1 colher por pessoa**.",
  sortear(sorte, antes, dificuldade = 0) {
    let cha = Math.floor(sorte() * CHAS.length);
    if (antes && cha === antes.cha) cha = (cha + 1) % CHAS.length;
    // O cliente sempre DESCREVE o chá (dizer o nome era só olhar a tabela); do cargo do meio em diante, metade das vezes
    // quer mais forte; no topo, é para 2 ou 3 pessoas (as colheres de folha, um menu a mais).
    return {
      cha, pedido: escolher(CHAS[cha]!.pedidos, sorte), forte: dificuldade >= 1 && sorte() < 0.5,
      pessoas: dificuldade >= 2 ? entre(2, 3, sorte) : 1, cliente: outroNome(sorte, antes?.cliente),
    };
  },
  corpo(d, ctx) {
    const c = CHAS[d.cha]!;
    const pede = `${d.pedido}${d.forte ? " Ah, e eu gosto bem forte." : ""}${d.pessoas > 1 ? ` É para **${d.pessoas} pessoas**.` : ""}`;
    const tabela = CHAS.map((x) => `🍵 **${x.nome}** ・ ${x.como} ・ **${x.temp} °C** ・ **${TEMPOS_DO_CHA[x.tempo]}**`).join("\n");
    const quem = primeiroNome(d.cliente);
    return comCena(
      () => desenharBalcao({
        lugar: { emoji: "🍵", quadro: "Tabela da casa", cor: "#7FA865", cenario: "casa_de_cha" }, cliente: quem, pessoa: retratoDoNome(d.cliente), fala: pede, quadro: 600,
        notas: [{ titulo: "Chás (forte: +30 s · 1 colher por pessoa)", emoji: "🌡️", itens: CHAS.map((x) => ({ nome: x.nome, nota: `${x.temp} °C · ${TEMPOS_DO_CHA[x.tempo]} · ${x.como}` })) }],
      }),
      `${quem} pede: ${pede.replace(/\*\*/g, "")} ・ ${CHAS.map((x) => `${x.nome}: ${x.temp} °C, ${TEMPOS_DO_CHA[x.tempo]}, ${x.como}`).join("; ")}`,
      [texto(`💬 **${quem}:** "${pede}"`), texto(`📜 **Tabela da casa**\n${tabela}`)],
      [
      menu("mg:m:temp", "🌡️ Temperatura da água", TEMPERATURAS_DO_CHA.map((t) => ({ valor: String(t), rotulo: `${t} °C`, padrao: ctx.escolhas.temp === String(t) }))),
      menu("mg:m:tempo", "⏳ Tempo de infusão", TEMPOS_DO_CHA.map((t, n) => ({ valor: String(n), rotulo: t, padrao: ctx.escolhas.tempo === String(n) }))),
      ...(d.pessoas > 1 ? [menu("mg:m:colheres", "🥄 Colheres de folha", [1, 2, 3, 4].map((n) => ({ valor: String(n), rotulo: `${n} colher${n > 1 ? "es" : ""}`, padrao: ctx.escolhas.colheres === String(n) })))] : []),
      linha(botao({ id: "mg:ok", rotulo: "Servir o chá", emoji: "🍵", estilo: ButtonStyle.Success, desativado: !(ctx.escolhas.temp && ctx.escolhas.tempo && (d.pessoas === 1 || ctx.escolhas.colheres)) })),
      ],
      `cha:${JSON.stringify(d)}`,
    );
  },
  julgar(d, r) {
    const c = CHAS[d.cha]!;
    if (Number(umaDe(r, "temp")) !== c.temp) return { fim: true, certo: false, motivo: `O ${c.nome} pede água a ${c.temp} °C` };
    if (Number(umaDe(r, "tempo")) !== tempoDoPedido(d)) return { fim: true, certo: false, motivo: `O ${c.nome}${d.forte ? " mais forte" : ""} pede ${TEMPOS_DO_CHA[tempoDoPedido(d)]}` };
    if (d.pessoas > 1 && Number(umaDe(r, "colheres")) !== d.pessoas) return { fim: true, certo: false, motivo: `Para ${d.pessoas} pessoas são ${d.pessoas} colheres` };
    return { fim: true, certo: true };
  },
};

// ---------------- 🛫 Hangar Haneda: a inspeção antes do voo ----------------

export const PESO_MAXIMO = 520;
export const PESO_POR_PASSAGEIRO = 80;
interface Leitura { valor: string; limite: string }
interface ItemDeVoo { chave: string; emoji: string; nome: string; leitura: (sorte: Sorte, ruim: boolean) => Leitura; soNoTopo?: boolean }
export const ITENS_DE_VOO: readonly ItemDeVoo[] = [
  { chave: "combustivel", emoji: "⛽", nome: "Combustível", leitura: (s, ruim) => ({ valor: `${ruim ? entre(20, 38, s) : entre(45, 95, s)}%`, limite: "mínimo 40%" }) },
  { chave: "oleo", emoji: "🛢️", nome: "Óleo do motor", leitura: (s, ruim) => ({ valor: `${ruim ? escolher([4, 5, 9], s) : entre(6, 8, s)} L`, limite: "entre 6 e 8 L" }) },
  { chave: "pneus", emoji: "🛞", nome: "Pressão dos pneus", leitura: (s, ruim) => ({ valor: `${ruim ? escolher([24, 26, 28, 38, 40], s) : entre(30, 35, s)} psi`, limite: "entre 30 e 35 psi" }) },
  { chave: "bateria", emoji: "🔋", nome: "Bateria", leitura: (s, ruim) => ({ valor: `${ruim ? entre(21, 23, s) : entre(24, 28, s)} V`, limite: "mínimo 24 V" }) },
  { chave: "vento", emoji: "🌬️", nome: "Vento cruzado", leitura: (s, ruim) => ({ valor: `${ruim ? entre(17, 25, s) : entre(3, 14, s)} nós`, limite: "máximo 15 nós" }) },
  { chave: "visibilidade", emoji: "🌫️", nome: "Visibilidade", leitura: (s, ruim) => ({ valor: `${ruim ? entre(2, 4, s) : entre(6, 10, s)} km`, limite: "mínimo 5 km" }) },
  {
    chave: "peso", emoji: "🧳", nome: "Peso a bordo", soNoTopo: true,
    leitura(s, ruim) {
      const p = entre(3, 6, s);
      const b = ruim ? PESO_MAXIMO - p * PESO_POR_PASSAGEIRO + entre(10, 60, s) : entre(20, PESO_MAXIMO - p * PESO_POR_PASSAGEIRO, s);
      // Curto, para caber na linha da prancheta: "3 × 80 + 100 kg" (passageiros × peso de cada + bagagem).
      return { valor: `${p} × ${PESO_POR_PASSAGEIRO} + ${b} kg`, limite: `máximo ${PESO_MAXIMO} kg` };
    },
  },
];
/** Itens conferidos por dificuldade: 4, 5, 6 (no topo, um deles é sempre o peso). */
export const itensDaInspecao = (dificuldade = 0) => 4 + dificuldade;
interface Inspecao { itens: ({ chave: string } & Leitura)[]; problema: string | null; aeronave: string }
const itemDeVoo = (chave: string) => ITENS_DE_VOO.find((x) => x.chave === chave)!;
const hangar: Jogo<Inspecao> = {
  nome: "Inspeção antes do voo",
  segundosExtra: 20,
  instrucao: "Confira cada leitura com o limite ao lado. Achou uma fora do limite? Aponte. Tudo certo? Libere o voo.",
  sortear(sorte, _antes, dificuldade = 0) {
    const peso = ITENS_DE_VOO.find((i) => i.soNoTopo)!;
    const comuns = embaralhar(ITENS_DE_VOO.filter((i) => !i.soNoTopo), sorte);
    const n = itensDaInspecao(dificuldade);
    const escolhidos = dificuldade >= 2 ? embaralhar([peso, ...comuns.slice(0, n - 1)], sorte) : comuns.slice(0, n);
    const problema = sorte() < 0.3 ? null : escolher(escolhidos, sorte).chave;
    return {
      itens: escolhidos.map((i) => ({ chave: i.chave, ...i.leitura(sorte, i.chave === problema) })),
      problema, aeronave: `Helicóptero JA-${entre(100, 999, sorte)}H`, // o cenário do hangar é um helicóptero
    };
  },
  corpo(d) {
    const linhas = d.itens.map((i) => `${itemDeVoo(i.chave).emoji} **${itemDeVoo(i.chave).nome}:** **${i.valor}** (${i.limite})`);
    return comCena(
      () => desenharPrancheta({
        aeronave: d.aeronave, emoji: d.aeronave.startsWith("Helicóptero") ? "🚁" : "🛩️",
        itens: d.itens.map((i) => ({ emoji: itemDeVoo(i.chave).emoji, nome: itemDeVoo(i.chave).nome, valor: i.valor, limite: i.limite })),
      }),
      `Inspeção do ${d.aeronave}: ${d.itens.map((i) => `${itemDeVoo(i.chave).nome} ${i.valor} (${i.limite})`).join("; ")}`,
      [texto(`🛫 **${d.aeronave}** ・ inspeção antes de decolar\n${linhas.join("\n")}`)],
      // Sem emoji nas opções: a arte própria de alguns (🛞, 🔋) quer dizer outra coisa no Discord.
      [menu("mg:s", "🔍 O que você encontrou?", [
        ...d.itens.map((i) => ({ valor: i.chave, rotulo: `Problema: ${itemDeVoo(i.chave).nome}` })),
        { valor: "ok", rotulo: "Tudo certo: liberar o voo", emoji: "✅" },
      ])],
    );
  },
  julgar(d, r) {
    const certo = umaDe(r, "s") === (d.problema ?? "ok");
    const nome = ITENS_DE_VOO.find((x) => x.chave === d.problema)?.nome;
    return { fim: true, certo, motivo: certo ? undefined : nome ? `O problema era: ${nome.toLowerCase()}` : "Estava tudo certo para voar" };
  },
};

// ---------------- 🧺 Lavanderia Bolhas: a etiqueta ----------------

export const LAVAGENS = ["À mão (água fria)", "Máquina 30°", "Máquina 60°", "Lavagem a seco"] as const;
export const SECAGENS = ["Varal", "Secadora", "Na horizontal", "No cabide"] as const;
export const FERROS = ["Sem ferro", "Ferro baixo", "Ferro médio", "Ferro alto"] as const;
export const TECIDOS: readonly { nome: string; emoji: string; lavagem: number; secagem: number; ferro: number; pecas: readonly string[]; pista: string }[] = [
  { nome: "Algodão", emoji: "🌱", lavagem: 2, secagem: 1, ferro: 3, pecas: ["Camiseta branca", "Lençol"], pista: "É fibra de planta, daquela camiseta comum que aguenta tudo." },
  { nome: "Jeans", emoji: "👖", lavagem: 1, secagem: 0, ferro: 2, pecas: ["Calça", "Jaqueta"], pista: "É aquele tecido grosso e azul, de calça de trabalho." },
  { nome: "Lã", emoji: "🐑", lavagem: 0, secagem: 2, ferro: 1, pecas: ["Suéter de tricô", "Cachecol"], pista: "Foi tricotado com o pelo da ovelha." },
  { nome: "Seda", emoji: "🐛", lavagem: 0, secagem: 0, ferro: 1, pecas: ["Blusa", "Lenço"], pista: "Vem do casulo de uma lagarta: brilha e escorrega." },
  { nome: "Linho", emoji: "🌾", lavagem: 1, secagem: 0, ferro: 3, pecas: ["Camisa social", "Toalha de mesa"], pista: "Tecido de planta que amassa à toa e é fresquinho no verão." },
  { nome: "Poliéster", emoji: "🧪", lavagem: 1, secagem: 1, ferro: 1, pecas: ["Uniforme esportivo", "Corta-vento"], pista: "É sintético, quase um plástico, e seca rapidinho." },
  { nome: "Alfaiataria", emoji: "🎩", lavagem: 3, secagem: 3, ferro: 2, pecas: ["Terno", "Blazer"], pista: "É a roupa do casamento: não pode ir na água de jeito nenhum." },
  { nome: "Atoalhado", emoji: "🛁", lavagem: 2, secagem: 1, ferro: 0, pecas: ["Toalha de banho", "Roupão"], pista: "É felpudo, de se enxugar depois do banho." },
];
interface Etiqueta { tecido: number; peca: string; cortada: boolean; cliente: string }
/** Peças que podem ser de vários tecidos (para quando a etiqueta foi cortada). */
export const PECAS_AMBIGUAS = ["Blusa", "Camisa", "Casaco", "Lenço", "Calça", "Vestido", "Saia"] as const;
const lavanderia: Jogo<Etiqueta> = {
  nome: "A etiqueta",
  segundosExtra: 25,
  instrucao: "Leia a etiqueta (o tecido) e cuide da peça como diz a tabela da casa: **lavagem**, **secagem** e **ferro**.",
  sortear(sorte, antes, dificuldade = 0) {
    let tecido = Math.floor(sorte() * TECIDOS.length);
    if (antes && tecido === antes.tecido) tecido = (tecido + 1) % TECIDOS.length;
    // Etiqueta cortada: a peça é das que podem ser de vários tecidos ("roupão" entregava o atoalhado).
    const cortada = dificuldade >= 1;
    return { tecido, peca: escolher(cortada ? PECAS_AMBIGUAS : TECIDOS[tecido]!.pecas, sorte), cortada, cliente: outroNome(sorte, antes?.cliente) };
  },
  corpo(d, ctx) {
    const t = TECIDOS[d.tecido]!;
    const quem = primeiroNome(d.cliente);
    const etiqueta = d.cortada
      ? `🏷️ A etiqueta foi cortada. 💬 **${quem}:** "${t.pista}"`
      : `🏷️ **Etiqueta:** 100% ${t.nome.toLowerCase()}`;
    const cuidado = (x: (typeof TECIDOS)[number]) => `${LAVAGENS[x.lavagem]!.toLowerCase()} · ${SECAGENS[x.secagem]!.toLowerCase()} · ${FERROS[x.ferro]!.toLowerCase()}`;
    const tabela = TECIDOS.map((x) => `${x.emoji} **${x.nome}** ・ ${cuidado(x)}`).join("\n");
    const fala = `Pode lavar o(a) **${d.peca.toLowerCase()}**? ${d.cortada ? `A etiqueta foi cortada... ${t.pista}` : `A etiqueta diz: **100% ${t.nome.toLowerCase()}**.`}`;
    return comCena(
      () => desenharBalcao({
        lugar: { emoji: "🧺", quadro: "Cuidados da casa", cor: "#6FAFD6", cenario: "lavanderia" }, cliente: quem, pessoa: retratoDoNome(d.cliente), fala, quadro: 600,
        notas: [{ titulo: "Tecido: lavagem · secagem · ferro", emoji: "🫧", itens: TECIDOS.map((x) => ({ nome: x.nome, nota: cuidado(x) })) }],
      }),
      `${quem}: ${fala.replace(/\*\*/g, "")} ・ ${TECIDOS.map((x) => `${x.nome}: ${cuidado(x)}`).join("; ")}`,
      [texto(`🧺 **${d.peca}** de ${quem}\n${etiqueta}`), texto(`📜 **Cuidados da casa**\n${tabela}`)],
      [
      menu("mg:m:lavagem", "🫧 Lavagem", LAVAGENS.map((x, n) => ({ valor: String(n), rotulo: x, padrao: ctx.escolhas.lavagem === String(n) }))),
      menu("mg:m:secagem", "🌬️ Secagem", SECAGENS.map((x, n) => ({ valor: String(n), rotulo: x, padrao: ctx.escolhas.secagem === String(n) }))),
      menu("mg:m:ferro", "♨️ Ferro", FERROS.map((x, n) => ({ valor: String(n), rotulo: x, padrao: ctx.escolhas.ferro === String(n) }))),
      linha(botao({ id: "mg:ok", rotulo: "Lavar e embalar", emoji: "🎀", estilo: ButtonStyle.Success, desativado: !(ctx.escolhas.lavagem && ctx.escolhas.secagem && ctx.escolhas.ferro) })),
      ],
      `lav:${JSON.stringify(d)}`,
    );
  },
  julgar(d, r) {
    const t = TECIDOS[d.tecido]!;
    const partes: [string, number, readonly string[]][] = [["lavagem", t.lavagem, LAVAGENS], ["secagem", t.secagem, SECAGENS], ["ferro", t.ferro, FERROS]];
    const errada = partes.find(([k, v]) => Number(umaDe(r, k)) !== v);
    return errada ? { fim: true, certo: false, motivo: `${t.nome} pede ${errada[2][errada[1]]!.toLowerCase()}` } : { fim: true, certo: true };
  },
};

// ---------------- Lotes 2 e 3 (27/11/2026): os que eram "decore e reponha" e "copie o ticket" ----------------
// Pet shop, brinquedos, games, ramen, lanchonete, izakaya e restaurante viram o pedido do jeito do cliente (no balcão
// ilustrado de cada um); o konbini vira a VALIDADE (marcar os vencidos da prateleira). Cores pastéis variadas (pedido do dono).

const petShop = pedidoDoJeitoDele({
  nome: "O pet do cliente", instrucao: "O cliente fala do pet dele: escolha a ração, o petisco e o brinquedo certos (veja as notas).",
  abre: "Oi! Vim comprar umas coisas para o meu pet.", servir: ["Fechar a compra", "🛍️"], cena: { emoji: "🐾", quadro: "Guia do pet shop", cor: "#7FA878", cenario: "pet_shop" },
  campos: [
    { chave: "racao", espera: "🦴 Ração", principal: true, diz: (n) => `**${n.toLowerCase()}**`, opcoes: [
      { nome: "Ração filhote", nota: "Até 1 ano de idade", frases: ["Peguei um filhotinho semana passada!", "Meu bichinho tem só 4 meses."] },
      { nome: "Ração adulto" },
      { nome: "Ração sênior", nota: "Para pets idosos (7+ anos)", frases: ["Meu pet já está velhinho: tem 12 anos."] },
      { nome: "Ração light", nota: "Para pets acima do peso", frases: ["O veterinário disse que meu pet está gordinho."] },
      { nome: "Ração sem grãos", nota: "Para pets alérgicos", frases: ["Meu pet tem alergia: o veterinário mandou cortar os grãos."] },
    ] },
    { chave: "petisco", espera: "🍖 Petisco", diz: (n) => `**${n.toLowerCase()}** de petisco`, opcoes: [
      { nome: "Bifinho" }, { nome: "Ossinho" },
      { nome: "Petisco dental", nota: "Limpa os dentes", frases: ["Meu pet está com um bafinho terrível."] },
      { nome: "Sachê de atum", nota: "Para quem é enjoado para comer", frases: ["Meu pet é bem enjoado para comer."] },
    ] },
    { chave: "brinquedo", espera: "🎾 Brinquedo", diz: umDe, opcoes: [
      { nome: "Bolinha", art: "uma", nota: "Para buscar", frases: ["Meu pet adora correr atrás das coisas no parque."] },
      { nome: "Arranhador", nota: "Para afiar as unhas", frases: ["Meu pet está destruindo o sofá com as unhas!"] },
      { nome: "Mordedor", nota: "Para dentinhos nascendo", frases: ["Meu pet morde tudo: os dentinhos estão nascendo."] },
      { nome: "Varinha de pena", art: "uma", nota: "Para pular e caçar", frases: ["Quero algo para o meu pet pular e caçar."] },
    ] },
  ],
});

const brinquedos = pedidoDoJeitoDele({
  nome: "O presente certo", instrucao: "O cliente conta para quem é o presente: escolha o brinquedo e o embrulho (veja as notas).",
  abre: "Oi! Estou procurando um presente.", servir: ["Embrulhar", "🎁"], cena: { emoji: "🧸", quadro: "Achados da loja", cor: "#C9A548", cenario: "brinquedos" },
  campos: [
    { chave: "brinquedo", espera: "🧸 Brinquedo", principal: true, diz: umDe, opcoes: [
      { nome: "Quebra-cabeça de 1000 peças", nota: "Para quem tem paciência", frases: ["Meu pai ama passar horas montando coisas."] },
      { nome: "Kit de ciência", nota: "Experiências para curiosos", frases: ["Minha sobrinha vive perguntando como as coisas funcionam."] },
      { nome: "Pelúcia gigante", art: "uma", nota: "Para abraçar", frases: ["Ela dorme abraçada em tudo que é fofo."] },
      { nome: "Carrinho de controle", nota: "Corrida no quintal", frases: ["Ele é doido por velocidade."] },
      { nome: "Jogo de tabuleiro", nota: "Para a família toda", frases: ["É para jogar todo mundo junto no Ano-Novo."] },
      { nome: "Kit de pintura", nota: "Para artistas", frases: ["Ela desenha em todo papel que vê."] },
    ] },
    { chave: "embrulho", espera: "🎀 Embrulho", diz: noDe, opcoes: [
      { nome: "Papel de presente" },
      { nome: "Caixa com laço", art: "uma", nota: "O mais caprichado", frases: ["É o presente mais importante do ano: capricha!"] },
      { nome: "Sacola simples", art: "uma", nota: "Para entregar já", frases: ["Vou dar agora mesmo, não precisa embrulhar."] },
    ] },
  ],
});

const games = pedidoDoJeitoDele({
  nome: "O jogo da vez", instrucao: "O cliente conta como quer jogar: indique o jogo e o acessório certos (veja as notas).",
  abre: "E aí! Vim ver uns jogos.", servir: ["Passar no caixa", "🎮"], cena: { emoji: "🎮", quadro: "Vitrine da semana", cor: "#9A84CF", cenario: "games" },
  campos: [
    { chave: "jogo", espera: "🕹️ Jogo", principal: true, diz: (n) => `um **${n.toLowerCase()}**`, opcoes: [
      { nome: "Jogo de festa", nota: "Até 4 no mesmo sofá", frases: ["Vou receber três amigos em casa no sábado."] },
      { nome: "RPG longo", nota: "Mais de 80 horas de história", frases: ["Quero algo para me perder nas férias inteiras."] },
      { nome: "Jogo de luta", nota: "Um contra um", frases: ["Quero ganhar do meu irmão de uma vez por todas."] },
      { nome: "Jogo de ritmo", nota: "Para quem ama música", frases: ["Passo o dia ouvindo música: quero algo com isso."] },
      { nome: "Jogo de terror", nota: "Para levar sustos", frases: ["Quero um que me faça gritar de medo."] },
    ] },
    { chave: "acessorio", espera: "🎧 Acessório", diz: umDe, opcoes: [
      { nome: "Controle extra", nota: "Mais gente jogando junto", frases: ["Só tenho um controle e vou jogar com mais gente."] },
      { nome: "Fone com microfone", nota: "Para jogar online conversando", frases: ["Jogo online e preciso falar com o meu time."] },
      { nome: "Cartão de memória", nota: "Mais espaço", frases: ["Meu console está sem espaço nenhum."] },
      { nome: "Capinha", art: "uma", nota: "Para levar o portátil", frases: ["Levo o portátil para todo lugar."] },
    ] },
  ],
});

const ramen = pedidoDoJeitoDele({
  nome: "A tigela do cliente", instrucao: "Monte o ramen do jeito que o cliente gosta: caldo, massa e cobertura (veja as notas).",
  abre: "Boa noite! Um ramen, por favor.", servir: ["Servir a tigela", "🍜"], cena: { emoji: "🍜", quadro: "Do jeito da casa", cor: "#C98A62", cenario: "ramen" }, objeto: desenharRamen,
  campos: [
    { chave: "caldo", espera: "🍲 Caldo", principal: true, diz: (n) => `caldo **${n.toLowerCase()}**`, opcoes: [
      { nome: "Shoyu", nota: "Molho de soja, o clássico", frases: ["O clássico de Tóquio, por favor."] },
      { nome: "Miso", nota: "Encorpado, bom no frio", frases: ["Está um frio danado lá fora: quero algo que esquente."] },
      { nome: "Tonkotsu", nota: "Caldo de porco, cremoso", frases: ["Quero o caldo mais cremoso que tiver."] },
      { nome: "Shio", nota: "Caldo de sal, o mais leve", frases: ["Quero o caldo mais leve, nada pesado."] },
      { nome: "Vegetariano", nota: "Sem carne", frases: ["Eu não como carne."] },
    ] },
    { chave: "massa", espera: "🍜 Massa", diz: (n) => `massa **${n.toLowerCase()}**`, opcoes: [
      { nome: "Macia", nota: "Bem cozida", frases: ["Gosto do macarrão bem molinho."] },
      { nome: "Normal" },
      { nome: "Firme", nota: "Al dente", frases: ["Gosto da massa durinha, al dente."] },
    ] },
    { chave: "cobertura", espera: "🥚 Cobertura", diz: (n) => `com **${n.toLowerCase()}**`, opcoes: [
      { nome: "Ovo marinado", nota: "Gema mole", frases: ["Quero aquele ovo de gema molinha."] },
      { nome: "Milho e manteiga", nota: "Docinho", frases: ["Quero algo docinho em cima."] },
      { nome: "Nori", nota: "Alga crocante", frases: ["Quero as folhas de alga."] },
      { nome: "Cebolinha extra" },
    ] },
  ],
});

const lanchonete = pedidoDoJeitoDele({
  nome: "O combo do cliente", instrucao: "Monte o combo: lanche, acompanhamento e bebida, do jeito que o cliente pediu (veja as notas).",
  abre: "Oi! Um combo, por favor.", servir: ["Montar o combo", "🍔"], cena: { emoji: "🍔", quadro: "Combos", cor: "#D9965F", cenario: "lanchonete" },
  campos: [
    { chave: "lanche", espera: "🍔 Lanche", principal: true, diz: (n) => `um **${n.toLowerCase()}**`, opcoes: [
      { nome: "X-burger" },
      { nome: "Burger vegano", nota: "Nada de origem animal", frases: ["Eu sou vegano."] },
      { nome: "Frango crocante", nota: "Frango empanado", frases: ["Hoje eu quero frango empanado."] },
      { nome: "Cheeseburger duplo", nota: "O maior da casa", frases: ["Estou morrendo de fome: quero o maior!"] },
    ] },
    { chave: "acompanhamento", espera: "🍟 Acompanhamento", diz: (n) => `com **${n.toLowerCase()}**`, opcoes: [
      { nome: "Batata frita" },
      { nome: "Salada", nota: "A opção leve", frases: ["Estou tentando comer mais leve."] },
      { nome: "Onion rings", nota: "Anéis de cebola", frases: ["Quero aqueles anéis de cebola empanados."] },
    ] },
    { chave: "bebida", espera: "🥤 Bebida", diz: (n) => `**${n.toLowerCase()}** para beber`, opcoes: [
      { nome: "Refrigerante" },
      { nome: "Suco natural", nota: "Sem gás, da fruta", frases: ["Nada de gás pra mim."] },
      { nome: "Chá gelado", nota: "Sem açúcar", frases: ["Algo gelado e sem açúcar."] },
    ] },
  ],
});

const izakaya = pedidoDoJeitoDele({
  nome: "A rodada da mesa", instrucao: "Atenda a mesa: a bebida e o petisco certos para o que eles contaram (veja as notas).",
  abre: "Boa noite! Mesa para dois.", servir: ["Levar à mesa", "🏮"], cena: { emoji: "🏮", quadro: "Hoje na casa", cor: "#B8894E", cenario: "izakaya" },
  campos: [
    { chave: "bebida", espera: "🍶 Bebida", principal: true, diz: (n) => `**${n.toLowerCase()}**`, opcoes: [
      { nome: "Cerveja", nota: "Gelada, para brindar", frases: ["Vamos brindar a promoção do meu amigo!"] },
      { nome: "Saquê quente", nota: "Para dias frios", frases: ["Está gelado lá fora: quero algo quente para beber."] },
      { nome: "Highball", nota: "Uísque com soda, leve", frases: ["Quero um drink leve e com gás."] },
      { nome: "Chá oolong", nota: "Sem álcool", frases: ["Eu vou dirigir hoje."] },
    ] },
    { chave: "petisco", espera: "🍢 Petisco", diz: (n) => `**${n.toLowerCase()}** para beliscar`, opcoes: [
      { nome: "Edamame", nota: "Leve, para beliscar", frases: ["Só algo leve para beliscar enquanto conversamos."] },
      { nome: "Karaage", nota: "Frango frito", frases: ["Quero frango frito bem crocante."] },
      { nome: "Yakitori", nota: "Espetinhos na brasa", frases: ["Quero uns espetinhos feitos na brasa."] },
      { nome: "Agedashi tofu", nota: "Sem carne", frases: ["Hoje não quero carne."] },
    ] },
  ],
});

const restaurante = pedidoDoJeitoDele({
  nome: "O teishoku", instrucao: "Monte a bandeja: o prato, o arroz e a sopa do jeito que o cliente pediu (veja as notas).",
  abre: "Boa tarde! Um teishoku, por favor.", servir: ["Servir a bandeja", "🍱"], cena: { emoji: "🍱", quadro: "Pratos do dia", cor: "#B39470", cenario: "restaurante" },
  campos: [
    { chave: "prato", espera: "🍽️ Prato", principal: true, diz: (n) => `**${n.toLowerCase()}**`, opcoes: [
      { nome: "Peixe grelhado", nota: "Salmão na brasa", frases: ["Quero algo do mar."] },
      { nome: "Tonkatsu", nota: "Porco empanado", frases: ["Quero algo empanado e crocante."] },
      { nome: "Frango teriyaki", nota: "Molho adocicado", frases: ["Quero algo com aquele molho adocicado."] },
      { nome: "Tofu refogado", nota: "Sem carne nem peixe", frases: ["Eu sou vegetariano."] },
    ] },
    { chave: "arroz", espera: "🍚 Arroz", diz: (n) => `com **${n.toLowerCase()}**`, opcoes: [
      { nome: "Arroz branco" },
      { nome: "Arroz integral", nota: "Mais fibras", frases: ["Estou de dieta: quero o arroz mais saudável."] },
      { nome: "Arroz extra", nota: "Porção dobrada", frases: ["Acabei de sair do treino: quero bastante arroz!"] },
    ] },
    { chave: "sopa", espera: "🥣 Sopa", diz: (n) => (n === "Sem sopa" ? "**sem sopa**" : `**${n.toLowerCase()}**`), opcoes: [
      { nome: "Missoshiru" },
      { nome: "Sopa de legumes", nota: "Bem leve", frases: ["Quero uma sopa bem leve, só de legumes."] },
      { nome: "Sem sopa", nota: "Só o prato", frases: ["Não precisa de sopa, estou com pressa."] },
    ] },
  ],
});

// ---------------- 🏪 Konbini: a validade ----------------

/** Os produtos da prateleira (emoji com arte do mesmo sentido; o 🥛 sai como leite na cena). */
export const PRODUTOS_DO_KONBINI: readonly [string, string][] = [
  ["🍙", "Onigiri"], ["🥪", "Katsu sando"], ["🥛", "Leite"], ["🍮", "Pudim"], ["🧃", "Suco"], ["🍱", "Bentô"],
  ["🍞", "Pão de melão"], ["🍡", "Dango"], ["🍦", "Sorvete"], ["🥟", "Gyoza"], ["🥐", "Croissant"], ["🍫", "Chocolate"],
];
const DIA_MS = 24 * 60 * 60 * 1000;
const diaMes = (ms: number) => new Date(ms).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
/** Quantos produtos na prateleira, pela dificuldade: 6, 8, 10. */
export const produtosNaPrateleira = (dificuldade = 0) => 6 + 2 * dificuldade;
interface Validade { hoje: string; itens: { produto: number; data: string; vencido: boolean }[] }
const konbini: Jogo<Validade> = {
  nome: "A validade",
  segundosExtra: 20,
  instrucao: "Confira a prateleira e marque **todos** os produtos **vencidos** (a data já passou). Vence hoje ainda pode vender!",
  sortear(sorte, _antes, dificuldade = 0) {
    const agora = Date.now();
    const n = produtosNaPrateleira(dificuldade);
    const vencidos = sorte() < 0.15 ? 0 : entre(1, Math.min(4, 1 + dificuldade + 1), sorte);
    // Datas mais perto de hoje quanto mais alto o cargo; no topo entra o "vence hoje" (não está vencido).
    const longe = [10, 6, 3][dificuldade] ?? 3;
    const produtos = embaralhar(PRODUTOS_DO_KONBINI.map((_, i) => i), sorte).slice(0, n);
    const itens = produtos.map((produto, i) => {
      const vencido = i < vencidos;
      const dias = vencido ? -entre(1, longe, sorte) : (dificuldade >= 2 && i === vencidos ? 0 : entre(1, longe, sorte));
      return { produto, data: diaMes(agora + dias * DIA_MS), vencido };
    });
    return { hoje: diaMes(agora), itens: embaralhar(itens, sorte) };
  },
  corpo(d) {
    const linhas = d.itens.map((it, i) => `${PRODUTOS_DO_KONBINI[it.produto]![0]} **${PRODUTOS_DO_KONBINI[it.produto]![1]}** ・ val. ${it.data}${i % 2 ? "\n" : "  ・  "}`).join("");
    return comCena(
      () => desenharPrateleira({ hoje: d.hoje, cenario: "konbini", itens: d.itens.map((it) => ({ emoji: PRODUTOS_DO_KONBINI[it.produto]![0], nome: PRODUTOS_DO_KONBINI[it.produto]![1], data: it.data })) }),
      `Prateleira do konbini, hoje ${d.hoje}: ${d.itens.map((it) => `${PRODUTOS_DO_KONBINI[it.produto]![1]} (val. ${it.data})`).join(", ")}.`,
      [texto(`📅 **Hoje: ${d.hoje}**\n${linhas}`)],
      [menu("mg:s", "🗑️ Quais estão vencidos?", [
        ...d.itens.map((it, i) => ({ valor: String(i), rotulo: `${PRODUTOS_DO_KONBINI[it.produto]![1]} (val. ${it.data})`, emoji: PRODUTOS_DO_KONBINI[it.produto]![0] })),
        { valor: "nenhum", rotulo: "Nenhum vencido", emoji: "✅" },
      ], { min: 1, max: d.itens.length + 1 })],
      `kon:${JSON.stringify(d)}`,
    );
  },
  julgar(d, r) {
    const marcados = respostaDe(r, "s");
    const vencidos = d.itens.flatMap((it, i) => (it.vencido ? [String(i)] : []));
    const certo = vencidos.length ? !marcados.includes("nenhum") && mesmoConjunto(marcados, vencidos) : mesmoConjunto(marcados, ["nenhum"]);
    if (certo) return { fim: true, certo: true };
    const faltou = vencidos.filter((v) => !marcados.includes(v)).length;
    const sobrou = marcados.filter((m) => m !== "nenhum" && !vencidos.includes(m)).length;
    return { fim: true, certo: false, motivo: !vencidos.length ? "Nenhum estava vencido" : faltou ? `Faltou tirar ${faltou} vencido(s)` : `${sobrou} ainda estava(m) na validade` };
  },
};

export const JOGOS_DE_ATENDIMENTO: Record<string, Jogo> = {
  cafeteria, bubble_tea: bubbleTea, confeitaria, floricultura, boutique, galeria, casa_de_cha: casaDeCha, hangar, lavanderia,
  pet_shop: petShop, brinquedos, games, ramen, lanchonete, izakaya, restaurante, konbini,
};
registrarJogos(JOGOS_DE_ATENDIMENTO);
