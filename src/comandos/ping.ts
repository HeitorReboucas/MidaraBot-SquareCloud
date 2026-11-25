// /ping: o bot está vivo e respondendo rápido? Comando simples, sem grupo, para qualquer membro
// (pedido do dono, 25/11/2026, como o /perfil). Resposta efêmera: só quem usou vê.

import { MessageFlags } from "discord.js";
import { cartao, divisoria, fatos, rodape, tituloComIcone } from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import type { ComandoSimples } from "./tipos.ts";

/** "3 h 12 min", "45 min", "20 s". */
export function tempoLigado(segundos: number): string {
  const s = Math.floor(segundos);
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d} d ${h} h`;
  if (h) return `${h} h ${m} min`;
  if (m) return `${m} min`;
  return `${s} s`;
}

/** Como está a resposta, pelo tempo de ida e volta. */
export function qualidade(ms: number): string {
  if (ms < 200) return "🟢 rápido";
  if (ms < 500) return "🟡 normal";
  return "🔴 lento";
}

export const PING: ComandoSimples = {
  nome: "ping",
  descricao: "Mostra se o bot está respondendo e quão rápido",
  soEquipe: false,
  async executar(i) {
    const antes = Date.now();
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const idaEVolta = Date.now() - antes;
    const gateway = i.client.ws.ping; // -1 logo depois de ligar (ainda sem medida)
    const memoria = Math.round(process.memoryUsage().rss / 1024 / 1024);
    const a = anexos();
    await i.editReply(cartao("central", [
      tituloComIcone(await a.icone("🏓"), "🏓", "Pong!", qualidade(idaEVolta), "brilho"),
      divisoria(),
      fatos([
        { rotulo: "Resposta", valor: `${idaEVolta} ms` },
        { rotulo: "Conexão com o Discord", valor: gateway >= 0 ? `${gateway} ms` : "medindo..." },
      ]),
      fatos([
        { rotulo: "Ligado há", valor: tempoLigado(process.uptime()) },
        { rotulo: "Memória", valor: `${memoria} MB` },
      ]),
      rodape("Tudo certo por aqui", "feliz", "ping"),
    ], { anexos: a.lista }));
  },
};
