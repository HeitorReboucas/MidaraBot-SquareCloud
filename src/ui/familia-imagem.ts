// 🌳 FAMÍLIA, 👶 FILHOS ESPERANDO e 🏆 SHIPS em imagem (pedido do dono, 27/11/2026: "faltou imagens nos botões dentro das
// relações"; deitadas, 1200 de largura, como a do /perfil). Kit em painel-kit.ts; os dados chegam prontos de
// relacionamentos-telas.ts (este arquivo não lê sistema nenhum).
//   - desenharArvore: as gerações em faixas (avós → pais e sogros → irmãos, VOCÊ, cônjuges e cunhados → filhos e
//     enteados → netos), um cartãozinho por pessoa (retrato, nome, papel e raça) e as linhas entre as faixas.
//   - desenharVagas: um cartão por filho esperando (pais, raça, família, selos; até 6, o resto vira "e mais N") e a regra.
//   - desenharAssumir: a confirmação de assumir um filho: o filho (raça, atributos, traços) e a herança do personagem de
//     agora (o que passa, com os números, e o que fica para trás), com a faixa "pode / não pode".
//   - desenharShips: o pódio dos 3 mais shippados e a lista do 4º ao 10º.

import { brilho, sakura, tom } from "./banner.ts";
import { escrever, escreverDireita, escreverParagrafo, linhaQueCabe, porIcone, recorte, type Tela } from "./celular-kit.ts";
import { LARGURA, PAD, UTIL, VERDE, VERMELHO, barraSvg, cabecalho, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

export interface PessoaNaArvore {
  nome: string;
  /** "Pai/mãe", "Cônjuge"... */
  papel: string;
  emoji: string;
  raca: string | null;
  foto: string | null;
  /** Personagem antigo (virou NPC na troca de personagem). */
  npc: boolean;
  voce?: boolean;
}

/** Retrato redondo com aro (sem foto: o emoji num fundo da cor). */
async function retrato(t: Tela, foto: string | null, emoji: string, cx: number, cy: number, raio: number, aro: string): Promise<void> {
  t.svg.push(`<circle cx="${cx}" cy="${cy}" r="${raio + 4}" fill="${aro}"/>`);
  const img = await recorte(foto, emoji, t.cor, raio * 2, raio * 2, raio);
  t.pecas.push({ input: img, left: Math.round(cx - raio), top: Math.round(cy - raio) });
}

/** Cartão vazio gentil (ícone grande e uma frase). */
async function vazio(t: Tela, y: number, emoji: string, frase: string, sub: string): Promise<number> {
  const a = 230;
  t.svg.push(cartao(t, PAD, y, UTIL, a, 30), sakura(LARGURA / 2 + 80, y + 50, 22, 15, tom(t.cor, 0.4), "#FFFFFF", 0.8));
  await porIcone(t, emoji, 92, LARGURA / 2 - 46, y + 26);
  const f = await linhaQueCabe(frase, 24, UTIL - 80, t.escuro);
  t.pecas.push({ input: f.input, left: Math.round(LARGURA / 2 - f.w / 2), top: y + 136 });
  const s = await linhaQueCabe(sub, 19, UTIL - 80, t.suave);
  t.pecas.push({ input: s.input, left: Math.round(LARGURA / 2 - s.w / 2), top: y + 178 });
  return y + a;
}

// ---------------- 🌳 Árvore ----------------

export interface Arvore {
  titulo: string;
  sub: string;
  chips: readonly { emoji: string | null; texto: string }[];
  /** As faixas, de cima (avós) para baixo (netos); faixa vazia não entra. A faixa de "você" tem `voce: true` numa pessoa. */
  faixas: readonly (readonly PessoaNaArvore[])[];
  /**
   * Quem desce de quem, pelos PAPÉIS ([papéis de cima, papéis de baixo]): só liga faixas vizinhas. Assim os pais ligam a você e
   * aos irmãos, e não ao cônjuge (os pais dele são os sogros).
   */
  ligacoes: readonly (readonly [readonly string[], readonly string[]])[];
  /** Os dois papéis de um casal lado a lado (você e o cônjuge): ganham o 💞 entre os cartões. */
  uniao?: readonly [string, string];
}

const ALTURA_DO_NO = 92;
const PASSO_DA_FAIXA = ALTURA_DO_NO + 40;
const MAX_POR_FAIXA = 6;

interface NoDesenhado { papel: string; cx: number; faixa: number; x: number; l: number }

export async function desenharArvore(corNumero: number, p: Arvore): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "🌳", p.titulo, p.sub, p.chips)) + 26;
  const faixas = p.faixas.filter((f) => f.length);
  const sozinho = faixas.length === 1 && faixas[0]!.length === 1;
  const nos: NoDesenhado[] = [];
  const topos: number[] = [];
  for (const [k, f] of faixas.entries()) {
    const mostrar = f.length > MAX_POR_FAIXA ? f.slice(0, MAX_POR_FAIXA - 1) : f;
    const mais = f.length - mostrar.length;
    const n = mostrar.length + (mais ? 1 : 0);
    const gap = 30;
    const l = Math.min(260, (UTIL - gap * (n - 1)) / n);
    const total = n * l + (n - 1) * gap;
    const x0 = LARGURA / 2 - total / 2;
    for (const [j, pe] of mostrar.entries()) {
      const x = x0 + j * (l + gap);
      nos.push({ papel: pe.papel, cx: x + l / 2, faixa: k, x, l });
      t.svg.push(cartao(t, x, y, l, ALTURA_DO_NO, 22, pe.voce ? t.cor : pe.npc ? "#CDBFC7" : undefined));
      const raio = 32;
      const rx = x + 16 + raio;
      const ry = y + ALTURA_DO_NO / 2;
      await retrato(t, pe.npc ? null : pe.foto, pe.npc ? "🕊️" : "👤", rx, ry, raio, pe.voce ? t.cor : tom(t.cor, 0.6));
      // O selo do papel (👪 pai/mãe, 💒 cônjuge, 👶 filho...) no canto do retrato.
      t.svg.push(`<circle cx="${rx + raio - 4}" cy="${ry + raio - 4}" r="15" fill="#FFFFFF" stroke="${tom(t.cor, 0.5)}" stroke-width="2"/>`);
      await porIcone(t, pe.emoji, 20, rx + raio - 14, ry + raio - 14);
      const tx = x + 16 + 2 * raio + 16;
      const larg = x + l - 12 - tx;
      await escrever(t, pe.nome, 20, pe.npc ? "#8F8089" : t.escuro, tx, y + 14, larg);
      await escrever(t, pe.papel, 16, pe.voce ? t.cor : t.suave, tx, y + 44, larg);
      if (pe.raca || pe.npc) await escrever(t, [pe.raca, pe.npc ? "antigo" : null].filter(Boolean).join(" ・ "), 16, "#8F8089", tx, y + 66, larg);
    }
    if (mais) {
      const x = x0 + mostrar.length * (l + gap);
      t.svg.push(`<rect x="${x}" y="${y}" width="${l}" height="${ALTURA_DO_NO}" rx="22" fill="#FFFFFF" opacity="0.6" stroke="${tom(t.cor, 0.2)}" stroke-width="3" stroke-dasharray="9 7"/>`);
      const m = await linhaQueCabe(`+${mais}`, 30, l - 20, t.escuro);
      t.pecas.push({ input: m.input, left: Math.round(x + l / 2 - m.w / 2), top: Math.round(y + ALTURA_DO_NO / 2 - m.h / 2) });
    }
    topos.push(y);
    y += PASSO_DA_FAIXA;
  }
  // As linhas: um "pente" por ligação (barra horizontal e um dente por cartão), por baixo dos cartões. Duas ligações entre as
  // mesmas faixas ficam em alturas um pouco diferentes para não virarem uma barra só.
  const linhas: string[] = [];
  const cor = tom(t.cor, 0.15);
  const reta = (d: string) => linhas.push(`<path d="${d}" stroke="${cor}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
  const porVao = new Map<number, number>();
  for (const [cima, baixo] of p.ligacoes) {
    const de = nos.filter((no) => cima.includes(no.papel));
    const para = nos.filter((no) => baixo.includes(no.papel));
    if (!de.length || !para.length) continue;
    const fd = de[0]!.faixa;
    const fp = para[0]!.faixa;
    if (fp !== fd + 1 || de.some((no) => no.faixa !== fd) || para.some((no) => no.faixa !== fp)) continue;
    const vez = porVao.get(fp) ?? 0;
    porVao.set(fp, vez + 1);
    const meio = topos[fp]! - 22 + (vez % 2 ? 10 : 0) - (vez > 1 ? 10 : 0);
    const xs = [...de, ...para].map((no) => no.cx);
    if (Math.max(...xs) - Math.min(...xs) > 1) reta(`M${Math.min(...xs)} ${meio} H${Math.max(...xs)}`);
    for (const no of de) reta(`M${no.cx} ${topos[fd]! + ALTURA_DO_NO} V${meio}`);
    for (const no of para) reta(`M${no.cx} ${meio} V${topos[fp]!}`);
  }
  t.svg.unshift(...linhas);
  // O casal: 💞 entre os dois cartões, numa bolinha branca.
  if (p.uniao) {
    const [a, b] = p.uniao;
    for (const na of nos.filter((no) => no.papel === a)) {
      const nb = nos.find((no) => no.papel === b && no.faixa === na.faixa && Math.abs(no.x - (na.x + na.l)) < 40);
      if (!nb) continue;
      const cx = (na.x + na.l + nb.x) / 2;
      const cy = topos[na.faixa]! + ALTURA_DO_NO / 2;
      t.svg.push(`<circle cx="${cx}" cy="${cy}" r="19" fill="#FFFFFF" stroke="${t.cor}" stroke-width="3"/>`);
      await porIcone(t, "💞", 26, cx - 13, cy - 13);
    }
  }
  y -= PASSO_DA_FAIXA - ALTURA_DO_NO;
  if (sozinho) y = await vazio(t, y + 26, "🌱", "Sua árvore começa aqui", "Case-se, tenha filhos ou assuma um filho esperando: a família aparece nesta tela");
  return fechar(t, y + 34);
}

// ---------------- 👶 Filhos esperando ----------------

export interface VagaNoPainel {
  /** Os pais: "Akemi Kurogane & Hana Sato". */
  pais: string;
  raca: { emoji: string; nome: string } | null;
  familia: string | null;
  selos: readonly { emoji: string; texto: string; alerta?: boolean }[];
}

const ALTURA_DA_VAGA = 200;

export async function desenharVagas(corNumero: number, p: { titulo: string; sub: string; regra: string; vagas: readonly VagaNoPainel[]; mais: number }): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "👶", p.titulo, p.sub, [{ emoji: "👶", texto: String(p.vagas.length + p.mais) }])) + 18;
  // A regra, num recado.
  const ar = 78;
  t.svg.push(`<rect x="${PAD}" y="${y}" width="${UTIL}" height="${ar}" rx="22" fill="#FFF6E2" stroke="#E2A93B" stroke-width="3"/>`);
  await porIcone(t, "🔄", 40, PAD + 20, y + ar / 2 - 20);
  await escreverParagrafo(t, p.regra, 18, "#7A5A1E", PAD + 74, y + 12, UTIL - 96, ar - 18);
  y += ar + 18;
  if (!p.vagas.length) return fechar(t, (await vazio(t, y, "🍼", "Nenhum filho esperando agora", "Quando um casal tiver um filho, a vaga aparece aqui para quem quiser assumir")) + 34);
  const gap = 16;
  const l = (UTIL - 2 * gap) / 3;
  for (const [n, v] of p.vagas.entries()) {
    const x = PAD + (n % 3) * (l + gap);
    const yy = y + Math.floor(n / 3) * (ALTURA_DA_VAGA + gap);
    t.svg.push(cartao(t, x, yy, l, ALTURA_DA_VAGA, 24));
    t.svg.push(`<circle cx="${x + 54}" cy="${yy + 56}" r="38" fill="${tom(t.cor, 0.8)}"/>`, brilho(x + 88, yy + 24, 8, t.cor, 0.8));
    await porIcone(t, "👶", 56, x + 26, yy + 28);
    if (v.raca) await porIcone(t, v.raca.emoji, 30, x + 70, yy + 70);
    const tx = x + 108;
    const larg = x + l - 14 - tx;
    await escrever(t, "FILHO(A) DE", 16, t.suave, tx, yy + 14, larg, 1);
    await escrever(t, v.pais, 20, t.escuro, tx, yy + 36, larg);
    await escrever(t, v.raca?.nome ?? "raça a definir", 18, t.escuro, tx, yy + 66, larg);
    await escrever(t, v.familia ? `família ${v.familia}` : "sem sobrenome ainda", 17, "#8F8089", tx, yy + 92, larg);
    // Os selos: lado a lado enquanto couber, senão na linha de baixo (no máximo 2).
    let sx = x + 16;
    let sy = yy + 126;
    for (const s of v.selos.slice(0, 2)) {
      const ls = await larguraDaPilula(s.emoji, s.texto, 16, 30, l - 70);
      if (sx > x + 16 && sx + ls > x + l - 14) { sx = x + 16; sy += 34; }
      await pilula(t, s.emoji, s.texto, sx, sy, { tam: 16, altura: 30, max: l - 70, fundo: s.alerta ? "#FCE6EA" : tom(t.cor, 0.84), cor: s.alerta ? "#C2415B" : t.escuro });
      sx += ls + 8;
    }
    if (!v.selos.length) await pilula(t, "✅", "livre para assumir", x + 16, sy, { tam: 16, altura: 30, fundo: "#E9F7EE", cor: "#3F9A62" });
  }
  y += Math.ceil(p.vagas.length / 3) * (ALTURA_DA_VAGA + gap) - gap;
  if (p.mais) {
    const m = await linhaQueCabe(`e mais ${p.mais}: veja no menu`, 18, UTIL, t.suave);
    t.pecas.push({ input: m.input, left: Math.round(LARGURA / 2 - m.w / 2), top: y + 12 });
    y += 40;
  }
  return fechar(t, y + 34);
}

// ---------------- 👶 Assumir um filho (a confirmação) ----------------

export interface Assumir {
  titulo: string;
  sub: string;
  chips: readonly { emoji: string | null; texto: string }[];
  /** O filho: a raça (com o destaque), a família e os atributos com que começa (inicial → o máximo possível). */
  raca: { emoji: string; nome: string; destaque: string } | null;
  atributos: readonly { emoji: string; nome: string; inicial: number; maximo: number }[];
  tracos: readonly { emoji: string; nome: string; bom: boolean }[];
  /** A herança do personagem de agora: o que passa (com valor) e o que fica para trás. */
  quem: string;
  passa: readonly { emoji: string; rotulo: string; valor: string; cor?: string }[];
  ficam: readonly { emoji: string; rotulo: string }[];
  /** A faixa de baixo: pode (verde) ou o que impede (vermelho). */
  situacao: { ok: boolean; emoji: string; texto: string };
}

export async function desenharAssumir(corNumero: number, p: Assumir): Promise<Buffer> {
  const t = novaTela(corNumero);
  const y = (await cabecalho(t, "👶", p.titulo, p.sub, p.chips)) + 20;
  const gap = 20;
  const le = 470;
  const ld = UTIL - le - gap;
  // Os dois cartões têm a altura do mais alto: desenha o conteúdo e põe os cartões por baixo no fim (no índice guardado).
  const fundoDosCartoes = t.svg.length;
  // ---- O filho ----
  const xe = PAD;
  t.svg.push(brilho(xe + le - 34, y + 34, 10, t.cor, 0.7));
  t.svg.push(`<circle cx="${xe + 74}" cy="${y + 74}" r="50" fill="${tom(t.cor, 0.8)}"/>`);
  await porIcone(t, "👶", 70, xe + 39, y + 39);
  if (p.raca) {
    t.svg.push(`<circle cx="${xe + 112}" cy="${y + 112}" r="22" fill="#FFFFFF" stroke="${tom(t.cor, 0.5)}" stroke-width="2"/>`);
    await porIcone(t, p.raca.emoji, 30, xe + 97, y + 97);
  }
  await escrever(t, "O FILHO", 16, t.suave, xe + 146, y + 26, le - 170, 1);
  await escrever(t, p.raca?.nome ?? "raça a definir", 28, t.escuro, xe + 146, y + 48, le - 170);
  if (p.raca) await escreverParagrafo(t, p.raca.destaque, 16, "#8F8089", xe + 146, y + 88, le - 170, 44);
  let ya = y + 146;
  await escrever(t, "Começa com  ・  pode chegar a", 16, t.suave, xe + 24, ya, le - 48);
  ya += 30;
  const maior = Math.max(1, ...p.atributos.map((x) => x.maximo));
  for (const at of p.atributos) {
    await porIcone(t, at.emoji, 26, xe + 24, ya);
    await escrever(t, at.nome, 18, t.escuro, xe + 58, ya + 2, 110);
    const bx = xe + 168;
    const bl = le - 168 - 84;
    t.svg.push(barraSvg(bx, ya + 8, bl, 14, at.maximo / maior, tom(t.cor, 0.7), "#F1ECEF"), barraSvg(bx, ya + 8, bl, 14, at.inicial / maior, t.cor, "none"));
    await escreverDireita(t, `${at.inicial} → ${at.maximo}`, 17, t.escuro, xe + le - 22, ya + 3, 80);
    ya += 38;
  }
  ya += 8;
  let px = xe + 24;
  for (const tr of p.tracos) {
    const lp = await larguraDaPilula(tr.emoji, tr.nome, 15, 30, 150);
    if (px + lp > xe + le - 20) { px = xe + 24; ya += 36; }
    await pilula(t, tr.emoji, tr.nome, px, ya, { tam: 15, altura: 30, max: 150, fundo: tr.bom ? "#E9F7EE" : "#FCE6EA", cor: tr.bom ? VERDE : VERMELHO });
    px += lp + 8;
  }
  // ---- A herança ----
  const xd = PAD + le + gap;
  const fimDoFilho = ya + (p.tracos.length ? 30 : 0);
  await porIcone(t, "📜", 34, xd + 22, y + 20);
  await escrever(t, `A herança de ${p.quem}`, 22, t.escuro, xd + 66, y + 24, ld - 90);
  let yd = y + 72;
  for (const it of p.passa) {
    t.svg.push(`<rect x="${xd + 18}" y="${yd}" width="${ld - 36}" height="46" rx="16" fill="${tom(t.cor, 0.9)}"/>`);
    await porIcone(t, it.emoji, 28, xd + 30, yd + 9);
    await escrever(t, it.rotulo, 18, t.escuro, xd + 70, yd + 12, ld - 300);
    await escreverDireita(t, it.valor, 18, it.cor ?? t.escuro, xd + ld - 32, yd + 12, 260);
    yd += 54;
  }
  yd += 6;
  await escrever(t, "Fica para trás (não passa ao filho)", 16, t.suave, xd + 22, yd, ld - 44);
  yd += 30;
  px = xd + 22;
  for (const f of p.ficam) {
    const lp = await larguraDaPilula(f.emoji, f.rotulo, 16, 32, 220);
    if (px + lp > xd + ld - 18) { px = xd + 22; yd += 40; }
    const x0 = px;
    await pilula(t, f.emoji, f.rotulo, px, yd, { tam: 16, altura: 32, max: 220, fundo: "#F1ECEF", cor: "#8F8089" });
    t.svg.push(`<path d="M${x0 + 44} ${yd + 17} H${x0 + lp - 12}" stroke="#B8A9B2" stroke-width="2" opacity="0.9"/>`);
    px += lp + 8;
  }
  const a = Math.max(fimDoFilho, yd + 32) + 24 - y;
  t.svg.splice(fundoDosCartoes, 0, cartao(t, xe, y, le, a, 28), cartao(t, xd, y, ld, a, 28));
  // ---- A faixa de baixo ----
  const yf = y + a + 18;
  const af = 62;
  const [fundo, borda, tinta] = p.situacao.ok ? ["#E9F7EE", VERDE, "#2F6E48"] : ["#FCE6EA", VERMELHO, "#9A2F45"];
  t.svg.push(`<rect x="${PAD}" y="${yf}" width="${UTIL}" height="${af}" rx="22" fill="${fundo}" stroke="${borda}" stroke-width="3"/>`);
  await porIcone(t, p.situacao.emoji, 34, PAD + 20, yf + af / 2 - 17);
  await escrever(t, p.situacao.texto, 19, tinta, PAD + 68, yf + af / 2 - 13, UTIL - 90);
  return fechar(t, yf + af + 30);
}

// ---------------- 🏆 Ships ----------------

export interface ShipNoPainel {
  nome: string;
  a: { nome: string; foto: string | null };
  b: { nome: string; foto: string | null };
  torcida: number;
}

const MEDALHA = ["🥇", "🥈", "🥉"] as const;
const COR_DA_MEDALHA = ["#E2A93B", "#A9B4C2", "#C98A5A"] as const;

export async function desenharShips(corNumero: number, p: { titulo: string; sub: string; ships: readonly ShipNoPainel[] }): Promise<Buffer> {
  const t = novaTela(corNumero);
  let y = (await cabecalho(t, "🏆", p.titulo, p.sub, [{ emoji: "💘", texto: `top ${Math.min(10, p.ships.length)}` }])) + 22;
  if (!p.ships.length) return fechar(t, (await vazio(t, y, "💘", "Ninguém shippou ninguém ainda", "Abra o /perfil de alguém, toque em Relação e escolha com quem shippar")) + 34);
  const fas = (n: number) => `${n} ${n === 1 ? "fã" : "fãs"}`;
  // Pódio: o 1º no meio e mais alto.
  const podio = p.ships.slice(0, 3);
  const gap = 18;
  const l = (UTIL - 2 * gap) / 3;
  const ordem = podio.length === 3 ? [1, 0, 2] : podio.map((_, k) => k);
  const altura = 236;
  for (const [col, k] of ordem.entries()) {
    const s = podio[k]!;
    const x = PAD + (podio.length === 3 ? col : col + (3 - podio.length) / 2) * (l + gap);
    const yy = y + (k === 0 ? 0 : 22);
    const a = altura;
    t.svg.push(cartao(t, x, yy, l, a, 28, COR_DA_MEDALHA[k]));
    if (k === 0) t.svg.push(brilho(x + 30, yy + 30, 11, COR_DA_MEDALHA[0]), brilho(x + l - 30, yy + 44, 8, COR_DA_MEDALHA[0]));
    const cx = x + l / 2;
    const raio = 46;
    await retrato(t, s.a.foto, "👤", cx - 40, yy + 66, raio, t.cor);
    await retrato(t, s.b.foto, "👤", cx + 40, yy + 66, raio, t.cor);
    await porIcone(t, MEDALHA[k], 44, x + 14, yy + 12);
    await porIcone(t, "💘", 34, cx - 17, yy + 94);
    const nome = await linhaQueCabe(s.nome, 26, l - 30, t.escuro);
    t.pecas.push({ input: nome.input, left: Math.round(cx - nome.w / 2), top: yy + 132 });
    const casal = await linhaQueCabe(`${s.a.nome} & ${s.b.nome}`, 17, l - 30, t.suave);
    t.pecas.push({ input: casal.input, left: Math.round(cx - casal.w / 2), top: yy + 168 });
    const lp = await larguraDaPilula("💗", fas(s.torcida), 17, 34);
    await pilula(t, "💗", fas(s.torcida), cx - lp / 2, yy + a - 46, { tam: 17, altura: 34 });
  }
  y += altura + 22 + 20;
  // Do 4º ao 10º, em duas colunas.
  const resto = p.ships.slice(3, 10);
  const lr = (UTIL - gap) / 2;
  const ar = 74;
  for (const [n, s] of resto.entries()) {
    const x = PAD + (n % 2) * (lr + gap);
    const yy = y + Math.floor(n / 2) * (ar + 12);
    t.svg.push(cartao(t, x, yy, lr, ar, 22));
    const pos = await linhaQueCabe(`${n + 4}º`, 22, 50, t.suave);
    t.pecas.push({ input: pos.input, left: Math.round(x + 34 - pos.w / 2), top: Math.round(yy + ar / 2 - pos.h / 2) });
    await retrato(t, s.a.foto, "👤", x + 90, yy + ar / 2, 24, tom(t.cor, 0.5));
    await retrato(t, s.b.foto, "👤", x + 128, yy + ar / 2, 24, tom(t.cor, 0.5));
    const f = await escreverDireita(t, fas(s.torcida), 18, t.escuro, x + lr - 20, yy + ar / 2 - 12);
    const larg = x + lr - 20 - f.w - 16 - (x + 166);
    await escrever(t, s.nome, 20, t.escuro, x + 166, yy + 12, larg);
    await escrever(t, `${s.a.nome} & ${s.b.nome}`, 16, t.suave, x + 166, yy + 42, larg);
  }
  if (resto.length) y += Math.ceil(resto.length / 2) * (ar + 12) - 12;
  else y -= 20;
  return fechar(t, y + 34);
}
