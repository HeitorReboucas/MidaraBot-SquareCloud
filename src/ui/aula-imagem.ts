// 🧑‍🏫 O CARTÃO DA AULA entre jogadores em imagem (pedido de 02/12/2026: as telas do combate). A mensagem pública no canal da aula
// muda de estado e a imagem acompanha: o convite (preço e quem precisa aceitar), a aula começada (as 3 trocas de RP), a concluída
// (aprendeu, o professor recebeu), a que falhou (magia sem dom) e a devolvida/recusada/cancelada. Os dois retratos ligados por um
// caminho tracejado com o que se ensina no meio (o grimório da escola ou a técnica). Recebe tudo pronto de artes-marciais-telas.ts.

import { brilho, tom } from "./banner.ts";
import { escrever, linhaQueCabe, porIcone, recorte, type Tela } from "./celular-kit.ts";
import { PAD, UTIL, cabecalho, cartao, fechar, novaTela } from "./painel-kit.ts";

export type EstadoDaAula = "convite" | "comecou" | "concluida" | "falhou" | "devolvida" | "recusada" | "cancelada" | "expirou";
export interface AulaNaTela {
  professor: { nome: string; foto: string | null };
  aluno: { nome: string; foto: string | null };
  /** O que se ensina: o ícone (grimório ou técnica), o nome e "Magia"/"Técnica". */
  aula: { emoji: string; nome: string; tipo: string };
  preco: string;
  estado: EstadoDaAula;
  /** Aula começada: as trocas feitas e o total. */
  trocas?: { feitas: number; total: number };
  /** Frase do estado ("Rin aprendeu Jab!", "o dinheiro voltou"). */
  frase: string;
}

const CORES: Record<EstadoDaAula, string> = {
  convite: "#8A6FD1", comecou: "#4FAE74", concluida: "#E0A93B", falhou: "#C98B9E", devolvida: "#9A8FA0", recusada: "#9A8FA0", cancelada: "#9A8FA0", expirou: "#9A8FA0",
};
const TITULOS: Record<EstadoDaAula, string> = {
  convite: "Convite de aula", comecou: "A aula começou!", concluida: "Aula concluída", falhou: "A aula não pegou", devolvida: "Aula devolvida",
  recusada: "Aula recusada", cancelada: "Aula cancelada", expirou: "Convite expirado",
};

async function pessoa(t: Tela, p: { nome: string; foto: string | null }, papel: string, cor: string, cx: number, cy: number, apagada: boolean): Promise<void> {
  const r = 86;
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r + 8}" fill="#FFFFFF"/><circle cx="${cx}" cy="${cy}" r="${r + 5}" fill="${cor}"/>`);
  t.pecas.push({ input: await recorte(p.foto, "👤", cor, r * 2, r * 2, r), left: Math.round(cx - r), top: Math.round(cy - r) });
  if (apagada) t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFFFFF" opacity="0.45"/>`);
  const nm = await linhaQueCabe(p.nome.split(" ")[0]!, 24, 240, tom(cor, -0.6));
  t.pecas.push({ input: nm.input, left: Math.round(cx - nm.w / 2), top: Math.round(cy + r + 14) });
  const pp = await linhaQueCabe(papel, 15, 240, tom(cor, -0.35));
  t.pecas.push({ input: pp.input, left: Math.round(cx - pp.w / 2), top: Math.round(cy + r + 46) });
}

export async function desenharAula(corNumero: number, a: AulaNaTela): Promise<Buffer> {
  const t = novaTela(corNumero);
  const cor = CORES[a.estado];
  const fechada = ["devolvida", "recusada", "cancelada", "expirou"].includes(a.estado);
  let y = (await cabecalho(t, "rp:mag_professor", TITULOS[a.estado], `${a.aula.tipo} ・ RP neste canal`, [{ emoji: "💴", texto: a.preco }])) + 18;
  const A = 330;
  t.svg.push(cartao(t, PAD, y, UTIL, A, 30, cor), `<rect x="${PAD + 3}" y="${y + 3}" width="${UTIL - 6}" height="${A - 6}" rx="27" fill="${tom(cor, 0.88)}" opacity="0.75"/>`);
  const ex = PAD + 170, dx = PAD + UTIL - 170, cy = y + 130;
  // O caminho tracejado de quem ensina a quem aprende.
  t.svg.push(`<path d="M ${ex + 100} ${cy} C ${ex + 220} ${cy - 70}, ${dx - 220} ${cy - 70}, ${dx - 100} ${cy}" fill="none" stroke="${tom(cor, -0.2)}" stroke-width="5" stroke-dasharray="14 10" stroke-linecap="round"/>`);
  await pessoa(t, a.professor, "ensina", cor, ex, cy, fechada);
  await pessoa(t, a.aluno, a.estado === "concluida" ? "aprendeu" : "aprende", cor, dx, cy, fechada);
  // O que se ensina, no meio.
  const mx = PAD + UTIL / 2;
  t.svg.push(`<circle cx="${mx}" cy="${cy - 20}" r="74" fill="#FFFFFF" stroke="${cor}" stroke-width="5"/>`);
  await porIcone(t, a.aula.emoji, 100, mx - 50, cy - 70, fechada);
  if (a.estado === "concluida") t.svg.push(brilho(mx + 70, cy - 90, 14, "#F2B33D"), brilho(mx - 78, cy + 30, 9, "#F2B33D"));
  const nm = await linhaQueCabe(a.aula.nome, 26, 420, tom(cor, -0.6));
  t.pecas.push({ input: nm.input, left: Math.round(mx - nm.w / 2), top: Math.round(cy + 64) });
  // As trocas de RP (aula começada).
  if (a.trocas) {
    const n = a.trocas.total;
    const passo = 46;
    const x0 = mx - ((n - 1) * passo) / 2;
    for (let k = 0; k < n; k++) {
      const feita = k < a.trocas.feitas;
      t.svg.push(`<circle cx="${x0 + k * passo}" cy="${cy + 122}" r="15" fill="${feita ? cor : "#FFFFFF"}" stroke="${tom(cor, -0.25)}" stroke-width="3"/>`);
    }
    const tr = await linhaQueCabe(`${a.trocas.feitas}/${n} trocas de RP`, 15, 300, tom(cor, -0.45));
    t.pecas.push({ input: tr.input, left: Math.round(mx - tr.w / 2), top: Math.round(cy + 146) });
  }
  y += A + 14;
  // A frase do estado.
  t.svg.push(`<rect x="${PAD}" y="${y}" width="${UTIL}" height="58" rx="29" fill="${tom(cor, -0.35)}"/>`);
  await escrever(t, a.frase, 20, "#FFFFFF", PAD + 30, y + 16, UTIL - 60);
  y += 58 + 14;
  return fechar(t, y + 8);
}
