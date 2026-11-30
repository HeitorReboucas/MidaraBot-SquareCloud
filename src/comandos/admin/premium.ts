// /admin premium <ação>: as 💎 Onyra (src/sistemas/premium.ts). A pessoa paga por fora e a equipe credita aqui; toda
// mudança pede motivo e vai para o 📋・logs. `ver` só mostra.

import { gemasDe, mudarGemas, PREMIUM, PRODUTOS } from "../../sistemas/premium.ts";
import { registrar } from "../../sistemas/registro.ts";
import { PACOTE_INICIAL, guardarPix } from "../../sistemas/pagamentos.ts";
import { darVales, definirGemas } from "../../sistemas/onyra.ts";
import { ehAdmin } from "../../sistemas/equipe.ts";
import { itemPorId } from "../../data/itens.ts";

/** O que dá para dar como vale (o que os botões do /premium aceitam) e o Pacote Inicial inteiro. */
const VALES = [
  ...(["raca_premium", "raca", "potencial"] as const).map((k) => ({ name: `${PRODUTOS[k].emoji} ${PRODUTOS[k].nome}`, value: k })),
  ...["impulso_xp", "impulso_ienes"].map((k) => ({ name: `${itemPorId(k)?.emoji ?? "🎫"} ${itemPorId(k)?.nome ?? k}`, value: k })),
  { name: "🎁 Pacote Inicial inteiro (conta como o dele)", value: "inicial" },
];
const nomeDoVale = (k: string) => (PRODUTOS as Record<string, { nome: string }>)[k]?.nome ?? itemPorId(k)?.nome ?? k;
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder } from "./comum.ts";

const comQuantidade = (s: Parameters<typeof comUsuario>[0]) =>
  s.addIntegerOption((o) => o.setName("quantidade").setDescription("Quanta Onyra").setRequired(true).setMinValue(1).setMaxValue(100_000));

const SUBCOMANDOS: Grupo["subcomandos"] = [
    {
      nome: "ver",
      descricao: "Quanta Onyra alguém tem",
      opcoes: (s) => comUsuario(s, "De quem"),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const p = PREMIUM.pegar(u);
        await responder(i, "info", `<@${u}>: 💎 **${gemasDe(u)}** Onyra ・ já gastou ${p?.gastas ?? 0}${p?.pendente ? ` ・ esperando escolha: ${PRODUTOS[p.pendente.tipo].nome}` : ""}${Object.values(p?.vales ?? {}).some((x) => (x ?? 0) > 0) ? ` ・ vales: ${Object.entries(p!.vales!).filter(([, x]) => (x ?? 0) > 0).map(([c, x]) => `${x}× ${nomeDoVale(c)}`).join(", ")}` : ""}.`);
      },
    },
    {
      nome: "pix",
      descricao: "Troca o QR do Pix que aparece no ticket de pagamento",
      opcoes: (s) => comMotivo(s.addAttachmentOption((o) => o.setName("imagem").setDescription("O QR do Pix (imagem)").setRequired(true)))
        .addStringOption((o) => o.setName("copia_e_cola").setDescription("O Pix copia e cola (opcional)").setMaxLength(500)),
      async executar(i) {
        const img = i.options.getAttachment("imagem", true);
        if (!img.contentType?.startsWith("image/")) return responder(i, "erro", "Mande uma imagem (o QR do Pix).");
        await guardarPix(img.url, i.options.getString("copia_e_cola"));
        await registrar(i.guild, { quem: i.user.id, alvo: i.user.id, sistema: "Premium", acao: "Trocar o Pix", antes: "-", depois: "QR novo", motivo: motivoDoComando(i) });
        await responder(i, "sucesso", "Pix guardado: os próximos tickets de pagamento já mostram o QR novo.");
      },
    },
    {
      nome: "definir",
      descricao: "Põe a Onyra de alguém num valor exato",
      opcoes: (s) => comMotivo(comUsuario(s, "De quem").addIntegerOption((o) => o.setName("quantidade").setDescription("Quanta Onyra a pessoa fica tendo").setRequired(true).setMinValue(0).setMaxValue(1_000_000))),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const r = definirGemas(u, i.options.getInteger("quantidade", true));
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Premium", acao: "Definir Onyra", antes: `💎 ${r.antes}`, depois: `💎 ${r.depois}`, motivo: motivoDoComando(i) });
        await feito(i, `Onyra de <@${u}>: 💎 **${r.depois}**.`, `💎 ${r.antes}`, `💎 ${r.depois}`);
      },
    },
    {
      nome: "vale",
      descricao: "Dá vales do /premium (rolls, bilhetes) ou o Pacote Inicial inteiro",
      opcoes: (s) => comMotivo(comUsuario(s, "Para quem")
        .addStringOption((o) => o.setName("vale").setDescription("Qual vale").setRequired(true).addChoices(...VALES)))
        .addIntegerOption((o) => o.setName("quantidade").setDescription("Quantos (padrão 1; no Pacote Inicial não conta)").setMinValue(1).setMaxValue(50)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const k = i.options.getString("vale", true);
        const q = i.options.getInteger("quantidade") ?? 1;
        const antes = { ...(PREMIUM.pegar(u)?.vales ?? {}) };
        const depois = k === "inicial" ? darVales(u, PACOTE_INICIAL.vales, true) : darVales(u, { [k]: q });
        const lista = (v: Partial<Record<string, number>>) => Object.entries(v).filter(([, x]) => (x ?? 0) > 0).map(([c, x]) => `${x}× ${nomeDoVale(c)}`).join(", ") || "nenhum";
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Premium", acao: k === "inicial" ? "Dar o Pacote Inicial" : "Dar vale", antes: lista(antes), depois: lista(depois), motivo: motivoDoComando(i) });
        await feito(i, `Vales de <@${u}>: **${lista(depois)}**. Os botões verdes do /premium usam.`, lista(antes), lista(depois));
      },
    },
    ...(["dar", "tirar"] as const).map((acao) => ({
      nome: acao,
      descricao: acao === "dar" ? "Credita Onyra (depois do pagamento)" : "Tira Onyra (estorno, erro)",
      opcoes: (s: Parameters<typeof comUsuario>[0]) => comMotivo(comQuantidade(comUsuario(s, acao === "dar" ? "Para quem" : "De quem"))),
      async executar(i: Parameters<Grupo["subcomandos"][number]["executar"]>[0]) {
        const u = i.options.getUser("usuario", true).id;
        const n = i.options.getInteger("quantidade", true);
        const r = mudarGemas(u, acao === "dar" ? n : -n);
        if (!r.ok) return responder(i, "erro", r.erro);
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Premium", acao: acao === "dar" ? "Dar Onyra" : "Tirar Onyra", antes: `💎 ${r.antes}`, depois: `💎 ${r.depois}`, motivo: motivoDoComando(i) });
        await feito(i, `Onyra de <@${u}>: 💎 **${r.depois}**.`, `💎 ${r.antes}`, `💎 ${r.depois}`);
      },
    })),
];

/** Onyra é compra com dinheiro real: só admin para cima (pedido do dono, 30/11/2026). */
export const GRUPO_PREMIUM: Grupo = {
  nome: "premium",
  descricao: "Onyra do /premium (só admin para cima)",
  subcomandos: SUBCOMANDOS.map((sc) => ({
    ...sc,
    async executar(i) {
      if (!ehAdmin(i.member)) return responder(i, "erro", "Onyra e pagamentos são só de admin para cima.");
      return sc.executar(i);
    },
  })),
};
