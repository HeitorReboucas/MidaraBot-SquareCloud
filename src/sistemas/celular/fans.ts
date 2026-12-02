// 💋 MiFans (pedido do dono, 26/11/2026): assinatura de conteúdo adulto entre PERSONAGENS, como um OnlyFans.
//
//   - O conteúdo NUNCA aparece no app (as telas do celular são efêmeras e aparecem em qualquer canal, inclusive para
//     menores): ele fica no canal 🔞・mifans, criado já "restrito por idade", num TÓPICO PRIVADO por criador. Só o
//     criador posta no tópico dele, SÓ pelo 📸 Postar do app (pedido do dono, 01/12/2026: tudo em spoiler; ninguém escreve à mão
//     no tópico, nem o criador); quem assina lê, curte e reage.
//   - Assinatura de 7 dias (era 30; pedido do dono, 27/11/2026) pelo preço do criador (M¥ 100 a 20.000), paga pela CONTA: 80% para a conta do criador,
//     20% para a reserva do MiBank (a taxa da plataforma). Renova sozinha; sem saldo, acaba e a pessoa sai do tópico.
//     Cancelar só desliga a renovação: o acesso vai até o fim da semana paga. O preço novo vale na próxima renovação.
//   - Encerrar o perfil de criador tranca o tópico e corta as renovações (sem reembolso da semana em curso).
//
//   - 📸 Postar (01/12/2026): o criador também posta PELO BOT, como no MiGram: o post em IMAGEM (ui/redes-imagem.ts) inteiro em
//     SPOILER no tópico dele (abaixo).
//
// IDs: fans:app | fans:l:<início> (rolagem) | fans:ver (menu) | fans:c:<criador> | fans:assinar:<criador> | fans:cancelar:<criador>
//      fans:perfil (formulário: virar criador / editar) | fans:encerrar | fans:encerrarok | formulário fansform:perfil
//      fans:postar (formulário fansform:post) | fans:curtir:<post> | fans:apagar:<post> (no post do tópico)

import {
  AttachmentBuilder, ButtonStyle, ChannelType, FileUploadBuilder, LabelBuilder, MessageFlags, ModalBuilder, TextInputBuilder,
  TextInputStyle, ThreadAutoArchiveDuration, type Guild, type Interaction, type MessageComponentInteraction, type ModalSubmitInteraction, type ThreadChannel,
} from "discord.js";
import { colecao, transacao } from "../../data/banco.ts";
import { lerEstado } from "../../data/estado.ts";
import { desenharLista, linhasDaLista } from "../../ui/apps-imagem.ts";
import { aviso, botao, botaoLink, cartao, edicao, imagem, linha, menu, texto, type Payload, type TipoAviso, comValorInicial } from "../../ui/container.ts";
import { baixarImagem } from "./telas.ts";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { desenharPostDoFans } from "../../ui/redes-imagem.ts";
import { caminhoDaImagem } from "../ficha/dados.ts";
import { corDoUsuario } from "../cor-pessoal.ts";
import { SemSaldo, mover, saldoDaConta } from "../economia.ts";
import { FICHAS } from "../ficha/dados.ts";
import { ienes } from "../mochila.ts";
import { appPorId, avisoNaConversa, nomeDe, podeUsar } from "./dados.ts";
import { horaDeBrasilia, inicioValido, navegacao, rolagem } from "./nav.ts";

export const PRECO_MIN = 100;
export const PRECO_MAX = 20_000;
export const TAXA_DA_PLATAFORMA = 0.2;
/** Duração de uma assinatura (pedido do dono, 27/11/2026: era 30 dias). */
export const DIAS_DA_ASSINATURA = 7;
export const PERIODO = DIAS_DA_ASSINATURA * 24 * 60 * 60 * 1000;
export const MAX_BIO_FANS = 300;

export interface Criador { preco: number; bio: string; topico: string | null; desde: number; ativo: boolean }
export interface Assinatura { ate: number; renovar: boolean }
export const CRIADORES = colecao<Criador>("fans-criadores");
/** id = "<fã>:<criador>" */
export const ASSINATURAS = colecao<Assinatura>("fans-assinaturas");

type Recado = { tipo: TipoAviso; frase: string };
export type Resultado = { ok: true; frase: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });
const idDa = (fa: string, criador: string) => `${fa}:${criador}`;
export const assinaturaDe = (fa: string, criador: string, agora = Date.now()) => {
  const a = ASSINATURAS.pegar(idDa(fa, criador));
  return a && a.ate > agora ? a : null;
};
export const assinantesDe = (criador: string, agora = Date.now()) =>
  ASSINATURAS.todos().filter(([k, a]) => k.endsWith(`:${criador}`) && a.ate > agora).map(([k]) => k.split(":")[0]!);
export const criadoresAtivos = () => CRIADORES.todos().filter(([, c]) => c.ativo).sort(([a], [b]) => assinantesDe(b).length - assinantesDe(a).length || a.localeCompare(b));

/** Cria ou edita o perfil de criador (preço e bio). */
export function salvarCriador(u: string, preco: number, bio: string, agora = Date.now()): Resultado {
  if (!FICHAS.pegar(u)) return erro("Você ainda não tem ficha aprovada.");
  if (!Number.isInteger(preco) || preco < PRECO_MIN || preco > PRECO_MAX) return erro(`O preço vai de ${ienes(PRECO_MIN)} a ${ienes(PRECO_MAX)} por semana.`);
  const limpo = bio.trim().slice(0, MAX_BIO_FANS);
  if (limpo.length < 10) return erro("Escreva uma bio de pelo menos 10 caracteres.");
  const c = CRIADORES.pegar(u);
  // Aumento de preço não cobra sozinho: quem já assina tem a renovação desligada e é avisado (religa pelo app se quiser).
  const subiu = !!c?.ativo && preco > c.preco;
  transacao(() => {
    CRIADORES.gravar(u, { preco, bio: limpo, topico: c?.topico ?? null, desde: c?.desde ?? agora, ativo: true });
    if (!subiu) return;
    for (const [k, a] of ASSINATURAS.todos()) {
      if (!k.endsWith(`:${u}`) || !a.renovar || a.ate <= agora) continue;
      ASSINATURAS.gravar(k, { ...a, renovar: false });
      avisoNaConversa(u, k.split(":")[0]!, `💋 ${nomeDe(u)} subiu o preço no MiFans para ${ienes(preco)} por semana. A sua assinatura NÃO renova sozinha: ela vale até <t:${Math.floor(a.ate / 1000)}:f>; para continuar, assine de novo pelo app.`, agora);
    }
  });
  if (!c?.ativo) return { ok: true, frase: "Você agora é criador(a) no MiFans!" };
  return { ok: true, frase: subiu ? "Perfil atualizado. Quem já assina foi avisado e só continua se assinar de novo com o preço novo." : "Perfil atualizado. O preço novo vale nas próximas renovações." };
}

/** Paga uma semana (da conta): 80% para o criador, 20% para a reserva. */
function cobrar(fa: string, criador: string, preco: number): void {
  const taxa = Math.ceil(preco * TAXA_DA_PLATAFORMA);
  mover(`banco:${fa}`, `banco:${criador}`, preco - taxa, "assinatura", `MiFans: assinatura de ${nomeDe(criador)}`);
  mover(`banco:${fa}`, "mibank", taxa, "assinatura", "MiFans: taxa da plataforma (20%)");
}

export function assinar(fa: string, criador: string, agora = Date.now()): Resultado {
  const c = CRIADORES.pegar(criador);
  if (!c?.ativo) return erro("Esse perfil não está mais no MiFans.");
  if (fa === criador) return erro("Esse perfil é o seu.");
  const atual = assinaturaDe(fa, criador, agora);
  if (atual?.renovar) return erro(`Você já assina: renova sozinho <t:${Math.floor(atual.ate / 1000)}:R>.`);
  if (atual) {
    ASSINATURAS.gravar(idDa(fa, criador), { ...atual, renovar: true }); // voltou atrás no cancelamento: sem cobrar de novo
    return { ok: true, frase: `Renovação religada: ${ienes(c.preco)} por semana, a partir da próxima. Nada foi cobrado agora.` };
  }
  try {
    transacao(() => {
      cobrar(fa, criador, c.preco);
      ASSINATURAS.gravar(idDa(fa, criador), { ate: agora + PERIODO, renovar: true });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro(`${e.message} A assinatura custa ${ienes(c.preco)} (na conta: ${ienes(saldoDaConta(fa))}).`);
    throw e;
  }
  return { ok: true, frase: `Assinado: ${ienes(c.preco)} por ${DIAS_DA_ASSINATURA} dias. O tópico de ${nomeDe(criador)} já aparece no 🔞・mifans.` };
}

export function cancelar(fa: string, criador: string, agora = Date.now()): Resultado {
  const a = assinaturaDe(fa, criador, agora);
  if (!a?.renovar) return erro("Não há renovação para cancelar.");
  ASSINATURAS.gravar(idDa(fa, criador), { ...a, renovar: false });
  return { ok: true, frase: `Renovação cancelada. Você continua com acesso até <t:${Math.floor(a.ate / 1000)}:f>.` };
}

/** Encerra o perfil de criador: corta as renovações (o tópico é trancado pelo lado do Discord). */
export function encerrarCriador(u: string): Criador | null {
  const c = CRIADORES.pegar(u);
  if (!c?.ativo) return null;
  CRIADORES.gravar(u, { ...c, ativo: false });
  for (const [k, a] of ASSINATURAS.todos()) if (k.endsWith(`:${u}`) && a.renovar) ASSINATURAS.gravar(k, { ...a, renovar: false });
  return c;
}

/** Renova ou encerra as assinaturas vencidas. Devolve os criadores cujo tópico precisa ser refeito. */
export function renovarAssinaturas(agora = Date.now()): Set<string> {
  const mudou = new Set<string>();
  for (const [k, a] of ASSINATURAS.todos()) {
    if (a.ate > agora) continue;
    const [fa, criador] = k.split(":") as [string, string];
    const c = CRIADORES.pegar(criador);
    let renovou = false;
    if (a.renovar && c?.ativo) {
      try {
        transacao(() => {
          cobrar(fa, criador, c.preco);
          ASSINATURAS.gravar(k, { ate: a.ate + PERIODO, renovar: true });
        });
        renovou = true;
      } catch (e) {
        if (!(e instanceof SemSaldo)) throw e;
      }
    }
    if (!renovou) { ASSINATURAS.apagar(k); mudou.add(criador); }
  }
  return mudou;
}

// ---------------- Discord: o tópico de cada criador no 🔞・mifans ----------------

async function canalDosFans(guild: Guild) {
  const id = lerEstado().canais.mifans;
  const c = id ? await guild.channels.fetch(id).catch(() => null) : null;
  return c?.type === ChannelType.GuildText ? c : null;
}

/** Garante o tópico do criador e deixa nele só o criador e quem assina agora. */
export async function sincronizarTopico(guild: Guild, criador: string, agora = Date.now()): Promise<ThreadChannel | null> {
  const c = CRIADORES.pegar(criador);
  const canal = await canalDosFans(guild);
  if (!c || !canal) return null;
  let t = c.topico ? await guild.channels.fetch(c.topico).catch(() => null) : null;
  if (!c.ativo) {
    if (t?.isThread()) await t.edit({ locked: true, archived: true }).catch(() => {});
    await canal.permissionOverwrites.delete(criador).catch(() => {});
    return null;
  }
  // Ninguém escreve à mão no tópico (nem o criador): o conteúdo entra só pelo 📸 Postar, em spoiler. Tira a permissão antiga.
  if (canal.permissionOverwrites.cache.has(criador)) await canal.permissionOverwrites.delete(criador).catch(() => {});
  if (!t?.isThread()) {
    t = await canal.threads.create({
      name: `🔞・${nomeDe(criador)}`.slice(0, 100), type: ChannelType.PrivateThread, invitable: false, autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
    });
    CRIADORES.gravar(criador, { ...c, topico: t.id });
  }
  if (!t.isThread()) return null;
  if (t.archived) await t.edit({ archived: false, locked: false }).catch(() => {});
  const devem = new Set([criador, ...assinantesDe(criador, agora)]);
  const membros = await t.members.fetch().catch(() => null);
  for (const u of devem) if (!membros?.has(u)) await t.members.add(u).catch(() => {});
  if (membros) for (const [id] of membros) if (id !== t.client.user.id && !devem.has(id)) await t.members.remove(id).catch(() => {});
  return t;
}

/** Rotina (10 em 10 min): renova/encerra assinaturas e refaz os tópicos de quem perdeu assinante. */
export async function rotinaDoFans(guild: Guild, agora = Date.now()): Promise<void> {
  for (const criador of renovarAssinaturas(agora)) await sincronizarTopico(guild, criador, agora).catch((e) => console.error("MiFans:", e));
  // Quem virou criador antes de 01/12/2026 ganhou a permissão de escrever no canal: sai (o conteúdo só entra pelo 📸 Postar).
  const canal = await canalDosFans(guild);
  if (canal) for (const [id, c] of CRIADORES.todos()) if (c.ativo && canal.permissionOverwrites.cache.has(id)) await canal.permissionOverwrites.delete(id).catch(() => {});
}

// ---------------- 📸 Postagens pelo bot (pedido do dono, 01/12/2026) ----------------
// "Permitir postagens no MiFans semelhantes ao MiGram ou o MiNews (pelo próprio bot)" + "que todas sejam marcadas com spoiler":
// o criador posta pelo app (📸 Postar: foto e texto, os dois opcionais, um dos dois obrigatório) e o bot publica no tópico dele, com
// a FOTO e o TEXTO em spoiler, ❤️ Curtir (quem está no tópico) e 🗑️ Apagar (só o autor). Escrever à mão no tópico continua valendo.

export const MAX_TEXTO_DO_POST = 1500;
/** `foto`: se o post tem foto (guardada em dados/fans/<id>.jpg, para redesenhar a cada curtida). */
export interface PostDoFans { autor: string; topico: string; mensagem: string; texto: string; foto: boolean; curtidas: string[]; em: number }
/** id aleatório; o reset apaga os do autor (APAGA_SE_CITA em reset.ts). */
export const POSTS_DO_FANS = colecao<PostDoFans>("fans-posts");
const PASTA_FANS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "dados", "fans");
const fotoDoPost = (id: string) => path.join(PASTA_FANS, `${id}.jpg`);
/** O nome com SPOILER_ esconde a imagem também onde o Discord mostra o anexo cru. */
const ARQUIVO_DO_POST = "SPOILER_mifans.png";

function formularioDoPost(): ModalBuilder {
  return new ModalBuilder().setCustomId("fansform:post").setTitle("Postar no MiFans").addLabelComponents(
    new LabelBuilder().setLabel("Foto (opcional)").setDescription("O post sai em spoiler, só no seu tópico do 🔞 mifans (até 8 MB)")
      .setFileUploadComponent(new FileUploadBuilder().setCustomId("foto").setRequired(false).setMinValues(0).setMaxValues(1)),
    new LabelBuilder().setLabel("Texto (opcional)").setTextInputComponent(
      new TextInputBuilder().setCustomId("texto").setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(MAX_TEXTO_DO_POST)),
  );
}

/**
 * O post no tópico: a IMAGEM do post (ui/redes-imagem.ts, como o do MiGram, na cara do MiFans) INTEIRA em spoiler (foto e texto
 * estão nela), ❤️ Curtir e 🗑️ Apagar. Sem a foto guardada, desenha só com o texto.
 */
export async function cartaoDoPostDoFans(id: string, p: PostDoFans, cor: number): Promise<Payload> {
  const f = FICHAS.pegar(p.autor);
  const foto = p.foto && existsSync(fotoDoPost(id)) ? fotoDoPost(id) : null;
  const png = await desenharPostDoFans(cor, {
    autor: nomeDe(p.autor), retrato: caminhoDaImagem(f?.aparencia), emoji: "🌸", foto, texto: p.texto,
    curtidas: p.curtidas.length, assinantes: assinantesDe(p.autor).length,
    quando: new Date(p.em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long" }),
  });
  return cartao(cor, [
    imagem(`attachment://${ARQUIVO_DO_POST}`, `Post do MiFans de ${nomeDe(p.autor)} (em spoiler)`, true),
    linha(
      botao({ id: `fans:curtir:${id}`, rotulo: "Curtir", emoji: "❤️" }),
      botao({ id: `fans:apagar:${id}`, rotulo: "Apagar", emoji: "🗑️", estilo: ButtonStyle.Danger }),
    ),
  ], { anexos: [new AttachmentBuilder(png, { name: ARQUIVO_DO_POST })] });
}

/** Publica o post do formulário no tópico de quem enviou. */
async function publicarNoFans(i: ModalSubmitInteraction, cor: number): Promise<Recado> {
  const u = i.user.id;
  const c = CRIADORES.pegar(u);
  if (!c?.ativo) return { tipo: "erro", frase: "Só quem tem perfil de criador(a) posta no MiFans." };
  if (!i.guild) return { tipo: "erro", frase: "Só dentro do servidor." };
  const enviado = i.fields.getUploadedFiles("foto", false)?.first();
  const textoDoPost = i.fields.getTextInputValue("texto").trim().slice(0, MAX_TEXTO_DO_POST);
  if (!enviado && !textoDoPost) return { tipo: "erro", frase: "Mande uma foto, um texto ou os dois." };
  const baixada = enviado ? await baixarImagem(enviado) : null;
  if (baixada && "erro" in baixada) return { tipo: "erro", frase: baixada.erro };
  const t = await sincronizarTopico(i.guild, u);
  if (!t) return { tipo: "erro", frase: "Não achei o seu tópico no 🔞 mifans. Avise a equipe." };
  const id = `${Date.now().toString(36)}${u.slice(-4)}`;
  if (baixada) {
    mkdirSync(PASTA_FANS, { recursive: true });
    await sharp(baixada.dados, { animated: false }).resize(1000, 1000, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toFile(fotoDoPost(id));
  }
  const post: PostDoFans = { autor: u, topico: t.id, mensagem: "", texto: textoDoPost, foto: !!baixada, curtidas: [], em: Date.now() };
  const msg = await t.send(await cartaoDoPostDoFans(id, post, cor));
  POSTS_DO_FANS.gravar(id, { ...post, mensagem: msg.id });
  return { tipo: "sucesso", frase: `Postado no seu tópico do 🔞 mifans, em spoiler: [ver](${msg.url})` };
}

/** ❤️ e 🗑️ no post do tópico (mensagem do canal: redesenha o post no lugar, ou apaga). Devolve true se era um deles. */
async function botaoDoPost(i: MessageComponentInteraction, acao: string, id: string): Promise<boolean> {
  if (acao !== "curtir" && acao !== "apagar") return false;
  const p = POSTS_DO_FANS.pegar(id);
  const u = i.user.id;
  if (!p) return void (await i.reply(cartao("aviso", [aviso("info", "Esse post não existe mais.")], { efemera: true }))), true;
  if (acao === "apagar") {
    if (p.autor !== u) return void (await i.reply(cartao("aviso", [aviso("bloqueio", "Só quem postou apaga.")], { efemera: true }))), true;
    await i.deferUpdate();
    await i.message.delete().catch(() => {});
    POSTS_DO_FANS.apagar(id);
    rmSync(fotoDoPost(id), { force: true });
    return true;
  }
  await i.deferUpdate();
  const curtidas = p.curtidas.includes(u) ? p.curtidas.filter((x) => x !== u) : [...p.curtidas, u];
  const novo = { ...p, curtidas };
  POSTS_DO_FANS.gravar(id, novo);
  await i.editReply(edicao(await cartaoDoPostDoFans(id, novo, await corDoUsuario(i.guild, p.autor))));
  return true;
}

// ---------------- Telas ----------------

const png = (b: Buffer) => [new AttachmentBuilder(b, { name: "app.png" })];
const link = (guild: Guild | null, id: string | null) => (guild && id ? `https://discord.com/channels/${guild.id}/${id}` : null);

export async function telaFans(u: string, cor: number, inicio = 0, recado?: Recado): Promise<Payload> {
  const todos = criadoresAtivos();
  const minhas = ASSINATURAS.todos().filter(([k, a]) => k.startsWith(`${u}:`) && a.ate > Date.now()).length;
  const eu = CRIADORES.pegar(u);
  const janela = linhasDaLista({ resumo: true, rotulo: true, frase: true });
  const i = inicioValido(inicio, todos.length, janela);
  const visiveis = todos.slice(i, i + janela);
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MiFans", emoji: "💋" }, "Assinaturas de criadores ・ 🔞 +18", {
    resumo: [{ rotulo: "Assinando", valor: String(minhas) }, { rotulo: "Seu perfil", valor: eu?.ativo ? `${assinantesDe(u).length} fã(s)` : "—" }],
    frase: "O conteúdo fica só no canal 🔞 mifans (restrito por idade). Aqui, só os perfis e os preços.",
    rotulo: todos.length ? `Criadores ・ ${i + 1}-${i + visiveis.length} de ${todos.length}` : "Criadores",
    linhas: visiveis.map(([id, c]) => ({
      emoji: "💋", titulo: nomeDe(id), sub: `${assinantesDe(id).length} fã(s) ・ ${c.bio.slice(0, 40)}`,
      direita: `${ienes(c.preco)}/semana`, destaque: !!assinaturaDe(u, id) || id === u,
    })),
    posicao: { inicio: i, total: todos.length },
    vazio: { emoji: "💋", frase: "Ninguém criou um perfil ainda." },
  });
  return cartao(cor, [
    imagem("attachment://app.png", "MiFans"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    visiveis.length ? menu("fans:ver", "Abrir um perfil", visiveis.map(([id, c]) => ({
      valor: id, rotulo: nomeDe(id).slice(0, 100), emoji: assinaturaDe(u, id) ? "✅" : "💋", descricao: `${ienes(c.preco)} por semana ・ ${assinantesDe(id).length} fã(s)`,
    }))) : null,
    rolagem("fans:l", i, todos.length, janela),
    navegacao(null,
      ...(eu?.ativo ? [botao({ id: "fans:postar", rotulo: "Postar", emoji: "📸", estilo: ButtonStyle.Success })] : []),
      botao({ id: "fans:perfil", rotulo: eu?.ativo ? "Meu perfil" : "Virar criador(a)", emoji: "✨", estilo: ButtonStyle.Primary }),
      ...(eu?.ativo ? [botao({ id: "fans:encerrar", rotulo: "Encerrar perfil", emoji: "🚪", estilo: ButtonStyle.Danger })] : []),
    ),
  ], { anexos: png(img), efemera: true, modulo: "celular" });
}

async function telaCriador(u: string, cor: number, criador: string, guild: Guild | null, recado?: Recado): Promise<Payload> {
  const c = CRIADORES.pegar(criador);
  if (!c?.ativo) return telaFans(u, cor, 0, { tipo: "erro", frase: "Esse perfil não está mais no MiFans." });
  const a = assinaturaDe(u, criador);
  const topico = a || criador === u ? link(guild, c.topico) : null;
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MiFans", emoji: "💋" }, nomeDe(criador), {
    resumo: [{ rotulo: "Por semana", valor: ienes(c.preco) }, { rotulo: "Fãs", valor: String(assinantesDe(criador).length) }],
    frase: c.bio,
    rotulo: a ? (a.renovar ? `Assinando ・ renova em ${new Date(a.ate).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "Assinando ・ renovação cancelada") : "Não assinado",
    linhas: [],
    vazio: { emoji: "🔞", frase: "O conteúdo fica no tópico privado do 🔞 mifans." },
  });
  return cartao(cor, [
    imagem("attachment://app.png", `MiFans: ${nomeDe(criador)}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto(`-# Pago pela conta: ${Math.round((1 - TAXA_DA_PLATAFORMA) * 100)}% para ${nomeDe(criador)}, ${Math.round(TAXA_DA_PLATAFORMA * 100)}% de taxa da plataforma. Cancelar só desliga a renovação.`),
    navegacao({ id: "fans:app", rotulo: "MiFans" },
      ...(criador === u ? [] : a?.renovar
        ? [botao({ id: `fans:cancelar:${criador}`, rotulo: "Cancelar renovação", emoji: "🛑", estilo: ButtonStyle.Danger })]
        : [botao({ id: `fans:assinar:${criador}`, rotulo: a ? "Religar renovação" : `Assinar (${ienes(c.preco)})`, emoji: "💋", estilo: ButtonStyle.Success })]),
      ...(topico ? [botaoLink("Abrir o tópico", topico, "🔞")] : []),
    ),
  ], { anexos: png(img), efemera: true, modulo: "celular" });
}

function formularioDoPerfil(u: string): ModalBuilder {
  const c = CRIADORES.pegar(u);
  return new ModalBuilder().setCustomId("fansform:perfil").setTitle("Perfil no MiFans").addLabelComponents(
    new LabelBuilder().setLabel(`Preço por semana (M¥ ${PRECO_MIN} a ${PRECO_MAX})`).setTextInputComponent(
      new TextInputBuilder().setCustomId("preco").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(6).setValue(String(c?.preco ?? 500))),
    new LabelBuilder().setLabel("Bio").setDescription("Como o seu personagem se apresenta (sem dados reais)").setTextInputComponent(
      comValorInicial(new TextInputBuilder().setCustomId("bio").setStyle(TextInputStyle.Paragraph).setRequired(true).setMinLength(10).setMaxLength(MAX_BIO_FANS), c?.bio)),
  );
}

/** Trata `fans:*` e `fansform:*`. Devolve true se era nosso. */
export async function tratarFans(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("fans:") && !id.startsWith("fansform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return true;
  const u = i.user.id;
  const app = appPorId("fans");
  if (!FICHAS.pegar(u) || !app || !podeUsar(u, app)) {
    return void (await i.reply(cartao("aviso", [aviso("bloqueio", "O MiFans é um app do celular (Celular Tsuki ou melhor).")], { efemera: true, modulo: "celular" }))), true;
  }
  const [prefixo, acao = "", arg = ""] = id.split(":");
  if (prefixo === "fans" && i.isButton() && acao === "perfil") return void (await i.showModal(formularioDoPerfil(u))), true;
  if (prefixo === "fans" && i.isButton() && acao === "postar") {
    if (!CRIADORES.pegar(u)?.ativo) return void (await i.reply(cartao("aviso", [aviso("bloqueio", "Só quem tem perfil de criador(a) posta.")], { efemera: true, modulo: "celular" }))), true;
    return void (await i.showModal(formularioDoPost())), true;
  }
  if (prefixo === "fans" && i.isButton() && (await botaoDoPost(i, acao, arg))) return true;
  if (i.isModalSubmit() && !i.isFromMessage()) await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await (i as MessageComponentInteraction | ModalSubmitInteraction).deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  const res = (r: Resultado): Recado => (r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro });

  if (prefixo === "fansform" && acao === "post" && i.isModalSubmit()) return void (await mostrar(await telaFans(u, cor, 0, await publicarNoFans(i, cor)))), true;
  if (prefixo === "fansform" && i.isModalSubmit()) {
    const r = salvarCriador(u, Number(i.fields.getTextInputValue("preco").replace(/\D/g, "")), i.fields.getTextInputValue("bio"));
    if (r.ok && i.guild) await sincronizarTopico(i.guild, u).catch((e) => console.error("MiFans:", e));
    return void (await mostrar(await telaFans(u, cor, 0, res(r)))), true;
  }
  if (acao === "ver" && i.isStringSelectMenu()) return void (await mostrar(await telaCriador(u, cor, i.values[0] ?? "", i.guild))), true;
  if (acao === "c") return void (await mostrar(await telaCriador(u, cor, arg, i.guild))), true;
  if (acao === "l") return void (await mostrar(await telaFans(u, cor, Number(arg) || 0))), true;
  if (acao === "assinar" || acao === "cancelar") {
    const r = acao === "assinar" ? assinar(u, arg) : cancelar(u, arg);
    if (r.ok && i.guild) await sincronizarTopico(i.guild, arg).catch((e) => console.error("MiFans:", e));
    return void (await mostrar(await telaCriador(u, cor, arg, i.guild, res(r)))), true;
  }
  if (acao === "encerrar") {
    return void (await mostrar(cartao(cor, [
      texto("## 🚪 Encerrar o seu perfil no MiFans?"),
      aviso("aviso", "O tópico é trancado e ninguém renova mais. Quem já pagou a semana não é reembolsado."),
      navegacao({ id: "fans:app", rotulo: "Cancelar" }, botao({ id: "fans:encerrarok", rotulo: "Encerrar", emoji: "🚪", estilo: ButtonStyle.Danger })),
    ], { efemera: true, modulo: "celular" }))), true;
  }
  if (acao === "encerrarok") {
    const c = encerrarCriador(u);
    if (c && i.guild) await sincronizarTopico(i.guild, u).catch(() => null);
    return void (await mostrar(await telaFans(u, cor, 0, c ? { tipo: "sucesso", frase: "Perfil encerrado." } : { tipo: "erro", frase: "Você não tem perfil ativo." }))), true;
  }
  return void (await mostrar(await telaFans(u, cor))), true;
}
