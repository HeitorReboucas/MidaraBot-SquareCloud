// REGISTRO das ações da equipe (25/11/2026, pedido do dono; a especificação do Midara pede autor,
// horário, valor anterior/novo e justificativa). Toda edição de admin:
//   - pede um MOTIVO no formulário (`campoMotivo` + `motivoDe`);
//   - fica guardada no banco (coleção "registros") e vira um cartão no 📋・logs da staff.
// Denúncias e moderação ficam à parte (tickets); aqui só o que a equipe mexeu no jogo.

import { randomUUID } from "node:crypto";
import { LabelBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, type Guild, type ModalSubmitInteraction } from "discord.js";
import { colecao } from "../data/banco.ts";
import { lerEstado } from "../data/estado.ts";
import { cartao, divisoria, rodape, texto, type Payload } from "../ui/container.ts";

export interface Registro {
  /** Quem da equipe fez. */
  quem: string;
  /** De quem é o personagem (ou "-" quando não há um). */
  alvo: string;
  /** Sistema e ação, ex.: "Progressão" / "Definir XP". */
  sistema: string;
  acao: string;
  antes: string;
  depois: string;
  motivo: string;
  em: string;
}

/** Coleção "registros", id = uuid. */
export const REGISTROS = colecao<Registro>("registros");

export const MOTIVO = { min: 5, max: 300 } as const;

/** O campo de motivo que TODO formulário de admin leva. */
export function campoMotivo(): LabelBuilder {
  return new LabelBuilder().setLabel("Motivo").setDescription("Fica no registro da equipe (📋 logs).")
    .setTextInputComponent(new TextInputBuilder().setCustomId("motivo").setStyle(TextInputStyle.Paragraph)
      .setMinLength(MOTIVO.min).setMaxLength(MOTIVO.max).setRequired(true).setPlaceholder("Ex.: corrigindo XP perdido no bug de ontem"));
}

export const motivoDe = (i: ModalSubmitInteraction) => i.fields.getTextInputValue("motivo").trim();

/** Formulário de admin: os campos pedidos e, por último, o motivo. */
export function formularioDeAdmin(id: string, titulo: string, campos: LabelBuilder[] = []): ModalBuilder {
  return new ModalBuilder().setCustomId(id).setTitle(titulo.slice(0, 45)).addLabelComponents(...campos, campoMotivo());
}

/** Campo de texto curto para os formulários de admin. */
export function campoDeTexto(id: string, rotulo: string, { valor, max = 100, min = 1, ajuda, longo = false }: { valor?: string; max?: number; min?: number; ajuda?: string; longo?: boolean } = {}): LabelBuilder {
  const t = new TextInputBuilder().setCustomId(id).setStyle(longo ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(true).setMinLength(min).setMaxLength(max);
  if (valor !== undefined) t.setValue(valor.slice(0, max));
  const l = new LabelBuilder().setLabel(rotulo).setTextInputComponent(t);
  if (ajuda) l.setDescription(ajuda.slice(0, 100));
  return l;
}

/** O cartão do 📋・logs. */
export function cartaoDoRegistro(r: Registro): Payload {
  const quando = Math.floor(Date.parse(r.em) / 1000);
  return cartao("staff", [
    texto(`## 📋 ${r.sistema} ・ ${r.acao}\n**Equipe:** <@${r.quem}>${r.alvo !== "-" ? ` ・ **Personagem de:** <@${r.alvo}>` : ""}`),
    divisoria(),
    texto(`**Antes:** ${r.antes || "—"}\n**Depois:** ${r.depois || "—"}`),
    texto(`**Motivo:**\n> ${r.motivo.split("\n").join("\n> ")}`),
    rodape(`<t:${quando}:f>`, "ok", r.em),
  ]);
}

/** Guarda a ação e manda o cartão para o 📋・logs (se o canal sumiu, fica só no banco). */
export async function registrar(guild: Guild | null, r: Omit<Registro, "em">): Promise<void> {
  const completo: Registro = { ...r, em: new Date().toISOString() };
  REGISTROS.gravar(randomUUID(), completo);
  console.log(`[admin] ${r.sistema} / ${r.acao}: ${r.quem} em ${r.alvo}: ${r.antes} → ${r.depois} (${r.motivo})`);
  const id = lerEstado().canais.staff_logs;
  const canal = guild && id ? await guild.channels.fetch(id).catch(() => null) : null;
  if (canal?.isSendable()) await canal.send({ ...cartaoDoRegistro(completo), allowedMentions: { parse: [] } }).catch((e) => console.error("Registro:", e));
}
