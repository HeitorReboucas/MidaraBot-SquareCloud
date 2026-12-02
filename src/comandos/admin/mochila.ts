// /admin mochila <ação>: comandos DIRETOS (pedido do dono, 25/11/2026: admin não precisa de painel).
//   ver usuario                              — a mochila (só olhar; navega pelos bolsos)
//   dar usuario item motivo [quantidade]     — item SÓ do catálogo (autocompletar): ninguém cria item
//   tirar usuario item motivo [quantidade]   — sem quantidade, tira tudo
//   dinheiro de para valor motivo            — Mi-Yens de uma carteira para outra (nunca cria nem some)
//   corpo usuario motivo [vida] [fome] [sede] [energia] [higiene] — define as barras (o que não vier fica)
//   curar usuario motivo                     — tira a doença e enche a vida
//   limpar-acessorios usuario motivo         — sujeira 0 nos acessórios equipados
//   encher usuario motivo                    — tudo no máximo (vida, fome, sede, energia, higiene), sem doença
//   cancelar-trocas usuario motivo           — cancela os presentes (/dar) e a mesa de troca abertos
// TODA ação pede motivo e vai para o 📋・logs (src/sistemas/registro.ts).
//
// IDs (só a navegação do "ver"): admmoch:nav:<usuário>[:<vista>:<página>] e admmoch:nav:<usuário>:ver:<vista>:<página>

import { MessageFlags, type ChatInputCommandInteraction, type Guild, type Interaction } from "discord.js";
import { SemSaldo, mover } from "../../sistemas/economia.ts";
import { MESAS, mesaDe } from "../../sistemas/mesa.ts";
import { MAXIMO, NECESSIDADES, energiaDe, higieneDe, necessidadesDe, vidaDe, vidaMaximaDe, type Necessidades } from "../../sistemas/necessidades.ts";
import { registrar } from "../../sistemas/registro.ts";
import { OFERTAS, VALIDADE_MS } from "../../sistemas/trocas.ts";
import { corDoUsuario } from "../../sistemas/cor-pessoal.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { FICHAS } from "../../sistemas/ficha/dados.ts";
import {
  MAX_QTD, MOCHILAS, MOEDA, acharItem, darDoCatalogo, dinheiroDe, ienes, lerNavegacao, mochilaDe, remover, semEspaco, telaItem, telaMochila,
  type Navegacao,
} from "../../sistemas/mochila.ts";
import { ITENS, categoriaPorChave, itemPorId } from "../../data/itens.ts";
import { ACESSORIOS, acessoriosDe, equipados, sujeiraDe, type Acessorios } from "../../sistemas/acessorios-dados.ts";
import { aviso, cartao, edicao, texto, type Payload } from "../../ui/container.ts";
import type { Grupo } from "../tipos.ts";
import { comMotivo, comUsuario, feito, motivoDoComando, responder, sugerir, usuarioDigitado } from "./comum.ts";
import { esquecerDesgaste } from "../../sistemas/equipamento.ts";

const AVISO_DA_EQUIPE = "-# 🛡️ Vista da equipe: para mudar algo, use os outros /admin mochila.";

/** A mochila de `usuario` para a equipe olhar (ou a ficha de um item dela, se `nav.item`). */
async function vistaDe(guild: Guild | null, usuario: string, { vista = "geral", pagina = 0, item }: Partial<Navegacao> = {}): Promise<Payload> {
  const f = FICHAS.pegar(usuario);
  if (!f) return cartao("staff", [aviso("info", `<@${usuario}> não tem ficha aprovada: a mochila é do personagem.`)], { efemera: true });
  const m = mochilaDe(usuario);
  const base = { vista, pagina, nav: `admmoch:nav:${usuario}`, cor: await corDoUsuario(guild, usuario), extras: [texto(AVISO_DA_EQUIPE)] };
  const achado = item !== undefined ? acharItem(m, item) : undefined;
  return achado ? telaItem(f, m, achado.nome, base) : telaMochila(f, m, base);
}

/** Navegação da mochila aberta pelo /admin mochila ver. Só a equipe. Devolve true se era nosso. */
export async function tratarPainelDeMochila(i: Interaction): Promise<boolean> {
  if (!(i.isButton() || i.isStringSelectMenu()) || !i.customId.startsWith("admmoch:")) return false;
  if (!i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(cartao("aviso", [aviso("bloqueio", "Só a equipe olha a mochila dos outros.")], { efemera: true }));
    return true;
  }
  const [, acao, usuario = ""] = i.customId.split(":");
  if (acao !== "nav") return true;
  await i.deferUpdate(); // a tela leva o banner: confirma o clique antes (3 s)
  await i.editReply(edicao(await vistaDe(i.guild, usuario, lerNavegacao(i, `admmoch:nav:${usuario}`))));
  return true;
}

const textoDoCorpo = (u: string) => {
  const n = necessidadesDe(u);
  const max = vidaMaximaDe(u);
  return `vida ${Math.floor(vidaDe(n, max))}/${max}, fome ${Math.round(n.fome)}, sede ${Math.round(n.sede)}, energia ${Math.round(energiaDe(n))}, higiene ${Math.round(higieneDe(n))}${n.doente ? ", doente" : ""}`;
};

/** Grava as barras ligando (ou desligando) o relógio da Doença conforme fome, sede ou higiene em 0. */
function gravarCorpo(u: string, n: Necessidades, antes: Necessidades): void {
  const { zeroDesde: _z, ...resto } = n;
  const zero = n.fome === 0 || n.sede === 0 || higieneDe(n) === 0;
  NECESSIDADES.gravar(u, { ...resto, ...(zero ? { zeroDesde: antes.zeroDesde ?? n.em } : {}) });
}

/** Sem ficha aprovada não há mochila: responde e devolve false. */
async function temFicha(i: ChatInputCommandInteraction, u: string): Promise<boolean> {
  if (FICHAS.pegar(u)) return true;
  await responder(i, "info", `<@${u}> não tem ficha aprovada: a mochila é do personagem.`);
  return false;
}

export const GRUPO_MOCHILA: Grupo = {
  nome: "mochila",
  descricao: "Mochila dos personagens: itens, Mi-Yens e as barras do corpo",
  subcomandos: [
    {
      nome: "ver",
      descricao: "Mostra a mochila de alguém (só olhar)",
      opcoes: (s) => comUsuario(s, "De quem é a mochila"),
      async executar(i) {
        await i.deferReply({ flags: MessageFlags.Ephemeral }); // a mochila leva o banner
        await i.editReply(edicao(await vistaDe(i.guild, i.options.getUser("usuario", true).id), { trocarAnexos: false }));
      },
    },
    {
      nome: "dar",
      descricao: "Dá um item do catálogo",
      opcoes: (s) => comMotivo(comUsuario(s, "Para quem")
        .addStringOption((o) => o.setName("item").setDescription("Item do catálogo (digite para buscar)").setRequired(true).setAutocomplete(true)))
        .addIntegerOption((o) => o.setName("quantidade").setDescription("Quantos (padrão 1)").setMinValue(1).setMaxValue(MAX_QTD)),
      async autocompletar(i) {
        await sugerir(i, ITENS.map((x) => ({ name: `${x.emoji} ${x.nome} ・ ${categoriaPorChave(x.categoria)?.nome ?? x.categoria}`, value: x.id })));
      },
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        if (!(await temFicha(i, u))) return;
        const qtd = i.options.getInteger("quantidade") ?? 1;
        const r = darDoCatalogo(mochilaDe(u), i.options.getString("item", true), qtd);
        if (!r.ok) return responder(i, "erro", r.erro);
        const cheia = semEspaco(u, mochilaDe(u), r.mochila);
        if (cheia) return responder(i, "erro", cheia);
        MOCHILAS.gravar(u, r.mochila);
        const antes = `${r.item.nome} × ${r.item.qtd - qtd}`, depois = `${r.item.nome} × ${r.item.qtd}`;
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Mochila", acao: "Dar item", antes, depois, motivo: motivoDoComando(i) });
        await feito(i, `${r.item.emoji} **${r.item.nome}** × ${qtd} para <@${u}>.`, antes, depois);
      },
    },
    {
      nome: "tirar",
      descricao: "Tira um item da mochila (sem quantidade: tudo)",
      opcoes: (s) => comMotivo(comUsuario(s, "De quem")
        .addStringOption((o) => o.setName("item").setDescription("Item da mochila dessa pessoa").setRequired(true).setAutocomplete(true)))
        .addIntegerOption((o) => o.setName("quantidade").setDescription("Quantos (padrão: todos)").setMinValue(1).setMaxValue(MAX_QTD)),
      async autocompletar(i) {
        const u = usuarioDigitado(i);
        await sugerir(i, (u ? mochilaDe(u).itens : []).map((x) => ({ name: `${x.emoji ?? ""} ${x.nome} (×${x.qtd})`.trim(), value: x.nome })));
      },
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        if (!(await temFicha(i, u))) return;
        const nome = i.options.getString("item", true);
        const tinha = acharItem(mochilaDe(u), nome)?.qtd ?? 0;
        const r = remover(mochilaDe(u), nome, i.options.getInteger("quantidade"));
        if (!r.ok) return responder(i, "erro", r.erro);
        MOCHILAS.gravar(u, r.mochila);
        esquecerDesgaste(u);
        const antes = `${r.item.nome} × ${tinha}`, depois = `${r.item.nome} × ${r.item.qtd}`;
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Mochila", acao: "Tirar item", antes, depois, motivo: motivoDoComando(i) });
        await feito(i, `${r.item.emoji} **${r.item.nome}**: ${r.item.qtd ? `sobrou ${r.item.qtd}` : "saiu da mochila"}.`, antes, depois);
      },
    },
    {
      nome: "dinheiro",
      descricao: `Move ${MOEDA} da carteira de alguém para a de outra pessoa (nunca cria nem some)`,
      opcoes: (s) => comMotivo(s
        .addUserOption((o) => o.setName("de").setDescription("De quem sai").setRequired(true))
        .addUserOption((o) => o.setName("para").setDescription("Quem recebe").setRequired(true))
        .addIntegerOption((o) => o.setName("valor").setDescription("Quanto").setRequired(true).setMinValue(1))),
      async executar(i) {
        const de = i.options.getUser("de", true).id;
        const para = i.options.getUser("para", true).id;
        const valor = i.options.getInteger("valor", true);
        if (de === para) return responder(i, "erro", "Escolha duas pessoas diferentes.");
        for (const u of [de, para]) if (!FICHAS.pegar(u)) return responder(i, "erro", `<@${u}> não tem ficha aprovada.`);
        const antes = ienes(dinheiroDe(mochilaDe(de)));
        try {
          mover(`carteira:${de}`, `carteira:${para}`, valor, "admin", `Equipe (<@${i.user.id}>): ${motivoDoComando(i)}`);
        } catch (e) {
          if (e instanceof SemSaldo) return responder(i, "erro", e.message);
          throw e;
        }
        const depois = ienes(dinheiroDe(mochilaDe(de)));
        await registrar(i.guild, { quem: i.user.id, alvo: de, sistema: "Mochila", acao: `Mover ${MOEDA} para <@${para}>`, antes, depois, motivo: motivoDoComando(i) });
        await feito(i, `${ienes(valor)} de <@${de}> para <@${para}>.`, `carteira de <@${de}>: ${antes}`, depois);
      },
    },
    {
      nome: "corpo",
      descricao: "Define vida, fome, sede, energia e higiene (o que não vier fica como está)",
      opcoes: (s) => comMotivo(comUsuario(s, "De quem"))
        .addIntegerOption((o) => o.setName("vida").setDescription("Vida (0 até o máximo do personagem)").setMinValue(0).setMaxValue(1000))
        .addIntegerOption((o) => o.setName("fome").setDescription(`Fome (0 a ${MAXIMO})`).setMinValue(0).setMaxValue(MAXIMO))
        .addIntegerOption((o) => o.setName("sede").setDescription(`Sede (0 a ${MAXIMO})`).setMinValue(0).setMaxValue(MAXIMO))
        .addIntegerOption((o) => o.setName("energia").setDescription(`Energia (0 a ${MAXIMO})`).setMinValue(0).setMaxValue(MAXIMO))
        .addIntegerOption((o) => o.setName("higiene").setDescription(`Higiene (0 a ${MAXIMO})`).setMinValue(0).setMaxValue(MAXIMO)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        if (!(await temFicha(i, u))) return;
        const atual = necessidadesDe(u);
        const max = vidaMaximaDe(u);
        const valor = (nome: string, agora: number) => i.options.getInteger(nome) ?? Math.round(agora);
        const vida = Math.min(max, valor("vida", vidaDe(atual, max)));
        const antes = textoDoCorpo(u);
        const { dano: _d, ...resto } = atual;
        gravarCorpo(u, {
          ...resto, em: Date.now(),
          fome: valor("fome", atual.fome), sede: valor("sede", atual.sede),
          energia: valor("energia", energiaDe(atual)), higiene: valor("higiene", higieneDe(atual)),
          ...(vida < max ? { dano: max - vida } : {}),
        }, atual);
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Mochila", acao: "Barras do corpo", antes, depois: textoDoCorpo(u), motivo: motivoDoComando(i) });
        await feito(i, `Barras de <@${u}> definidas.`, antes, textoDoCorpo(u));
      },
    },
    {
      nome: "curar",
      descricao: "Tira a doença e enche a vida",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        if (!(await temFicha(i, u))) return;
        const atual = necessidadesDe(u);
        if (!atual.doente && !atual.dano) return responder(i, "info", `<@${u}> não está doente nem ferido(a).`);
        const antes = textoDoCorpo(u);
        const { doente: _d, dano: _v, ...resto } = atual;
        gravarCorpo(u, { ...resto, em: Date.now() }, atual);
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Mochila", acao: "Curar", antes, depois: textoDoCorpo(u), motivo: motivoDoComando(i) });
        await feito(i, `<@${u}> foi curado(a).`, antes, textoDoCorpo(u));
      },
    },
    {
      nome: "limpar-acessorios",
      descricao: "Limpa os acessórios equipados (sujeira 0)",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        if (!(await temFicha(i, u))) return;
        const a = acessoriosDe(u);
        const ids = equipados(u);
        if (!ids.some((id) => sujeiraDe(a, id) > 0)) return responder(i, "info", `<@${u}> não tem acessório sujo equipado.`);
        const texto = (x: Acessorios) => ids.map((id) => `${itemPorId(id)?.emoji ?? "🎀"} ${Math.floor(sujeiraDe(x, id))}`).join(" ・ ");
        const antes = texto(a);
        const depois: Acessorios = { ...a, sujeira: { ...a.sujeira, ...Object.fromEntries(ids.map((id) => [id, 0])) } };
        ACESSORIOS.gravar(u, depois);
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Mochila", acao: "Limpar acessórios", antes, depois: texto(depois), motivo: motivoDoComando(i) });
        await feito(i, `Acessórios de <@${u}> limpos.`, antes, texto(depois));
      },
    },
    {
      nome: "encher",
      descricao: "Vida, fome, sede, energia e higiene no máximo (e sem doença)",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        if (!(await temFicha(i, u))) return;
        const antes = textoDoCorpo(u);
        NECESSIDADES.gravar(u, { fome: MAXIMO, sede: MAXIMO, energia: MAXIMO, higiene: MAXIMO, em: Date.now() });
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Mochila", acao: "Encher tudo", antes, depois: textoDoCorpo(u), motivo: motivoDoComando(i) });
        await feito(i, `Barras de <@${u}> no máximo.`, antes, textoDoCorpo(u));
      },
    },
    {
      nome: "cancelar-trocas",
      descricao: "Cancela os presentes (/dar) e a mesa de troca abertos de alguém",
      opcoes: (s) => comMotivo(comUsuario(s)),
      async executar(i) {
        const u = i.options.getUser("usuario", true).id;
        const agora = Date.now();
        const ofertas = OFERTAS.todos().filter(([, o]) => (o.de === u || o.para === u) && agora - o.criada <= VALIDADE_MS);
        const mesa = mesaDe(u);
        if (!ofertas.length && !mesa) return responder(i, "info", `<@${u}> não tem presente nem mesa de troca abertos.`);
        for (const [id] of ofertas) OFERTAS.apagar(id);
        if (mesa) MESAS.apagar(mesa[0]);
        const antes = [ofertas.length && `${ofertas.length} presente(s)`, mesa && "mesa de troca"].filter(Boolean).join(" + ");
        await registrar(i.guild, { quem: i.user.id, alvo: u, sistema: "Mochila", acao: "Cancelar trocas", antes, depois: "cancelado (nada mudou nas mochilas)", motivo: motivoDoComando(i) });
        await feito(i, "Cancelado. Nada mudou nas mochilas: as propostas só deixaram de valer.", antes, "cancelado");
      },
    },
  ],
};
