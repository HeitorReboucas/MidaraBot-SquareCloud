// Editor de ficha da EQUIPE (/admin ficha editar usuario, 25/11/2026, pedido do dono): muda qualquer
// campo de uma ficha aprovada direto, sem passar pela análise. Raça e potencial NÃO (são os
// sorteios; decisão do dono). Cada campo abre um formulário com as mesmas validações da criação e
// o MOTIVO; tudo vai para o 📋・logs (src/sistemas/registro.ts) e o cartão da ficha acompanha.
//
// IDs: admficha:campo:<usuário> (menu) | formulário admfichaform:<campo>:<usuário>

import {
  FileUploadBuilder, LabelBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle,
  type Interaction, type ModalSubmitInteraction, type StringSelectMenuInteraction,
} from "discord.js";
import { CIDADES, cidadePorChave, type ChaveCidade } from "../../data/cidades.ts";
import { ATRIBUTOS, racaPorChave } from "../../data/racas.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { aplicarPotencial, devolverCargos } from "../../sistemas/ficha/analise.ts";
import { atualizarListaDeAparencias } from "../../sistemas/ficha/aparencias.ts";
import { APARENCIAS, FICHAS, apagarImagemSemUso, chaveFinal, donoDe, salvarImagem } from "../../sistemas/ficha/dados.ts";
import { GENEROS, LIMITES, generoPorChave, validarIdade, validarTexto, type Ficha } from "../../sistemas/ficha/regras.ts";
import { atributosEmTexto, origemEmTexto } from "../../sistemas/ficha/telas.ts";
import { retratoDe } from "../../sistemas/mochila.ts";
import { campoDeTexto, formularioDeAdmin, motivoDe, registrar } from "../../sistemas/registro.ts";
import { aviso, cartao, divisoria, edicao, menu, opcoesDeMenu, rodape, texto, tituloComIcone, type Payload, type TipoAviso } from "../../ui/container.ts";
import { anexos } from "../../ui/icone.ts";

const efemera = (tipo: TipoAviso, frase: string) => cartao(tipo === "erro" ? "erro" : "staff", [aviso(tipo, frase)], { efemera: true });
const cortar = (t: string, n = 150) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/** Os campos editáveis, com o rótulo, o emoji e como mostrar o valor atual. */
const CAMPOS: Record<string, { nome: string; emoji: string; valor: (f: Ficha) => string }> = {
  nome: { nome: "Nome", emoji: "🌸", valor: (f) => f.nome },
  genero: { nome: "Gênero", emoji: "🚻", valor: (f) => generoPorChave(f.genero)?.nome ?? "—" },
  idade: { nome: "Idade", emoji: "🎂", valor: (f) => `${f.idade} anos` },
  cidade: { nome: "Cidade", emoji: "🏙️", valor: (f) => cidadePorChave(f.cidade).nome },
  atributos: { nome: "Atributos", emoji: "📊", valor: (f) => ATRIBUTOS.map((a) => `${a.nome} ${f.atributos[a.chave]}`).join(", ") },
  personalidade: { nome: "Personalidade", emoji: "💭", valor: (f) => cortar(f.personalidade) },
  historia: { nome: "História", emoji: "📜", valor: (f) => cortar(f.historia) },
  aparencia: { nome: "Aparência (imagem)", emoji: "🖼️", valor: (f) => f.aparencia },
  origem: { nome: "Origem", emoji: "🎭", valor: (f) => origemEmTexto(f) },
};

export async function editorDeFicha(usuario: string, recado?: { tipo: TipoAviso; frase: string }): Promise<Payload> {
  const f = FICHAS.pegar(usuario);
  if (!f) return efemera("info", `<@${usuario}> não tem ficha aprovada.`);
  const a = anexos();
  const raca = racaPorChave(f.raca);
  return cartao("staff", [
    tituloComIcone(await retratoDe(a, usuario, "📝"), "📝", `Editar a ficha de ${f.nome}`, `Painel da equipe ・ <@${usuario}>`, "fita",
      `-# ${raca?.emoji ?? ""} ${raca?.nome ?? ""}: raça e potencial não se editam (são os sorteios).`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(Object.entries(CAMPOS).filter(([c]) => c !== "atributos").map(([, c]) => `**${c.emoji} ${c.nome}:** ${c.valor(f)}`).join("\n")),
    divisoria(),
    texto(`**📊 Atributos**\n${atributosEmTexto(f, raca)}`),
    rodape("Toda mudança pede motivo e vai para o 📋 logs", "ok", usuario),
    divisoria(),
    menu(`admficha:campo:${usuario}`, "✏️ Qual campo editar?", Object.entries(CAMPOS).map(([chave, c]) => ({ valor: chave, rotulo: c.nome, emoji: c.emoji }))),
  ], { anexos: a.lista, efemera: true });
}

function menuNoFormulario(id: string, rotulo: string, opcoes: { valor: string; rotulo: string; emoji?: string; padrao?: boolean }[]): LabelBuilder {
  return new LabelBuilder().setLabel(rotulo).setStringSelectMenuComponent(
    new StringSelectMenuBuilder().setCustomId(id).setMinValues(1).setMaxValues(1).addOptions(opcoesDeMenu(opcoes)),
  );
}

function formulario(campo: string, f: Ficha) {
  const id = `admfichaform:${campo}:${f.usuario}`;
  const titulo = `Editar: ${CAMPOS[campo]!.nome}`;
  switch (campo) {
    case "nome": return formularioDeAdmin(id, titulo, [campoDeTexto("valor", "Nome", { valor: f.nome, min: LIMITES.nome[0], max: LIMITES.nome[1] })]);
    case "idade": return formularioDeAdmin(id, titulo, [campoDeTexto("valor", "Idade", { valor: String(f.idade), max: 4, ajuda: `${racaPorChave(f.raca)?.nome}: de ${racaPorChave(f.raca)?.idade.join(" a ")} anos.` })]);
    case "personalidade": return formularioDeAdmin(id, titulo, [campoDeTexto("valor", "Personalidade", { valor: f.personalidade, min: LIMITES.personalidade[0], max: LIMITES.personalidade[1], longo: true })]);
    case "historia": return formularioDeAdmin(id, titulo, [campoDeTexto("valor", "História", { valor: f.historia, min: LIMITES.historia[0], max: LIMITES.historia[1], longo: true })]);
    case "genero": return formularioDeAdmin(id, titulo, [menuNoFormulario("valor", "Gênero", GENEROS.map((g) => ({ valor: g.chave, rotulo: g.nome, emoji: g.emoji, padrao: g.chave === f.genero })))]);
    case "cidade": return formularioDeAdmin(id, titulo, [menuNoFormulario("valor", "Cidade", CIDADES.map((c) => ({ valor: c.chave, rotulo: c.nome, emoji: c.emoji, padrao: c.chave === f.cidade })))]);
    case "atributos": return formularioDeAdmin(id, titulo, ATRIBUTOS.map((a) => campoDeTexto(a.chave, `${a.nome} (1 a ${f.potencial[a.chave]})`, { valor: String(f.atributos[a.chave]), max: 2 })));
    case "aparencia": return formularioDeAdmin(id, titulo, [new LabelBuilder().setLabel("Imagem nova").setDescription("Arte, nunca foto real. PNG, JPG, WEBP ou GIF.")
      .setFileUploadComponent(new FileUploadBuilder().setCustomId("arquivo").setMinValues(1).setMaxValues(1).setRequired(true))]);
    case "origem": {
      const opcional = (cid: string, rotulo: string, valor: string | undefined, max: number) => {
        const t = new TextInputBuilder().setCustomId(cid).setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(max);
        if (valor) t.setValue(valor);
        return new LabelBuilder().setLabel(rotulo).setDescription("Os dois vazios: personagem original (OC).").setTextInputComponent(t);
      };
      return formularioDeAdmin(id, titulo, [opcional("personagem", "Personagem de outra obra", f.personagem, LIMITES.personagem[1]), opcional("obra", "Obra", f.obra, LIMITES.obra[1])]);
    }
  }
  return null;
}

type Mudanca = { ok: true; ficha: Ficha } | { ok: false; erro: string };

/** Lê o formulário e devolve a ficha nova (sem gravar). */
async function lerMudanca(i: ModalSubmitInteraction, campo: string, f: Ficha): Promise<Mudanca> {
  const valor = () => i.fields.getTextInputValue("valor");
  const escolha = () => i.fields.getStringSelectValues("valor")[0] ?? "";
  switch (campo) {
    case "nome": case "personalidade": case "historia": {
      const v = validarTexto(campo, CAMPOS[campo]!.nome, valor());
      return v.ok ? { ok: true, ficha: { ...f, [campo]: v.valor } } : v;
    }
    case "idade": {
      const v = validarIdade(valor(), f.raca);
      return v.ok ? { ok: true, ficha: { ...f, idade: v.valor } } : v;
    }
    case "genero": {
      const g = generoPorChave(escolha());
      return g ? { ok: true, ficha: { ...f, genero: g.chave } } : { ok: false, erro: "Gênero inválido." };
    }
    case "cidade": {
      const c = CIDADES.find((x) => x.chave === escolha());
      return c ? { ok: true, ficha: { ...f, cidade: c.chave as ChaveCidade } } : { ok: false, erro: "Cidade inválida." };
    }
    case "atributos": {
      const atributos = { ...f.atributos };
      for (const a of ATRIBUTOS) {
        const n = Number(i.fields.getTextInputValue(a.chave).trim());
        if (!Number.isInteger(n) || n < 1 || n > f.potencial[a.chave]) return { ok: false, erro: `${a.nome}: de 1 a ${f.potencial[a.chave]} (o potencial).` };
        atributos[a.chave] = n;
      }
      return { ok: true, ficha: { ...f, atributos } };
    }
    case "aparencia": {
      const anexo = i.fields.getUploadedFiles("arquivo", true).first();
      if (!anexo) return { ok: false, erro: "Não recebi a imagem." };
      try {
        return { ok: true, ficha: { ...f, aparencia: await salvarImagem(f.usuario, anexo) } };
      } catch (e) {
        return { ok: false, erro: (e as Error).message };
      }
    }
    case "origem": {
      const personagem = i.fields.getTextInputValue("personagem").trim();
      const obra = i.fields.getTextInputValue("obra").trim();
      if (!personagem && !obra) {
        const { personagem: _p, obra: _o, chavePersonagem: _c, ...resto } = f;
        return { ok: true, ficha: { ...resto, origem: "oc" } };
      }
      const vp = validarTexto("personagem", "Personagem", personagem);
      const vo = validarTexto("obra", "Obra", obra);
      if (!vp.ok) return vp;
      if (!vo.ok) return vo;
      const chave = chaveFinal(vp.valor);
      const dono = donoDe(chave, f.usuario);
      if (dono) return { ok: false, erro: `**${dono.personagem}** já é de <@${dono.usuario}>${dono.pendente ? " (em análise)" : ""}.` };
      return { ok: true, ficha: { ...f, origem: "obra", personagem: vp.valor, obra: vo.valor, chavePersonagem: chave } };
    }
  }
  return { ok: false, erro: "Campo desconhecido." };
}

async function salvar(i: ModalSubmitInteraction<"cached">, campo: string, usuario: string) {
  const tela = async (p: Payload) => (i.isFromMessage() ? i.update(edicao(p)) : i.reply(p));
  const f = FICHAS.pegar(usuario);
  if (!f) return void (await tela(efemera("info", "Essa ficha não existe mais.")));
  const r = await lerMudanca(i, campo, f);
  if (!r.ok) return void (await tela(await editorDeFicha(usuario, { tipo: "erro", frase: r.erro })));
  const nova = r.ficha;
  // Aparência de outra obra: a lista de quem usa quem acompanha (como na aprovação).
  if (campo === "origem") {
    if (f.chavePersonagem && f.chavePersonagem !== nova.chavePersonagem && APARENCIAS.pegar(f.chavePersonagem)?.usuario === usuario) APARENCIAS.apagar(f.chavePersonagem);
    if (nova.origem === "obra" && nova.chavePersonagem) APARENCIAS.gravar(nova.chavePersonagem, { usuario, personagem: nova.personagem ?? "", obra: nova.obra ?? "", desde: new Date().toISOString() });
  }
  FICHAS.gravar(usuario, nova);
  if (campo === "aparencia") apagarImagemSemUso(f.aparencia);
  if (campo === "cidade") await devolverCargos(i.guild, usuario, nova.cidade).catch((e) => console.error("Editor de ficha (cidade):", e));
  if (campo === "origem") await atualizarListaDeAparencias(i.guild).catch((e) => console.error("Editor de ficha (aparências):", e));
  await aplicarPotencial(i.guild, usuario, nova.atributos, nova.potencial).catch((e) => console.error("Editor de ficha (cartão):", e));
  const c = CAMPOS[campo]!;
  await registrar(i.guild, { quem: i.user.id, alvo: usuario, sistema: "Ficha", acao: `Editar ${c.nome}`, antes: c.valor(f), depois: c.valor(nova), motivo: motivoDe(i) });
  await tela(await editorDeFicha(usuario, { tipo: "sucesso", frase: `${c.nome} atualizado(a).` }));
}

/** Trata `admficha:*` e `admfichaform:*`. Só a equipe. Devolve true se era nosso. */
export async function tratarEditorDeFicha(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("admficha:") && !id.startsWith("admfichaform:")) return false;
  if (!i.isRepliable() || !i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(efemera("bloqueio", "Só a equipe edita fichas por aqui."));
    return true;
  }
  const [prefixo, a, b = ""] = id.split(":");
  if (prefixo === "admficha" && i.isStringSelectMenu()) await escolheuCampo(i, b);
  else if (prefixo === "admfichaform" && i.isModalSubmit()) await salvar(i, a ?? "", b);
  return true;
}

async function escolheuCampo(i: StringSelectMenuInteraction, usuario: string) {
  const f = FICHAS.pegar(usuario);
  const campo = i.values[0] ?? "";
  const m = f ? formulario(campo, f) : null;
  if (!m) return void (await i.update(edicao(await editorDeFicha(usuario))));
  await i.showModal(m);
}
