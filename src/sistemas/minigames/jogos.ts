// Os 16 MINIGAMES do trabalho, um por empresa (aprovados pelo dono em 25/11/2026). Cada um usa um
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

const fim = (certo: boolean): Veredito => ({ fim: true, certo });
const passo = (dados: unknown): Veredito => ({ fim: false, dados });
const entre = (a: number, b: number, sorte: Sorte) => a + Math.floor(sorte() * (b - a + 1));
const m = (n: number) => `M¥ ${n.toLocaleString("pt-BR")}`;

/** O que a pessoa respondeu num campo (botão, menu ou formulário), sempre como lista. */
export function respostaDe(r: Resposta, chave: string): string[] {
  if (r.tipo === "botao") return [r.valor];
  const v = r.tipo === "menu" ? r.valores[chave] : r.campos[chave];
  return v == null ? [] : typeof v === "string" ? [v] : [...v];
}
const umaDe = (r: Resposta, chave: string) => respostaDe(r, chave)[0] ?? "";
export const mesmoConjunto = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));
/** Para comparar nomes digitados: sem acento, sem caixa, espaços únicos. */
export const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const formulario = (titulo: string, ...campos: LabelBuilder[]) =>
  new ModalBuilder().setCustomId("mgform").setTitle(titulo.slice(0, 45)).addLabelComponents(...campos);
const abrir = (rotulo: string, emoji: string) => linha(botao({ id: "mg:f", rotulo, emoji, estilo: ButtonStyle.Primary }));
const anexo = (png: Buffer, nome: string) => new AttachmentBuilder(png, { name: nome });
const dataBR = (ms: number) => new Date(ms).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const DIA = 24 * 60 * 60 * 1000;

/** Botões em linhas de até 5. */
function grade(botoes: ReturnType<typeof botao>[]): Filho[] {
  const linhas: Filho[] = [];
  for (let i = 0; i < botoes.length; i += 5) linhas.push(linha(...botoes.slice(i, i + 5)));
  return linhas;
}

const NOMES = ["Tanaka Hiroshi", "Suzuki Yuki", "Takahashi Haruka", "Watanabe Kenji", "Ito Aiko", "Yamamoto Ren", "Nakamura Sakura", "Kobayashi Daichi", "Kato Mei", "Yoshida Sora", "Yamada Takumi", "Sasaki Hana"];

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

// ---------------- 🏪 Konbini: Repor prateleira (decorar a ordem e repetir nos botões) ----------------

const PRATELEIRA: [string, string][] = [["🍙", "Onigiri"], ["🥤", "Refri"], ["🍫", "Chocolate"], ["🍜", "Lámen"], ["🧃", "Suco"], ["🍞", "Pão"], ["🥛", "Leite"], ["🍬", "Bala"], ["🍪", "Biscoito"], ["🍱", "Bentô"]];
interface Reposicao { ordem: number[]; botoes: number[]; vendo: boolean; feitos: number }
const konbini: Jogo<Reposicao> = {
  nome: "Repor prateleira",
  instrucao: "Decore a ordem do pedido. Depois ela some: reponha na mesma ordem.",
  sortear(sorte) {
    const todos = embaralhar(PRATELEIRA.map((_, n) => n), sorte);
    const ordem = todos.slice(0, 4);
    return { ordem, botoes: embaralhar([...ordem, ...todos.slice(4, 6)], sorte), vendo: true, feitos: 0 };
  },
  corpo(d) {
    if (d.vendo) {
      return { filhos: [
        texto(`📦 **Pedido de reposição**\n# ${d.ordem.map((n) => PRATELEIRA[n]![0]).join(" → ")}`),
        linha(botao({ id: "mg:b:pronto", rotulo: "Decorei! Repor", emoji: "🧠", estilo: ButtonStyle.Primary })),
      ] };
    }
    const prateleira = d.ordem.map((_, n) => (n < d.feitos ? PRATELEIRA[d.ordem[n]!]![0] : "▫️")).join(" ");
    return { filhos: [
      texto(`🗄️ **Prateleira:** ${prateleira}`),
      ...grade(d.botoes.map((n) => botao({ id: `mg:b:${n}`, rotulo: PRATELEIRA[n]![1], emoji: PRATELEIRA[n]![0] }))),
    ] };
  },
  julgar(d, r) {
    const v = umaDe(r, "b");
    if (d.vendo) return v === "pronto" ? passo({ ...d, vendo: false }) : passo(d);
    if (Number(v) !== d.ordem[d.feitos]) return fim(false);
    return d.feitos + 1 >= d.ordem.length ? fim(true) : passo({ ...d, feitos: d.feitos + 1 });
  },
};

// ---------------- ☕ Cafeteria: Pedido do cliente (3 menus + Servir) ----------------

const BASES = ["Latte", "Cappuccino", "Mocha", "Americano", "Matcha latte"];
const CALDAS = ["Caramelo", "Chocolate", "Baunilha", "Avelã", "Sem calda"];
const TAMANHOS = ["Pequeno", "Médio", "Grande"];
const cafeteria: Jogo<{ base: string; calda: string; tamanho: string; cliente: string }> = {
  nome: "Pedido do cliente",
  instrucao: "Monte o café do jeito que o cliente pediu e sirva.",
  sortear: (sorte) => ({ base: escolher(BASES, sorte), calda: escolher(CALDAS, sorte), tamanho: escolher(TAMANHOS, sorte), cliente: escolher(NOMES, sorte) }),
  corpo(d, ctx) {
    const pronto = ["base", "calda", "tamanho"].every((k) => ctx.escolhas[k]);
    const calda = d.calda === "Sem calda" ? "**sem calda** nenhuma" : `com calda de **${d.calda.toLowerCase()}**`;
    const op = (lista: string[], chave: string) => lista.map((x) => ({ valor: x, rotulo: x, padrao: ctx.escolhas[chave] === x }));
    return { filhos: [
      texto(`💬 **${d.cliente.split(" ")[1]}:** "Oi! Me vê um **${d.base.toLowerCase()}** **${d.tamanho.toLowerCase()}**, ${calda}, por favor!"`),
      menu("mg:m:base", "☕ Bebida", op(BASES, "base")),
      menu("mg:m:calda", "🍯 Calda", op(CALDAS, "calda")),
      menu("mg:m:tamanho", "🥤 Tamanho", op(TAMANHOS, "tamanho")),
      linha(botao({ id: "mg:ok", rotulo: "Servir", emoji: "☕", estilo: ButtonStyle.Success, desativado: !pronto })),
    ] };
  },
  julgar: (d, r) => fim(umaDe(r, "base") === d.base && umaDe(r, "calda") === d.calda && umaDe(r, "tamanho") === d.tamanho),
};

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

// ---------------- 🍵 Casa de chá: Cerimônia (passos embaralhados, na ordem) ----------------

const PASSOS: [string, string][] = [
  ["🧺", "Purificar os utensílios"], ["♨️", "Aquecer a tigela"], ["🍵", "Pôr o matchá"],
  ["💧", "Despejar a água quente"], ["🌀", "Bater com o chasen"], ["🙇", "Girar a tigela e servir"],
];
const casaDeCha: Jogo<{ passos: number[]; botoes: number[]; feitos: number }> = {
  nome: "Cerimônia",
  instrucao: "Faça os passos da cerimônia **na ordem certa**: do preparo até servir.",
  sortear(sorte) {
    const fora = embaralhar([0, 1, 2, 3, 4, 5], sorte).slice(0, 2);
    const passos = [0, 1, 2, 3, 4, 5].filter((n) => !fora.includes(n));
    return { passos, botoes: embaralhar(passos, sorte), feitos: 0 };
  },
  corpo(d) {
    const feitos = d.passos.slice(0, d.feitos);
    return { filhos: [
      texto(`🍃 **Cerimônia:** ${feitos.length ? feitos.map((n) => PASSOS[n]![0]).join(" → ") : "-# nenhum passo ainda"}`),
      linha(...d.botoes.map((n) => botao({ id: `mg:b:${n}`, rotulo: PASSOS[n]![1], emoji: PASSOS[n]![0], desativado: feitos.includes(n) }))),
    ] };
  },
  julgar(d, r) {
    if (Number(umaDe(r, "b")) !== d.passos[d.feitos]) return fim(false);
    return d.feitos + 1 >= d.passos.length ? fim(true) : passo({ ...d, feitos: d.feitos + 1 });
  },
};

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

// ---------------- 🍜 Ramen: Tigela do ticket (formulário com caixas de marcar) ----------------

const CALDOS = ["Shoyu", "Missô", "Tonkotsu", "Shio"];
const COBERTURAS = ["Chashu", "Ovo marinado", "Nori", "Cebolinha", "Menma", "Milho", "Manteiga", "Kamaboko", "Broto de feijão"];
const ramen: Jogo<{ caldo: string; itens: string[]; numero: number }> = {
  nome: "Tigela do ticket",
  instrucao: "Leia o ticket e monte a tigela com **exatamente** essas coberturas.",
  sortear: (sorte) => ({ caldo: escolher(CALDOS, sorte), itens: embaralhar(COBERTURAS, sorte).slice(0, entre(3, 4, sorte)), numero: entre(1, 199, sorte) }),
  corpo: (d) => ({ filhos: [
    texto(["```", `╔═ TICKET Nº ${String(d.numero).padStart(3, "0")} ═╗`, `  ${d.caldo}`, ...d.itens.map((x) => `  + ${x}`), "╚══════════════════╝", "```"].join("\n")),
    abrir("Montar a tigela", "🍜"),
  ] }),
  formulario: () => formulario("Montar a tigela", new LabelBuilder().setLabel("Coberturas").setDescription("Marque o que vai na tigela")
    .setCheckboxGroupComponent(new CheckboxGroupBuilder().setCustomId("itens").setMinValues(1).setMaxValues(COBERTURAS.length)
      .setOptions(COBERTURAS.map((c) => ({ label: c, value: c }))))),
  julgar: (d, r) => fim(mesmoConjunto(respostaDe(r, "itens"), d.itens)),
};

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

// ---------------- 🥐 Padaria: Ponto do forno (contagem ao vivo + botão na hora certa) ----------------

/** Folga para mais ou para menos ao tirar do forno. */
export const FOLGA_DO_FORNO_MS = 2000;
const padaria: Jogo<{ espera: number; pao: string }> = {
  nome: "Ponto do forno",
  instrucao: "Tire do forno **quando o relógio chegar a zero** (nem antes, nem muito depois).",
  sortear: (sorte) => ({ espera: entre(6, 12, sorte), pao: escolher(["🥐 Croissant", "🍞 Pão de forma", "🥖 Baguete", "🥯 Bagel", "🍰 Bolo de morango"], sorte) }),
  corpo: (d, ctx) => ({ filhos: [
    texto(`🔥 **${d.pao}** no forno!\n## Fica no ponto <t:${Math.round((ctx.inicio + d.espera * 1000) / 1000)}:R>`),
    linha(botao({ id: "mg:b:tirar", rotulo: "Tirar do forno", emoji: "🧤", estilo: ButtonStyle.Danger })),
  ] }),
  julgar: (d, _r, agora, ctx) => fim(Math.abs(agora - (ctx.inicio + d.espera * 1000)) <= FOLGA_DO_FORNO_MS),
};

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

export const JOGOS: Record<string, Jogo> = {
  prefeitura, hospital, delegacia, banco, escola, universidade, konbini, cafeteria,
  salao, casa_de_cha: casaDeCha, livraria, ramen, hotel, padaria, sushi, academia,
};
registrarJogos(JOGOS);
