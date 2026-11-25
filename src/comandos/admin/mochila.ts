// /admin mochila <ação>: a equipe dá e tira itens da mochila dos personagens.

import type { ChatInputCommandInteraction } from "discord.js";
import { aviso, cartao } from "../../ui/container.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import { MAX_QTD, MOCHILAS, darDoCatalogo, mochilaDe, remover, telaMochila } from "../../sistemas/mochila.ts";
import { ITENS, categoriaPorChave } from "../../data/itens.ts";

const normal = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
import type { Ficha } from "../../sistemas/ficha/regras.ts";
import type { Grupo } from "../tipos.ts";

const resposta = (i: ChatInputCommandInteraction, tipo: "sucesso" | "erro" | "info", frase: string) =>
  i.reply(cartao(tipo === "erro" ? "erro" : tipo === "sucesso" ? "sucesso" : "staff", [aviso(tipo, frase)], { efemera: true }));

/** A ficha do usuário da opção; responde o erro e devolve null se não tiver. */
async function fichaDaOpcao(i: ChatInputCommandInteraction<"cached">): Promise<Ficha | null> {
  const u = i.options.getUser("usuario", true);
  const f = FICHAS.pegar(u.id);
  if (!f) await resposta(i, "erro", `<@${u.id}> não tem ficha aprovada: a mochila é do personagem.`);
  return f;
}

export const GRUPO_MOCHILA: Grupo = {
  nome: "mochila",
  descricao: "Itens da mochila dos personagens",
  subcomandos: [
    {
      // Só itens que JÁ EXISTEM no catálogo (src/data/itens.ts), pelo ID: a equipe não cria item
      // pelo comando (pedido do dono, 25/11/2026).
      nome: "dar",
      descricao: "Põe um item do catálogo na mochila de alguém (pelo ID)",
      opcoes: (s) => s
        .addUserOption((o) => o.setName("usuario").setDescription("Dono do personagem").setRequired(true))
        .addStringOption((o) => o.setName("item").setDescription("ID do item do catálogo (digite para buscar)").setRequired(true).setAutocomplete(true))
        .addIntegerOption((o) => o.setName("quantidade").setDescription("Quantos (padrão: 1)").setMinValue(1).setMaxValue(MAX_QTD)),
      async autocompletar(i) {
        const digitado = normal(String(i.options.getFocused()));
        await i.respond(ITENS
          .filter((x) => !digitado || x.id.includes(digitado) || normal(x.nome).includes(digitado) || x.categoria.includes(digitado))
          .slice(0, 25)
          .map((x) => ({ name: `${x.emoji} ${x.nome} · ${categoriaPorChave(x.categoria)?.nome ?? x.categoria} · ${x.id}`.slice(0, 100), value: x.id })));
      },
      async executar(i) {
        const f = await fichaDaOpcao(i);
        if (!f) return;
        const r = darDoCatalogo(mochilaDe(f.usuario), i.options.getString("item", true).trim(), i.options.getInteger("quantidade") ?? 1);
        if (!r.ok) return void (await resposta(i, "erro", r.erro));
        MOCHILAS.gravar(f.usuario, r.mochila);
        console.log(`[admin] ${i.user.tag} deu ${r.item.nome} para ${f.nome} (${f.usuario}): agora ${r.item.qtd}`);
        await resposta(i, "sucesso", `${r.item.emoji} **${r.item.nome}** na mochila de **${f.nome}** (<@${f.usuario}>): agora tem **${r.item.qtd}**.`);
      },
    },
    {
      nome: "tirar",
      descricao: "Tira um item da mochila de alguém",
      opcoes: (s) => s
        .addUserOption((o) => o.setName("usuario").setDescription("Dono do personagem").setRequired(true))
        .addStringOption((o) => o.setName("item").setDescription("Nome do item").setRequired(true).setAutocomplete(true))
        .addIntegerOption((o) => o.setName("quantidade").setDescription("Quantos (sem nada: todos)").setMinValue(1).setMaxValue(MAX_QTD)),
      async executar(i) {
        const f = await fichaDaOpcao(i);
        if (!f) return;
        const r = remover(mochilaDe(f.usuario), i.options.getString("item", true), i.options.getInteger("quantidade"));
        if (!r.ok) return void (await resposta(i, "erro", r.erro));
        MOCHILAS.gravar(f.usuario, r.mochila);
        console.log(`[admin] ${i.user.tag} tirou ${r.item.nome} de ${f.nome} (${f.usuario}): sobrou ${r.item.qtd}`);
        await resposta(i, "sucesso", r.item.qtd
          ? `${r.item.emoji} **${r.item.nome}** de **${f.nome}**: sobrou **${r.item.qtd}**.`
          : `${r.item.emoji} **${r.item.nome}** saiu da mochila de **${f.nome}**.`);
      },
      async autocompletar(i) {
        // O usuário escolhido antes, se já tiver; senão, nada a sugerir.
        const dono = i.options.get("usuario")?.value;
        const digitado = String(i.options.getFocused()).toLowerCase();
        const itens = typeof dono === "string" ? mochilaDe(dono).itens : [];
        await i.respond(itens.filter((x) => x.nome.toLowerCase().includes(digitado)).slice(0, 25)
          .map((x) => ({ name: `${x.emoji} ${x.nome} (×${x.qtd})`.slice(0, 100), value: x.nome })));
      },
    },
    {
      nome: "ver",
      descricao: "Mostra a mochila de alguém",
      opcoes: (s) => s.addUserOption((o) => o.setName("usuario").setDescription("Dono do personagem").setRequired(true)),
      async executar(i) {
        const f = await fichaDaOpcao(i);
        if (!f) return;
        await i.reply(await telaMochila(f, mochilaDe(f.usuario)));
      },
    },
  ],
};
