// 👑 CEO de uma empresa (pedido do dono, 25/11/2026): o último cargo de toda empresa, vaga única. Chega por
// promoção automática (como os outros cargos) e volta um cargo se ficar 7 dias sem turno (empregos.ts).
// Pelo /celular → 💼 MiJobs → 👑 Administrar, o CEO:
//   - vê o caixa, a folha do mês, os salários pendentes e cada funcionário (cargo, turnos, último turno);
//   - promove (até o cargo antes do CEO, com vaga e requisitos), rebaixa e demite, sempre com MOTIVO;
//   - na loja: muda o preço (70% a 150% do preço padrão; item de preço tabelado não muda) e repõe o
//     estoque pagando o fornecedor com o caixa.
// Toda ação vai para o 📋・logs (como as da equipe) e quem foi atingido recebe o aviso no MiChat.
//
// IDs: ceo:<painel|repor> | ceo:pessoa (menu) | ceo:item (menu) | ceo:<promover|rebaixar|demitir>:<alvo>
//      formulários ceoform:<promover|rebaixar|demitir>:<alvo> | ceoform:preco:<item>

import { AttachmentBuilder, ButtonStyle, MessageFlags, type Interaction, type ModalSubmitInteraction } from "discord.js";
import { empresaPorId, indiceDoCeo, type Empresa } from "../data/empresas.ts";
import { lojaDa, precoPadrao } from "../data/lojas.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, texto, tituloComIcone, type Payload, type TipoAviso } from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import { barraDoApp, horaDeBrasilia, navegacao } from "./celular/nav.ts";
import { desenharLista } from "../ui/apps-imagem.ts";
import { avisoNaConversa } from "./celular/dados.ts";
import { atualizarPainelDaLoja } from "./compras.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { saldoDe } from "./economia.ts";
import { CARGO_MAXIMO_MEIO, PENDENTES, cargosDe, empregados, sairDoEmprego, empregoDe, empregoNa, pagoNoMes, requisitos, tabelaDa, vagasLivres, type Emprego, type Vaga } from "./empregos.ts";
import { FICHAS, caminhoDaImagem } from "./ficha/dados.ts";
import { LOJAS_CONFIG, prateleira, repor } from "./lojas.ts";
import { ienes } from "./mochila.ts";
import { campoDeTexto, formularioDeAdmin, motivoDe, registrar } from "./registro.ts";

type Recado = { tipo: TipoAviso; frase: string };
export type Resultado = { ok: true; frase: string } | { ok: false; erro: string };

export const PRECO_MINIMO = 0.7;
export const PRECO_MAXIMO = 1.5;

const nome = (u: string) => FICHAS.pegar(u)?.nome ?? "essa pessoa";

/** A empresa de quem é CEO (null se não é). */
export function empresaDoCeo(u: string): Empresa | null {
  const emp = empregoDe(u);
  const e = emp && empresaPorId(emp.empresa);
  return e && emp.cargo === indiceDoCeo(e) ? e : null;
}

/** O funcionário `alvo` da empresa do CEO (não o próprio CEO). */
function funcionario(ceo: string, alvo: string): { e: Empresa; emp: Emprego; vaga: Vaga } | { erro: string } {
  const e = empresaDoCeo(ceo);
  if (!e) return { erro: "Só o CEO administra a empresa." };
  if (alvo === ceo) return { erro: "Essa ação não vale para você mesmo(a)." };
  const na = empregoNa(alvo, e.id);
  if (!na) return { erro: "Essa pessoa não trabalha na sua empresa." };
  return { e, emp: na.emp, vaga: na.vaga };
}

export function promover(ceo: string, alvo: string): Resultado {
  const f = funcionario(ceo, alvo);
  if ("erro" in f) return { ok: false, erro: f.erro };
  const novo = f.emp.cargo + 1;
  if (novo >= indiceDoCeo(f.e)) return { ok: false, erro: "Ninguém é promovido a CEO: a vaga é sua." };
  if (f.vaga === "meio" && novo > CARGO_MAXIMO_MEIO) return { ok: false, erro: "Meio período vai até o 2º cargo." };
  if (!vagasLivres(f.e, novo)) return { ok: false, erro: `Sem vaga de ${cargosDe(f.e)[novo]!.nome}.` };
  const falta = requisitos(alvo, f.e, novo, f.emp.turnos).filter((r) => !r.ok);
  if (falta.length) return { ok: false, erro: `Falta para ${cargosDe(f.e)[novo]!.nome}: ${falta.map((r) => r.texto).join(", ")}.` };
  tabelaDa(f.vaga).gravar(alvo, { ...f.emp, cargo: novo });
  return { ok: true, frase: `${nome(alvo)} agora é **${cargosDe(f.e)[novo]!.nome}**.` };
}

export function rebaixar(ceo: string, alvo: string): Resultado {
  const f = funcionario(ceo, alvo);
  if ("erro" in f) return { ok: false, erro: f.erro };
  if (f.emp.cargo === 0) return { ok: false, erro: "Já está no primeiro cargo." };
  tabelaDa(f.vaga).gravar(alvo, { ...f.emp, cargo: f.emp.cargo - 1 });
  return { ok: true, frase: `${nome(alvo)} agora é **${cargosDe(f.e)[f.emp.cargo - 1]!.nome}**.` };
}

export function demitir(ceo: string, alvo: string): Resultado {
  const f = funcionario(ceo, alvo);
  if ("erro" in f) return { ok: false, erro: f.erro };
  sairDoEmprego(alvo, f.vaga);
  return { ok: true, frase: `${nome(alvo)} foi demitido(a).` };
}

/** Faixa de preço que o CEO pode usar; null se o item tem preço tabelado. */
export function faixaDePreco(empresa: string, item: string): [number, number] | null {
  if (lojaDa(empresa)?.itens.find((x) => x.id === item)?.preco) return null;
  const p = precoPadrao(empresa, item);
  return [Math.max(1, Math.ceil(p * PRECO_MINIMO)), Math.floor(p * PRECO_MAXIMO)];
}

export function mudarPreco(ceo: string, item: string, preco: number): Resultado {
  const e = empresaDoCeo(ceo);
  if (!e || !lojaDa(e.id)) return { ok: false, erro: "Só o CEO de uma loja muda preços." };
  const faixa = faixaDePreco(e.id, item);
  if (!faixa) return { ok: false, erro: "Esse item tem preço tabelado." };
  if (!Number.isInteger(preco) || preco < faixa[0] || preco > faixa[1]) return { ok: false, erro: `O preço vai de ${ienes(faixa[0])} a ${ienes(faixa[1])}.` };
  const cfg = LOJAS_CONFIG.pegar(e.id) ?? {};
  LOJAS_CONFIG.gravar(e.id, { ...cfg, precos: { ...cfg.precos, [item]: preco } });
  return { ok: true, frase: `Preço novo: ${ienes(preco)}.` };
}

// ---------------- Telas ----------------

async function telaPainel(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const e = empresaDoCeo(u);
  if (!e) return cartao("aviso", [aviso("bloqueio", "Só o CEO administra a empresa.")], { efemera: true, modulo: "sistema" });
  const cargos = cargosDe(e);
  const gente = empregados(e.id).filter(([x]) => x !== u).sort(([, x], [, y]) => y.cargo - x.cargo);
  const pendente = PENDENTES.todos().filter(([, p]) => p.empresa === e.id).reduce((s, [, p]) => s + p.valor, 0);
  const loja = lojaDa(e.id);
  const itens = loja ? prateleira(e.id) : [];
  const quando = (ms: number) => new Date(ms).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: e.nome, emoji: e.emoji }, `Painel do CEO ・ ${cargos.at(-1)!.nome}`, {
    resumo: [
      { rotulo: "Caixa", valor: ienes(saldoDe(`empresa:${e.id}`)) }, { rotulo: "Folha do mês", valor: ienes(pagoNoMes(e.id)) },
      { rotulo: "Pendente", valor: ienes(pendente), cor: pendente ? "#C2415B" : undefined },
    ],
    rotulo: `Equipe ・ ${gente.length} pessoa(s) ・ vagas ${cargos.slice(0, -1).map((c, n) => `${vagasLivres(e, n)}/${c.vagas}`).join(" ")}`,
    altura: 92,
    linhas: [
      ...gente.slice(0, 20).map(([x, emp, v]) => ({
        foto: caminhoDaImagem(FICHAS.pegar(x)?.aparencia), emoji: "👤", titulo: nome(x), destaque: !!emp.turno,
        sub: `${cargos[emp.cargo]!.nome}${v === "meio" ? " (meio período)" : ""} ・ ${emp.ultimoTurno ? `último turno ${quando(emp.ultimoTurno)}` : "sem turno ainda"}${emp.turno ? " ・ trabalhando" : ""}`,
        direita: `${emp.turnos} turno(s) de experiência`,
      })),
      ...itens.map((p) => ({ emoji: p.item.emoji, titulo: p.item.nome, sub: `Estoque ${p.estoque}/${p.maximo}`, direita: ienes(p.preco), apagada: !p.estoque })),
    ],
    vazio: { emoji: "👑", frase: "Ninguém trabalha aqui além de você." },
  });
  return cartao(cor, [
    imagem("attachment://app.png", `Painel do CEO: ${e.nome}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    gente.length ? menu("ceo:pessoa", "👥 Escolha um funcionário", gente.slice(0, 25).map(([x, emp]) => ({ valor: x, rotulo: nome(x), descricao: cargos[emp.cargo]!.nome }))) : null,
    loja && itens.some((p) => faixaDePreco(e.id, p.id)) ? menu("ceo:item", "💲 Mudar o preço de um item", itens.filter((p) => faixaDePreco(e.id, p.id)).map((p) => ({ valor: p.id, rotulo: p.item.nome, emoji: p.item.emoji, descricao: `Agora ${ienes(p.preco)}` }))) : null,
    navegacao({ id: "trab:jobs", rotulo: "Crachá" }, ...(loja ? [botao({ id: "ceo:repor", rotulo: "Repor tudo (caixa)", emoji: "📦" })] : [])),
  ], { anexos: [new AttachmentBuilder(img, { name: "app.png" })], efemera: true, modulo: "sistema" });
}

async function telaFuncionario(ceo: string, alvo: string, cor: number): Promise<Payload> {
  const f = funcionario(ceo, alvo);
  if ("erro" in f) return telaPainel(ceo, cor, { tipo: "erro", frase: f.erro });
  const a = anexos();
  const cargos = cargosDe(f.e);
  const prox = f.emp.cargo + 1 < indiceDoCeo(f.e) ? cargos[f.emp.cargo + 1]! : null;
  const req = prox ? requisitos(alvo, f.e, f.emp.cargo + 1, f.emp.turnos) : [];
  return cartao(cor, [
    barraDoApp("MiJobs", "👑 painel do CEO"),
    tituloComIcone(await a.icone("👤"), "👤", nome(alvo), `${cargos[f.emp.cargo]!.nome} ・ ${f.e.nome}`, "brilho",
      `-# Tempo de experiência: ${f.emp.turnos} turno(s) ・ desde <t:${Math.floor(f.emp.desde / 1000)}:d>`),
    divisoria(),
    texto(prox ? `**Para ${prox.nome}:** ${req.map((r) => `${r.ok ? "✅" : "❌"} ${r.texto}`).join(" ・ ")} ・ vagas ${vagasLivres(f.e, f.emp.cargo + 1)}` : "-# Já está no cargo mais alto antes do CEO."),
    texto("-# Toda ação pede motivo, vai para o registro da equipe e avisa a pessoa no MiChat."),
    linha(
      botao({ id: `ceo:promover:${alvo}`, rotulo: "Promover", emoji: "📈", estilo: ButtonStyle.Success, desativado: !prox }),
      botao({ id: `ceo:rebaixar:${alvo}`, rotulo: "Rebaixar", emoji: "📉", desativado: f.emp.cargo === 0 }),
      botao({ id: `ceo:demitir:${alvo}`, rotulo: "Demitir", emoji: "🚪", estilo: ButtonStyle.Danger }),
    ),
    navegacao({ id: "ceo:painel", rotulo: "Voltar" }),
  ], { anexos: a.lista, efemera: true, modulo: "sistema" });
}

// ---------------- Cliques ----------------

const ACOES = { promover: "Promover", rebaixar: "Rebaixar", demitir: "Demitir" } as const;
type Acao = keyof typeof ACOES;

/** Trata `ceo:*` e `ceoform:*`. Devolve true se era nosso. */
export async function tratarCeo(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("ceo:") && !id.startsWith("ceoform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return true;
  const u = i.user.id;
  const [prefixo, acao = "", arg = ""] = id.split(":");
  const e = empresaDoCeo(u);
  if (!e) return void (await i.reply(cartao("aviso", [aviso("bloqueio", "Só o CEO administra a empresa.")], { efemera: true, modulo: "sistema" }))), true;

  // Formulários abrem sem adiar.
  if (prefixo === "ceo" && i.isButton() && acao in ACOES) {
    return void (await i.showModal(formularioDeAdmin(`ceoform:${acao}:${arg}`, `${ACOES[acao as Acao]} ${nome(arg)}`))), true;
  }
  if (prefixo === "ceo" && i.isStringSelectMenu() && acao === "item") {
    const item = i.values[0] ?? "";
    const faixa = faixaDePreco(e.id, item);
    const p = prateleira(e.id).find((x) => x.id === item);
    if (!faixa || !p) return void (await i.reply(cartao("aviso", [aviso("erro", "Esse item tem preço tabelado.")], { efemera: true }))), true;
    return void (await i.showModal(formularioDeAdmin(`ceoform:preco:${item}`, `Preço: ${p.item.nome}`, [
      campoDeTexto("preco", `Preço (M¥ ${faixa[0]} a ${faixa[1]})`, { valor: String(p.preco), max: 9 }),
    ]))), true;
  }

  if (i.isModalSubmit()) await (i.isFromMessage() ? i.deferUpdate() : i.deferReply({ flags: MessageFlags.Ephemeral }));
  else await i.deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));

  if (prefixo === "ceoform" && i.isModalSubmit()) return void (await mostrar(await formulario(i, e, acao, arg, cor))), true;
  if (i.isStringSelectMenu() && acao === "pessoa") return void (await mostrar(await telaFuncionario(u, i.values[0] ?? "", cor))), true;
  if (acao === "repor") {
    const caixa = saldoDe(`empresa:${e.id}`);
    const unidades = repor(e.id, 1, "Reposição pelo CEO");
    if (unidades) await registrar(i.guild, { quem: u, alvo: "-", sistema: "Empregos (CEO)", acao: `Repor tudo (${e.nome})`, antes: ienes(caixa), depois: `${unidades} un. ・ caixa ${ienes(saldoDe(`empresa:${e.id}`))}`, motivo: "Reposição pelo painel do CEO" });
    return void (await mostrar(await telaPainel(u, cor, unidades ? { tipo: "sucesso", frase: `${unidades} unidade(s) repostas.` } : { tipo: "aviso", frase: "Nada a repor (cheia ou sem caixa)." }))), true;
  }
  return void (await mostrar(await telaPainel(u, cor))), true;
}

async function formulario(i: ModalSubmitInteraction, e: Empresa, acao: string, arg: string, cor: number): Promise<Payload> {
  const u = i.user.id;
  const motivo = motivoDe(i);
  if (acao === "preco") {
    const antes = prateleira(e.id).find((x) => x.id === arg);
    const r = mudarPreco(u, arg, Number(i.fields.getTextInputValue("preco").replace(/\./g, "").trim()));
    if (r.ok) {
      await registrar(i.guild, { quem: u, alvo: "-", sistema: "Empregos (CEO)", acao: `Preço de ${antes?.item.nome ?? arg} (${e.nome})`, antes: ienes(antes?.preco ?? 0), depois: r.frase, motivo });
      if (i.guild) await atualizarPainelDaLoja(i.guild, e.id).catch(() => {});
    }
    return telaPainel(u, cor, r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro });
  }
  if (!(acao in ACOES)) return telaPainel(u, cor);
  const emp = empregoNa(arg, e.id)?.emp;
  const antes = emp ? cargosDe(e)[emp.cargo]?.nome ?? "-" : "-";
  const r = acao === "promover" ? promover(u, arg) : acao === "rebaixar" ? rebaixar(u, arg) : demitir(u, arg);
  if (!r.ok) return telaPainel(u, cor, { tipo: "erro", frase: r.erro });
  const depois = acao === "demitir" ? "demitido(a)" : cargosDe(e)[empregoNa(arg, e.id)!.emp.cargo]!.nome;
  await registrar(i.guild, { quem: u, alvo: arg, sistema: "Empregos (CEO)", acao: `${ACOES[acao as Acao]} (${e.nome})`, antes, depois, motivo });
  avisoNaConversa(u, arg, acao === "demitir"
    ? `🚪 ${nome(u)} (CEO) demitiu você da ${e.nome}. Motivo: ${motivo}`
    : `${acao === "promover" ? "📈" : "📉"} ${nome(u)} (CEO) mudou seu cargo na ${e.nome}: ${antes} → ${depois}. Motivo: ${motivo}`);
  return telaPainel(u, cor, { tipo: "sucesso", frase: r.frase });
}
