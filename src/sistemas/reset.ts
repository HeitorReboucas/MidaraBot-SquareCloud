// RESET TOTAL de uma pessoa (pedido do dono, 26/11/2026: "um comando que reseta 100% uma pessoa"): volta a ser como quem
// acabou de entrar no servidor. Sem ficha, sem rolagem de raça, sem dinheiro, itens, emprego, estudo, moradia, celular,
// afinidades, posts, contatos, conversas, cidade...
//
// A ordem importa:
//   1. DINHEIRO: carteira, conta e investimentos voltam para a reserva pelo livro-razão (`devolverAoMiBank`): nada some.
//   2. EMPREGOS: desliga das duas vagas (a vaga volta a abrir; CEO incluso).
//   3. DISCORD: apaga as moradias dela (canal, tópico ou fórum), o tópico do hotel, os posts do MiGram, encerra o MiFans
//      (tranca o tópico), apaga a ficha do arquivo e tira os cargos do personagem (ficha, base, cidade, celular, estudante).
//   4. BANCO: varre TODAS as coleções (menos as protegidas: livro-razão, logs, caixas, cotações...). Documento cujo id tem
//      a pessoa (o id dela, ou um par "a:b") é apagado; nas coleções de coisas dela com id aleatório (`APAGA_SE_CITA`:
//      ofertas, anúncios, posts...) o que a cita num campo de cima também; nos outros documentos ela só sai das listas
//      (moradores, contatos, seguidores, comentários) e o documento fica (a ficha que ela aprovou continua).
// O que fica de propósito: o histórico do livro-razão e os 📋 logs (auditoria), e as mensagens dela no RP.

import type { Guild } from "discord.js";
import { banco, transacao } from "../data/banco.ts";
import { BASE_DO_PERSONAGEM } from "../data/comunidade.ts";
import { lerEstado } from "../data/estado.ts";
import { POSTS } from "./celular/dados.ts";
import { encerrarCriador } from "./celular/fans.ts";
import { apagarPostDoGram } from "./celular/telas.ts";
import { devolverAoMiBank } from "./economia.ts";
import { desligar } from "./empregos.ts";
import { atualizarListaDeAparencias } from "./ficha/aparencias.ts";
import { FICHAS, RASCUNHOS, apagarImagemSemUso } from "./ficha/dados.ts";
import { apagarCanal } from "./moradia-canais.ts";
import { HOSPEDAGENS, MORADIAS_ } from "./moradia.ts";
import { guardarPermanentes } from "./permanentes.ts";

/** Coleções que o reset NUNCA mexe: histórico, auditoria e o que é do servidor (não de uma pessoa). */
export const PROTEGIDAS = new Set([
  "lancamentos", "registros", "economia", "caixas", "migracoes", "cotacoes", "noticias", "empresas-abertas", "paineis-lojas",
  "moradias-categorias", "geral", "repasses", "folha", "lojas-config", "vendas", "reposicoes", "instancia", "premium", "pagamentos", "pagamentos-compradores", "premium-config",
  "contas-admin", // a marca de conta de admin (conta-admin.ts): resetar o personagem não tira
  "destino-conta", "dotes-conta", // pity, Fragmentos, Arquivo e Essência (destino.ts, dotes.ts): pagos com Onyra, são da CONTA
  "boosters", // os boosts contados da PESSOA (boosts.ts): base das recompensas de booster
  "historico-de-lutas", // ⚔️ o resultado de cada luta (luta-discord.ts): base do anti-farm e dos torneios
  "votacoes", // as votações da equipe (votacao.ts): são do servidor; os votos de quem foi resetado ficam
  "convites", // 📨 quem convidou quem (convites.ts): é da PESSOA, não do personagem
  "recepcao", // quando a PESSOA entrou e saiu do servidor (não é do personagem: o "De volta" da recepção)
  // 💎 Pago com Onyra é permanente (pedido do dono, 30/11/2026; permanentes.ts):
  "impulsos", // o bilhete 2× ATIVO segue rodando no personagem novo
  "permanentes", // o cofre: bilhetes, Escolhas de Dote pagas, Destinos de roll pago, raça/potencial pagos
]);
/**
 * Só nestas (coisas da pessoa guardadas com id aleatório) citar a pessoa num campo de cima apaga o documento. Nas outras, o
 * documento é de OUTRA pessoa (ex.: ficha com `aprovadaPor` = quem foi resetado): ela só sai das listas.
 */
const APAGA_SE_CITA = new Set(["ofertas", "aulas-de-jogador", "mesas", "anuncios", "caronas", "transferencias", "gram-posts", "gram-denuncias", "fans-posts", "aparencias", "cozinha-convites",
  "salarios-pendentes", // senão a rotina paga depois o salário do personagem antigo
]);

/** Os ids de usuário dentro de um id de documento ("123", "123:456", "post-123"...). */
const idsDe = (id: string) => id.split(/[^0-9]+/).filter((x) => x.length >= 15);

/** Tira `u` de listas e chaves (recursivo). Devolve [valor novo, mudou]. */
function limpar(v: unknown, u: string): [unknown, boolean] {
  if (Array.isArray(v)) {
    let mudou = false;
    const fora = v.filter((x) => {
      const sai = x === u || (!!x && typeof x === "object" && !Array.isArray(x) && Object.values(x).some((y) => y === u));
      if (sai) mudou = true;
      return !sai;
    }).map((x) => {
      const [y, m] = limpar(x, u);
      if (m) mudou = true;
      return y;
    });
    return [fora, mudou];
  }
  if (v && typeof v === "object") {
    let mudou = false;
    const novo: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      if (k === u) { mudou = true; continue; }
      const [y, m] = limpar(x, u);
      if (m) mudou = true;
      novo[k] = y;
    }
    return [novo, mudou];
  }
  return [v, false];
}

export interface ResultadoDoReset { devolvido: number; apagados: number; limpos: number; moradias: number; posts: number }

/** A parte do BANCO (sem Discord): dinheiro, empregos e a varredura. Testável sozinha. */
export function resetarDados(u: string, opcoes: { manter?: ReadonlySet<string>; dinheiro?: boolean } = {}): Omit<ResultadoDoReset, "moradias" | "posts"> {
  // `manter`: coleções que ficam (a troca de personagem guarda dinheiro, imóveis e a árvore); `dinheiro: false` não devolve à reserva.
  const manter = opcoes.manter ?? new Set<string>();
  return transacao(() => {
    guardarPermanentes(u); // 💎 o que foi pago com Onyra vai para o cofre da conta (permanentes.ts) antes da varredura
    const devolvido = opcoes.dinheiro === false ? 0 : devolverAoMiBank(u);
    desligar(u);
    desligar(u, "meio");
    encerrarCriador(u);
    const db = banco();
    const linhas = db.prepare("SELECT colecao, id, dados FROM docs WHERE id LIKE ? OR dados LIKE ?").all(`%${u}%`, `%${u}%`) as { colecao: string; id: string; dados: string }[];
    const apagar = db.prepare("DELETE FROM docs WHERE colecao = ? AND id = ?");
    const gravar = db.prepare("UPDATE docs SET dados = ?, atualizado = ? WHERE colecao = ? AND id = ?");
    let apagados = 0;
    let limpos = 0;
    for (const l of linhas) {
      if (PROTEGIDAS.has(l.colecao) || manter.has(l.colecao)) continue;
      const doc = JSON.parse(l.dados) as unknown;
      const deCima = !!doc && typeof doc === "object" && !Array.isArray(doc) && Object.values(doc).some((x) => x === u);
      if (idsDe(l.id).includes(u) || (deCima && APAGA_SE_CITA.has(l.colecao))) {
        apagar.run(l.colecao, l.id);
        apagados++;
        continue;
      }
      const [novo, mudou] = limpar(doc, u);
      if (mudou) {
        gravar.run(JSON.stringify(novo), Date.now(), l.colecao, l.id);
        limpos++;
      }
    }
    return { devolvido, apagados, limpos };
  });
}

/** O reset inteiro: Discord primeiro (precisa dos dados para achar canais e posts), depois o banco. */
export async function resetarPessoa(guild: Guild, u: string): Promise<ResultadoDoReset> {
  const estado = lerEstado();
  // Moradias dela (o canal some; o dinheiro da compra já está na reserva desde a compra).
  const minhas = MORADIAS_.todos().filter(([, m]) => m.dono === u);
  for (const [, m] of minhas) await apagarCanal(guild, m).catch(() => {});
  const hotel = HOSPEDAGENS.pegar(u)?.topico;
  if (hotel) await (await guild.channels.fetch(hotel).catch(() => null))?.delete().catch(() => {});
  // Posts do MiGram (a mensagem no canal some junto).
  const posts = POSTS.todos().filter(([, p]) => (p as { autor?: string }).autor === u);
  for (const [id] of posts) await apagarPostDoGram(guild, id).catch(() => null);
  // Ficha: imagem e o cartão no arquivo de fichas aprovadas.
  const f = FICHAS.pegar(u);
  apagarImagemSemUso(f?.aparencia);
  apagarImagemSemUso(RASCUNHOS.pegar(u)?.aparencia);
  const arquivo = estado.canais.aprovacao ? await guild.channels.fetch(estado.canais.aprovacao).catch(() => null) : null;
  if (f?.arquivoMsg && arquivo?.isTextBased()) await arquivo.messages.delete(f.arquivoMsg).catch(() => {});
  // Cargos do personagem.
  const membro = await guild.members.fetch(u).catch(() => null);
  if (membro) {
    const chaves = Object.keys(estado.cargos).filter((k) =>
      k === "ficha_aprovada" || BASE_DO_PERSONAGEM.includes(k) || k.startsWith("loc_") || ["celular", "matriculado", "estudante", "aniversariante"].includes(k));
    const ids = chaves.map((k) => estado.cargos[k]).filter((x): x is string => !!x && membro.roles.cache.has(x));
    if (ids.length) await membro.roles.remove(ids, "Reset total do personagem").catch(() => {});
  }
  const r = resetarDados(u);
  await atualizarListaDeAparencias(guild).catch(() => {});
  return { ...r, moradias: minhas.length, posts: posts.length };
}
