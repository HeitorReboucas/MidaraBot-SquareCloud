// ⚔️ A TELA DO COMBATE (pedido do dono, 27/11/2026): o hexágono dos 6 status e a conta de cada um, em imagem
// (src/ui/combate-imagem.ts). Abre pelo ⚔️ Combate do /perfil (perfil:combate:<dono>). Os números são os de combate.ts:
// a conta da tela separa o bônus em raça e acessórios, e o total é sempre o mesmo de `statusDeCombate`.

import { AttachmentBuilder } from "discord.js";
import { ATRIBUTOS, STATUS_DE_COMBATE, racaPorChave } from "../data/racas.ts";
import { cartao, imagem, linha, texto, type Payload } from "../ui/container.ts";
import { desenharCombate, type TelaDeCombate } from "../ui/combate-imagem.ts";
import { efeitoDosAcessorios } from "./acessorios-dados.ts";
import { CONTRA_A_MARE, contraAMare, statusDeCombate } from "./combate.ts";
import { FICHAS } from "./ficha/dados.ts";
import type { Ficha } from "./ficha/regras.ts";
import { DEBUFFS, debuffsDe, necessidadesDe, valorDoDebuff, vidaMaximaDe } from "./necessidades.ts";
import { efeitoDaRacaDe, efeitoDeDestinoEDotes } from "./tracos.ts";

const nomeDoAtributo = (c: string) => ATRIBUTOS.find((a) => a.chave === c)?.nome ?? c;

export function dadosDoCombate(f: Ficha, agora = Date.now()): TelaDeCombate {
  const u = f.usuario;
  const raca = efeitoDaRacaDe(u).combate ?? {};
  const acess = efeitoDosAcessorios(u).combate ?? {};
  const r = racaPorChave(f.raca);
  const debuffs = debuffsDe(necessidadesDe(u, agora), vidaMaximaDe(u)).filter((d) => DEBUFFS[d].valor);
  const status = statusDeCombate(u, agora);
  // Destino e Dotes (e o "contra a maré" do Desafiante) entram na coluna dos acessórios: a imagem tem raça + acessórios.
  const doDestino = Object.values(efeitoDeDestinoEDotes(u, agora).combate ?? {}).some((n) => n);
  const mare = contraAMare(u, agora);
  return {
    nome: `Combate de ${f.nome}`,
    sub: doDestino || mare ? "a base do combate ・ Destino e Dotes somam junto dos acessórios" : "a base do combate ・ as lutas e os poderes vão ler daqui",
    chips: [
      ...(r ? [{ emoji: r.emoji, texto: r.nome }] : []),
      ...(mare ? [{ emoji: "rp:cond_inspirado", texto: `Contra a maré +${CONTRA_A_MARE}` }] : []),
    ],
    status: status.map((v) => {
      const s = STATUS_DE_COMBATE.find((x) => x.chave === v.chave)!;
      const daRaca = raca[v.chave] ?? 0;
      return {
        emoji: v.emoji, nome: v.nome, texto: s.texto,
        de: s.de.map(nomeDoAtributo).join(" + "),
        base: v.base, raca: daRaca, acessorios: v.bonus - daRaca, corpo: v.corpo, total: v.total,
      };
    }),
    // O quanto tira DESTA pessoa (os especiais do Destino e dos Dotes podem diminuir ou anular).
    debuffs: debuffs.map((d) => {
      const v = valorDoDebuff(u, d);
      return `${DEBUFFS[d].emoji} ${DEBUFFS[d].nome} ${v ? `−${v}` : "(anulado)"}${DEBUFFS[d].so ? ` (${nomeDoAtributo(DEBUFFS[d].so!)})` : ""}`;
    }),
  };
}

/** A tela (efêmera): a imagem e o ↩️ Perfil. `voltar`: o botão de voltar (vem do perfil.ts, que importa este arquivo). */
export async function telaCombate(u: string, cor: number, voltar: Parameters<typeof linha>[0]): Promise<Payload> {
  const f = FICHAS.pegar(u);
  if (!f) return cartao(cor, [texto("Sem ficha aprovada.")], { efemera: true, modulo: "perfil" });
  const png = await desenharCombate(cor, dadosDoCombate(f));
  return cartao(cor, [
    imagem("attachment://combate.webp", `Combate de ${f.nome}`),
    texto("-# Base = os dois atributos que valem (ficha + acessórios limpos) ・ a raça e os acessórios somam ・ fome, sede, cansaço e ferimentos tiram."),
    linha(voltar),
  ], { anexos: [new AttachmentBuilder(png, { name: "combate.webp" })], efemera: true, modulo: "perfil" });
}
