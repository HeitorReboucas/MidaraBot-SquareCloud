// 🔮 As telas da magia (a partir da ficha do `/combate`): 📖 Grimório, o construtor de feitiço (forma → efeitos → condição →
// modificadores → elemento) e 🔮 Aprender magia (domínio, dom, mestres, livro, estudos da faculdade). Tudo efêmero e trocando
// no lugar. Regras em magia.ts.
//
// IDs: mag:g (grimório) ・ mag:a[:<pag>] (aprender) ・ mag:c (volta à ficha de luta) ・ mag:+ (novo) ・ mag:f|e|k|o|l (menus do
// construtor) ・ mag:s (salvar) ・ mag:x (descartar) ・ mag:d (apagar) ・ mag:u (estudo da faculdade) ・ mag:b:<pag> (livro) ・
// mag:m:<pag>:<mestre> ・ mag:el (afinidade) ・ magform:n (nome do feitiço, nível 30+).

import { AttachmentBuilder, ButtonStyle, MessageFlags, ModalBuilder, type Interaction } from "discord.js";
import { colecao } from "../data/banco.ts";
import { CONDICOES, ELEMENTOS, type Condicao, type Elemento } from "../data/condicoes.ts";
import {
  AUTODIDATA, CONDICOES_DA_ESCOLA, CONDICAO_DO_ELEMENTO, DEGRAUS, EFEITOS_DE_FEITICO, ESCOLAS, FORMAS, MESTRE, MESTRES, MODIFICADORES,
  NIVEL_DO_FEITICO_PROPRIO, alcanceDo, escolaDoFeitico, escolasPermitidas, manaDo, nomeAutomatico, paDo, pecasDo, precoDoMestre,
  problemaDoFeitico, tamanhoDoGrimorio, type EfeitoDeFeitico, type Escola, type Feitico, type Forma, type Modificador,
} from "../data/magia.ts";
import { COR, aviso, botao, cartao, edicao, imagem, linha, menu, texto, type Payload } from "../ui/container.ts";
import { desenharCartas, type CartaNaGrade } from "../ui/cartas-imagem.ts";
import { desenharMestres, type MestreNaTela } from "../ui/mestres-imagem.ts";
import { CIDADES } from "../data/cidades.ts";
import { nivelDoPersonagem } from "./estudos.ts";
import { FICHAS } from "./ficha/dados.ts";
import { telaFichaDeLuta } from "./luta-discord.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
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
const voltar = () => botao({ id: "mag:c", rotulo: "Ficha de luta", emoji: "↩️" });

// ---------------- 📖 Grimório ----------------

/** A cor de cada escola nos cartões. */
const COR_DA_ESCOLA: Record<Escola, string> = { ataque: "#E0736B", protecao: "#5A97E0", cura: "#4FAE74", controle: "#8A6FD1", ilusao: "#D46FB0" };

/** O cartão de um feitiço (grimório e a prévia do construtor). */
function cartaDoFeitico(f: Omit<Feitico, "id">, af: Elemento | null): CartaNaGrade {
  const e = escolaDoFeitico(f);
  return {
    emoji: FORMAS[f.forma].emoji, titulo: f.nome, sub: `${FORMAS[f.forma].nome} ・ ${FORMAS[f.forma].como}`,
    faixa: e ? { texto: `${ESCOLAS[e].nome}`, cor: COR_DA_ESCOLA[e] } : { texto: "Sem escola", cor: "#B8ADB3" },
    linhas: [
      `${EFEITOS_DE_FEITICO[f.efeitos[0]!].emoji} ${f.efeitos.map((x) => EFEITOS_DE_FEITICO[x].nome).join(" + ")}${f.condicao ? ` (${CONDICOES[f.condicao].nome})` : ""}`,
      f.mods.length ? `${MODIFICADORES[f.mods[0]!].emoji} ${f.mods.map((x) => MODIFICADORES[x].nome).join(", ")}` : "➖ Sem modificador",
      f.elemento ? `${ELEMENTOS[f.elemento].emoji} ${ELEMENTOS[f.elemento].nome}${af === f.elemento ? " (sua afinidade: −1 mana)" : ""}` : "⚪ Sem elemento",
    ],
    pilulas: [`rp:luta_pa ${paDo(f)} PA`, `rp:luta_mana ${manaDo(f, af)} mana`, ...(alcanceDo(f) > 1 ? [`🎯 ${alcanceDo(f)} casas`] : []), `🧩 ${pecasDo(f)} peças`],
  };
}

export async function telaGrimorio(u: string, cor: number, recado: string | null = null): Promise<Payload> {
  const lista = feiticosDe(u);
  const max = tamanhoDoGrimorio(nivelDoPersonagem(u));
  const af = elementoDoDom(u);
  const png = await desenharCartas(cor, {
    emoji: "📖", titulo: `Grimório de ${FICHAS.pegar(u)?.nome ?? "você"}`, sub: "o menu ✨ Lançar feitiço do painel da luta usa estes ・ mais espaço a cada 10 níveis (até 8)",
    chips: [{ emoji: "📖", texto: `${lista.length}/${max} feitiços` }, ...(af ? [{ emoji: ELEMENTOS[af].emoji, texto: ELEMENTOS[af].nome }] : [])],
    colunas: 3,
    cartas: [
      ...lista.map((f) => cartaDoFeitico(f, af)),
      ...Array.from({ length: Math.max(0, max - lista.length) }, () => ({ emoji: "✨", titulo: "Espaço livre", sub: "➕ Novo feitiço", apagada: true } as CartaNaGrade)),
    ],
  });
  return cartao(COR.combate, [
    ...(recado ? [texto(recado)] : []),
    imagem("attachment://grimorio.webp", "Grimório"),
    ...(lista.length ? [] : [texto("-# Nenhum feitiço ainda: monte o primeiro no ➕ (precisa de uma escola estudada, no 🔮 Aprender magia).")]),
    ...(lista.length ? [menu("mag:d", "🗑️ Apagar um feitiço", lista.map((f) => ({ valor: f.id, rotulo: f.nome.slice(0, 100), emoji: FORMAS[f.forma].emoji })))] : []),
    linha(
      botao({ id: "mag:+", rotulo: "Novo feitiço", emoji: "➕", estilo: ButtonStyle.Success, desativado: lista.length >= max }),
      botao({ id: "mag:a", rotulo: "Aprender magia", emoji: "rp:mag_mestre" }),
      voltar(),
    ),
  ], { anexos: [new AttachmentBuilder(png, { name: "grimorio.webp" })], efemera: true, modulo: "combate" });
}

// ---------------- ➕ Construtor ----------------

function condicoesPossiveis(u: string, r: Rascunho): Condicao[] {
  const graus = degrausDe(u);
  const lista = (Object.keys(graus) as Escola[]).flatMap((e) => CONDICOES_DA_ESCOLA[e]);
  const doElemento = r.elemento ? CONDICAO_DO_ELEMENTO[r.elemento] : undefined;
  if (graus.ataque && doElemento) lista.push(doElemento);
  return [...new Set(lista)];
}

async function telaConstrutor(u: string, cor: number, recado: string | null = null): Promise<Payload> {
  const r = RASCUNHOS.pegar(u) ?? NOVO;
  const graus = degrausDe(u);
  const prova: Feitico = { ...r, id: "x", nome: nomeAutomatico(r) };
  const problema = problemaDoFeitico(prova, graus);
  const escola = escolaDoFeitico(r);
  const teto = escola ? DEGRAUS[graus[escola] ?? 0].pecas : null;
  const conds = condicoesPossiveis(u, r);
  const nivel = nivelDoPersonagem(u);
  const png = await desenharCartas(cor, {
    emoji: "➕", titulo: "Novo feitiço", sub: "monte pelos menus: forma, efeitos, condição, modificadores e elemento", colunas: 2,
    chips: [{ emoji: "🧩", texto: `${pecasDo(r)}${teto ? `/${teto}` : ""} peças` }, { emoji: problema ? "⚠️" : "✅", texto: problema ? "Falta ajustar" : "Pronto" }],
    cartas: [cartaDoFeitico({ ...r, nome: nomeAutomatico(r) }, elementoDoDom(u))],
  });
  return cartao(COR.combate, [
    imagem("attachment://feitico.webp", "O feitiço"),
    texto([
      recado,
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
  ], { anexos: [new AttachmentBuilder(png, { name: "feitico.webp" })], efemera: true, modulo: "combate" });
}

// ---------------- 🔮 Aprender ----------------

export async function telaAprender(u: string, cor: number, pag: Pagamento = "banco", recado: string | null = null): Promise<Payload> {
  const d = dominioDe(u);
  const dom = temDom(u);
  const af = elementoDoDom(u);
  const nivel = nivelDoPersonagem(u);
  const terminou = d.terminou;
  if (terminou) esquecerTerminou(u);
  const aqui = localDe(u).viagem ? null : MESTRES.find((m) => m.cidade === localDe(u).cidade);
  const doMestre = aqui ? podeEstudar(u, aqui.escola) : null;
  const livres = (Object.keys(ESCOLAS) as Escola[]).filter((e) => podeEstudar(u, e).ok);
  const png = await desenharCartas(cor, {
    emoji: "rp:mag_forma_projetil", titulo: "Aprender magia", sub: "o ESTUDO libera o próximo degrau ・ a PRÁTICA (feitiço que acerta numa luta que vale) completa o atual",
    chips: [
      { emoji: dom ? "✨" : "🌑", texto: dom ? (af ? `Dom: ${ELEMENTOS[af].nome}` : "Tem o dom") : "Sem dom" },
      { emoji: "🏫", texto: `${Object.keys(d.escolas).length}/${escolasPermitidas(nivel)} escolas` },
      { emoji: "🎓", texto: `${d.estudos ?? 0} estudo${d.estudos === 1 ? "" : "s"}` },
    ],
    colunas: 3,
    cartas: (Object.keys(ESCOLAS) as Escola[]).map((e) => {
      const x = d.escolas[e];
      const estudando = d.pendente?.escola === e;
      if (!x) return { emoji: ESCOLAS[e].emoji, titulo: ESCOLAS[e].nome, sub: ESCOLAS[e].resumo, apagada: !estudando, faixa: { texto: estudando ? "Estudando" : "Não estudada", cor: estudando ? COR_DA_ESCOLA[e] : "#C9B7C3" }, linhas: [estudando ? "📚 O estudo está em andamento" : "🔒 Estude com mestre, livro ou faculdade"] } as CartaNaGrade;
      const pr = DEGRAUS[x.degrau].pratica;
      return {
        emoji: ESCOLAS[e].emoji, titulo: ESCOLAS[e].nome, sub: ESCOLAS[e].resumo,
        faixa: { texto: `${DEGRAUS[x.degrau].nome}${estudando ? " ・ estudando" : ""}`, cor: COR_DA_ESCOLA[e] },
        linhas: [`🧩 ${DEGRAUS[x.degrau].pecas} peças por feitiço`],
        barra: pr ? { rotulo: "Prática", valor: `${x.pratica}/${pr}`, fracao: x.pratica / pr, cor: COR_DA_ESCOLA[e] } : { rotulo: "Prática", valor: "topo", fracao: 1, cor: COR_DA_ESCOLA[e] },
      } as CartaNaGrade;
    }),
  });
  // 🔮 Os mestres em imagem (lote 71): o retrato, a escola, a frase e o que vale para a pessoa.
  const nomeDaCidade = (c: string) => CIDADES.find((x) => x.chave === c)?.nome ?? c;
  const mestres: MestreNaTela[] = MESTRES.map((m) => {
    const p = podeEstudar(u, m.escola);
    const preco = p.ok ? `${DEGRAUS[p.degrau].nome} ・ ${m$(precoDoMestre(m, p.degrau))}` : "";
    return {
      id: m.id, nome: m.nome, cidade: nomeDaCidade(m.cidade), frase: m.frase,
      escola: { emoji: ESCOLAS[m.escola].emoji, nome: ESCOLAS[m.escola].nome, cor: COR_DA_ESCOLA[m.escola] },
      estado: !p.ok ? "nao" : aqui?.id === m.id ? "aqui" : "longe",
      detalhe: !p.ok ? (d.escolas[m.escola]?.degrau === DEGRAUS.length - 1 ? "você já é Mestre" : "agora não dá") : preco,
    };
  });
  const pngMestres = await desenharMestres(cor, { sub: `um por cidade ・ só em pessoa ・ ${MESTRE.dias} dias de estudo${dom ? "" : ` ・ sem dom, falha ${MESTRE.falha * 100}%`}`, mestres });
  return cartao(COR.combate, [
    imagem("attachment://magia.webp", "Escolas de magia"),
    imagem("attachment://mestres.webp", "Mestres de magia"),
    texto([
      recado,
      terminou ? (terminou.falhou ? `❌ O estudo de ${ESCOLAS[terminou.escola].nome} não deu certo desta vez (sem dom, falha às vezes).` : `🎉 Você agora é **${DEGRAUS[terminou.degrau].nome}** em ${ESCOLAS[terminou.escola].emoji} ${ESCOLAS[terminou.escola].nome}!`) : null,
      dom ? `✨ **Você tem o dom**: estudar nunca falha${af ? ` e feitiço de ${ELEMENTOS[af].emoji} ${ELEMENTOS[af].nome} custa 1 de mana a menos` : ". Escolha a sua afinidade abaixo"}.`
        : `-# Sem dom: com mestre falha ${MESTRE.falha * 100}%, com livro ${AUTODIDATA.falha * 100}% (o dinheiro não volta). Humano sem dom só aprende na 🎓 Faculdade de Magia.`,
      d.pendente ? `📚 Estudando **${ESCOLAS[d.pendente.escola].nome}** (${DEGRAUS[d.pendente.degrau].nome}) com ${d.pendente.via === "mestre" ? "mestre" : "o livro"}: termina <t:${Math.ceil(d.pendente.fim / 1000)}:R>.` : null,
      `-# 🎓 Cada período aprovado na Faculdade de Magia dá 1 estudo para usar aqui.`,
      `-# rp:mag_mestre **Mestres**: um por cidade, só em pessoa, ${MESTRE.dias} dias de estudo (a segunda imagem).`,
      `-# 📚 Livro da Livraria: ${m$(AUTODIDATA.preco)}, ${AUTODIDATA.dias} dias. Prática: feitiço que acerta numa luta que vale (até 10 por dia).`,
      `-# Pagando com: **${pag === "banco" ? "🏦 conta" : "👛 carteira"}**`,
    ].filter(Boolean).join("\n")),
    ...(aqui && doMestre?.ok ? [linha(botao({
      id: `mag:m:${pag}:${aqui.id}`, rotulo: `Estudar com ${aqui.nome}: ${m$(precoDoMestre(aqui, doMestre.degrau))}`, emoji: "rp:mag_mestre", estilo: ButtonStyle.Primary, desativado: !!d.pendente,
    }))] : []),
    ...(livres.length && !d.pendente ? [menu(`mag:b:${pag}`, `📚 Estudar sozinho (livro ${m$(AUTODIDATA.preco)})`, livres.map((e) => ({ valor: e, rotulo: ESCOLAS[e].nome, emoji: ESCOLAS[e].emoji, descricao: ESCOLAS[e].resumo.slice(0, 100) })))] : []),
    ...(d.estudos && livres.length ? [menu("mag:u", "🎓 Usar um estudo da faculdade", livres.map((e) => ({ valor: e, rotulo: ESCOLAS[e].nome, emoji: ESCOLAS[e].emoji })))] : []),
    ...(dom && !af ? [menu("mag:el", "✨ Escolha a sua afinidade (uma vez)", (Object.keys(ELEMENTOS) as Elemento[]).map((e) => ({ valor: e, rotulo: ELEMENTOS[e].nome, emoji: ELEMENTOS[e].emoji })))] : []),
    linha(
      botao({ id: `mag:a:${pag === "banco" ? "carteira" : "banco"}`, rotulo: pag === "banco" ? "Pagar da carteira" : "Pagar da conta", emoji: pag === "banco" ? "👛" : "🏦" }),
      botao({ id: "mag:g", rotulo: "Grimório", emoji: "📖" }),
      voltar(),
    ),
  ], { anexos: [new AttachmentBuilder(png, { name: "magia.webp" }), new AttachmentBuilder(pngMestres, { name: "mestres.webp" })], efemera: true, modulo: "combate" });
}

// ---------------- Cliques ----------------

export async function tratarMagia(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("mag:") && !id.startsWith("magform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) { await i.reply(cartao("aviso", [aviso("bloqueio", "Você ainda não tem personagem aprovado.")], { efemera: true })); return true; }
  const [, acao, a1, a2] = id.split(":");
  // O desenho leva um tempo: responde antes e troca no lugar.
  const trocar = async (tela: (cor: number) => Promise<Payload>) => {
    if (i.isModalSubmit() && !i.isFromMessage()) await i.deferReply({ flags: MessageFlags.Ephemeral });
    else await i.deferUpdate();
    await i.editReply(edicao(await tela(await corDoUsuario(i.guild, u))));
  };
  const valores = i.isStringSelectMenu() ? i.values : [];
  const r = RASCUNHOS.pegar(u) ?? NOVO;
  const mudar = (x: Partial<Rascunho>) => RASCUNHOS.gravar(u, { ...r, ...x });

  if (id === "magform:n" && i.isModalSubmit()) {
    const s = salvarFeitico(u, { ...r, nome: i.fields.getTextInputValue("nome") });
    if (s.ok) RASCUNHOS.apagar(u);
    await trocar((cor) => s.ok ? telaGrimorio(u, cor, `✅ **${s.feitico.nome}** foi para o grimório.`) : telaConstrutor(u, cor, `🚫 ${s.erro}`));
    return true;
  }
  switch (acao) {
    case "c": await i.deferUpdate(); await i.editReply(edicao((await telaFichaDeLuta(u, await corDoUsuario(i.guild, u)))!)); return true;
    case "g": await trocar((cor) => telaGrimorio(u, cor)); return true;
    case "a": await trocar((cor) => telaAprender(u, cor, (a1 as Pagamento) || "banco")); return true;
    case "+": await trocar((cor) => telaConstrutor(u, cor)); return true;
    case "f": mudar({ forma: valores[0] as Forma }); break;
    case "e": {
      const efeitos = valores as EfeitoDeFeitico[];
      mudar({ efeitos, ...(efeitos.includes("condicao") ? {} : { condicao: undefined }) });
      break;
    }
    case "k": mudar({ condicao: valores[0] as Condicao }); break;
    case "o": mudar({ mods: valores as Modificador[] }); break;
    case "l": mudar({ elemento: valores[0] === "-" ? null : (valores[0] as Elemento) }); break;
    case "x": RASCUNHOS.apagar(u); await trocar((cor) => telaGrimorio(u, cor, "🗑️ Rascunho descartado.")); return true;
    case "s": {
      if (nivelDoPersonagem(u) >= NIVEL_DO_FEITICO_PROPRIO && i.isButton()) {
        await i.showModal(new ModalBuilder().setCustomId("magform:n").setTitle("Nome do feitiço")
          .addLabelComponents(campoDeTexto("nome", "Como ele se chama?", { valor: nomeAutomatico(r), max: 40, min: 2 })));
        return true;
      }
      const s = salvarFeitico(u, r);
      if (s.ok) RASCUNHOS.apagar(u);
      await trocar((cor) => s.ok ? telaGrimorio(u, cor, `✅ **${s.feitico.nome}** foi para o grimório.`) : telaConstrutor(u, cor, `🚫 ${s.erro}`));
      return true;
    }
    case "d": {
      const ok = apagarFeitico(u, valores[0] ?? "");
      await trocar((cor) => telaGrimorio(u, cor, ok ? "🗑️ Feitiço apagado." : "🚫 Esse feitiço já não estava lá."));
      return true;
    }
    case "u": {
      const s = usarEstudo(u, valores[0] as Escola);
      await trocar((cor) => telaAprender(u, cor, "banco", s.ok ? `🎉 Estudo usado: agora você é **${DEGRAUS[s.degrau].nome}** em ${ESCOLAS[valores[0] as Escola].nome}!` : `🚫 ${s.erro}`));
      return true;
    }
    case "b": {
      const s = estudarSozinho(u, valores[0] as Escola, a1 as Pagamento);
      await trocar((cor) => telaAprender(u, cor, a1 as Pagamento, s.ok ? `📚 Livro comprado: o estudo termina <t:${Math.ceil(s.fim / 1000)}:R>.` : `🚫 ${s.erro}`));
      return true;
    }
    case "m": {
      const s = estudarComMestre(u, a2 ?? "", a1 as Pagamento);
      await trocar((cor) => telaAprender(u, cor, a1 as Pagamento, s.ok ? `🧙 Aula marcada: o estudo termina <t:${Math.ceil(s.fim / 1000)}:R>.` : `🚫 ${s.erro}`));
      return true;
    }
    case "el": {
      const s = escolherElemento(u, valores[0] as Elemento);
      await trocar((cor) => telaAprender(u, cor, "banco", s.ok ? `✨ Afinidade: ${ELEMENTOS[valores[0] as Elemento].emoji} ${ELEMENTOS[valores[0] as Elemento].nome}.` : `🚫 ${s.erro}`));
      return true;
    }
    default: return true;
  }
  await trocar((cor) => telaConstrutor(u, cor));
  return true;
}
