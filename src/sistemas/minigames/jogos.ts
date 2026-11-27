// Os MINIGAMES do trabalho, um por empresa (os 16 primeiros e os das lojas, aprovados pelo dono em 25/11/2026). Cada um usa um
// recurso diferente do Discord: imagem gerada, menu, spoiler, formulário com texto, caixas de marcar,
// escolha única, sequência de botões, vários menus, timestamp ao vivo...
// O motor (rodadas, tempo, margem de erro, placar) fica em motor.ts.

import {
  AttachmentBuilder, ButtonStyle, CheckboxGroupBuilder, LabelBuilder, ModalBuilder, RadioGroupBuilder, StringSelectMenuBuilder,
  TextInputBuilder, TextInputStyle,
} from "discord.js";
import { botao, imagem, linha, menu, opcoesDeMenu, texto, type Filho } from "../../ui/container.ts";
import { desenharReferencia, desenharRequerimento, type Corte } from "../../ui/minigame-imagem.ts";
import { embaralhar, escolher, registrarJogos, type Jogo, type Resposta, type Sorte, type Veredito } from "./motor.ts";

// ---------------- Ajudas ----------------

export const fim = (certo: boolean): Veredito => ({ fim: true, certo });
export const passo = (dados: unknown): Veredito => ({ fim: false, dados });
export const entre = (a: number, b: number, sorte: Sorte) => a + Math.floor(sorte() * (b - a + 1));
const m = (n: number) => `M¥ ${n.toLocaleString("pt-BR")}`;

/** O que a pessoa respondeu num campo (botão, menu ou formulário), sempre como lista. */
export function respostaDe(r: Resposta, chave: string): string[] {
  if (r.tipo === "botao") return [r.valor];
  const v = r.tipo === "menu" ? r.valores[chave] : r.campos[chave];
  return v == null ? [] : typeof v === "string" ? [v] : [...v];
}
export const umaDe = (r: Resposta, chave: string) => respostaDe(r, chave)[0] ?? "";
export const mesmoConjunto = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));
/** Para comparar nomes digitados: sem acento, sem caixa, espaços únicos. */
export const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const formulario = (titulo: string, ...campos: LabelBuilder[]) =>
  new ModalBuilder().setCustomId("mgform").setTitle(titulo.slice(0, 45)).addLabelComponents(...campos);
export const abrir = (rotulo: string, emoji: string) => linha(botao({ id: "mg:f", rotulo, emoji, estilo: ButtonStyle.Primary }));
const anexo = (png: Buffer, nome: string) => new AttachmentBuilder(png, { name: nome });
const dataBR = (ms: number) => new Date(ms).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const DIA = 24 * 60 * 60 * 1000;

/** Botões em linhas de até 5. */
export function grade(botoes: ReturnType<typeof botao>[]): Filho[] {
  const linhas: Filho[] = [];
  for (let i = 0; i < botoes.length; i += 5) linhas.push(linha(...botoes.slice(i, i + 5)));
  return linhas;
}

export const NOMES = ["Tanaka Hiroshi", "Suzuki Yuki", "Takahashi Haruka", "Watanabe Kenji", "Ito Aiko", "Yamamoto Ren", "Nakamura Sakura", "Kobayashi Daichi", "Kato Mei", "Yoshida Sora", "Yamada Takumi", "Sasaki Hana"];

// ---------------- 🏢 Prefeitura: Carimbo certo (imagem gerada + Aprovar/Recusar) ----------------

interface Requerimento { numero: number; nome: string; pedido: string; validade: string; assinado: boolean; carimbo: boolean; valido: boolean; hoje: string }
const prefeitura: Jogo<Requerimento> = {
  nome: "Carimbo certo",
  instrucao: "Aprove só o requerimento com **assinatura**, **carimbo do setor** e dentro da **validade**.",
  sortear(sorte) {
    const defeito = sorte() < 0.45 ? null : escolher(["assinatura", "carimbo", "validade"] as const, sorte);
    const agora = Date.now();
    const dias = defeito === "validade" ? -entre(1, 30, sorte) : entre(1, 90, sorte);
    return {
      numero: entre(1, 9999, sorte), nome: escolher(NOMES, sorte),
      pedido: escolher(["Alvará de funcionamento", "Licença de festival", "Mudança de endereço", "Reforma de fachada", "Food truck na praça", "Poda de árvore"], sorte),
      validade: dataBR(agora + dias * DIA), assinado: defeito !== "assinatura", carimbo: defeito !== "carimbo", valido: !defeito, hoje: dataBR(agora),
    };
  },
  async corpo(d) {
    const png = await desenharRequerimento(d);
    return {
      filhos: [
        texto(`📅 Hoje é **${d.hoje}**.`),
        imagem("attachment://requerimento.png", `Requerimento ${d.numero}`),
        linha(
          botao({ id: "mg:b:sim", rotulo: "Aprovar", emoji: "✅", estilo: ButtonStyle.Success }),
          botao({ id: "mg:b:nao", rotulo: "Recusar", emoji: "❌", estilo: ButtonStyle.Danger }),
        ),
      ],
      anexos: [anexo(png, "requerimento.png")],
    };
  },
  julgar: (d, r) => fim(umaDe(r, "b") === (d.valido ? "sim" : "nao")),
};

// ---------------- 🏥 Hospital: Triagem (menu de pulseiras) ----------------

type Pulseira = "vermelha" | "amarela" | "verde";
const CASOS: [string, Pulseira][] = [
  ["Dor forte no peito que desce pelo braço esquerdo, suando frio", "vermelha"],
  ["Chegou desacordado(a) depois de cair da moto", "vermelha"],
  ["Falta de ar forte, lábios arroxeados", "vermelha"],
  ["Corte fundo na coxa que não para de sangrar", "vermelha"],
  ["Reação alérgica: rosto inchando e garganta fechando", "vermelha"],
  ["Febre de 39 °C há dois dias e muita dor de cabeça", "amarela"],
  ["Tornozelo inchado, não consegue apoiar o pé", "amarela"],
  ["Vomitou o dia todo e está um pouco tonto(a)", "amarela"],
  ["Corte na mão que vai precisar de pontos, sangramento controlado", "amarela"],
  ["Dor de barriga forte do lado direito, há algumas horas", "amarela"],
  ["Nariz escorrendo e espirros há três dias", "verde"],
  ["Veio pedir a receita do remédio de sempre", "verde"],
  ["Picada de mosquito coçando muito", "verde"],
  ["Dor de garganta leve, sem febre", "verde"],
  ["Unha encravada incomodando ao andar", "verde"],
];
const hospital: Jogo<{ caso: number; nome: string; idade: number }> = {
  nome: "Triagem",
  instrucao: "Dê a pulseira certa: 🔴 emergência, 🟡 urgente, 🟢 pode esperar.",
  sortear: (sorte) => ({ caso: Math.floor(sorte() * CASOS.length), nome: escolher(NOMES, sorte), idade: entre(18, 80, sorte) }),
  corpo: (d) => ({
    filhos: [
      texto(`🩺 **${d.nome}**, ${d.idade} anos\n> ${CASOS[d.caso]![0]}`),
      menu("mg:s", "🏷️ Qual pulseira?", [
        { valor: "vermelha", rotulo: "Vermelha: emergência", emoji: "🔴", descricao: "Atender agora: risco de vida" },
        { valor: "amarela", rotulo: "Amarela: urgente", emoji: "🟡", descricao: "Atender logo, mas sem risco imediato" },
        { valor: "verde", rotulo: "Verde: pode esperar", emoji: "🟢", descricao: "Caso simples" },
      ]),
    ],
  }),
  julgar: (d, r) => fim(umaDe(r, "s") === CASOS[d.caso]![1]),
};

// ---------------- 🚓 Delegacia: Retrato falado (depoimento em spoiler + 4 suspeitos) ----------------

const TRACOS = {
  cabelo: ["ruivo", "preto", "loiro", "grisalho", "azul"],
  acessorio: ["óculos redondos", "boné", "cachecol listrado", "brinco de argola", "máscara cirúrgica"],
  roupa: ["jaqueta de couro", "terno cinza", "moletom amarelo", "quimono", "macacão jeans"],
} as const;
type Suspeito = [number, number, number];
const delegacia: Jogo<{ suspeitos: Suspeito[]; culpado: number }> = {
  nome: "Retrato falado",
  instrucao: "Abra o depoimento da testemunha (clique no spoiler) e aponte o suspeito.",
  sortear(sorte) {
    const c: Suspeito = [entre(0, 4, sorte), entre(0, 4, sorte), entre(0, 4, sorte)];
    const outro = (n: number) => (n + entre(1, 4, sorte)) % 5;
    const iscas: Suspeito[] = [[outro(c[0]), c[1], c[2]], [c[0], outro(c[1]), c[2]], [c[0], c[1], outro(c[2])]];
    const suspeitos = embaralhar([c, ...iscas], sorte);
    return { suspeitos, culpado: suspeitos.indexOf(c) };
  },
  corpo(d) {
    const [cab, ace, rou] = d.suspeitos[d.culpado]!;
    const letras = ["A", "B", "C", "D"];
    return {
      filhos: [
        texto(`🗣️ **Depoimento**\n||"Era alguém de cabelo **${TRACOS.cabelo[cab]}**, com **${TRACOS.acessorio[ace]}** e **${TRACOS.roupa[rou]}**. Saiu correndo!"||`),
        texto(d.suspeitos.map(([a, b, c], n) => `**${letras[n]}** ・ cabelo ${TRACOS.cabelo[a]} ・ ${TRACOS.acessorio[b]} ・ ${TRACOS.roupa[c]}`).join("\n")),
        linha(...letras.map((l, n) => botao({ id: `mg:b:${n}`, rotulo: `Suspeito ${l}`, emoji: "🕵️" }))),
      ],
    };
  },
  julgar: (d, r) => fim(umaDe(r, "b") === String(d.culpado)),
};

// ---------------- 🏦 Banco: Troco exato (formulário com texto) ----------------

const PRODUTOS_DO_BANCO = ["Boleto da luz", "Taxa do cartório", "Parcela da moto", "Conta de água", "Mensalidade da academia", "Seguro do celular"];
const banco: Jogo<{ itens: [string, number][]; pago: number }> = {
  nome: "Troco exato",
  instrucao: "Some as contas do cliente e devolva o **troco exato** (abra o caixa).",
  sortear(sorte) {
    const nomes = embaralhar(PRODUTOS_DO_BANCO, sorte).slice(0, 2);
    const itens = nomes.map((n) => [n, entre(5, 480, sorte) * 10] as [string, number]);
    const total = itens.reduce((s, [, v]) => s + v, 0);
    const pago = [1000, 2000, 5000, 10000, 20000].find((n) => n > total)!;
    return { itens, pago };
  },
  corpo: (d) => ({
    filhos: [
      texto(["```", ...d.itens.map(([n, v]) => `${n.padEnd(24, ".")} ${m(v)}`), "```", `💴 O cliente pagou com **${m(d.pago)}**.`].join("\n")),
      abrir("Abrir o caixa", "🏧"),
    ],
  }),
  formulario: () => formulario("Caixa do Banco Mitsuboshi", new LabelBuilder().setLabel("Troco (M¥)").setDescription("Só o número, ex.: 1530")
    .setTextInputComponent(new TextInputBuilder().setCustomId("troco").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(12))),
  julgar(d, r) {
    const troco = d.pago - d.itens.reduce((s, [, v]) => s + v, 0);
    return fim(Number(umaDe(r, "troco").replace(/\D/g, "")) === troco);
  },
};

// ---------------- 🏫 Escola: Corrigir prova (formulário com caixas de marcar) ----------------

const escola: Jogo<{ contas: { texto: string; certa: boolean }[] }> = {
  nome: "Corrigir prova",
  instrucao: "Marque **só** as contas que o aluno acertou.",
  sortear(sorte) {
    const contas = Array.from({ length: 5 }, (_, n) => {
      const vezes = sorte() < 0.4;
      const a = vezes ? entre(3, 12, sorte) : entre(12, 89, sorte);
      const b = vezes ? entre(3, 12, sorte) : entre(12, 89, sorte);
      const real = vezes ? a * b : a + b;
      const certa = n === 0 ? true : n === 1 ? false : sorte() < 0.5;
      const dado = certa ? real : real + (sorte() < 0.5 ? -1 : 1) * entre(1, 10, sorte);
      return { texto: `${a} ${vezes ? "×" : "+"} ${b} = ${dado}`, certa };
    });
    return { contas: embaralhar(contas, sorte) };
  },
  corpo: (d) => ({
    filhos: [texto(`📝 **Prova da turma B**\n\`\`\`\n${d.contas.map((c, n) => `${n + 1}) ${c.texto}`).join("\n")}\n\`\`\``), abrir("Corrigir", "🖍️")],
  }),
  formulario: (d) => formulario("Correção da prova", new LabelBuilder().setLabel("Quais estão certas?").setDescription("Marque só as contas corretas")
    .setCheckboxGroupComponent(new CheckboxGroupBuilder().setCustomId("certas").setMinValues(1).setMaxValues(d.contas.length)
      .setOptions(d.contas.map((c, n) => ({ label: `${n + 1}) ${c.texto}`, value: String(n) }))))),
  julgar: (d, r) => fim(mesmoConjunto(respostaDe(r, "certas"), d.contas.flatMap((c, n) => (c.certa ? [String(n)] : [])))),
};

// ---------------- 🎓 Universidade: A banca (formulário de escolha única) ----------------

const PERGUNTAS: [string, string, string, string, string][] = [
  // [pergunta, CERTA, errada, errada, errada]
  ["Qual é a montanha mais alta do Japão?", "Monte Fuji", "Monte Aso", "Monte Takao", "Monte Koya"],
  ["Qual é o planeta mais próximo do Sol?", "Mercúrio", "Vênus", "Marte", "Terra"],
  ["Quem pintou a Mona Lisa?", "Leonardo da Vinci", "Michelangelo", "Rafael", "Van Gogh"],
  ["Qual é a fórmula da água?", "H₂O", "CO₂", "O₂", "NaCl"],
  ["Qual é o maior oceano do planeta?", "Pacífico", "Atlântico", "Índico", "Ártico"],
  ["Quem escreveu \"Dom Casmurro\"?", "Machado de Assis", "José de Alencar", "Clarice Lispector", "Jorge Amado"],
  ["Quantos ossos tem um adulto?", "206", "186", "256", "306"],
  ["Qual é o símbolo químico do ouro?", "Au", "Ag", "Go", "Or"],
  ["Em que ano o ser humano pisou na Lua?", "1969", "1959", "1975", "1981"],
  ["Qual é a raiz quadrada de 144?", "12", "14", "16", "11"],
  ["Qual é o maior planeta do Sistema Solar?", "Júpiter", "Saturno", "Netuno", "Urano"],
  ["Quem escreveu \"Romeu e Julieta\"?", "Shakespeare", "Molière", "Cervantes", "Goethe"],
  ["Que gás as plantas absorvem na fotossíntese?", "Gás carbônico", "Oxigênio", "Nitrogênio", "Hélio"],
  ["Qual era a capital do Japão antes de Tóquio?", "Quioto", "Osaka", "Nara", "Sapporo"],
  ["Quantos lados tem um hexágono?", "6", "5", "7", "8"],
  ["Qual é a velocidade da luz, mais ou menos?", "300 mil km/s", "30 mil km/s", "3 milhões km/s", "3 mil km/s"],
  ["Qual órgão bombeia o sangue?", "Coração", "Fígado", "Pulmão", "Rim"],
  ["Quantos minutos tem um dia?", "1.440", "1.240", "1.600", "1.360"],
];
const universidade: Jogo<{ p: number; opcoes: string[] }> = {
  nome: "A banca",
  instrucao: "A banca faz uma pergunta: responda certo.",
  sortear(sorte) {
    const p = Math.floor(sorte() * PERGUNTAS.length);
    return { p, opcoes: embaralhar(PERGUNTAS[p]!.slice(1), sorte) };
  },
  corpo: (d) => ({ filhos: [texto(`🎓 A banca pergunta:\n> **${PERGUNTAS[d.p]![0]}**`), abrir("Responder", "✍️")] }),
  formulario: (d) => formulario("A banca", new LabelBuilder().setLabel("Sua resposta").setDescription(PERGUNTAS[d.p]![0].slice(0, 100))
    .setRadioGroupComponent(new RadioGroupBuilder().setCustomId("resposta").setRequired(true).setOptions(d.opcoes.map((o) => ({ label: o, value: o }))))),
  julgar: (d, r) => fim(umaDe(r, "resposta") === PERGUNTAS[d.p]![1]),
};

// ---------------- MOLDES reaproveitados (pedido do dono: lojas pequenas reusam a mecânica, com o conteúdo delas) ----------------

/** Decorar a ordem do pedido, ela some, repor na mesma ordem (Konbini, Pet shop, Brinquedos). */
interface Reposicao { ordem: number[]; botoes: number[]; vendo: boolean; feitos: number }
export function reporPrateleira(produtos: [string, string][], pedido = "Pedido de reposição"): Jogo<Reposicao> {
  return {
    nome: "Repor prateleira",
    instrucao: "Decore a ordem do pedido. Depois ela some: reponha na mesma ordem.",
    sortear(sorte) {
      const todos = embaralhar(produtos.map((_, n) => n), sorte);
      const ordem = todos.slice(0, 4);
      return { ordem, botoes: embaralhar([...ordem, ...todos.slice(4, 6)], sorte), vendo: true, feitos: 0 };
    },
    corpo(d) {
      if (d.vendo) {
        return { filhos: [
          texto(`📦 **${pedido}**\n# ${d.ordem.map((n) => produtos[n]![0]).join(" → ")}`),
          linha(botao({ id: "mg:b:pronto", rotulo: "Decorei! Repor", emoji: "🧠", estilo: ButtonStyle.Primary })),
        ] };
      }
      const prateleira = d.ordem.map((_, n) => (n < d.feitos ? produtos[d.ordem[n]!]![0] : "▫️")).join(" ");
      return { filhos: [
        texto(`🗄️ **Prateleira:** ${prateleira}`),
        ...grade(d.botoes.map((n) => botao({ id: `mg:b:${n}`, rotulo: produtos[n]![1], emoji: produtos[n]![0] }))),
      ] };
    },
    julgar(d, r) {
      const v = umaDe(r, "b");
      if (d.vendo) return v === "pronto" ? passo({ ...d, vendo: false }) : passo(d);
      if (Number(v) !== d.ordem[d.feitos]) return fim(false);
      return d.feitos + 1 >= d.ordem.length ? fim(true) : passo({ ...d, feitos: d.feitos + 1 });
    },
  };
}

/** Três menus e um botão: montar o pedido do cliente (Cafeteria, Floricultura, Confeitaria, Bubble tea). */
export interface Escolha { chave: string; espera: string; opcoes: string[] }
interface Pedido { pedido: Record<string, string>; cliente: string }
export function pedidoDoCliente(o: { instrucao: string; escolhas: Escolha[]; fala: (p: Record<string, string>) => string; servir: [string, string] }): Jogo<Pedido> {
  return {
    nome: "Pedido do cliente",
    instrucao: o.instrucao,
    sortear: (sorte) => ({ pedido: Object.fromEntries(o.escolhas.map((e) => [e.chave, escolher(e.opcoes, sorte)])), cliente: escolher(NOMES, sorte) }),
    corpo(d, ctx) {
      const pronto = o.escolhas.every((e) => ctx.escolhas[e.chave]);
      return { filhos: [
        texto(`💬 **${d.cliente.split(" ")[1]}:** "${o.fala(d.pedido)}"`),
        ...o.escolhas.map((e) => menu(`mg:m:${e.chave}`, e.espera, e.opcoes.map((x) => ({ valor: x, rotulo: x, padrao: ctx.escolhas[e.chave] === x })))),
        linha(botao({ id: "mg:ok", rotulo: o.servir[0], emoji: o.servir[1], estilo: ButtonStyle.Success, desativado: !pronto })),
      ] };
    },
    julgar: (d, r) => fim(o.escolhas.every((e) => umaDe(r, e.chave) === d.pedido[e.chave])),
  };
}

/** Contagem ao vivo e um botão na hora certa (Padaria, Chocolateria, Doceria). */
/** Folga para mais ou para menos ao tirar do forno. */
export const FOLGA_DO_FORNO_MS = 2000;
export function noPonto(o: { nome: string; instrucao: string; itens: string[]; onde: string; botao: [string, string] }): Jogo<{ espera: number; pao: string }> {
  return {
    nome: o.nome,
    instrucao: o.instrucao,
    sortear: (sorte) => ({ espera: entre(6, 12, sorte), pao: escolher(o.itens, sorte) }),
    corpo: (d, ctx) => ({ filhos: [
      texto(`🔥 **${d.pao}** ${o.onde}!\n## Fica no ponto <t:${Math.round((ctx.inicio + d.espera * 1000) / 1000)}:R>`),
      linha(botao({ id: "mg:b:tirar", rotulo: o.botao[0], emoji: o.botao[1], estilo: ButtonStyle.Danger })),
    ] }),
    julgar: (d, _r, agora, ctx) => fim(Math.abs(agora - (ctx.inicio + d.espera * 1000)) <= FOLGA_DO_FORNO_MS),
  };
}

/** Ler o ticket e marcar exatamente o que vai (Ramen, Lanchonete, Izakaya, Restaurante). */
function ticketDoPedido(o: { nome: string; instrucao: string; bases: string[]; opcoes: string[]; botao: [string, string]; formulario: string; rotulo: string }): Jogo<{ caldo: string; itens: string[]; numero: number }> {
  return {
    nome: o.nome,
    instrucao: o.instrucao,
    sortear: (sorte) => ({ caldo: escolher(o.bases, sorte), itens: embaralhar(o.opcoes, sorte).slice(0, entre(3, 4, sorte)), numero: entre(1, 199, sorte) }),
    corpo: (d) => ({ filhos: [
      texto(["```", `╔═ TICKET Nº ${String(d.numero).padStart(3, "0")} ═╗`, `  ${d.caldo}`, ...d.itens.map((x) => `  + ${x}`), "╚══════════════════╝", "```"].join("\n")),
      abrir(o.botao[0], o.botao[1]),
    ] }),
    formulario: () => formulario(o.formulario, new LabelBuilder().setLabel(o.rotulo).setDescription("Marque o que o ticket pede")
      .setCheckboxGroupComponent(new CheckboxGroupBuilder().setCustomId("itens").setMinValues(1).setMaxValues(o.opcoes.length)
        .setOptions(o.opcoes.map((c) => ({ label: c, value: c }))))),
    julgar: (d, r) => fim(mesmoConjunto(respostaDe(r, "itens"), d.itens)),
  };
}

// ---------------- 🏪 Konbini: Repor prateleira ----------------

const konbini = reporPrateleira([["🍙", "Onigiri"], ["🥤", "Refri"], ["🍫", "Chocolate"], ["🍜", "Lámen"], ["🧃", "Suco"], ["🍞", "Pão"], ["🥛", "Leite"], ["🍬", "Bala"], ["🍪", "Biscoito"], ["🍱", "Bentô"]]);

// ---------------- ☕ Cafeteria: Pedido do cliente ----------------

const cafeteria = pedidoDoCliente({
  instrucao: "Monte o café do jeito que o cliente pediu e sirva.",
  escolhas: [
    { chave: "base", espera: "☕ Bebida", opcoes: ["Latte", "Cappuccino", "Mocha", "Americano", "Matcha latte"] },
    { chave: "calda", espera: "🍯 Calda", opcoes: ["Caramelo", "Chocolate", "Baunilha", "Avelã", "Sem calda"] },
    { chave: "tamanho", espera: "🥤 Tamanho", opcoes: ["Pequeno", "Médio", "Grande"] },
  ],
  fala: (p) => `Oi! Me vê um **${p.base!.toLowerCase()}** **${p.tamanho!.toLowerCase()}**, ${p.calda === "Sem calda" ? "**sem calda** nenhuma" : `com calda de **${p.calda!.toLowerCase()}**`}, por favor!`,
  servir: ["Servir", "☕"],
});

// ---------------- 💇 Salão: O corte pedido (imagem de referência + menu) ----------------

const CORTES: [Corte, string, string][] = [
  ["pixie", "Pixie", "Curtinho, rente à cabeça"], ["chanel", "Chanel", "Reto, na altura do queixo"],
  ["longo", "Longo solto", "Abaixo dos ombros, sem franja"], ["franja", "Longo com franja", "Franja reta na testa"],
  ["rabo", "Rabo de cavalo", "Preso de lado, com elástico"], ["coque", "Coque", "Preso no alto da cabeça"],
];
const salao: Jogo<{ corte: Corte; cabelo: string; pele: string; roupa: string }> = {
  nome: "O corte pedido",
  instrucao: "O cliente mostrou a foto de referência: escolha o corte.",
  sortear: (sorte) => ({
    corte: escolher(CORTES, sorte)[0],
    cabelo: escolher(["#3B2A26", "#7A4A2B", "#E7C07A", "#C2413B", "#6C7BD9", "#E58FB5", "#BFBFC8"], sorte),
    pele: escolher(["#FCE3D2", "#F1C7A5", "#D9A27C", "#A86F4C", "#7A4E33"], sorte),
    roupa: escolher(["#F7B6C8", "#9ED9C3", "#A9C3F0", "#F5D68A", "#C9B2E8"], sorte),
  }),
  async corpo(d) {
    return {
      filhos: [
        imagem("attachment://referencia.png", "Referência do cliente"),
        menu("mg:s", "✂️ Qual corte?", CORTES.map(([v, r, desc]) => ({ valor: v, rotulo: r, descricao: desc }))),
      ],
      anexos: [anexo(await desenharReferencia(d.corte, d.cabelo, d.pele, d.roupa), "referencia.png")],
    };
  },
  julgar: (d, r) => fim(umaDe(r, "s") === d.corte),
};

// ---------------- Molde: passos na ordem (Casa de chá, Hangar) ----------------

/** Passos embaralhados (4 dos 6, na ordem certa entre si): clicar na ordem. */
export function naOrdem(o: { nome: string; instrucao: string; titulo: string; passos: [string, string][] }): Jogo<{ passos: number[]; botoes: number[]; feitos: number }> {
  return {
    nome: o.nome,
    instrucao: o.instrucao,
    sortear(sorte) {
      const todos = o.passos.map((_, n) => n);
      const fora = embaralhar(todos, sorte).slice(0, o.passos.length - 4);
      const passos = todos.filter((n) => !fora.includes(n));
      return { passos, botoes: embaralhar(passos, sorte), feitos: 0 };
    },
    corpo(d) {
      const feitos = d.passos.slice(0, d.feitos);
      return { filhos: [
        texto(`${o.titulo} ${feitos.length ? feitos.map((n) => o.passos[n]![0]).join(" → ") : "-# nenhum passo ainda"}`),
        linha(...d.botoes.map((n) => botao({ id: `mg:b:${n}`, rotulo: o.passos[n]![1], emoji: o.passos[n]![0], desativado: feitos.includes(n) }))),
      ] };
    },
    julgar(d, r) {
      if (Number(umaDe(r, "b")) !== d.passos[d.feitos]) return fim(false);
      return d.feitos + 1 >= d.passos.length ? fim(true) : passo({ ...d, feitos: d.feitos + 1 });
    },
  };
}

// ---------------- 🍵 Casa de chá: Cerimônia ----------------

const casaDeCha = naOrdem({
  nome: "Cerimônia", instrucao: "Faça os passos da cerimônia **na ordem certa**: do preparo até servir.", titulo: "🍃 **Cerimônia:**",
  passos: [["🧺", "Purificar os utensílios"], ["♨️", "Aquecer a tigela"], ["🍵", "Pôr o matchá"], ["💧", "Despejar a água quente"], ["🌀", "Bater com o chasen"], ["🙇", "Girar a tigela e servir"]],
});

// ---------------- 📚 Livraria: Estante certa (3 livros, 4 estantes coloridas) ----------------

const ESTANTES = [
  { id: "romance", nome: "Romance", emoji: "💗", estilo: ButtonStyle.Danger },
  { id: "misterio", nome: "Mistério", emoji: "🔍", estilo: ButtonStyle.Primary },
  { id: "ciencia", nome: "Ciência", emoji: "🔬", estilo: ButtonStyle.Success },
  { id: "infantil", nome: "Infantil", emoji: "🧸", estilo: ButtonStyle.Secondary },
] as const;
const LIVROS: [string, string][] = [
  ["Cartas para o Verão", "romance"], ["Um Beijo em Kyoto", "romance"], ["O Noivo de Abril", "romance"], ["Corações em Hanazono", "romance"],
  ["O Crime do Expresso Noturno", "misterio"], ["A Chave do Quarto 13", "misterio"], ["Quem Matou o Mordomo?", "misterio"], ["Sombras em Osaka", "misterio"],
  ["Breve História do Tempo", "ciencia"], ["O Gene", "ciencia"], ["Cosmos para Curiosos", "ciencia"], ["A Química do Cotidiano", "ciencia"],
  ["O Coelhinho Lunar", "infantil"], ["A Baleia que Cantava", "infantil"], ["Pipo e a Pipa", "infantil"], ["Contos do Ursinho Mochi", "infantil"],
];
const livraria: Jogo<{ livros: number[]; feitos: number }> = {
  nome: "Estante certa",
  instrucao: "Chegou uma pilha de livros: guarde **3 seguidos** na estante certa.",
  sortear: (sorte) => ({ livros: embaralhar(LIVROS.map((_, n) => n), sorte).slice(0, 3), feitos: 0 }),
  corpo: (d) => ({ filhos: [
    texto(`📕 **${LIVROS[d.livros[d.feitos]!]![0]}**\n-# Livro ${d.feitos + 1} de ${d.livros.length} ・ ${"📗".repeat(d.feitos)}${"▫️".repeat(d.livros.length - d.feitos)}`),
    linha(...ESTANTES.map((e) => botao({ id: `mg:b:${e.id}`, rotulo: e.nome, emoji: e.emoji, estilo: e.estilo }))),
  ] }),
  julgar(d, r) {
    if (umaDe(r, "b") !== LIVROS[d.livros[d.feitos]!]![1]) return fim(false);
    return d.feitos + 1 >= d.livros.length ? fim(true) : passo({ ...d, feitos: d.feitos + 1 });
  },
};

// ---------------- 🍜 Ramen: Tigela do ticket ----------------

const ramen = ticketDoPedido({
  nome: "Tigela do ticket", instrucao: "Leia o ticket e monte a tigela com **exatamente** essas coberturas.",
  bases: ["Shoyu", "Missô", "Tonkotsu", "Shio"],
  opcoes: ["Chashu", "Ovo marinado", "Nori", "Cebolinha", "Menma", "Milho", "Manteiga", "Kamaboko", "Broto de feijão"],
  botao: ["Montar a tigela", "🍜"], formulario: "Montar a tigela", rotulo: "Coberturas",
});

// ---------------- 🏨 Hotel: Check-in (formulário com texto exato + menu de quarto) ----------------

const hotel: Jogo<{ reservas: [string, string][]; hospede: number; extras: string[] }> = {
  nome: "Check-in",
  instrucao: "Ache a reserva do hóspede: digite o nome **como está no livro** e dê o quarto dele.",
  sortear(sorte) {
    const nomes = embaralhar(NOMES, sorte).slice(0, 4);
    const quartos = embaralhar(Array.from({ length: 12 }, (_, n) => String(100 * (1 + Math.floor(n / 4)) + (n % 4) + 1)), sorte);
    return { reservas: nomes.map((n, i) => [n, quartos[i]!]), hospede: entre(0, 3, sorte), extras: quartos.slice(4, 6) };
  },
  corpo(d) {
    const [sobrenome, nome] = d.reservas[d.hospede]![0].split(" ");
    return { filhos: [
      texto(["📖 **Livro de reservas**", "```", ...d.reservas.map(([n, q]) => `${n.padEnd(20, ".")} quarto ${q}`), "```"].join("\n")),
      texto(`🛎️ **Hóspede:** "Boa noite! Sou ${nome} ${sobrenome}, tenho uma reserva."`),
      abrir("Fazer o check-in", "🔑"),
    ] };
  },
  formulario: (d) => formulario("Check-in no Hotel Lumière",
    new LabelBuilder().setLabel("Nome na reserva").setDescription("Exatamente como está no livro")
      .setTextInputComponent(new TextInputBuilder().setCustomId("nome").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(40)),
    new LabelBuilder().setLabel("Quarto").setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId("quarto").setPlaceholder("Escolha a chave")
      .addOptions(opcoesDeMenu([...d.reservas.map(([, q]) => q), ...d.extras].sort().map((q) => ({ valor: q, rotulo: `Quarto ${q}`, emoji: "🔑" }))))),
  ),
  julgar(d, r) {
    const [nome, quarto] = d.reservas[d.hospede]!;
    return fim(normalizar(umaDe(r, "nome")) === normalizar(nome) && umaDe(r, "quarto") === quarto);
  },
};

// ---------------- 🥐 Padaria: Ponto do forno ----------------

const padaria = noPonto({
  nome: "Ponto do forno", instrucao: "Tire do forno **quando o relógio chegar a zero** (nem antes, nem muito depois).",
  itens: ["🥐 Croissant", "🍞 Pão de forma", "🥖 Baguete", "🥯 Bagel", "🍰 Bolo de morango"], onde: "no forno", botao: ["Tirar do forno", "🧤"],
});

// ---------------- 🍣 Sushi: Corte preciso (sequência de setas) ----------------

const SETAS: [string, string][] = [["⬅️", "Esquerda"], ["⬆️", "Cima"], ["⬇️", "Baixo"], ["➡️", "Direita"]];
const sushi: Jogo<{ seq: number[]; feitos: number }> = {
  nome: "Corte preciso",
  instrucao: "Repita os movimentos da faca, na ordem, sem errar.",
  sortear: (sorte) => ({ seq: Array.from({ length: 6 }, () => entre(0, 3, sorte)), feitos: 0 }),
  corpo: (d) => ({ filhos: [
    texto(`🔪 **Corte:** ${d.seq.map((s, n) => (n < d.feitos ? "✅" : SETAS[s]![0])).join(" ")}`),
    linha(...SETAS.map(([e, nome], n) => botao({ id: `mg:b:${n}`, rotulo: nome, emoji: e }))),
  ] }),
  julgar(d, r) {
    if (Number(umaDe(r, "b")) !== d.seq[d.feitos]) return fim(false);
    return d.feitos + 1 >= d.seq.length ? fim(true) : passo({ ...d, feitos: d.feitos + 1 });
  },
};

// ---------------- 🏋️ Academia: Ficha de treino (menu de várias escolhas) ----------------

const TREINOS: [string, string[]][] = [
  ["pernas e glúteos", ["Agachamento", "Leg press", "Afundo", "Stiff"]],
  ["peito e tríceps", ["Supino", "Crucifixo", "Tríceps corda", "Flexão"]],
  ["costas e bíceps", ["Puxada alta", "Remada", "Rosca direta", "Barra fixa"]],
  ["cardio e fôlego", ["Esteira", "Bicicleta", "Pular corda", "Escada"]],
];
const academia: Jogo<{ objetivo: number; certos: string[]; opcoes: string[]; aluno: string }> = {
  nome: "Ficha de treino",
  instrucao: "Monte a ficha: escolha **todos** os exercícios do foco do aluno, e só eles.",
  sortear(sorte) {
    const objetivo = entre(0, 3, sorte);
    const certos = embaralhar(TREINOS[objetivo]![1], sorte).slice(0, 3);
    const outros = TREINOS.filter((_, n) => n !== objetivo).map(([, l]) => escolher(l, sorte));
    return { objetivo, certos, opcoes: embaralhar([...certos, ...outros], sorte), aluno: escolher(NOMES, sorte) };
  },
  corpo: (d) => ({ filhos: [
    texto(`💪 **${d.aluno.split(" ")[1]}:** "Quero focar em **${TREINOS[d.objetivo]![0]}** hoje!"`),
    menu("mg:s", "📋 Exercícios da ficha", d.opcoes.map((o) => ({ valor: o, rotulo: o })), { min: 1, max: d.opcoes.length }),
  ] }),
  julgar: (d, r) => fim(mesmoConjunto(respostaDe(r, "s"), d.certos)),
};

// ================ LOJAS (economia, etapa 3) ================

// ---------------- 💊 Farmácia: Receita certa (formulário com menu + conta) ----------------

const REMEDIOS = ["Paracetamol 750 mg", "Ibuprofeno 400 mg", "Amoxicilina 500 mg", "Loratadina 10 mg", "Omeprazol 20 mg", "Dipirona 1 g"];
interface Receita { remedio: string; dose: number; intervalo: number; dias: number; paciente: string; opcoes: string[] }
export const comprimidosDa = (r: Pick<Receita, "dose" | "intervalo" | "dias">) => r.dose * (24 / r.intervalo) * r.dias;
const farmacia: Jogo<Receita> = {
  nome: "Receita certa",
  instrucao: "Separe o **remédio da receita** e **quantos comprimidos** dão o tratamento inteiro.",
  sortear(sorte) {
    const opcoes = embaralhar(REMEDIOS, sorte).slice(0, 5);
    return { remedio: escolher(opcoes, sorte), dose: entre(1, 2, sorte), intervalo: escolher([6, 8, 12, 24], sorte), dias: escolher([3, 5, 7, 10], sorte), paciente: escolher(NOMES, sorte), opcoes };
  },
  corpo: (d) => ({ filhos: [
    texto(["```", "℞  RECEITA MÉDICA", `Paciente: ${d.paciente}`, "", d.remedio, `Tomar ${d.dose} comprimido(s) de ${d.intervalo} em ${d.intervalo} horas`, `por ${d.dias} dias.`, "", "        Dr(a). Sato ・ Hospital Minato", "```"].join("\n")),
    abrir("Separar o remédio", "💊"),
  ] }),
  formulario: (d) => formulario("Balcão da farmácia",
    new LabelBuilder().setLabel("Remédio").setStringSelectMenuComponent(new StringSelectMenuBuilder().setCustomId("remedio").setPlaceholder("Qual caixa?")
      .addOptions(opcoesDeMenu(d.opcoes.map((x) => ({ valor: x, rotulo: x, emoji: "💊" }))))),
    new LabelBuilder().setLabel("Quantos comprimidos?").setDescription("O tratamento inteiro, só o número")
      .setTextInputComponent(new TextInputBuilder().setCustomId("total").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(4)),
  ),
  julgar: (d, r) => fim(umaDe(r, "remedio") === d.remedio && Number(umaDe(r, "total").replace(/\D/g, "")) === comprimidosDa(d)),
};

// ---------------- 🛍️ Shopping: Vitrine (fichas técnicas + escolha pelo orçamento) ----------------

type Necessidade = "camera" | "bateria" | "memoria";
interface Aparelho { nome: string; camera: number; bateria: number; memoria: number; preco: number }
const NECESSIDADES: Record<Necessidade, string> = { camera: "a **melhor câmera**", bateria: "a **bateria que mais dura**", memoria: "o **maior espaço**" };
const shopping: Jogo<{ aparelhos: Aparelho[]; orcamento: number; precisa: Necessidade; certo: number }> = {
  nome: "Vitrine",
  instrucao: "Indique o celular que **cabe no orçamento** e é o melhor **no que o cliente precisa**.",
  sortear(sorte) {
    for (;;) {
      const nomes = embaralhar(["Kumo X", "Hoshi Lite", "Sakura Pro", "Neko Mini", "Tsuki Max", "Ame S", "Kaze 5"], sorte);
      const aparelhos = nomes.slice(0, 3).map((nome) => ({
        nome, camera: escolher([12, 24, 48, 64, 108], sorte), bateria: entre(12, 40, sorte), memoria: escolher([64, 128, 256, 512], sorte), preco: entre(20, 90, sorte) * 100,
      }));
      const precos = aparelhos.map((a) => a.preco).sort((a, b) => a - b);
      const orcamento = precos[1]! + entre(0, Math.max(0, (precos[2]! - precos[1]!) / 100 - 1), sorte) * 100;
      const precisa = escolher(["camera", "bateria", "memoria"] as const, sorte);
      const cabem = aparelhos.map((a, n) => [a, n] as const).filter(([a]) => a.preco <= orcamento);
      const melhor = Math.max(...cabem.map(([a]) => a[precisa]));
      const empatados = cabem.filter(([a]) => a[precisa] === melhor);
      if (cabem.length >= 2 && cabem.length < 3 && empatados.length === 1) return { aparelhos, orcamento, precisa, certo: empatados[0]![1] };
    }
  },
  corpo(d) {
    const letras = ["A", "B", "C"];
    return { filhos: [
      texto(`🛍️ **Cliente:** "Tenho até **${m(d.orcamento)}** e quero ${NECESSIDADES[d.precisa]}."`),
      texto(d.aparelhos.map((a, n) => `**${letras[n]} ・ ${a.nome}** ・ ${m(a.preco)}\n-# 📷 ${a.camera} MP ・ 🔋 ${a.bateria} h ・ 💾 ${a.memoria} GB`).join("\n")),
      linha(...letras.map((l, n) => botao({ id: `mg:b:${n}`, rotulo: `Celular ${l}`, emoji: "📱" }))),
    ] };
  },
  julgar: (d, r) => fim(umaDe(r, "b") === String(d.certo)),
};

// ---------------- 🥬 Mercado: Balança (botões de peso até o exato) ----------------

const GRAOS = ["cogumelos shiitake", "tofu firme", "salmão fresco", "camarão", "nabo daikon", "gengibre", "morangos", "edamame"];
const pesoEmTexto = (g: number) => (g >= 1000 ? `${(g / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} kg` : `${g} g`);
const mercado: Jogo<{ produto: string; alvo: number; peso: number }> = {
  nome: "Balança",
  instrucao: "Ponha na balança o **peso exato** do pedido e feche o pacote.",
  sortear: (sorte) => ({ produto: escolher(GRAOS, sorte), alvo: 50 * entre(6, 39, sorte), peso: 0 }),
  corpo: (d) => ({ filhos: [
    texto(`🧺 **Cliente:** "Me vê **${pesoEmTexto(d.alvo)}** de **${d.produto}**, por favor."`),
    texto(`## ⚖️ ${pesoEmTexto(d.peso)}`),
    linha(
      botao({ id: "mg:b:500", rotulo: "+500 g", emoji: "⬆️" }),
      botao({ id: "mg:b:100", rotulo: "+100 g", emoji: "🔼" }),
      botao({ id: "mg:b:50", rotulo: "+50 g", emoji: "➕" }),
      botao({ id: "mg:b:-50", rotulo: "−50 g", emoji: "➖", desativado: d.peso <= 0 }),
    ),
    linha(botao({ id: "mg:b:fechar", rotulo: "Fechar o pacote", emoji: "✅", estilo: ButtonStyle.Success })),
  ] }),
  julgar(d, r) {
    const v = umaDe(r, "b");
    if (v === "fechar") return fim(d.peso === d.alvo);
    const passo_ = Number(v);
    return Number.isFinite(passo_) ? passo({ ...d, peso: Math.min(5000, Math.max(0, d.peso + passo_)) }) : passo(d);
  },
};

// ---------------- 🚉 Estação: Bilheteria (mapa colorido em ANSI + 2 menus) ----------------

const LINHAS_DE_TREM = [
  { nome: "Yamanote", ansi: 32, emoji: "🟢" },
  { nome: "Ginza", ansi: 33, emoji: "🟡" },
  { nome: "Marunouchi", ansi: 31, emoji: "🔴" },
  { nome: "Hanzomon", ansi: 35, emoji: "🟣" },
];
const ESTACOES = ["Harajuku", "Yoyogi", "Shinjuku", "Ikebukuro", "Ueno", "Akihabara", "Shinagawa", "Ebisu", "Meguro", "Omotesando", "Ginza", "Asakusa",
  "Roppongi", "Akasaka", "Nihonbashi", "Ochanomizu", "Kanda", "Gotanda", "Oshiage", "Kudanshita", "Nagatacho", "Hamamatsucho", "Tamachi", "Korakuen"];
interface Mapa { trilhos: string[][][]; destino: string; linha: number; plataforma: number }
const estacao: Jogo<Mapa> = {
  nome: "Bilheteria",
  instrucao: "Ache o destino no mapa e venda o bilhete da **linha** e da **plataforma** certas.",
  sortear(sorte) {
    const nomes = embaralhar(ESTACOES, sorte);
    const trilhos = LINHAS_DE_TREM.map((_, l) => [0, 1].map((p) => nomes.slice(l * 4 + p * 2, l * 4 + p * 2 + 2)));
    const linha_ = entre(0, 3, sorte);
    const plataforma = entre(0, 1, sorte);
    return { trilhos, destino: escolher(trilhos[linha_]![plataforma]!, sorte), linha: linha_, plataforma };
  },
  corpo(d, ctx) {
    const mapa = LINHAS_DE_TREM.map((l, n) => [
      `\u001b[1;${l.ansi}m■ Linha ${l.nome}\u001b[0m`,
      ...d.trilhos[n]!.map((t, p) => `  Plat. ${p + 1}: Shibuya → ${t.join(" → ")}`),
    ].join("\n")).join("\n");
    const pronto = ctx.escolhas.linha && ctx.escolhas.plataforma;
    return { filhos: [
      texto(`🗺️ **Mapa da estação**\n\`\`\`ansi\n${mapa}\n\`\`\``),
      texto(`🎫 **Passageiro:** "Um bilhete para **${d.destino}**, por favor!"`),
      menu("mg:m:linha", "🚆 Linha", LINHAS_DE_TREM.map((l, n) => ({ valor: String(n), rotulo: `Linha ${l.nome}`, emoji: l.emoji, padrao: ctx.escolhas.linha === String(n) }))),
      menu("mg:m:plataforma", "🚏 Plataforma", [0, 1].map((p) => ({ valor: String(p), rotulo: `Plataforma ${p + 1}`, padrao: ctx.escolhas.plataforma === String(p) }))),
      linha(botao({ id: "mg:ok", rotulo: "Emitir bilhete", emoji: "🎫", estilo: ButtonStyle.Success, desativado: !pronto })),
    ] };
  },
  julgar: (d, r) => fim(umaDe(r, "linha") === String(d.linha) && umaDe(r, "plataforma") === String(d.plataforma)),
};

// ---------------- Lojas pequenas: os moldes com o conteúdo de cada uma ----------------

const floricultura = pedidoDoCliente({
  instrucao: "Monte o buquê do jeito que o cliente pediu.",
  escolhas: [
    { chave: "flor", espera: "💐 Flor", opcoes: ["Rosas", "Lírios", "Girassóis", "Tulipas", "Margaridas"] },
    { chave: "cor", espera: "🎨 Cor", opcoes: ["Vermelho", "Branco", "Rosa", "Amarelo", "Lilás"] },
    { chave: "embrulho", espera: "🎀 Embrulho", opcoes: ["Papel kraft", "Celofane", "Caixa", "Laço de cetim"] },
  ],
  fala: (p) => `Quero um buquê de **${p.flor!.toLowerCase()}** na cor **${p.cor!.toLowerCase()}**, embrulhado em **${p.embrulho!.toLowerCase()}**. É para alguém especial!`,
  servir: ["Entregar o buquê", "💐"],
});
const confeitaria = pedidoDoCliente({
  instrucao: "Anote a encomenda do bolo direitinho.",
  escolhas: [
    { chave: "massa", espera: "🍰 Massa", opcoes: ["Pão de ló", "Chocolate", "Baunilha", "Red velvet", "Matchá"] },
    { chave: "cobertura", espera: "🍓 Cobertura", opcoes: ["Chantilly", "Ganache", "Morango", "Glacê", "Frutas vermelhas"] },
    { chave: "tamanho", espera: "📏 Tamanho", opcoes: ["Pequeno", "Médio", "Grande"] },
  ],
  fala: (p) => `Encomenda para sábado: bolo **${p.tamanho!.toLowerCase()}**, massa de **${p.massa!.toLowerCase()}** e cobertura de **${p.cobertura!.toLowerCase()}**.`,
  servir: ["Anotar a encomenda", "📝"],
});
const bubbleTea = pedidoDoCliente({
  instrucao: "Prepare o bubble tea do pedido.",
  escolhas: [
    { chave: "cha", espera: "🍵 Chá", opcoes: ["Preto", "Verde", "Oolong", "Jasmim", "Matchá"] },
    { chave: "sabor", espera: "🍑 Sabor", opcoes: ["Taro", "Morango", "Manga", "Maracujá", "Caramelo"] },
    { chave: "perolas", espera: "⚫ Pérolas", opcoes: ["Tapioca", "Popping de morango", "Gelatina de coco", "Sem pérolas"] },
  ],
  fala: (p) => `Um de chá **${p.cha!.toLowerCase()}** sabor **${p.sabor!.toLowerCase()}**, ${p.perolas === "Sem pérolas" ? "**sem pérolas**" : `com **${p.perolas!.toLowerCase()}**`}!`,
  servir: ["Selar o copo", "🧋"],
});
const chocolateria = noPonto({
  nome: "Temperagem", instrucao: "Tire do mármore **quando o relógio chegar a zero**: nem antes, nem muito depois.",
  itens: ["🍫 Barra ao leite", "🍫 Trufa de avelã", "🍫 Bombom de licor", "🍫 Chocolate branco"], onde: "no mármore", botao: ["Tirar do mármore", "🥄"],
});
const doceria = noPonto({
  nome: "Vapor no ponto", instrucao: "Tire do vapor **quando o relógio chegar a zero**: nem antes, nem muito depois.",
  itens: ["🍡 Dango", "🥮 Mochi", "🍙 Daifuku", "🍥 Manju"], onde: "no vapor", botao: ["Tirar do vapor", "🧤"],
});
const lanchonete = ticketDoPedido({
  nome: "Lanche do ticket", instrucao: "Leia o ticket e monte o lanche com **exatamente** esses ingredientes.",
  bases: ["X-burger", "Cheeseburger duplo", "Frango crocante", "Burger vegano"],
  opcoes: ["Alface", "Tomate", "Queijo", "Bacon", "Picles", "Cebola", "Ovo", "Molho especial", "Cogumelo"],
  botao: ["Montar o lanche", "🍔"], formulario: "Montar o lanche", rotulo: "Ingredientes",
});
const izakaya = ticketDoPedido({
  nome: "Pedido da mesa", instrucao: "Leia o pedido e leve à mesa **exatamente** esses pratos.",
  bases: ["Mesa 1", "Mesa 3", "Mesa 5", "Balcão"],
  opcoes: ["Karaage", "Edamame", "Yakitori", "Gyoza", "Takoyaki", "Sashimi", "Agedashi tofu", "Sake", "Cerveja"],
  botao: ["Servir a mesa", "🏮"], formulario: "Servir a mesa", rotulo: "Pratos",
});
const restaurante = ticketDoPedido({
  nome: "Bandeja completa", instrucao: "Leia o ticket e monte a bandeja com **exatamente** esses acompanhamentos.",
  bases: ["Peixe grelhado", "Tonkatsu", "Frango teriyaki", "Porco ao gengibre"],
  opcoes: ["Arroz", "Missoshiru", "Tsukemono", "Salada", "Ovo cozido", "Tofu", "Natto", "Chá"],
  botao: ["Montar a bandeja", "🍱"], formulario: "Montar a bandeja", rotulo: "Acompanhamentos",
});
const petShop = reporPrateleira([["🦴", "Ração"], ["🐟", "Petisco"], ["🧶", "Novelo"], ["🎾", "Bolinha"], ["🪮", "Escova"], ["🛏️", "Caminha"], ["🦮", "Coleira"], ["🥫", "Patê"], ["🐹", "Feno"], ["🧴", "Xampu"]]);
const brinquedos = reporPrateleira([["🧸", "Urso"], ["🪀", "Ioiô"], ["🧩", "Quebra-cabeça"], ["🪁", "Pipa"], ["🎲", "Dados"], ["🚂", "Trenzinho"], ["🪆", "Matrioska"], ["🤖", "Robô"], ["🎨", "Tintas"], ["🎈", "Balão"]]);

// ---------------- 📰 Midara Shimbun: Revisão (formulário com caixas de marcar) ----------------

const MANCHETES = [
  "Festival de verão reúne milhares em Hanazono", "Prefeitura anuncia nova linha de ônibus noturna", "Konbini bate recorde de vendas de onigiri",
  "Time da universidade vence o campeonato regional", "Chuva forte deve atingir Osaka nesta semana", "Livraria Kotonoha lança clube de leitura",
  "Aquário de Yokohama recebe filhotes de pinguim", "Estação de Shibuya terá horário estendido no feriado", "Concurso de yukata premia três moradores",
  "Padaria Croissant de Lune abre nova filial", "Neve antecipada encanta turistas em Sapporo", "Polícia de Namba recupera bicicletas roubadas",
];
/** Erro de digitação: troca duas letras do meio de uma palavra comprida (sempre muda a palavra). */
export function comErro(frase: string, sorte: Sorte): string {
  const palavras = frase.split(" ");
  const longas = palavras.map((p, n) => [p, n] as const).filter(([p]) => p.length >= 6 && p[1] !== p[2] && p[2] !== p[3]);
  const [p, n] = escolher(longas, sorte);
  const k = entre(1, p.length - 3, sorte);
  const trocada = p[k] === p[k + 1] ? p.slice(0, 1) + p[2] + p[1] + p.slice(3) : p.slice(0, k) + p[k + 1] + p[k] + p.slice(k + 2);
  return palavras.map((x, m) => (m === n ? trocada : x)).join(" ");
}
const jornal: Jogo<{ linhas: { texto: string; erro: boolean }[] }> = {
  nome: "Revisão",
  instrucao: "Antes de imprimir: marque as manchetes com **erro de digitação**.",
  sortear(sorte) {
    const frases = embaralhar(MANCHETES, sorte).slice(0, 5);
    const erros = entre(1, 3, sorte);
    return { linhas: frases.map((f, n) => (n < erros ? { texto: comErro(f, sorte), erro: true } : { texto: f, erro: false })).sort(() => sorte() - 0.5) };
  },
  corpo: (d) => ({ filhos: [texto(`🗞️ **Prova da edição de amanhã**\n\`\`\`\n${d.linhas.map((l, n) => `${n + 1}) ${l.texto}`).join("\n")}\n\`\`\``), abrir("Revisar", "🖍️")] }),
  formulario: (d) => formulario("Revisão da edição", new LabelBuilder().setLabel("Quais têm erro?").setDescription("Marque as manchetes com erro de digitação")
    .setCheckboxGroupComponent(new CheckboxGroupBuilder().setCustomId("erradas").setMinValues(1).setMaxValues(d.linhas.length)
      .setOptions(d.linhas.map((l, n) => ({ label: `${n + 1}) ${l.texto}`.slice(0, 100), value: String(n) }))))),
  julgar: (d, r) => fim(mesmoConjunto(respostaDe(r, "erradas"), d.linhas.flatMap((l, n) => (l.erro ? [String(n)] : [])))),
};

// ---------------- Molde: Diagnóstico (Minato Motors, Moto Kaze) ----------------

function diagnostico(defeitos: [string, string][], veiculo: string): Jogo<{ defeito: number; cliente: string; opcoes: string[] }> {
  return {
    nome: "Diagnóstico",
    instrucao: `Ouça a reclamação do cliente e diga **qual peça** ${veiculo} está com problema.`,
    sortear(sorte) {
      const defeito = Math.floor(sorte() * defeitos.length);
      const outras = embaralhar(defeitos.map(([, p]) => p).filter((p) => p !== defeitos[defeito]![1]), sorte).slice(0, 4);
      return { defeito, cliente: escolher(NOMES, sorte), opcoes: embaralhar([defeitos[defeito]![1], ...outras], sorte) };
    },
    corpo: (d) => ({ filhos: [
      texto(`🔧 **${d.cliente.split(" ")[1]}:** "${defeitos[d.defeito]![0]}. O que será?"`),
      menu("mg:s", "🔩 Qual peça?", d.opcoes.map((o) => ({ valor: o, rotulo: o, emoji: "🔧" }))),
    ] }),
    julgar: (d, r) => fim(umaDe(r, "s") === defeitos[d.defeito]![1]),
  };
}

// ---------------- 🚗 Minato Motors e 🏍️ Moto Kaze: Diagnóstico ----------------

const concessionaria = diagnostico([
  ["Rangido alto toda vez que freia", "Pastilha de freio"], ["O motor esquenta no trânsito", "Radiador"],
  ["Não dá partida e as luzes estão fracas", "Bateria"], ["O carro puxa para um lado sozinho", "Alinhamento"],
  ["A marcha arranha ao trocar", "Embreagem"], ["A luz do óleo acendeu no painel", "Óleo do motor"],
  ["O pneu murcha toda semana", "Pneu furado"], ["Fumaça escura saindo do escapamento", "Filtro de ar"],
], "do carro");
const motokaze = diagnostico([
  ["A corrente faz barulho e pula", "Corrente"], ["A moto morre no semáforo", "Vela de ignição"],
  ["O freio da frente está esponjoso", "Fluido de freio"], ["A moto vibra muito acima de 60 km/h", "Balanceamento da roda"],
  ["O farol pisca sozinho", "Fiação do farol"], ["Demora para pegar de manhã", "Bateria"],
  ["Cheiro de gasolina perto do tanque", "Mangueira de combustível"], ["A embreagem escorrega na subida", "Cabo da embreagem"],
], "da moto");

// ---------------- 🛫 Hangar Haneda: Checklist de voo ----------------

const hangar = naOrdem({
  nome: "Checklist de voo", instrucao: "Faça o checklist **na ordem certa**: do plano de voo até a decolagem.", titulo: "🛫 **Checklist:**",
  passos: [["🧾", "Conferir o plano de voo"], ["🔍", "Inspeção externa"], ["⛽", "Conferir o combustível"], ["🧍", "Embarcar os passageiros"], ["📻", "Falar com a torre"], ["🛫", "Decolar"]],
});

// ---------------- Acessórios (26/11/2026): Boutique, Games, Galeria e Lavanderia ----------------

const boutique = pedidoDoCliente({
  instrucao: "Monte o visual do jeito que a cliente pediu.",
  escolhas: [
    { chave: "peca", espera: "👗 Peça", opcoes: ["Gravata", "Chapéu", "Lenço", "Broche", "Óculos"] },
    { chave: "cor", espera: "🎨 Cor", opcoes: ["Preto", "Branco", "Rosa", "Bordô", "Azul-marinho"] },
    { chave: "ocasiao", espera: "📅 Ocasião", opcoes: ["Entrevista", "Encontro", "Casamento", "Formatura"] },
  ],
  fala: (p) => `Preciso de um(a) **${p.peca!.toLowerCase()}** **${p.cor!.toLowerCase()}** para um(a) **${p.ocasiao!.toLowerCase()}**. Me ajuda?`,
  servir: ["Embrulhar o visual", "🛍️"],
});
const games = reporPrateleira([["🎮", "Controle"], ["🕹️", "Fliperama"], ["🎧", "Fone"], ["⌨️", "Teclado"], ["🖱️", "Mouse"], ["💾", "Cartucho"], ["🔋", "Bateria"], ["🔌", "Cabo"], ["🧤", "Luvas"], ["🔧", "Chave"]], "Vitrine da semana");
const galeria = pedidoDoCliente({
  instrucao: "Atenda a cliente VIP: a peça, o metal e a embalagem exatos.",
  escolhas: [
    { chave: "joia", espera: "💎 Peça", opcoes: ["Colar", "Anel", "Pulseira", "Relógio", "Brinco"] },
    { chave: "metal", espera: "✨ Metal", opcoes: ["Ouro", "Ouro rosé", "Prata", "Platina", "Titânio"] },
    { chave: "caixa", espera: "🎁 Embalagem", opcoes: ["Estojo de veludo", "Caixa laqueada", "Sacola da grife", "Furoshiki de seda"] },
  ],
  fala: (p) => `Vou levar o(a) **${p.joia!.toLowerCase()}** em **${p.metal!.toLowerCase()}**, no(a) **${p.caixa!.toLowerCase()}**, por favor.`,
  servir: ["Entregar a peça", "💎"],
});
const lavanderia = naOrdem({
  nome: "Ciclo da lavanderia", instrucao: "Faça o ciclo **na ordem certa**: da triagem até a entrega.", titulo: "🧺 **Ciclo:**",
  passos: [["🗂️", "Separar por cor"], ["🧴", "Pôr o sabão"], ["🫧", "Lavar"], ["💧", "Enxaguar"], ["🌀", "Centrifugar"], ["♨️", "Passar"], ["🎀", "Embalar"]],
});

export const JOGOS: Record<string, Jogo> = {
  prefeitura, hospital, delegacia, banco, escola, universidade, konbini, cafeteria,
  salao, casa_de_cha: casaDeCha, livraria, ramen, hotel, padaria, sushi, academia,
  // Lojas (etapa 3): as grandes com jogo próprio, as pequenas nos moldes.
  farmacia, shopping, mercado, estacao, floricultura, chocolateria, doceria, confeitaria,
  bubble_tea: bubbleTea, lanchonete, izakaya, restaurante, pet_shop: petShop, brinquedos,
  jornal, concessionaria, motokaze, hangar,
  boutique, games, galeria, lavanderia,
};
registrarJogos(JOGOS);
