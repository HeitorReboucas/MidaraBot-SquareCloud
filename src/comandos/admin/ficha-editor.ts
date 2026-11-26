// Editor de ficha da EQUIPE (/admin ficha editar usuario campo, 25/11/2026, pedido do dono): muda qualquer
// campo de uma ficha aprovada direto, sem passar pela análise. Raça e potencial NÃO (são os
// sorteios; decisão do dono). O comando já abre o formulário do campo escolhido (preenchido com o valor
// atual, sem painel no meio: pedido do dono), com as mesmas validações da criação e o MOTIVO; tudo vai
// para o 📋・logs (src/sistemas/registro.ts) e o cartão da ficha acompanha.
//
// IDs: formulário admfichaform:<campo>:<usuário>

import {
  FileUploadBuilder, LabelBuilder, MessageFlags, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle,
  type Interaction, type ModalSubmitInteraction,
} from "discord.js";
import { CIDADES, cidadePorChave, type ChaveCidade } from "../../data/cidades.ts";
import { ATRIBUTOS, racaPorChave } from "../../data/racas.ts";
import { ehEquipe } from "../../sistemas/equipe.ts";
import { aplicarPotencial, devolverCargos } from "../../sistemas/ficha/analise.ts";
import { atualizarListaDeAparencias } from "../../sistemas/ficha/aparencias.ts";
import { APARENCIAS, FICHAS, apagarImagemSemUso, chaveFinal, donoDe, salvarImagem } from "../../sistemas/ficha/dados.ts";
import { GENEROS, LIMITES, SEXOS, generoEmTexto, generoPorChave, sexoPorChave, validarIdade, validarTexto, type Ficha } from "../../sistemas/ficha/regras.ts";
import { origemEmTexto } from "../../sistemas/ficha/telas.ts";
import { campoDeTexto, formularioDeAdmin, motivoDe, registrar } from "../../sistemas/registro.ts";
import { aviso, cartao, opcoesDeMenu, type TipoAviso } from "../../ui/container.ts";

const efemera = (tipo: TipoAviso, frase: string) => cartao(tipo === "erro" ? "erro" : "staff", [aviso(tipo, frase)], { efemera: true });
const cortar = (t: string, n = 150) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/** Os campos editáveis, com o rótulo, o emoji e como mostrar o valor atual. */
export const CAMPOS: Record<string, { nome: string; emoji: string; valor: (f: Ficha) => string }> = {
  nome: { nome: "Nome", emoji: "🌸", valor: (f) => f.nome },
  genero: { nome: "Sexo e gênero", emoji: "🚻", valor: (f) => `${sexoPorChave(f.sexo)?.nome ?? "—"} ・ ${generoEmTexto(f) ?? "—"}` },
  idade: { nome: "Idade", emoji: "🎂", valor: (f) => `${f.idade} anos` },
  cidade: { nome: "Cidade", emoji: "🏙️", valor: (f) => cidadePorChave(f.cidade).nome },
  atributos: { nome: "Atributos", emoji: "📊", valor: (f) => ATRIBUTOS.map((a) => `${a.nome} ${f.atributos[a.chave]}`).join(", ") },
  personalidade: { nome: "Personalidade", emoji: "💭", valor: (f) => cortar(f.personalidade) },
  historia: { nome: "História", emoji: "📜", valor: (f) => cortar(f.historia) },
  aparencia: { nome: "Aparência (imagem)", emoji: "🖼️", valor: (f) => f.aparencia },
  origem: { nome: "Origem", emoji: "🎭", valor: (f) => origemEmTexto(f) },
};

function menuNoFormulario(id: string, rotulo: string, opcoes: { valor: string; rotulo: string; emoji?: string; padrao?: boolean }[]): LabelBuilder {
  return new LabelBuilder().setLabel(rotulo).setStringSelectMenuComponent(
    new StringSelectMenuBuilder().setCustomId(id).setMinValues(1).setMaxValues(1).addOptions(opcoesDeMenu(opcoes)),
  );
}

/** O formulário de um campo (null se o campo não existe). */
export function formularioDoCampo(campo: string, f: Ficha) {
  const id = `admfichaform:${campo}:${f.usuario}`;
  const titulo = `Editar: ${CAMPOS[campo]!.nome}`;
  switch (campo) {
    case "nome": return formularioDeAdmin(id, titulo, [campoDeTexto("valor", "Nome", { valor: f.nome, min: LIMITES.nome[0], max: LIMITES.nome[1] })]);
    case "idade": return formularioDeAdmin(id, titulo, [campoDeTexto("valor", "Idade", { valor: String(f.idade), max: 4, ajuda: `${racaPorChave(f.raca)?.nome}: de ${racaPorChave(f.raca)?.idade.join(" a ")} anos.` })]);
    case "personalidade": return formularioDeAdmin(id, titulo, [campoDeTexto("valor", "Personalidade", { valor: f.personalidade, min: LIMITES.personalidade[0], max: LIMITES.personalidade[1], longo: true })]);
    case "historia": return formularioDeAdmin(id, titulo, [campoDeTexto("valor", "História", { valor: f.historia, min: LIMITES.historia[0], max: LIMITES.historia[1], longo: true })]);
    case "genero": return formularioDeAdmin(id, titulo, [
      menuNoFormulario("sexo", "Sexo biológico", SEXOS.map((x) => ({ valor: x.chave, rotulo: x.nome, emoji: x.emoji, padrao: x.chave === f.sexo }))),
      menuNoFormulario("genero", "Identidade de gênero", GENEROS.map((g) => ({ valor: g.chave, rotulo: g.nome, emoji: g.emoji, padrao: g.chave === f.genero }))),
    ]);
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
      const s = sexoPorChave(i.fields.getStringSelectValues("sexo")[0]);
      const g = generoPorChave(i.fields.getStringSelectValues("genero")[0]);
      return s && g ? { ok: true, ficha: { ...f, sexo: s.chave, genero: g.chave } } : { ok: false, erro: "Escolha o sexo e o gênero." };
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
  const f = FICHAS.pegar(usuario);
  if (!f) return void (await i.reply(efemera("info", "Essa ficha não existe mais.")));
  await i.deferReply({ flags: MessageFlags.Ephemeral }); // imagem e cartão da ficha podem levar um instante
  const r = await lerMudanca(i, campo, f);
  if (!r.ok) return void (await i.editReply(cartao("erro", [aviso("erro", r.erro)])));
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
  await i.editReply(cartao("sucesso", [aviso("sucesso", `**${c.emoji} ${c.nome}** de ${nova.nome} (<@${usuario}>) atualizado(a).
-# ${cortar(c.valor(f), 80)} → ${cortar(c.valor(nova), 80)}`)]));
}

/** Trata `admfichaform:*`. Só a equipe. Devolve true se era nosso. */
export async function tratarEditorDeFicha(i: Interaction): Promise<boolean> {
  if (!i.isModalSubmit() || !i.customId.startsWith("admfichaform:")) return false;
  if (!i.inCachedGuild()) return true;
  if (!ehEquipe(i.member)) {
    await i.reply(efemera("bloqueio", "Só a equipe edita fichas por aqui."));
    return true;
  }
  const [, campo = "", usuario = ""] = i.customId.split(":");
  await salvar(i, campo, usuario);
  return true;
}
