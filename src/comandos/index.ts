// Catálogo dos comandos de barra e o roteador. Registrar no Discord: `npm run comandos`.
// Como criar comando: ver src/comandos/tipos.ts (tudo é subcomando de um grupo).

import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder, type Interaction } from "discord.js";
import { aviso, cartao } from "../ui/container.ts";
import { ehEquipe } from "../sistemas/equipe.ts";
import { COMANDOS_DA_EQUIPE } from "./admin/index.ts";
import { PERFIL } from "./perfil.ts";
import { PING } from "./ping.ts";
import { MAPA } from "./mapa.ts";
import { COMBATE } from "./combate.ts";
import { DAR } from "./dar.ts";
import { TROCAR } from "./trocar.ts";
import { CELULAR } from "./celular.ts";
import { GUIA } from "./guia.ts";
import { PREMIUM_CMD } from "./premium.ts";
import type { Comando, ComandoSimples } from "./tipos.ts";

export const COMANDOS: Comando[] = [...COMANDOS_DA_EQUIPE, PERFIL, DAR, TROCAR, CELULAR, GUIA, PREMIUM_CMD, MAPA, COMBATE, PING];

/** JSON que vai para o Discord. */
export function comandosEmJson() {
  return COMANDOS.map((c) => {
    const b = new SlashCommandBuilder().setName(c.nome).setDescription(c.descricao).setContexts(InteractionContextType.Guild);
    // A equipe toda tem "Gerenciar mensagens" (cargos.ts): quem não tem nem vê o comando.
    if (c.soEquipe) b.setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);
    if (!("grupos" in c)) {
      c.opcoes?.(b);
      return b.toJSON();
    }
    for (const g of c.grupos) {
      b.addSubcommandGroup((sg) => {
        sg.setName(g.nome).setDescription(g.descricao);
        for (const s of g.subcomandos) sg.addSubcommand((sb) => (s.opcoes ? s.opcoes(sb) : sb).setName(s.nome).setDescription(s.descricao));
        return sg;
      });
    }
    return b.toJSON();
  });
}

type Executor = Pick<ComandoSimples, "executar" | "autocompletar">;

function achar(nome: string, grupo: string | null, sub: string): { comando: Comando; sub: Executor } | null {
  const comando = COMANDOS.find((c) => c.nome === nome);
  if (!comando) return null;
  if (!("grupos" in comando)) return { comando, sub: comando };
  const s = comando.grupos.find((g) => g.nome === grupo)?.subcomandos.find((x) => x.nome === sub);
  return s ? { comando, sub: s } : null;
}

/** Trata comandos de barra e autocompletar. Devolve true se era um comando nosso. */
export async function tratarComando(i: Interaction): Promise<boolean> {
  if (!(i.isChatInputCommand() || i.isAutocomplete())) return false;
  if (!i.inCachedGuild()) return true;
  const achado = achar(i.commandName, i.options.getSubcommandGroup(false), i.options.getSubcommand(false) ?? "");
  if (!achado) return false;
  const { comando, sub } = achado;
  if (i.isAutocomplete()) {
    if (comando.soEquipe && !ehEquipe(i.member)) await i.respond([]);
    else await sub.autocompletar?.(i);
    return true;
  }
  if (comando.soEquipe && !ehEquipe(i.member)) {
    await i.reply(cartao("aviso", [aviso("bloqueio", "Só a equipe usa este comando.")], { efemera: true }));
    return true;
  }
  await sub.executar(i);
  return true;
}
