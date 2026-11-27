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
import { emojiPeloNome } from "../../data/emojis.ts";
import { desenharBalcao, desenharCartaz, desenharFila, desenharNoCenario, fotoDeReferencia, retratoDoJogo } from "../../ui/minigame-cenas.ts";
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

/** Cenas já desenhadas (as últimas 60), pela `chave` que o jogo dá: escolher num menu não redesenha a cena. */
const CENAS = new Map<string, Buffer>();
/**
 * O corpo do jogo com a CENA em imagem (src/ui/minigame-cenas.ts) em cima e os controles embaixo. Se o desenho falhar,
 * volta à `reserva` (a tela de texto), para o jogo nunca travar por causa da imagem. `chave`: a cena não muda enquanto a
 * pessoa só escolhe nos menus (balcão, tabela): desenha uma vez por rodada (pedido do dono: cada clique demorava).
 */
export async function comCena(desenho: () => Promise<Buffer>, alt: string, reserva: Filho[], controles: Filho[], chave?: string): Promise<{ filhos: Filho[]; anexos?: AttachmentBuilder[] }> {
  try {
    let img = chave ? CENAS.get(chave) : undefined;
    if (!img) {
      img = await desenho();
      if (chave) {
        CENAS.set(chave, img);
        if (CENAS.size > 60) CENAS.delete(CENAS.keys().next().value!);
      }
    }
    return { filhos: [imagem("attachment://cena.webp", alt.slice(0, 1000)), ...controles], anexos: [new AttachmentBuilder(img, { name: "cena.webp" })] };
  } catch (e) {
    console.error("Cena do minigame:", e);
    return { filhos: [...reserva, ...controles] };
  }
}

/** O retrato (chibi dos lotes 42 e 45, assets/minigames/clientes/) de cada nome de NOMES: um rosto por nome (pedido do
 *  dono, 27/11/2026: "ir alternando eles"; antes 12 nomes dividiam 7 rostos). O teste confere que todo nome tem o seu. */
const RETRATO_DO_NOME: Record<string, string> = {
  "Tanaka Hiroshi": "cliente_executivo", "Suzuki Yuki": "cliente_universitaria", "Takahashi Haruka": "cliente_fashion",
  "Watanabe Kenji": "cliente_senhor", "Ito Aiko": "cliente_vovo", "Yamamoto Ren": "cliente_rapaz", "Nakamura Sakura": "cliente_esportiva",
  "Kobayashi Daichi": "cliente_daichi", "Kato Mei": "cliente_mei", "Yoshida Sora": "cliente_sora",
  "Yamada Takumi": "cliente_takumi", "Sasaki Hana": "cliente_hana",
  "Matsumoto Goro": "cliente_goro", "Inoue Rin": "cliente_rin", "Silva Lucas": "cliente_lucas", "Hayashi Momo": "cliente_momo",
  "Shimizu Kaito": "cliente_kaito", "Mori Ayaka": "cliente_ayaka",
};
export const retratoDoNome = (nome: string) => RETRATO_DO_NOME[nome] ?? "cliente_universitaria";
/** A faixa de idade que combina com o rosto (a vovó não tem 39 anos). */
export function idadeDoRosto(nome: string, sorte: Sorte): number {
  const r = retratoDoNome(nome);
  if (r === "cliente_vovo" || r === "cliente_goro") return entre(66, 86, sorte);
  if (r === "cliente_senhor") return entre(45, 62, sorte);
  if (r === "cliente_hana" || r === "cliente_executivo") return entre(28, 42, sorte);
  return entre(19, 30, sorte);
}
/** Um nome sorteado, diferente do da rodada anterior (o mesmo cliente não volta na rodada seguinte). */
export function outroNome(sorte: Sorte, antes?: string): string {
  const lista = NOMES.filter((n) => n !== antes);
  return lista[Math.floor(sorte() * lista.length)]!;
}

export const NOMES = ["Tanaka Hiroshi", "Suzuki Yuki", "Takahashi Haruka", "Watanabe Kenji", "Ito Aiko", "Yamamoto Ren", "Nakamura Sakura", "Kobayashi Daichi", "Kato Mei", "Yoshida Sora", "Yamada Takumi", "Sasaki Hana",
  "Matsumoto Goro", "Inoue Rin", "Silva Lucas", "Hayashi Momo", "Shimizu Kaito", "Mori Ayaka"];

// ---------------- 🏢 Prefeitura: Carimbo certo (imagem gerada + Aprovar/Recusar) ----------------

interface Requerimento { numero: number; nome: string; pedido: string; validade: string; assinado: boolean; carimbo: boolean; valido: boolean; hoje: string }
const prefeitura: Jogo<Requerimento> = {
  nome: "Carimbo certo",
  instrucao: "Aprove só o requerimento com **assinatura**, **carimbo do setor** e dentro da **validade**.",
  sortear(sorte, _antes, dificuldade = 0) {
    const defeito = sorte() < 0.45 ? null : escolher(["assinatura", "carimbo", "validade"] as const, sorte);
    const agora = Date.now();
    // Dificuldade: a validade chega perto de hoje (venceu ontem / vale até amanhã), o olho tem que conferir a data.
    const perto = dificuldade >= 1;
    const dias = defeito === "validade" ? -entre(1, perto ? 3 : 30, sorte) : entre(perto ? 0 : 1, perto ? 4 : 90, sorte);
    return {
      numero: entre(1, 9999, sorte), nome: escolher(NOMES, sorte),
      pedido: escolher(["Alvará de funcionamento", "Licença de festival", "Mudança de endereço", "Reforma de fachada", "Food truck na praça", "Poda de árvore"], sorte),
      validade: dataBR(agora + dias * DIA), assinado: defeito !== "assinatura", carimbo: defeito !== "carimbo", valido: !defeito, hoje: dataBR(agora),
    };
  },
  async corpo(d) {
    const png = await desenharRequerimento(d);
    const botoes = linha(
      botao({ id: "mg:b:sim", rotulo: "Aprovar", emoji: "✅", estilo: ButtonStyle.Success }),
      botao({ id: "mg:b:nao", rotulo: "Recusar", emoji: "❌", estilo: ButtonStyle.Danger }),
    );
    // O requerimento em cima do balcão da prefeitura (cenário do Codex), com o "hoje" na plaquinha.
    return comCena(
      () => desenharNoCenario({ cenario: "prefeitura", cor: "#7FA878", imagem: png, largura: 820, placa: `Hoje é ${d.hoje}` }),
      `Requerimento ${d.numero} de ${d.nome}: ${d.pedido}, válido até ${d.validade}. Hoje é ${d.hoje}.`,
      [texto(`📅 Hoje é **${d.hoje}**.`), imagem("attachment://requerimento.png", `Requerimento ${d.numero}`)],
      [botoes],
      `pref:${JSON.stringify(d)}`,
    ).then((c) => (c.anexos ? c : { ...c, anexos: [anexo(png, "requerimento.png")] }));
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
/** Casos traiçoeiros (parecem leves e não são, ou o contrário): entram do cargo do meio em diante. */
const CASOS_DIFICEIS: [string, Pulseira][] = [
  ["Dor de cabeça súbita, \"a pior da vida\", começou há uma hora", "vermelha"],
  ["Desde a manhã está confuso(a), com a fala enrolada e um lado do rosto caído", "vermelha"],
  ["Febre alta com manchinhas roxas que não somem ao apertar", "vermelha"],
  ["Dor no peito que piora ao respirar fundo, depois de uma gripe", "amarela"],
  ["Torceu o joelho no futebol, mas consegue andar mancando", "verde"],
  ["Queimadura pequena no dedo, com uma bolhinha", "verde"],
  ["Desmaiou de manhã, acordou logo e agora está bem, mas está grávida", "amarela"],
];
const hospital: Jogo<{ caso: number; dificil?: boolean; nome: string; idade: number }> = {
  nome: "Triagem",
  instrucao: "Dê a pulseira certa: 🔴 emergência, 🟡 urgente, 🟢 pode esperar.",
  sortear: (sorte, _antes, dificuldade = 0) => {
    const dificil = dificuldade >= 1 && sorte() < 0.35 + 0.25 * dificuldade;
    const nome = escolher(NOMES, sorte);
    return { caso: Math.floor(sorte() * (dificil ? CASOS_DIFICEIS : CASOS).length), dificil, nome, idade: idadeDoRosto(nome, sorte) };
  },
  corpo(d) {
    const queixa = (d.dificil ? CASOS_DIFICEIS : CASOS)[d.caso]![0];
    const quem = d.nome.split(" ")[1] ?? d.nome;
    // O balcão ilustrado (27/11/2026): o paciente conta o que sente e o quadro tem a legenda das pulseiras.
    return comCena(
      () => desenharBalcao({
        lugar: { emoji: "🏥", quadro: "Triagem", cor: "#5E9CC4", cenario: "hospital" }, cliente: `Ficha: ${quem}, ${d.idade} anos`, pessoa: retratoDoNome(d.nome),
        fala: `**Queixa:** ${queixa}.`, aspas: false, quadro: 470,
        notas: [{ titulo: "Pulseiras", emoji: "🏷️", itens: [
          { nome: "🔴 Vermelha", nota: "emergência: risco de vida" }, { nome: "🟡 Amarela", nota: "urgente, sem risco imediato" }, { nome: "🟢 Verde", nota: "pode esperar" },
        ] }],
      }),
      `${quem}, ${d.idade} anos: ${queixa}`,
      [texto(`🩺 **${d.nome}**, ${d.idade} anos\n> ${queixa}`)],
      [menu("mg:s", "🏷️ Qual pulseira?", [
        { valor: "vermelha", rotulo: "Vermelha: emergência", emoji: "🔴", descricao: "Atender agora: risco de vida" },
        { valor: "amarela", rotulo: "Amarela: urgente", emoji: "🟡", descricao: "Atender logo, mas sem risco imediato" },
        { valor: "verde", rotulo: "Verde: pode esperar", emoji: "🟢", descricao: "Caso simples" },
      ])],
      `hosp:${JSON.stringify(d)}`,
    );
  },
  julgar: (d, r) => fim(umaDe(r, "s") === (d.dificil ? CASOS_DIFICEIS : CASOS)[d.caso]![1]),
};

// ---------------- 🚓 Delegacia: Retrato falado (depoimento em spoiler + 4 suspeitos) ----------------

const TRACOS = {
  cabelo: ["ruivo", "preto", "loiro", "grisalho", "azul"],
  acessorio: ["óculos redondos", "boné", "cachecol listrado", "brinco de argola", "máscara cirúrgica"],
  roupa: ["jaqueta de couro", "terno cinza", "moletom amarelo", "quimono", "macacão jeans"],
} as const;
type Suspeito = [number, number, number];
/** A cor de cada cabelo do depoimento (o retrato tem o cabelo em magenta, repintado nesta cor). */
const COR_DO_CABELO = ["#C8552E", "#2E2A2E", "#E8C25A", "#B4B4BC", "#4A7BD0"] as const;
const delegacia: Jogo<{ suspeitos: Suspeito[]; culpado: number }> = {
  nome: "Retrato falado",
  instrucao: "Abra o depoimento da testemunha (clique no spoiler) e aponte o suspeito.",
  sortear(sorte, _antes, dificuldade = 0) {
    const c: Suspeito = [entre(0, 4, sorte), entre(0, 4, sorte), entre(0, 4, sorte)];
    const outro = (n: number) => (n + entre(1, 4, sorte)) % 5;
    // Cada isca difere em UM traço; a dificuldade põe mais iscas (4, 5, 6 suspeitos), sem repetir nenhuma.
    const iscas: Suspeito[] = [];
    for (let i = 0; iscas.length < 3 + dificuldade && i < 60; i++) {
      const t = i % 3;
      const isca = c.map((v, k) => (k === t ? outro(v) : v)) as Suspeito;
      if (!iscas.some((x) => String(x) === String(isca))) iscas.push(isca);
    }
    const suspeitos = embaralhar([c, ...iscas], sorte);
    return { suspeitos, culpado: suspeitos.indexOf(c) };
  },
  corpo(d) {
    const [cab, ace, rou] = d.suspeitos[d.culpado]!;
    const letras = ["A", "B", "C", "D", "E", "F"].slice(0, d.suspeitos.length);
    const depoimento = texto(`🗣️ **Depoimento** (clique para ler)\n||"Era alguém de cabelo **${TRACOS.cabelo[cab]}**, com **${TRACOS.acessorio[ace]}** e **${TRACOS.roupa[rou]}**. Saiu correndo!"||`);
    const ficha = d.suspeitos.map(([a, b, c], n) => `${letras[n]} ・ cabelo ${TRACOS.cabelo[a]} ・ ${TRACOS.acessorio[b]} ・ ${TRACOS.roupa[c]}`);
    // A FILA de retratos (cabelo, acessório e roupa à vista; lote 52 do Codex); sem os retratos, o cartão com a lista.
    // O depoimento fica no spoiler, embaixo, para abrir.
    const comRetratos = d.suspeitos.every(([, a, r]) => retratoDoJogo("suspeitos", `suspeito_${a}_${r}`));
    return comCena(
      () => comRetratos
        ? desenharFila({ letras, suspeitos: d.suspeitos.map(([c, a, r]) => ({ arquivo: retratoDoJogo("suspeitos", `suspeito_${a}_${r}`), cabelo: COR_DO_CABELO[c]! })) })
        : desenharCartaz({ cenario: "delegacia", cor: "#6F8FC2", emoji: "🕵️", titulo: "Os suspeitos", sub: `${d.suspeitos.length} na sala`, linhas: ficha }),
      `Suspeitos: ${ficha.join("; ")}`,
      [texto(ficha.map((l) => `**${l.slice(0, 1)}**${l.slice(1)}`).join("\n"))],
      [depoimento, ...grade(letras.map((l, n) => botao({ id: `mg:b:${n}`, rotulo: `Suspeito ${l}`, emoji: "🕵️" })))],
      `del:${JSON.stringify(d)}`,
    );
  },
  julgar: (d, r) => fim(umaDe(r, "b") === String(d.culpado)),
};

// ---------------- 🏦 Banco: Troco exato (formulário com texto) ----------------

const PRODUTOS_DO_BANCO = ["Boleto da luz", "Taxa do cartório", "Parcela da moto", "Conta de água", "Mensalidade da academia", "Seguro do celular"];
const banco: Jogo<{ itens: [string, number][]; pago: number; cliente?: string }> = {
  nome: "Troco exato",
  instrucao: "Some as contas do cliente e devolva o **troco exato** (abra o caixa).",
  sortear(sorte, _antes, dificuldade = 0) {
    const nomes = embaralhar(PRODUTOS_DO_BANCO, sorte).slice(0, 2 + dificuldade);
    const itens = nomes.map((n) => [n, entre(5, 480, sorte) * 10] as [string, number]);
    const total = itens.reduce((s, [, v]) => s + v, 0);
    const pago = [1000, 2000, 5000, 10000, 20000, 50000].find((n) => n > total)!;
    return { itens, pago, cliente: escolher(NOMES, sorte) };
  },
  corpo(d) {
    const cliente = d.cliente ?? NOMES[0]!;
    const quem = cliente.split(" ")[1] ?? cliente;
    const fala = `Quero pagar ${d.itens.length === 1 ? "esta conta" : `estas ${d.itens.length} contas`}. Aqui estão **${m(d.pago)}**.`;
    return comCena(
      () => desenharBalcao({
        lugar: { emoji: "🏦", quadro: "Caixa ・ some e dê o troco", cor: "#5F8FC9", cenario: "banco" }, cliente: quem, pessoa: retratoDoNome(cliente), fala, quadro: 470,
        notas: [{ titulo: "Contas", emoji: "🧾", itens: d.itens.map(([n, v]) => ({ nome: n, nota: m(v) })) }],
      }),
      `${quem} paga ${d.itens.map(([n, v]) => `${n} ${m(v)}`).join(", ")} com ${m(d.pago)}.`,
      [texto(["```", ...d.itens.map(([n, v]) => `${n.padEnd(24, ".")} ${m(v)}`), "```", `💴 O cliente pagou com **${m(d.pago)}**.`].join("\n"))],
      [abrir("Abrir o caixa", "🏧")],
      `banco:${JSON.stringify(d)}`,
    );
  },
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
  sortear(sorte, _antes, dificuldade = 0) {
    const contas = Array.from({ length: 5 + dificuldade }, (_, n) => {
      const vezes = sorte() < 0.4;
      const a = vezes ? entre(3, 12, sorte) : entre(12, 89, sorte);
      const b = vezes ? entre(3, 12, sorte) : entre(12, 89, sorte);
      const real = vezes ? a * b : a + b;
      const certa = n === 0 ? true : n === 1 ? false : sorte() < 0.5;
      const dado = certa ? real : real + (sorte() < 0.5 ? -1 : 1) * (dificuldade >= 2 ? 1 : entre(1, 10, sorte));
      return { texto: `${a} ${vezes ? "×" : "+"} ${b} = ${dado}`, certa };
    });
    return { contas: embaralhar(contas, sorte) };
  },
  corpo: (d) => comCena(
    () => desenharCartaz({ cenario: "escola", cor: "#7FA878", emoji: "📝", titulo: "Prova da turma B", sub: `${d.contas.length} contas`, linhas: d.contas.map((c, n) => `${n + 1})  ${c.texto}`) }),
    `Prova: ${d.contas.map((c, n) => `${n + 1}) ${c.texto}`).join("; ")}`,
    [texto(`📝 **Prova da turma B**\n\`\`\`\n${d.contas.map((c, n) => `${n + 1}) ${c.texto}`).join("\n")}\n\`\`\``)],
    [abrir("Corrigir", "🖍️")],
    `esc:${JSON.stringify(d)}`,
  ),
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
  corpo: (d) => comCena(
    () => desenharCartaz({ cenario: "universidade", cor: "#9C8BD0", emoji: "🎓", titulo: "A banca pergunta", grande: `**${PERGUNTAS[d.p]![0]}**` }),
    `A banca pergunta: ${PERGUNTAS[d.p]![0]}`,
    [texto(`🎓 A banca pergunta:\n> **${PERGUNTAS[d.p]![0]}**`)],
    [abrir("Responder", "✍️")],
    `uni:${d.p}`,
  ),
  formulario: (d) => formulario("A banca", new LabelBuilder().setLabel("Sua resposta").setDescription(PERGUNTAS[d.p]![0].slice(0, 100))
    .setRadioGroupComponent(new RadioGroupBuilder().setCustomId("resposta").setRequired(true).setOptions(d.opcoes.map((o) => ({ label: o, value: o }))))),
  julgar: (d, r) => fim(umaDe(r, "resposta") === PERGUNTAS[d.p]![1]),
};

// ---------------- MOLDES reaproveitados (pedido do dono: lojas pequenas reusam a mecânica, com o conteúdo delas) ----------------

/** Contagem ao vivo e um botão na hora certa (Padaria, Chocolateria, Doceria). */
/** Folga para mais ou para menos ao tirar do forno. */
export const FOLGA_DO_FORNO_MS = 2000;
export function noPonto(o: { nome: string; instrucao: string; itens: string[]; onde: string; botao: [string, string]; cena?: { cenario: string; cor: string } }): Jogo<{ espera: number; pao: string }> {
  return {
    nome: o.nome,
    instrucao: o.instrucao,
    sortear: (sorte) => ({ espera: entre(6, 12, sorte), pao: escolher(o.itens, sorte) }),
    corpo: (d, ctx) => {
      const relogio = texto(`🔥 **${d.pao}** ${o.onde}!\n## Fica no ponto <t:${Math.round((ctx.inicio + d.espera * 1000) / 1000)}:R>`);
      const botaoDeTirar = linha(botao({ id: "mg:b:tirar", rotulo: o.botao[0], emoji: o.botao[1], estilo: ButtonStyle.Danger }));
      if (!o.cena) return { filhos: [relogio, botaoDeTirar] };
      const [emoji, ...nome] = d.pao.split(" ");
      // O doce no cartão do cenário; o relógio ao vivo (<t:R>) só existe em texto, então fica embaixo.
      return comCena(
        () => desenharCartaz({ cenario: o.cena!.cenario, cor: o.cena!.cor, emoji: emoji!, titulo: `${nome.join(" ")} ${o.onde}`, icones: [emoji!], grande: "Fique de olho no relógio aqui embaixo!" }),
        `${d.pao} ${o.onde}`, [], [relogio, botaoDeTirar], `ponto:${d.pao}:${o.onde}`,
      );
    },
    // A folga encolhe com a dificuldade: 2 s, 1,5 s, 1 s.
    julgar: (d, _r, agora, ctx) => fim(Math.abs(agora - (ctx.inicio + d.espera * 1000)) <= FOLGA_DO_FORNO_MS - 500 * (ctx.dificuldade ?? 0)),
  };
}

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
    // O rosto pela pele sorteada (3 rostos do lote 51) e o corte; o cabelo magenta é repintado na cor sorteada.
    const PELES = ["#FCE3D2", "#F1C7A5", "#D9A27C", "#A86F4C", "#7A4E33"];
    const rosto = ["a", "a", "b", "c", "c"][Math.max(0, PELES.indexOf(d.pele))]!;
    const retrato = retratoDoJogo("salao", `rosto_${rosto}_${d.corte}`);
    const ref = retrato ? await fotoDeReferencia(retrato, d.cabelo) : await desenharReferencia(d.corte, d.cabelo, d.pele, d.roupa);
    const escolha = menu("mg:s", "✂️ Qual corte?", CORTES.map(([v, r, desc]) => ({ valor: v, rotulo: r, descricao: desc })));
    // A foto de referência em cima do salão (cenário do Codex).
    return comCena(
      () => desenharNoCenario({ cenario: "salao", cor: "#9C8BD0", imagem: ref, largura: retrato ? 400 : 520, placa: "A foto que o cliente trouxe" }),
      "Foto de referência do cliente",
      [imagem("attachment://referencia.png", "Referência do cliente")],
      [escolha],
      `sal:${JSON.stringify(d)}`,
    ).then((c) => (c.anexos ? c : { ...c, anexos: [anexo(ref, "referencia.png")] }));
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
  instrucao: "Chegou uma pilha de livros: guarde **todos, seguidos,** na estante certa.",
  sortear: (sorte, _antes, dificuldade = 0) => ({ livros: embaralhar(LIVROS.map((_, n) => n), sorte).slice(0, 3 + dificuldade), feitos: 0 }),
  corpo: (d) => comCena(
    () => desenharCartaz({
      cenario: "livraria", cor: "#6FA88F", emoji: "📚", titulo: "Pilha de livros", sub: `livro ${d.feitos + 1} de ${d.livros.length}`,
      grande: `"**${LIVROS[d.livros[d.feitos]!]![0]}**"`, icones: d.livros.map((_, n) => (n < d.feitos ? "✅" : n === d.feitos ? "📖" : "rp:livro_fechado")),
    }),
    `Livro ${d.feitos + 1} de ${d.livros.length}: ${LIVROS[d.livros[d.feitos]!]![0]}`,
    [texto(`📕 **${LIVROS[d.livros[d.feitos]!]![0]}**\n-# Livro ${d.feitos + 1} de ${d.livros.length} ・ ${"📗".repeat(d.feitos)}${"▫️".repeat(d.livros.length - d.feitos)}`)],
    [linha(...ESTANTES.map((e) => botao({ id: `mg:b:${e.id}`, rotulo: e.nome, emoji: e.emoji, estilo: e.estilo })))],
  ),
  julgar(d, r) {
    if (umaDe(r, "b") !== LIVROS[d.livros[d.feitos]!]![1]) return fim(false);
    return d.feitos + 1 >= d.livros.length ? fim(true) : passo({ ...d, feitos: d.feitos + 1 });
  },
};

// ---------------- 🏨 Hotel: Check-in (formulário com texto exato + menu de quarto) ----------------

const hotel: Jogo<{ reservas: [string, string][]; hospede: number; extras: string[] }> = {
  nome: "Check-in",
  instrucao: "Ache a reserva do hóspede: digite o nome **como está no livro** e dê o quarto dele.",
  sortear(sorte, _antes, dificuldade = 0) {
    const n = 4 + dificuldade;
    const nomes = embaralhar(NOMES, sorte).slice(0, n);
    const quartos = embaralhar(Array.from({ length: 12 }, (_, i) => String(100 * (1 + Math.floor(i / 4)) + (i % 4) + 1)), sorte);
    return { reservas: nomes.map((nome, i) => [nome, quartos[i]!]), hospede: entre(0, n - 1, sorte), extras: quartos.slice(n, n + 2) };
  },
  corpo(d) {
    const cheio = d.reservas[d.hospede]![0];
    const [sobrenome, nome] = cheio.split(" ");
    return comCena(
      () => desenharBalcao({
        lugar: { emoji: "🏨", quadro: "Livro de reservas", cor: "#8E7FC7", cenario: "hotel" }, cliente: nome ?? cheio, pessoa: retratoDoNome(cheio),
        fala: `Boa noite! Sou **${nome} ${sobrenome}**, tenho uma reserva.`, quadro: 470,
        notas: [{ titulo: "Reservas de hoje", emoji: "📖", itens: d.reservas.map(([n, q]) => ({ nome: n, nota: `quarto ${q}` })) }],
      }),
      `Hóspede: ${nome} ${sobrenome}. Reservas: ${d.reservas.map(([n, q]) => `${n}, quarto ${q}`).join("; ")}.`,
      [
        texto(["📖 **Livro de reservas**", "```", ...d.reservas.map(([n, q]) => `${n.padEnd(20, ".")} quarto ${q}`), "```"].join("\n")),
        texto(`🛎️ **Hóspede:** "Boa noite! Sou ${nome} ${sobrenome}, tenho uma reserva."`),
      ],
      [abrir("Fazer o check-in", "🔑")],
      `hotel:${JSON.stringify(d)}`,
    );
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
  itens: ["🥐 Croissant", "🍞 Pão de melão", "🥖 Baguete", "🥯 Kare pan", "🎂 Bolo"], onde: "no forno", botao: ["Tirar do forno", "🧤"],
  cena: { cenario: "padaria", cor: "#D9A45F" },
});

// ---------------- 🍣 Sushi: Corte preciso (sequência de setas) ----------------

/** [emoji, nome, arte]: a faca do sushi em cada direção (lote 50), pelo NOME (o ⬅️ continua seta nas outras telas). */
const SETAS: [string, string, string][] = [["⬅️", "Esquerda", "faca_esquerda"], ["⬆️", "Cima", "faca_cima"], ["⬇️", "Baixo", "faca_baixo"], ["➡️", "Direita", "faca_direita"]];
const sushi: Jogo<{ seq: number[]; feitos: number }> = {
  nome: "Corte preciso",
  instrucao: "Repita os movimentos da faca, na ordem, sem errar.",
  sortear: (sorte, _antes, dificuldade = 0) => ({ seq: Array.from({ length: 6 + dificuldade }, () => entre(0, 3, sorte)), feitos: 0 }),
  corpo: (d) => comCena(
    () => desenharCartaz({ cenario: "sushi", cor: "#5FA3A8", emoji: "🍣", titulo: "Os movimentos da faca", sub: `${d.feitos} de ${d.seq.length}`, icones: d.seq.map((s, n) => (n < d.feitos ? "✅" : `rp:${SETAS[s]![2]}`)) }),
    `Corte: ${d.seq.map((s, n) => (n < d.feitos ? "feito" : SETAS[s]![1])).join(", ")}`,
    [texto(`🔪 **Corte:** ${d.seq.map((s, n) => (n < d.feitos ? "✅" : SETAS[s]![0])).join(" ")}`)],
    [linha(...SETAS.map(([e, nome, arte], n) => botao({ id: `mg:b:${n}`, rotulo: nome, emoji: emojiPeloNome(arte, e) })))],
  ),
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
  segundosExtra: 10,
  nome: "Ficha de treino",
  instrucao: "Monte a ficha: escolha **todos** os exercícios do foco do aluno, e só eles.",
  sortear(sorte, _antes, dificuldade = 0) {
    const objetivo = entre(0, 3, sorte);
    const certos = embaralhar(TREINOS[objetivo]![1], sorte).slice(0, 3);
    // Iscas: um exercício de cada outro foco, e mais um ou dois na dificuldade.
    const outros = embaralhar(TREINOS.filter((_, n) => n !== objetivo).flatMap(([, l]) => l), sorte).slice(0, 3 + dificuldade);
    return { objetivo, certos, opcoes: embaralhar([...certos, ...outros], sorte), aluno: escolher(NOMES, sorte) };
  },
  corpo(d) {
    const quem = d.aluno.split(" ")[1] ?? d.aluno;
    const fala = `Quero focar em **${TREINOS[d.objetivo]![0]}** hoje!`;
    return comCena(
      () => desenharBalcao({
        lugar: { emoji: "🏋️", quadro: "Exercícios por foco", cor: "#7FB08C", cenario: "academia" }, cliente: quem, pessoa: retratoDoNome(d.aluno), fala, quadro: 600,
        notas: [{ titulo: "Guia do treinador", emoji: "📋", itens: TREINOS.map(([foco, l]) => ({ nome: foco, nota: l.join(", ") })) }],
      }),
      `${quem}: ${fala.replace(/\*\*/g, "")}`,
      [texto(`💪 **${quem}:** "${fala}"`)],
      [menu("mg:s", "📋 Exercícios da ficha", d.opcoes.map((o) => ({ valor: o, rotulo: o })), { min: 1, max: d.opcoes.length })],
      `acad:${JSON.stringify(d)}`,
    );
  },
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
  sortear(sorte, _antes, dificuldade = 0) {
    const opcoes = embaralhar(REMEDIOS, sorte).slice(0, 4 + Math.min(2, dificuldade + 1));
    const dias = escolher(dificuldade >= 2 ? [7, 10, 14, 21] : [3, 5, 7, 10], sorte);
    return { remedio: escolher(opcoes, sorte), dose: entre(1, dificuldade >= 1 ? 3 : 2, sorte), intervalo: escolher([6, 8, 12, 24], sorte), dias, paciente: escolher(NOMES, sorte), opcoes };
  },
  corpo(d) {
    const quem = d.paciente.split(" ")[1] ?? d.paciente;
    return comCena(
      () => desenharBalcao({
        lugar: { emoji: "💊", quadro: "℞ Receita médica", cor: "#4FA584", cenario: "farmacia" }, cliente: quem, pessoa: retratoDoNome(d.paciente),
        fala: "Oi! Vim buscar o remédio desta receita. Dá para o tratamento inteiro?", quadro: 470,
        notas: [{ titulo: `Paciente: ${d.paciente}`, emoji: "📋", itens: [
          { nome: d.remedio, nota: "" },
          { nome: "Tomar", nota: `${d.dose} comprimido(s)` },
          { nome: "A cada", nota: `${d.intervalo} horas` },
          { nome: "Por", nota: `${d.dias} dias` },
        ] }],
      }),
      `Receita de ${d.paciente}: ${d.remedio}, ${d.dose} comprimido(s) a cada ${d.intervalo} h por ${d.dias} dias.`,
      [texto(["```", "℞  RECEITA MÉDICA", `Paciente: ${d.paciente}`, "", d.remedio, `Tomar ${d.dose} comprimido(s) de ${d.intervalo} em ${d.intervalo} horas`, `por ${d.dias} dias.`, "", "        Dr(a). Sato ・ Hospital Minato", "```"].join("\n"))],
      [abrir("Separar o remédio", "💊")],
      `farm:${JSON.stringify(d)}`,
    );
  },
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
const shopping: Jogo<{ aparelhos: Aparelho[]; orcamento: number; precisa: Necessidade; certo: number; cliente?: string }> = {
  segundosExtra: 10,
  nome: "Vitrine",
  instrucao: "Indique o celular que **cabe no orçamento** e é o melhor **no que o cliente precisa**.",
  sortear(sorte, _antes, dificuldade = 0) {
    const n = dificuldade >= 1 ? 4 : 3;
    for (;;) {
      const nomes = embaralhar(["Kumo X", "Hoshi Lite", "Sakura Pro", "Neko Mini", "Tsuki Max", "Ame S", "Kaze 5"], sorte);
      const aparelhos = nomes.slice(0, n).map((nome) => ({
        nome, camera: escolher([12, 24, 48, 64, 108], sorte), bateria: entre(12, 40, sorte), memoria: escolher([64, 128, 256, 512], sorte), preco: entre(20, 90, sorte) * 100,
      }));
      const precos = aparelhos.map((a) => a.preco).sort((a, b) => a - b);
      const orcamento = precos[n - 2]! + entre(0, Math.max(0, (precos[n - 1]! - precos[n - 2]!) / 100 - 1), sorte) * 100;
      const precisa = escolher(["camera", "bateria", "memoria"] as const, sorte);
      const cabem = aparelhos.map((a, n) => [a, n] as const).filter(([a]) => a.preco <= orcamento);
      const melhor = Math.max(...cabem.map(([a]) => a[precisa]));
      const empatados = cabem.filter(([a]) => a[precisa] === melhor);
      if (cabem.length >= 2 && cabem.length < n && empatados.length === 1) return { aparelhos, orcamento, precisa, certo: empatados[0]![1], cliente: escolher(NOMES, sorte) };
    }
  },
  corpo(d) {
    const letras = ["A", "B", "C", "D"].slice(0, d.aparelhos.length);
    const cliente = d.cliente ?? NOMES[0]!;
    const quem = cliente.split(" ")[1] ?? cliente;
    const fala = `Tenho até **${m(d.orcamento)}** e quero ${NECESSIDADES[d.precisa]}.`;
    return comCena(
      () => desenharBalcao({
        lugar: { emoji: "📱", quadro: "Fichas técnicas", cor: "#7C93D4", cenario: "shopping" }, cliente: quem, pessoa: retratoDoNome(cliente), fala, quadro: 560,
        notas: d.aparelhos.map((a, n) => ({ titulo: `${letras[n]} ・ ${a.nome} ・ ${m(a.preco)}`, emoji: "📱", itens: [{ nome: `${a.camera} MP`, nota: `câmera ・ ${a.bateria} h de bateria ・ ${a.memoria} GB` }] })),
      }),
      `${quem}: ${fala.replace(/\*\*/g, "")} ${d.aparelhos.map((a, n) => `${letras[n]}: ${a.nome}, ${m(a.preco)}, ${a.camera} MP, ${a.bateria} h, ${a.memoria} GB`).join("; ")}`,
      [
        texto(`🛍️ **Cliente:** "${fala}"`),
        texto(d.aparelhos.map((a, n) => `**${letras[n]} ・ ${a.nome}** ・ ${m(a.preco)}\n-# 📷 ${a.camera} MP ・ 🔋 ${a.bateria} h ・ 💾 ${a.memoria} GB`).join("\n")),
      ],
      [linha(...letras.map((l, n) => botao({ id: `mg:b:${n}`, rotulo: `Celular ${l}`, emoji: "📱" })))],
      `shop:${JSON.stringify(d)}`,
    );
  },
  julgar: (d, r) => fim(umaDe(r, "b") === String(d.certo)),
};

// ---------------- 🥬 Mercado: Balança (botões de peso até o exato) ----------------

const GRAOS = ["cogumelos shiitake", "tofu firme", "salmão fresco", "camarão", "nabo daikon", "gengibre", "morangos", "edamame"];
const pesoEmTexto = (g: number) => (g >= 1000 ? `${(g / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} kg` : `${g} g`);
const mercado: Jogo<{ produto: string; alvo: number; peso: number; cliente?: string }> = {
  nome: "Balança",
  instrucao: "Ponha na balança o **peso exato** do pedido e feche o pacote.",
  sortear: (sorte, _antes, dificuldade = 0) => ({ produto: escolher(GRAOS, sorte), alvo: dificuldade >= 2 ? 10 * entre(30, 195, sorte) : 50 * entre(6, 39, sorte), peso: 0, cliente: escolher(NOMES, sorte) }),
  corpo: (d) => comCena(
    () => desenharBalcao({
      lugar: { emoji: "⚖️", quadro: "A balança", cor: "#8DB36E", cenario: "mercado" }, cliente: (d.cliente ?? NOMES[0]!).split(" ")[1] ?? "Cliente",
      pessoa: retratoDoNome(d.cliente ?? NOMES[0]!), fala: `Me vê **${pesoEmTexto(d.alvo)}** de **${d.produto}**, por favor.`, quadro: 440,
      notas: [{ titulo: "Na balança agora", emoji: "⚖️", itens: [{ nome: pesoEmTexto(d.peso), nota: d.peso === d.alvo ? "no ponto!" : d.peso > d.alvo ? "passou" : "falta" }] }],
    }),
    `Pedido: ${pesoEmTexto(d.alvo)} de ${d.produto}. Na balança: ${pesoEmTexto(d.peso)}.`,
    [texto(`🧺 **Cliente:** "Me vê **${pesoEmTexto(d.alvo)}** de **${d.produto}**, por favor."`), texto(`## ⚖️ ${pesoEmTexto(d.peso)}`)],
    [
    linha(
      botao({ id: "mg:b:500", rotulo: "+500 g", emoji: "⬆️" }),
      botao({ id: "mg:b:100", rotulo: "+100 g", emoji: "🔼" }),
      botao({ id: "mg:b:50", rotulo: "+50 g", emoji: "➕" }),
      botao({ id: "mg:b:-50", rotulo: "−50 g", emoji: "➖", desativado: d.peso <= 0 }),
      ...(d.alvo % 50 ? [botao({ id: "mg:b:10", rotulo: "+10 g", emoji: "🔹" })] : []),
    ),
    linha(botao({ id: "mg:b:fechar", rotulo: "Fechar o pacote", emoji: "✅", estilo: ButtonStyle.Success })),
    ],
  ),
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
interface Mapa { trilhos: string[][][]; destino: string; linha: number; plataforma: number; cliente?: string }
const estacao: Jogo<Mapa> = {
  nome: "Bilheteria",
  instrucao: "Ache o destino no mapa e venda o bilhete da **linha** e da **plataforma** certas.",
  sortear(sorte, _antes, dificuldade = 0) {
    const nomes = embaralhar(ESTACOES, sorte);
    // Estações por plataforma: 2, 3 (24 nomes dão para 4 linhas × 2 plataformas × 3).
    const k = dificuldade >= 1 ? 3 : 2;
    const trilhos = LINHAS_DE_TREM.map((_, l) => [0, 1].map((p) => nomes.slice(l * 2 * k + p * k, l * 2 * k + p * k + k)));
    const linha_ = entre(0, 3, sorte);
    const plataforma = entre(0, 1, sorte);
    return { trilhos, destino: escolher(trilhos[linha_]![plataforma]!, sorte), linha: linha_, plataforma, cliente: escolher(NOMES, sorte) };
  },
  corpo(d, ctx) {
    const mapa = LINHAS_DE_TREM.map((l, n) => [
      `\u001b[1;${l.ansi}m■ Linha ${l.nome}\u001b[0m`,
      ...d.trilhos[n]!.map((t, p) => `  Plat. ${p + 1}: Shibuya → ${t.join(" → ")}`),
    ].join("\n")).join("\n");
    const pronto = ctx.escolhas.linha && ctx.escolhas.plataforma;
    const cliente = d.cliente ?? NOMES[0]!;
    return comCena(
      () => desenharBalcao({
        lugar: { emoji: "🚉", quadro: "Mapa das linhas", cor: "#6FAE8E", cenario: "estacao" }, cliente: cliente.split(" ")[1] ?? cliente, pessoa: retratoDoNome(cliente),
        fala: `Um bilhete para **${d.destino}**, por favor!`, quadro: 600,
        notas: LINHAS_DE_TREM.map((l, n) => ({ titulo: `Linha ${l.nome}`, emoji: l.emoji, itens: d.trilhos[n]!.map((t, p) => ({ nome: `Plat. ${p + 1}`, nota: `Shibuya → ${t.join(" → ")}` })) })),
      }),
      `Passageiro quer ir a ${d.destino}. ${LINHAS_DE_TREM.map((l, n) => `Linha ${l.nome}: ${d.trilhos[n]!.map((t, p) => `plataforma ${p + 1}: ${t.join(", ")}`).join("; ")}`).join(". ")}`,
      [texto(`🗺️ **Mapa da estação**\n\`\`\`ansi\n${mapa}\n\`\`\``), texto(`🎫 **Passageiro:** "Um bilhete para **${d.destino}**, por favor!"`)],
      [
      menu("mg:m:linha", "🚆 Linha", LINHAS_DE_TREM.map((l, n) => ({ valor: String(n), rotulo: `Linha ${l.nome}`, emoji: l.emoji, padrao: ctx.escolhas.linha === String(n) }))),
      menu("mg:m:plataforma", "🚏 Plataforma", [0, 1].map((p) => ({ valor: String(p), rotulo: `Plataforma ${p + 1}`, padrao: ctx.escolhas.plataforma === String(p) }))),
      linha(botao({ id: "mg:ok", rotulo: "Emitir bilhete", emoji: "🎫", estilo: ButtonStyle.Success, desativado: !pronto })),
      ],
      `est:${JSON.stringify(d)}`,
    );
  },
  julgar: (d, r) => fim(umaDe(r, "linha") === String(d.linha) && umaDe(r, "plataforma") === String(d.plataforma)),
};

// ---------------- Lojas pequenas: os moldes com o conteúdo de cada uma ----------------

const chocolateria = noPonto({
  nome: "Temperagem", instrucao: "Tire do mármore **quando o relógio chegar a zero**: nem antes, nem muito depois.",
  itens: ["🍫 Barra ao leite", "🍫 Trufa de avelã", "🍫 Bombom de licor", "🍫 Chocolate branco"], onde: "no mármore", botao: ["Tirar do mármore", "🥄"],
  cena: { cenario: "chocolateria", cor: "#A07A5E" },
});
const doceria = noPonto({
  nome: "Vapor no ponto", instrucao: "Tire do vapor **quando o relógio chegar a zero**: nem antes, nem muito depois.",
  itens: ["🍡 Dango", "🥮 Mochi", "🍮 Pudim"], onde: "no vapor", botao: ["Tirar do vapor", "🧤"],
  cena: { cenario: "doceria", cor: "#8DB38A" },
});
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
  sortear(sorte, _antes, dificuldade = 0) {
    const frases = embaralhar(MANCHETES, sorte).slice(0, 5 + dificuldade);
    const erros = entre(1, 3, sorte);
    return { linhas: frases.map((f, n) => (n < erros ? { texto: comErro(f, sorte), erro: true } : { texto: f, erro: false })).sort(() => sorte() - 0.5) };
  },
  corpo: (d) => comCena(
    () => desenharCartaz({ cenario: "jornal", cor: "#6E9FD6", emoji: "🗞️", titulo: "Prova da edição de amanhã", sub: `${d.linhas.length} manchetes`, linhas: d.linhas.map((l, n) => `${n + 1})  ${l.texto}`) }),
    `Manchetes: ${d.linhas.map((l, n) => `${n + 1}) ${l.texto}`).join("; ")}`,
    [texto(`🗞️ **Prova da edição de amanhã**\n\`\`\`\n${d.linhas.map((l, n) => `${n + 1}) ${l.texto}`).join("\n")}\n\`\`\``)],
    [abrir("Revisar", "🖍️")],
    `jor:${JSON.stringify(d)}`,
  ),
  formulario: (d) => formulario("Revisão da edição", new LabelBuilder().setLabel("Quais têm erro?").setDescription("Marque as manchetes com erro de digitação")
    .setCheckboxGroupComponent(new CheckboxGroupBuilder().setCustomId("erradas").setMinValues(1).setMaxValues(d.linhas.length)
      .setOptions(d.linhas.map((l, n) => ({ label: `${n + 1}) ${l.texto}`.slice(0, 100), value: String(n) }))))),
  julgar: (d, r) => fim(mesmoConjunto(respostaDe(r, "erradas"), d.linhas.flatMap((l, n) => (l.erro ? [String(n)] : [])))),
};

// ---------------- Molde: Diagnóstico (Minato Motors, Moto Kaze) ----------------

function diagnostico(defeitos: [string, string][], veiculo: string, cena: { emoji: string; cor: string; cenario: string }): Jogo<{ defeito: number; cliente: string; opcoes: string[] }> {
  return {
    nome: "Diagnóstico",
    instrucao: `Ouça a reclamação do cliente e diga **qual peça** ${veiculo} está com problema.`,
    sortear(sorte, _antes, dificuldade = 0) {
      const defeito = Math.floor(sorte() * defeitos.length);
      const outras = embaralhar(defeitos.map(([, p]) => p).filter((p) => p !== defeitos[defeito]![1]), sorte).slice(0, 4 + dificuldade);
      return { defeito, cliente: escolher(NOMES, sorte), opcoes: embaralhar([defeitos[defeito]![1], ...outras], sorte) };
    },
    corpo(d) {
      const quem = d.cliente.split(" ")[1] ?? d.cliente;
      const fala = `${defeitos[d.defeito]![0]}. O que será?`;
      return comCena(
        () => desenharBalcao({
          lugar: { emoji: cena.emoji, quadro: "Peças para conferir", cor: cena.cor, cenario: cena.cenario }, cliente: quem, pessoa: retratoDoNome(d.cliente), fala, quadro: 440,
          notas: [{ titulo: `O que pode ser ${veiculo}`, emoji: "🔩", itens: d.opcoes.map((o) => ({ nome: o, nota: "" })) }],
        }),
        `${quem}: ${fala} Peças: ${d.opcoes.join(", ")}.`,
        [texto(`🔧 **${quem}:** "${fala}"`)],
        [menu("mg:s", "🔩 Qual peça?", d.opcoes.map((o) => ({ valor: o, rotulo: o, emoji: "🔧" })))],
        `diag:${JSON.stringify(d)}`,
      );
    },
    julgar: (d, r) => fim(umaDe(r, "s") === defeitos[d.defeito]![1]),
  };
}

// ---------------- 🚗 Minato Motors e 🏍️ Moto Kaze: Diagnóstico ----------------

const concessionaria = diagnostico([
  ["Rangido alto toda vez que freia", "Pastilha de freio"], ["O motor esquenta no trânsito", "Radiador"],
  ["Não dá partida e as luzes estão fracas", "Bateria"], ["O carro puxa para um lado sozinho", "Alinhamento"],
  ["A marcha arranha ao trocar", "Embreagem"], ["A luz do óleo acendeu no painel", "Óleo do motor"],
  ["O pneu murcha toda semana", "Pneu furado"], ["Fumaça escura saindo do escapamento", "Filtro de ar"],
], "do carro", { emoji: "🚗", cor: "#6F9DB8", cenario: "concessionaria" });
const motokaze = diagnostico([
  ["A corrente faz barulho e pula", "Corrente"], ["A moto morre no semáforo", "Vela de ignição"],
  ["O freio da frente está esponjoso", "Fluido de freio"], ["A moto vibra muito acima de 60 km/h", "Balanceamento da roda"],
  ["O farol pisca sozinho", "Fiação do farol"], ["Demora para pegar de manhã", "Bateria"],
  ["Cheiro de gasolina perto do tanque", "Mangueira de combustível"], ["A embreagem escorrega na subida", "Cabo da embreagem"],
], "da moto", { emoji: "🏍️", cor: "#D58E6B", cenario: "motokaze" });

// Cafeteria, Casa de chá, Floricultura, Confeitaria, Bubble tea, Hangar, Boutique, Galeria e Lavanderia foram refeitos em
// 27/11/2026 e moram em jogos-atendimento.ts (registram-se lá).
// Konbini, ramen, lanchonete, izakaya, restaurante, pet shop, brinquedos e games (lotes 2 e 3) também moram lá.
export const JOGOS: Record<string, Jogo> = {
  prefeitura, hospital, delegacia, banco, escola, universidade,
  salao, livraria, hotel, padaria, sushi, academia,
  farmacia, shopping, mercado, estacao, chocolateria, doceria,
  jornal, concessionaria, motokaze,
};
registrarJogos(JOGOS);
