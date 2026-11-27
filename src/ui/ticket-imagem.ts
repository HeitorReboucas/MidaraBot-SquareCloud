// 🎫 TICKET em imagem (pedido do dono, 27/11/2026): uma faixa deitada e baixa (1200 × 290), como um banner, no topo
// da mensagem do caso (dentro do tópico privado) e no aviso do 🚨・denúncias da equipe:
//   - o medalhão com o emoji do tipo (🚨 Denúncia, 📜 Ficha, 🤝 Parceria, 💌 Dúvida);
//   - "TICKET ・ CASO #…", o nome do tipo e a linha do sigilo;
//   - pílulas: quem abriu e quando; encerrado, quem encerrou e quando vai na linha de baixo do título;
//   - o selo da situação à direita: ABERTO (verde) ou ENCERRADO (cinza, com o cadeado).
// Recebe dados prontos; não lê nenhum sistema.

import { brilho, sakura, texto, tom } from "./banner.ts";
import { escrever, porIcone } from "./celular-kit.ts";
import { LARGURA, PAD, VERDE, cartao, fechar, larguraDaPilula, novaTela, pilula } from "./painel-kit.ts";

export interface DadosDoTicket {
  /** Cor do cartão (central no tópico, staff/sucesso no aviso). */
  cor: number;
  tipo: { emoji: string; nome: string };
  /** "#48213" (o fim do id do tópico). */
  caso: string;
  /** Nome de quem abriu (sem menção: a imagem não marca ninguém). */
  quem: string;
  /** "27/11/2026 às 14:32" (horário de Brasília). */
  abertoEm: string;
  status: "aberto" | "encerrado";
  encerrado?: { por: string; em: string } | null;
}

export const ALTURA_DO_TICKET = 290;
const R = Math.round;
const CINZA = "#7D7280";

export async function desenharTicket(d: DadosDoTicket): Promise<Buffer> {
  const t = novaTela(d.cor);
  const A = ALTURA_DO_TICKET;
  const aberto = d.status === "aberto";
  // Cartão único que ocupa a faixa.
  t.svg.push(cartao(t, PAD, 22, LARGURA - 2 * PAD, A - 50, 34));

  // Medalhão do tipo (encerrado: o aro fica cinza).
  const mx = PAD + 118, my = A / 2 - 6, mr = 86;
  const aro = aberto ? t.cor : tom(CINZA, 0.25);
  t.svg.push(
    `<circle cx="${mx}" cy="${my}" r="${mr + 10}" fill="${tom(aro, 0.55)}"/>`,
    `<circle cx="${mx}" cy="${my}" r="${mr}" fill="#FFFFFF" stroke="${aro}" stroke-width="6"/>`,
    `<circle cx="${mx}" cy="${my}" r="${mr - 12}" fill="none" stroke="${tom(aro, 0.4)}" stroke-width="2" stroke-dasharray="6 5"/>`,
    sakura(mx + mr - 6, my - mr + 14, 20, 15, tom(t.cor, 0.3), "#FFFFFF"),
    brilho(mx - mr + 8, my + mr - 22, 10, tom(t.cor, 0.2)),
  );
  await porIcone(t, d.tipo.emoji, 104, mx - 52, my - 52, !aberto);

  // Selo da situação (canto de cima à direita).
  const selo = aberto ? "ABERTO" : "ENCERRADO";
  const corSelo = aberto ? VERDE : CINZA;
  const st = await texto(selo, 22, "#FFFFFF", 3);
  const sl = st.w + 34 + 40;
  const sx = LARGURA - PAD - 28 - sl, sy = 50;
  t.svg.push(`<rect x="${sx}" y="${sy}" width="${sl}" height="48" rx="24" fill="${corSelo}"/>`,
    `<rect x="${sx + 5}" y="${sy + 5}" width="${sl - 10}" height="38" rx="19" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.75"/>`);
  await porIcone(t, aberto ? "🔓" : "🔒", 28, sx + 16, sy + 10);
  t.pecas.push({ input: st.input, left: R(sx + 52), top: R(sy + 24 - st.h / 2) });

  // Título.
  const tx = PAD + 236;
  const maxTitulo = sx - tx - 20;
  await escrever(t, `TICKET ・ CASO ${d.caso}`, 16, t.suave, tx, 52, maxTitulo, 3);
  await escrever(t, d.tipo.nome, 50, aberto ? t.escuro : tom(CINZA, -0.35), tx, 76, maxTitulo);
  const linha = aberto ? "Tópico privado: só quem abriu e a equipe veem"
    : d.encerrado ? `Encerrado por ${d.encerrado.por} em ${d.encerrado.em}` : "Caso resolvido: o tópico foi trancado e arquivado";
  if (!aberto) await porIcone(t, "🔒", 24, tx, 140);
  await escrever(t, linha, 19, t.suave, tx + (aberto ? 0 : 32), 142, LARGURA - PAD - 28 - tx - (aberto ? 0 : 32));

  // Pílulas de baixo: quem abriu e quando (quem encerrou fica na linha de cima).
  const fim = LARGURA - PAD - 28;
  const pilulas: { emoji: string; texto: string }[] = [
    { emoji: "👤", texto: `Aberto por ${d.quem}` },
    { emoji: "🕐", texto: `Aberto em ${d.abertoEm}` },
  ];
  const gap = 10;
  const livre = fim - tx - gap * (pilulas.length - 1);
  // Cada uma do tamanho do texto; se não couberem, as longas dividem o que sobra (e só elas encolhem).
  const naturais = await Promise.all(pilulas.map((p) => larguraDaPilula(p.emoji, p.texto, 18, 38, 2000)));
  const ordem = naturais.map((w, i) => ({ w, i })).sort((a, b) => a.w - b.w);
  const larguras = naturais.slice();
  let sobra = livre;
  for (const [n, { w, i }] of ordem.entries()) {
    larguras[i] = Math.min(w, sobra / (ordem.length - n));
    sobra -= larguras[i]!;
  }
  let px = tx;
  for (const [i, p] of pilulas.entries()) {
    // `max` é a largura do TEXTO: tira o ícone e as margens da pílula.
    const l = await pilula(t, p.emoji, p.texto, px, 192, { tam: 18, altura: 38, max: Math.max(40, larguras[i]! - 26 - 8 - 28) });
    px += l + gap;
  }
  return fechar(t, A);
}

/** Texto alternativo da imagem. */
export function descricaoDoTicket(d: DadosDoTicket): string {
  return [`Ticket ${d.caso}: ${d.tipo.nome}`, `aberto por ${d.quem} em ${d.abertoEm}`,
    d.encerrado ? `encerrado por ${d.encerrado.por} em ${d.encerrado.em}` : d.status === "aberto" ? "aberto" : "encerrado"].join(" ・ ");
}
