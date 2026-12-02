// Os MINIGAMES dos ESTUDOS (26/11/2026): um por curso, jogado no VESTIBULAR (faculdade: Bom ou mais para entrar,
// Excelente dá bolsa) e na PROVA do fim de cada período (Bom ou mais para passar). Mesmo motor dos jogos do trabalho
// (motor.ts: 3 rodadas com tempo, o atributo do curso dá segundos e chances extra), cada um com um recurso diferente:
//
//   🛠️ Técnico Geral  Bancada         grade de botões (a ferramenta certa para a tarefa)
//   📐 Exatas         Cálculo         formulário com texto (a conta, só o número)
//   📜 Humanas        Linha do tempo  sequência de botões (do mais antigo ao mais recente)
//   🩺 Saúde          Caso clínico    menu (o diagnóstico pelos sintomas)
//   💼 Geral          Balanço do mês  formulário com escolha única + texto (lucro ou prejuízo, e quanto)
//   🔮 Magia          Reação elemental menu (a marca no alvo + o elemento que chega = qual reação)
// Cada um mostra a tarefa num CARTÃO em cima do cenário (a sala da escola, a universidade, o hospital, o banco), arte do
// Codex (27/11/2026); sem o cenário, o cartão no fundo liso; se o desenho falhar, a tela de texto (`comCena`).

import { LabelBuilder, RadioGroupBuilder, TextInputBuilder, TextInputStyle } from "discord.js";
import { CURSOS, cursoPorId } from "../../data/estudos.ts";
import { botao, menu, texto } from "../../ui/container.ts";
import { abrir, comCena, entre, fim, formulario, grade, naOrdem, umaDe } from "./jogos.ts";
import { desenharCartaz } from "../../ui/minigame-cenas.ts";
import { embaralhar, escolher, registrarJogos, type Jogo } from "./motor.ts";
import { ELEMENTOS, REACOES, type Elemento, type Reacao } from "../../data/condicoes.ts";
import { reacaoEntre } from "../luta-efeitos.ts";

const m = (n: number) => `M¥ ${n.toLocaleString("pt-BR")}`;
const so = (t: string) => Number(t.replace(/[^\d]/g, "") || NaN);

// ---------------- 🛠️ Técnico Geral: Bancada (grade de botões) ----------------

const FERRAMENTAS: [string, string][] = [
  ["🔧", "Chave inglesa"], ["🪛", "Chave de fenda"], ["🔨", "Martelo"], ["🪚", "Serrote"], ["📏", "Trena"], ["🥽", "Óculos de proteção"],
  ["🌡️", "Termômetro"], ["⚖️", "Balança"], ["🧯", "Extintor"], ["🪜", "Escada"], ["🧤", "Luvas"], ["🧲", "Ímã"], ["✂️", "Tesoura"],
];
const TAREFAS: [string, number][] = [
  ["Apertar a porca sextavada do cano da pia", 0],
  ["Soltar o parafuso de fenda do espelho da tomada", 1],
  ["Pregar a ripa solta no batente da porta", 2],
  ["Cortar a tábua no tamanho da prateleira", 3],
  ["Medir 2 metros de parede para a prateleira", 4],
  ["Proteger os olhos antes de lixar o metal", 5],
  ["Conferir se o forno chegou a 180 °C", 6],
  ["Pesar 250 g de farinha para a receita", 7],
  ["Apagar um começo de fogo na bancada", 8],
  ["Trocar a lâmpada do teto alto da oficina", 9],
  ["Mexer no produto de limpeza forte", 10],
  ["Juntar os parafusos que caíram atrás da máquina", 11],
  ["Cortar o tecido em cima do molde", 12],
];
const tecnico: Jogo<{ tarefa: number; opcoes: number[] }> = {
  nome: "Bancada",
  instrucao: "Leia a tarefa da aula prática e pegue **a ferramenta certa**.",
  dono: { nome: "Técnico Geral", emoji: "🛠️", atributo: cursoPorId("tecnico1")!.atributo },
  sortear(sorte) {
    const tarefa = Math.floor(sorte() * TAREFAS.length);
    const certa = TAREFAS[tarefa]![1];
    const outras = embaralhar(FERRAMENTAS.map((_, n) => n).filter((n) => n !== certa), sorte).slice(0, 4);
    return { tarefa, opcoes: embaralhar([certa, ...outras], sorte) };
  },
  corpo: (d) => comCena(
    () => desenharCartaz({ cenario: "escola", cor: "#7FA878", emoji: "🧰", titulo: "Tarefa da aula prática", grande: `**${TAREFAS[d.tarefa]![0]}**`, icones: d.opcoes.map((n) => FERRAMENTAS[n]![0]) }),
    `Tarefa: ${TAREFAS[d.tarefa]![0]}`,
    [texto(`🧰 **Tarefa da aula prática:**\n> ${TAREFAS[d.tarefa]![0]}`)],
    grade(d.opcoes.map((n) => botao({ id: `mg:b:${n}`, rotulo: FERRAMENTAS[n]![1], emoji: FERRAMENTAS[n]![0] }))),
    `tec:${JSON.stringify(d)}`,
  ),
  julgar: (d, r) => fim(Number(umaDe(r, "b")) === TAREFAS[d.tarefa]![1]),
};

// ---------------- 📐 Exatas: Cálculo (formulário com texto) ----------------

type Conta = { pergunta: string; resposta: number };
const CONTAS: ((sorte: () => number) => Conta)[] = [
  (s) => { const a = entre(12, 39, s), b = entre(3, 9, s), c = entre(10, 99, s); return { pergunta: `${a} × ${b} − ${c} = ?`, resposta: a * b - c }; },
  (s) => { const p = escolher([5, 10, 15, 20, 25, 40, 50], s), y = entre(3, 40, s) * 20; return { pergunta: `Quanto é ${p}% de ${y}?`, resposta: (p * y) / 100 }; },
  (s) => { const a = entre(2, 9, s), x = entre(2, 15, s), b = entre(1, 30, s); return { pergunta: `Se ${a}x + ${b} = ${a * x + b}, quanto vale x?`, resposta: x }; },
  (s) => { const md = entre(20, 90, s), d1 = entre(1, 9, s), d2 = entre(1, 9, s); return { pergunta: `Qual é a média de ${md - d1}, ${md + d2} e ${md + d1 - d2}?`, resposta: md }; },
  (s) => { const a = entre(4, 25, s), b = entre(4, 25, s); return { pergunta: `Um terreno tem ${a} m por ${b} m. Qual é a área, em m²?`, resposta: a * b }; },
  (s) => { const v = entre(4, 12, s) * 10, t = entre(2, 6, s); return { pergunta: `Um trem a ${v} km/h anda por ${t} h. Quantos km ele percorre?`, resposta: v * t }; },
];
const exatas: Jogo<Conta> = {
  nome: "Cálculo",
  instrucao: "Resolva a questão e responda **só o número**.",
  dono: { nome: "Faculdade de Exatas", emoji: "📐", atributo: cursoPorId("exatas")!.atributo },
  sortear: (sorte) => escolher(CONTAS, sorte)(sorte),
  corpo: (d) => comCena(
    () => desenharCartaz({ cenario: "universidade", cor: "#7C93D4", emoji: "📐", titulo: "Questão", grande: `**${d.pergunta}**` }),
    `Questão: ${d.pergunta}`,
    [texto(`📝 **Questão**\n\`\`\`\n${d.pergunta}\n\`\`\``)],
    [abrir("Responder", "✍️")],
    `exa:${d.pergunta}`,
  ),
  formulario: (d) => formulario("Prova de Exatas", new LabelBuilder().setLabel("Resposta").setDescription(d.pergunta.slice(0, 100))
    .setTextInputComponent(new TextInputBuilder().setCustomId("resposta").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(12))),
  julgar: (d, r) => fim(so(umaDe(r, "resposta")) === d.resposta),
};

// ---------------- 📜 Humanas: Linha do tempo (sequência de botões) ----------------

/** Do mais antigo ao mais recente (a ordem da lista É a resposta: o molde sorteia 4 e embaralha os botões). */
const FATOS: [string, string][] = [
  ["🏛️", "Queda do Império Romano"],
  ["⛩️", "Kyoto vira capital do Japão"],
  ["🖨️", "Gutenberg inventa a imprensa"],
  ["⛵", "Colombo chega à América"],
  ["🏯", "Começa o xogunato Tokugawa"],
  ["🇫🇷", "Revolução Francesa"],
  ["🇧🇷", "Independência do Brasil"],
  ["🎌", "Restauração Meiji"],
  ["⛓️", "Abolição da escravatura no Brasil"],
  ["🪖", "Começa a Primeira Guerra Mundial"],
  ["🕊️", "Fim da Segunda Guerra Mundial"],
  ["🏅", "Olimpíadas de Tóquio de 1964"],
  ["🌕", "O ser humano pisa na Lua"],
  ["🧱", "Queda do Muro de Berlim"],
  ["🌐", "Nasce a internet comercial"],
];
const linhaDoTempo = naOrdem({
  nome: "Linha do tempo",
  instrucao: "Clique nos fatos **do mais antigo ao mais recente**.",
  titulo: "📜 **Linha do tempo:**",
  passos: FATOS,
});
const humanas: Jogo<{ passos: number[]; botoes: number[]; feitos: number }> = {
  ...linhaDoTempo,
  dono: { nome: "Faculdade de Humanas", emoji: "📜", atributo: cursoPorId("humanas")!.atributo },
  // A linha do tempo montada até agora no cartão (os botões continuam os do molde).
  async corpo(d, ctx) {
    const base = await linhaDoTempo.corpo(d, ctx);
    const feitos = d.passos.slice(0, d.feitos).map((n, i) => `${i + 1}.  ${FATOS[n]![1]}`);
    return comCena(
      () => desenharCartaz({
        cenario: "universidade", cor: "#B39470", emoji: "📜", titulo: "Linha do tempo", sub: `${d.feitos} de ${d.passos.length}`,
        ...(feitos.length ? { linhas: feitos } : { grande: "Comece pelo fato **mais antigo**." }),
      }),
      `Linha do tempo: ${feitos.length ? feitos.join("; ") : "nenhum fato ainda"}.`,
      base.filhos.slice(0, 1), base.filhos.slice(1),
    );
  },
};

// ---------------- 🩺 Saúde: Caso clínico (menu) ----------------

const CASOS_CLINICOS: [string, string][] = [
  ["Sede o tempo todo, urina muito e emagreceu sem querer", "Diabetes"],
  ["Febre alta, dor atrás dos olhos e manchas vermelhas na pele", "Dengue"],
  ["Espirros, nariz escorrendo e coceira toda primavera", "Rinite alérgica"],
  ["Dor de cabeça latejante de um lado só, que piora com a luz", "Enxaqueca"],
  ["Cansaço, palidez e unhas fracas; o exame mostra ferro baixo", "Anemia"],
  ["Chiado no peito e falta de ar depois de correr", "Asma"],
  ["Dor forte embaixo, do lado direito da barriga, com febre", "Apendicite"],
  ["Pressão 16 por 10 em várias medidas e dor na nuca", "Hipertensão"],
  ["Ardência ao urinar e vontade de ir ao banheiro toda hora", "Infecção urinária"],
  ["Queimação no peito depois de comer, pior quando deita", "Refluxo"],
  ["Tosse com catarro, febre e dor ao respirar fundo", "Pneumonia"],
  ["Tornozelo roxo e inchado depois de torcer na escada", "Entorse"],
];
const saude: Jogo<{ caso: number; opcoes: string[]; idade: number }> = {
  nome: "Caso clínico",
  instrucao: "Leia os sintomas do paciente e dê **o diagnóstico**.",
  dono: { nome: "Faculdade de Saúde", emoji: "🩺", atributo: cursoPorId("saude")!.atributo },
  sortear(sorte) {
    const caso = Math.floor(sorte() * CASOS_CLINICOS.length);
    const certa = CASOS_CLINICOS[caso]![1];
    const outras = embaralhar(CASOS_CLINICOS.map(([, d]) => d).filter((d) => d !== certa), sorte).slice(0, 4);
    return { caso, opcoes: embaralhar([certa, ...outras], sorte), idade: entre(18, 75, sorte) };
  },
  corpo: (d) => comCena(
    () => desenharCartaz({ cenario: "hospital", cor: "#5E9CC4", emoji: "🩺", titulo: `Paciente, ${d.idade} anos`, grande: `**Sintomas:** ${CASOS_CLINICOS[d.caso]![0]}.` }),
    `Paciente, ${d.idade} anos: ${CASOS_CLINICOS[d.caso]![0]}`,
    [texto(`🩺 **Paciente, ${d.idade} anos**\n> ${CASOS_CLINICOS[d.caso]![0]}`)],
    [menu("mg:s", "🔎 Qual é o diagnóstico?", d.opcoes.map((o) => ({ valor: o, rotulo: o, emoji: "📋" })))],
    `sau:${JSON.stringify(d)}`,
  ),
  julgar: (d, r) => fim(umaDe(r, "s") === CASOS_CLINICOS[d.caso]![1]),
};

// ---------------- 💼 Geral: Balanço do mês (escolha única + texto) ----------------

const ENTRADAS = ["Vendas no balcão", "Encomendas", "Vendas pelo MiMarket", "Festival da cidade", "Contrato com hotel"];
const SAIDAS = ["Aluguel", "Salários", "Fornecedor", "Luz e água", "Propaganda", "Manutenção"];
interface Balanco { entradas: [string, number][]; saidas: [string, number][] }
const resultado = (b: Balanco) => b.entradas.reduce((s, [, v]) => s + v, 0) - b.saidas.reduce((s, [, v]) => s + v, 0);
const geral: Jogo<Balanco> = {
  nome: "Balanço do mês",
  instrucao: "Feche o balanço da loja: deu **lucro ou prejuízo**, e de **quanto**?",
  dono: { nome: "Faculdade Geral", emoji: "💼", atributo: cursoPorId("geral")!.atributo },
  sortear(sorte) {
    for (;;) {
      const b: Balanco = {
        entradas: embaralhar(ENTRADAS, sorte).slice(0, 2).map((n) => [n, entre(20, 90, sorte) * 100] as [string, number]),
        saidas: embaralhar(SAIDAS, sorte).slice(0, 3).map((n) => [n, entre(5, 50, sorte) * 100] as [string, number]),
      };
      if (resultado(b) !== 0) return b;
    }
  },
  corpo: (d) => comCena(
    () => desenharCartaz({
      cenario: "banco", cor: "#C9A548", emoji: "📊", titulo: "Balanço da Loja Hoshi",
      linhas: [...d.entradas.map(([n, v]) => `+  ${n}: ${m(v)}`), ...d.saidas.map(([n, v]) => `−  ${n}: ${m(v)}`)],
    }),
    `Entradas: ${d.entradas.map(([n, v]) => `${n} ${m(v)}`).join(", ")}. Saídas: ${d.saidas.map(([n, v]) => `${n} ${m(v)}`).join(", ")}.`,
    [texto([
      "📊 **Balanço da Loja Hoshi**", "```",
      ...d.entradas.map(([n, v]) => `+ ${n.padEnd(26, ".")} ${m(v)}`),
      ...d.saidas.map(([n, v]) => `− ${n.padEnd(26, ".")} ${m(v)}`),
      "```",
    ].join("\n"))],
    [abrir("Fechar o balanço", "🧾")],
    `ger:${JSON.stringify(d)}`,
  ),
  formulario: () => formulario("Balanço do mês",
    new LabelBuilder().setLabel("O mês deu").setRadioGroupComponent(new RadioGroupBuilder().setCustomId("tipo").setRequired(true)
      .setOptions([{ label: "Lucro", value: "lucro" }, { label: "Prejuízo", value: "prejuizo" }])),
    new LabelBuilder().setLabel("De quanto (M¥)").setDescription("Só o número, ex.: 2300")
      .setTextInputComponent(new TextInputBuilder().setCustomId("valor").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(12))),
  julgar(d, r) {
    const v = resultado(d);
    return fim(umaDe(r, "tipo") === (v > 0 ? "lucro" : "prejuizo") && so(umaDe(r, "valor")) === Math.abs(v));
  },
};

// ---------------- 🔮 Magia: Reação elemental (menu) ----------------
// A mesma tabela do combate (`reacaoEntre`): o alvo tem a marca de um elemento e chega outro; qual reação sai?

const NENHUMA = "nenhuma";
interface ReacaoNaProva { marca: Elemento; chegou: Elemento; opcoes: string[] }
const magia: Jogo<ReacaoNaProva> = {
  nome: "Reação elemental",
  instrucao: "O alvo tem a **marca** de um elemento e chega **outro**: qual reação acontece?",
  dono: { nome: "Faculdade de Magia", emoji: "🔮", atributo: cursoPorId("magia")!.atributo },
  sortear(sorte) {
    const els = Object.keys(ELEMENTOS) as Elemento[];
    let marca: Elemento, chegou: Elemento;
    // 3 em 4 vezes um par que reage (só "nenhuma" seria fácil demais de chutar).
    const quer = sorte() < 0.75;
    do { marca = escolher(els, sorte); chegou = escolher(els, sorte); } while (marca === chegou || !!reacaoEntre(marca, chegou) !== quer);
    const certa = reacaoEntre(marca, chegou) ?? NENHUMA;
    const outras = embaralhar([...(Object.keys(REACOES) as string[]), NENHUMA].filter((x) => x !== certa), sorte).slice(0, 4);
    return { marca, chegou, opcoes: embaralhar([certa, ...outras], sorte) };
  },
  corpo: (d) => {
    const frase = `Marca de ${ELEMENTOS[d.marca].emoji} ${ELEMENTOS[d.marca].nome} + chega ${ELEMENTOS[d.chegou].emoji} ${ELEMENTOS[d.chegou].nome}`;
    return comCena(
      () => desenharCartaz({ cenario: "universidade", cor: "#9B86D9", emoji: "🔮", titulo: "Reação elemental", grande: `**${frase}**` }),
      frase,
      [texto(`🔮 **Reação elemental**
> ${frase}`)],
      [menu("mg:s", "✨ Qual reação?", d.opcoes.map((o) => o === NENHUMA
        ? { valor: o, rotulo: "Nenhuma (a marca troca)", emoji: "⚪" }
        : { valor: o, rotulo: REACOES[o as Reacao].nome, emoji: REACOES[o as Reacao].emoji, descricao: REACOES[o as Reacao].efeito.slice(0, 100) }))],
      `mag:${JSON.stringify(d)}`,
    );
  },
  julgar: (d, r) => fim(umaDe(r, "s") === (reacaoEntre(d.marca, d.chegou) ?? NENHUMA)),
};

export const JOGOS_DE_ESTUDO: Record<string, Jogo> = {
  "curso:tecnico": tecnico, "curso:exatas": exatas, "curso:humanas": humanas, "curso:saude": saude, "curso:geral": geral, "curso:magia": magia,
};
// Todo curso tem o jogo dele.
for (const c of CURSOS) if (!JOGOS_DE_ESTUDO[c.jogo]) throw new Error(`O curso ${c.id} não tem minigame (${c.jogo}).`);
registrarJogos(JOGOS_DE_ESTUDO);
