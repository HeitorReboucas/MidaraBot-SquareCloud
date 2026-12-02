// 🔮 As telas da magia (a partir da ficha do `/combate`): 📖 Grimório, o construtor de feitiço (forma → efeitos → condição →
// modificadores → elemento) e 🔮 Aprender magia (domínio, dom, mestres, livro, estudos da faculdade). Tudo efêmero e trocando
// no lugar. Regras em magia.ts.
//
// IDs: mag:g (grimório) ・ mag:a[:<pag>] (aprender) ・ mag:c (volta à ficha de luta) ・ mag:+ (novo) ・ mag:f|e|k|o|l (menus do
// construtor) ・ mag:s (salvar) ・ mag:x (descartar) ・ mag:d (apagar) ・ mag:u (estudo da faculdade) ・ mag:b:<pag> (livro) ・
// mag:m:<pag>:<mestre> ・ mag:el (afinidade) ・ magform:n (nome do feitiço, nível 30+).

import { ButtonStyle, ModalBuilder, type Interaction } from "discord.js";
import { colecao } from "../data/banco.ts";
import { CONDICOES, ELEMENTOS, type Condicao, type Elemento } from "../data/condicoes.ts";
import {
  AUTODIDATA, CONDICOES_DA_ESCOLA, CONDICAO_DO_ELEMENTO, DEGRAUS, EFEITOS_DE_FEITICO, ESCOLAS, FORMAS, MESTRE, MESTRES, MODIFICADORES,
  NIVEL_DO_FEITICO_PROPRIO, alcanceDo, escolaDoFeitico, escolasPermitidas, manaDo, nomeAutomatico, paDo, pecasDo, precoDoMestre,
  problemaDoFeitico, tamanhoDoGrimorio, type EfeitoDeFeitico, type Escola, type Feitico, type Forma, type Modificador,
} from "../data/magia.ts";
import { COR, aviso, botao, cartao, edicao, linha, menu, texto, type Payload } from "../ui/container.ts";
import { nivelDoPersonagem } from "./estudos.ts";
import { FICHAS } from "./ficha/dados.ts";
import { telaFichaDeLuta } from "./luta-discord.ts";
import {
  apagarFeitico, degrausDe, dominioDe, elementoDoDom, escolherElemento, esquecerTerminou, estudarComMestre, estudarSozinho, feiticosDe,
  podeEstudar, salvarFeitico, temDom, usarEstudo, type Pagamento,
} from "./magia.ts";
import { campoDeTexto } from "./registro.ts";
import { localDe } from "./viagem.ts";

type Rascunho = Omit<Feitico, "id" | "nome">;
const RASCUNHOS = colecao<Rascunho>("rascunhos-de-feitico");
const NOVO: Rascunho = { forma: "projetil", efeitos: ["dano"], mods: [], elemento: null };
const m$ = (v: number) => `M¥ ${v.toLocaleString("pt-BR")}`;
const voltar = () => botao({ id: "mag:c", rotulo: "Combate", emoji: "↩️" });

// ---------------- 📖 Grimório ----------------

function telaGrimorio(u: string, recado: string | null = null): Payload {
  const lista = feiticosDe(u);
  const max = tamanhoDoGrimorio(nivelDoPersonagem(u));
  const af = elementoDoDom(u);
  return cartao(COR.combate, [
    texto([
      recado, `## 📖 Grimório ・ ${lista.length}/${max}`,
      lista.length ? lista.map((f) => {
        const e = escolaDoFeitico(f);
        return `${FORMAS[f.forma].emoji} **${f.nome}**${e ? ` ・ ${ESCOLAS[e].emoji}` : ""}\n-# ${f.efeitos.map((x) => EFEITOS_DE_FEITICO[x].nome).join(" + ")}${f.condicao ? ` (${CONDICOES[f.condicao].nome})` : ""}${f.mods.length ? ` ・ ${f.mods.map((x) => MODIFICADORES[x].nome).join(", ")}` : ""}${f.elemento ? ` ・ ${ELEMENTOS[f.elemento].emoji}` : ""} ・ ${paDo(f)} PA ・ ${manaDo(f, af)} mana`;
      }).join("\n") : "-# Nenhum feitiço ainda. Monte o primeiro no ➕ (precisa de uma escola estudada, no 🔮 Aprender magia).",
      `-# Na luta, o menu ✨ Lançar feitiço do painel usa estes. Mais espaço a cada 10 níveis (até 8).`,
    ].filter(Boolean).join("\n")),
    ...(lista.length ? [menu("mag:d", "🗑️ Apagar um feitiço", lista.map((f) => ({ valor: f.id, rotulo: f.nome.slice(0, 100), emoji: FORMAS[f.forma].emoji })))] : []),
    linha(
      botao({ id: "mag:+", rotulo: "Novo feitiço", emoji: "➕", estilo: ButtonStyle.Success, desativado: lista.length >= max }),
      botao({ id: "mag:a", rotulo: "Aprender magia", emoji: "🔮" }),
      voltar(),
    ),
  ], { efemera: true, modulo: "combate" });
}

// ---------------- ➕ Construtor ----------------

function condicoesPossiveis(u: string, r: Rascunho): Condicao[] {
  const graus = degrausDe(u);
  const lista = (Object.keys(graus) as Escola[]).flatMap((e) => CONDICOES_DA_ESCOLA[e]);
  const doElemento = r.elemento ? CONDICAO_DO_ELEMENTO[r.elemento] : undefined;
  if (graus.ataque && doElemento) lista.push(doElemento);
  return [...new Set(lista)];
}

function telaConstrutor(u: string, recado: string | null = null): Payload {
  const r = RASCUNHOS.pegar(u) ?? NOVO;
  const graus = degrausDe(u);
  const prova: Feitico = { ...r, id: "x", nome: nomeAutomatico(r) };
  const problema = problemaDoFeitico(prova, graus);
  const escola = escolaDoFeitico(r);
  const teto = escola ? DEGRAUS[graus[escola] ?? 0].pecas : null;
  const conds = condicoesPossiveis(u, r);
  const nivel = nivelDoPersonagem(u);
  return cartao(COR.combate, [
    texto([
      recado, `## ➕ Novo feitiço ・ ${nomeAutomatico(r)}`,
      `${FORMAS[r.forma].emoji} **${FORMAS[r.forma].nome}** (${FORMAS[r.forma].como}) ・ ${r.efeitos.map((x) => `${EFEITOS_DE_FEITICO[x].emoji} ${EFEITOS_DE_FEITICO[x].nome}`).join(" + ")}${r.condicao ? ` ・ 🎯 ${CONDICOES[r.condicao].nome}` : ""}`,
      `${r.mods.length ? r.mods.map((x) => `${MODIFICADORES[x].emoji} ${MODIFICADORES[x].nome}`).join(" ・ ") : "-# sem modificador"} ・ ${r.elemento ? `${ELEMENTOS[r.elemento].emoji} ${ELEMENTOS[r.elemento].nome}` : "sem elemento"}`,
      `🧩 **${pecasDo(r)}** peça${pecasDo(r) > 1 ? "s" : ""}${teto ? ` de ${teto}` : ""}${escola ? ` (${ESCOLAS[escola].emoji} ${ESCOLAS[escola].nome})` : ""} ・ ⚡ **${paDo(r)} PA** ・ 💧 **${manaDo(r, elementoDoDom(u))} mana**${alcanceDo(r) > 1 ? ` ・ 🎯 ${alcanceDo(r)} casas` : ""}`,
      problema ? `⚠️ ${problema}` : `✅ Pronto para guardar${nivel >= NIVEL_DO_FEITICO_PROPRIO ? " (você dá o nome)" : ""}.`,
    ].filter(Boolean).join("\n")),
    menu("mag:f", "Forma", (Object.keys(FORMAS) as Forma[]).map((f) => ({
      valor: f, rotulo: `${FORMAS[f].nome} (${FORMAS[f].mana} mana)`, emoji: FORMAS[f].emoji, descricao: FORMAS[f].como.slice(0, 100), padrao: r.forma === f,
    }))),
    menu("mag:e", "Efeitos (1 a 3)", (Object.keys(EFEITOS_DE_FEITICO) as EfeitoDeFeitico[]).map((e) => ({
      valor: e, rotulo: `${EFEITOS_DE_FEITICO[e].nome} (${EFEITOS_DE_FEITICO[e].mana} mana)`, emoji: EFEITOS_DE_FEITICO[e].emoji,
      descricao: EFEITOS_DE_FEITICO[e].como.slice(0, 100), padrao: r.efeitos.includes(e),
    })), { max: 3 }),
    ...(r.efeitos.includes("condicao") && conds.length ? [menu("mag:k", "🎯 Qual condição", conds.map((c) => ({
      valor: c, rotulo: CONDICOES[c].nome, emoji: CONDICOES[c].emoji, descricao: CONDICOES[c].efeito.slice(0, 100), padrao: r.condicao === c,
    })))] : []),
    menu("mag:o", "Modificadores (nenhum ou vários)", (Object.keys(MODIFICADORES) as Modificador[]).map((x) => ({
      valor: x, rotulo: `${MODIFICADORES[x].nome} (${MODIFICADORES[x].mana} mana)`, emoji: MODIFICADORES[x].emoji, descricao: MODIFICADORES[x].como, padrao: r.mods.includes(x),
    })), { min: 0, max: 5 }),
    menu("mag:l", "Elemento", [{ valor: "-", rotulo: "Sem elemento", emoji: "⚪", padrao: !r.elemento }, ...(Object.keys(ELEMENTOS) as Elemento[]).map((e) => ({
      valor: e, rotulo: ELEMENTOS[e].nome, emoji: ELEMENTOS[e].emoji, padrao: r.elemento === e,
    }))]),
    linha(
      botao({ id: "mag:s", rotulo: "Guardar no grimório", emoji: "✅", estilo: ButtonStyle.Success, desativado: !!problema }),
      botao({ id: "mag:x", rotulo: "Descartar", emoji: "🗑️" }),
      botao({ id: "mag:g", rotulo: "Grimório", emoji: "↩️" }),
    ),
  ], { efemera: true, modulo: "combate" });
}

// ---------------- 🔮 Aprender ----------------

function telaAprender(u: string, pag: Pagamento = "banco", recado: string | null = null): Payload {
  const d = dominioDe(u);
  const dom = temDom(u);
  const af = elementoDoDom(u);
  const nivel = nivelDoPersonagem(u);
  const terminou = d.terminou;
  if (terminou) esquecerTerminou(u);
  const aqui = localDe(u).viagem ? null : MESTRES.find((m) => m.cidade === localDe(u).cidade);
  const doMestre = aqui ? podeEstudar(u, aqui.escola) : null;
  const livres = (Object.keys(ESCOLAS) as Escola[]).filter((e) => podeEstudar(u, e).ok);
  return cartao(COR.combate, [
    texto([
      recado,
      terminou ? (terminou.falhou ? `❌ O estudo de ${ESCOLAS[terminou.escola].nome} não deu certo desta vez (sem dom, falha às vezes).` : `🎉 Você agora é **${DEGRAUS[terminou.degrau].nome}** em ${ESCOLAS[terminou.escola].emoji} ${ESCOLAS[terminou.escola].nome}!`) : null,
      "## 🔮 Aprender magia",
      dom ? `✨ **Você tem o dom**: estudar nunca falha${af ? ` e feitiço de ${ELEMENTOS[af].emoji} ${ELEMENTOS[af].nome} custa 1 de mana a menos` : ". Escolha a sua afinidade abaixo"}.`
        : `-# Sem dom: com mestre falha ${MESTRE.falha * 100}%, com livro ${AUTODIDATA.falha * 100}% (o dinheiro não volta). Humano sem dom só aprende na 🎓 Faculdade de Magia.`,
      `**Escolas** (${Object.keys(d.escolas).length} de ${escolasPermitidas(nivel)} no seu nível)`,
      (Object.keys(ESCOLAS) as Escola[]).map((e) => {
        const x = d.escolas[e];
        if (!x) return `${ESCOLAS[e].emoji} ${ESCOLAS[e].nome}: -# não estudada`;
        const pr = DEGRAUS[x.degrau].pratica;
        return `${ESCOLAS[e].emoji} **${ESCOLAS[e].nome}**: ${DEGRAUS[x.degrau].nome} (${DEGRAUS[x.degrau].pecas} peças)${pr ? ` ・ prática ${x.pratica}/${pr}` : " ・ topo"}`;
      }).join("\n"),
      d.pendente ? `📚 Estudando **${ESCOLAS[d.pendente.escola].nome}** (${DEGRAUS[d.pendente.degrau].nome}) com ${d.pendente.via === "mestre" ? "mestre" : "o livro"}: termina <t:${Math.ceil(d.pendente.fim / 1000)}:R>.` : null,
      `🎓 Estudos da faculdade para usar: **${d.estudos ?? 0}** -# (cada período aprovado na Faculdade de Magia dá 1)`,
      `**Mestres** (um por cidade, só em pessoa; ${MESTRE.dias} dias):\n${MESTRES.map((m) => {
        const p = podeEstudar(u, m.escola);
        return `${m.emoji} ${m.nome} ・ ${ESCOLAS[m.escola].nome} ・ ${p.ok ? `${DEGRAUS[p.degrau].nome} ${m$(precoDoMestre(m, p.degrau))}` : "—"}`;
      }).join("\n")}`,
      `-# 📚 Livro da Livraria: ${m$(AUTODIDATA.preco)}, ${AUTODIDATA.dias} dias. Prática: feitiço que acerta numa luta que vale (até 10 por dia).`,
      `-# Pagando com: **${pag === "banco" ? "🏦 conta" : "👛 carteira"}**`,
    ].filter(Boolean).join("\n")),
    ...(aqui && doMestre?.ok ? [linha(botao({
      id: `mag:m:${pag}:${aqui.id}`, rotulo: `Estudar com ${aqui.nome}: ${m$(precoDoMestre(aqui, doMestre.degrau))}`, emoji: aqui.emoji, estilo: ButtonStyle.Primary, desativado: !!d.pendente,
    }))] : []),
    ...(livres.length && !d.pendente ? [menu(`mag:b:${pag}`, `📚 Estudar sozinho (livro ${m$(AUTODIDATA.preco)})`, livres.map((e) => ({ valor: e, rotulo: ESCOLAS[e].nome, emoji: ESCOLAS[e].emoji, descricao: ESCOLAS[e].resumo.slice(0, 100) })))] : []),
    ...(d.estudos && livres.length ? [menu("mag:u", "🎓 Usar um estudo da faculdade", livres.map((e) => ({ valor: e, rotulo: ESCOLAS[e].nome, emoji: ESCOLAS[e].emoji })))] : []),
    ...(dom && !af ? [menu("mag:el", "✨ Escolha a sua afinidade (uma vez)", (Object.keys(ELEMENTOS) as Elemento[]).map((e) => ({ valor: e, rotulo: ELEMENTOS[e].nome, emoji: ELEMENTOS[e].emoji })))] : []),
    linha(
      botao({ id: `mag:a:${pag === "banco" ? "carteira" : "banco"}`, rotulo: pag === "banco" ? "Pagar da carteira" : "Pagar da conta", emoji: pag === "banco" ? "👛" : "🏦" }),
      botao({ id: "mag:g", rotulo: "Grimório", emoji: "📖" }),
      voltar(),
    ),
  ], { efemera: true, modulo: "combate" });
}

// ---------------- Cliques ----------------

export async function tratarMagia(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("mag:") && !id.startsWith("magform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) { await i.reply(cartao("aviso", [aviso("bloqueio", "Você ainda não tem personagem aprovado.")], { efemera: true })); return true; }
  const [, acao, a1, a2] = id.split(":");
  const trocar = (p: Payload) => (i.isModalSubmit() ? (i.isFromMessage() ? i.update(edicao(p)) : i.reply(p)) : i.update(edicao(p)));
  const valores = i.isStringSelectMenu() ? i.values : [];
  const r = RASCUNHOS.pegar(u) ?? NOVO;
  const mudar = (x: Partial<Rascunho>) => RASCUNHOS.gravar(u, { ...r, ...x });

  if (id === "magform:n" && i.isModalSubmit()) {
    const s = salvarFeitico(u, { ...r, nome: i.fields.getTextInputValue("nome") });
    if (s.ok) RASCUNHOS.apagar(u);
    await trocar(s.ok ? telaGrimorio(u, `✅ **${s.feitico.nome}** foi para o grimório.`) : telaConstrutor(u, `🚫 ${s.erro}`));
    return true;
  }
  switch (acao) {
    case "c": await trocar(telaFichaDeLuta(u)!); return true;
    case "g": await trocar(telaGrimorio(u)); return true;
    case "a": await trocar(telaAprender(u, (a1 as Pagamento) || "banco")); return true;
    case "+": await trocar(telaConstrutor(u)); return true;
    case "f": mudar({ forma: valores[0] as Forma }); break;
    case "e": {
      const efeitos = valores as EfeitoDeFeitico[];
      mudar({ efeitos, ...(efeitos.includes("condicao") ? {} : { condicao: undefined }) });
      break;
    }
    case "k": mudar({ condicao: valores[0] as Condicao }); break;
    case "o": mudar({ mods: valores as Modificador[] }); break;
    case "l": mudar({ elemento: valores[0] === "-" ? null : (valores[0] as Elemento) }); break;
    case "x": RASCUNHOS.apagar(u); await trocar(telaGrimorio(u, "🗑️ Rascunho descartado.")); return true;
    case "s": {
      if (nivelDoPersonagem(u) >= NIVEL_DO_FEITICO_PROPRIO && i.isButton()) {
        await i.showModal(new ModalBuilder().setCustomId("magform:n").setTitle("Nome do feitiço")
          .addLabelComponents(campoDeTexto("nome", "Como ele se chama?", { valor: nomeAutomatico(r), max: 40, min: 2 })));
        return true;
      }
      const s = salvarFeitico(u, r);
      if (s.ok) RASCUNHOS.apagar(u);
      await trocar(s.ok ? telaGrimorio(u, `✅ **${s.feitico.nome}** foi para o grimório.`) : telaConstrutor(u, `🚫 ${s.erro}`));
      return true;
    }
    case "d": {
      const ok = apagarFeitico(u, valores[0] ?? "");
      await trocar(telaGrimorio(u, ok ? "🗑️ Feitiço apagado." : "🚫 Esse feitiço já não estava lá."));
      return true;
    }
    case "u": {
      const s = usarEstudo(u, valores[0] as Escola);
      await trocar(telaAprender(u, "banco", s.ok ? `🎉 Estudo usado: agora você é **${DEGRAUS[s.degrau].nome}** em ${ESCOLAS[valores[0] as Escola].nome}!` : `🚫 ${s.erro}`));
      return true;
    }
    case "b": {
      const s = estudarSozinho(u, valores[0] as Escola, a1 as Pagamento);
      await trocar(telaAprender(u, a1 as Pagamento, s.ok ? `📚 Livro comprado: o estudo termina <t:${Math.ceil(s.fim / 1000)}:R>.` : `🚫 ${s.erro}`));
      return true;
    }
    case "m": {
      const s = estudarComMestre(u, a2 ?? "", a1 as Pagamento);
      await trocar(telaAprender(u, a1 as Pagamento, s.ok ? `🧙 Aula marcada: o estudo termina <t:${Math.ceil(s.fim / 1000)}:R>.` : `🚫 ${s.erro}`));
      return true;
    }
    case "el": {
      const s = escolherElemento(u, valores[0] as Elemento);
      await trocar(telaAprender(u, "banco", s.ok ? `✨ Afinidade: ${ELEMENTOS[valores[0] as Elemento].emoji} ${ELEMENTOS[valores[0] as Elemento].nome}.` : `🚫 ${s.erro}`));
      return true;
    }
    default: return true;
  }
  await trocar(telaConstrutor(u));
  return true;
}
