// 🍛 BANDEJÃO da Universidade Seiran (pedido do dono, 27/11/2026): quem estuda (matrícula ativa, técnico ou faculdade) come lá
// por um preço de estudante. A refeição é comida na hora (enche fome e sede, não vai para a mochila), no máximo REFEICOES_POR_DIA
// por dia (Brasília), estando na cidade da universidade. O dinheiro vai para o caixa da universidade (economia fechada).
//
// ID: band:comer (botão do cartão fixado do 🍛・bandejão)

import { MessageFlags, type Interaction } from "discord.js";
import { colecao, transacao } from "../data/banco.ts";
import { reajustado } from "../data/reajuste.ts";
import { aviso, botao, cartao, edicao, linha } from "../ui/container.ts";
import { hojeEmBrasilia } from "./aniversarios.ts";
import { SemSaldo, mover, saldoDe } from "./economia.ts";
import { estudando } from "./estudos-dados.ts";
import { FICHAS } from "./ficha/dados.ts";
import { ienes } from "./mochila.ts";
import { NECESSIDADES, necessidadesDe } from "./necessidades.ts";
import { localDe } from "./viagem.ts";
import { ehContaAdmin } from "./conta-admin.ts";

export const CANAL_DO_BANDEJAO = "universidade_bandejão";
/** Preço de estudante (antes do reajuste de +25%, como as outras tabelas). */
export const PRECO_DO_BANDEJAO = reajustado(120);
export const REFEICAO_DO_BANDEJAO = { fome: 60, sede: 25 };
export const REFEICOES_POR_DIA = 2;

const REFEICOES = colecao<{ dia: string; n: number }>("bandejao");
const dia = (agora: number) => hojeEmBrasilia(new Date(agora)).chave;

export type Resultado = { ok: true; frase: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });

export function comerNoBandejao(u: string, agora = Date.now()): Resultado {
  if (!FICHAS.pegar(u)) return erro("Você ainda não tem ficha aprovada.");
  const admin = ehContaAdmin(u);
  if (!estudando(u) && !admin) return erro("O bandejão é só para quem estuda: matricule-se pelo /celular → 💼 MiJobs → 🎓 Estudos.");
  const l = localDe(u);
  if ((l.viagem || l.cidade !== "tokyo") && !admin) return erro("Você precisa estar em Tokyo, no campus da Universidade Seiran.");
  const hoje = REFEICOES.pegar(u);
  const n = hoje?.dia === dia(agora) ? hoje.n : 0;
  if (n >= REFEICOES_POR_DIA && !admin) return erro(`Você já comeu ${REFEICOES_POR_DIA} vezes no bandejão hoje: volte amanhã.`);
  const de = saldoDe(`carteira:${u}`) >= PRECO_DO_BANDEJAO ? (`carteira:${u}` as const) : (`banco:${u}` as const);
  try {
    transacao(() => {
      mover(de, "empresa:universidade", PRECO_DO_BANDEJAO, "compra", "Bandejão da Universidade Seiran");
      const c = necessidadesDe(u, agora);
      NECESSIDADES.gravar(u, { ...c, fome: Math.min(100, c.fome + REFEICAO_DO_BANDEJAO.fome), sede: Math.min(100, c.sede + REFEICAO_DO_BANDEJAO.sede) });
      REFEICOES.gravar(u, { dia: dia(agora), n: n + 1 });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro(`Sem dinheiro: a bandeja custa ${ienes(PRECO_DO_BANDEJAO)}.`);
    throw e;
  }
  return { ok: true, frase: `🍛 Bandeja do dia por ${ienes(PRECO_DO_BANDEJAO)}: fome +${REFEICAO_DO_BANDEJAO.fome}, sede +${REFEICAO_DO_BANDEJAO.sede}. (${n + 1}/${REFEICOES_POR_DIA} hoje)` };
}

/**
 * Trata `band:comer`. Do cartão fixado (público): resposta só para quem clicou. Do /mapa (efêmero): troca a tela no lugar,
 * com o ↩️ Mapa (pedido do dono, 01/12/2026: navegação no lugar, sem mensagens empilhadas).
 */
export async function tratarBandejao(i: Interaction): Promise<boolean> {
  if (!i.isButton() || i.customId !== "band:comer") return false;
  const r = comerNoBandejao(i.user.id);
  const recado = aviso(r.ok ? "sucesso" : "erro", r.ok ? r.frase : r.erro);
  if (!i.message.flags.has(MessageFlags.Ephemeral)) return void (await i.reply(cartao("aviso", [recado], { efemera: true }))), true;
  await i.update(edicao(cartao("aviso", [recado, linha(botao({ id: "mapa:ver", rotulo: "Mapa", emoji: "↩️" }))], { efemera: true })));
  return true;
}
