// Telas de MONTAR uma proposta (/dar e /trocar). O comando recebe só o necessário (a pessoa) e
// abre um container; o resto se escolhe por menus e botões (pedido do dono, 25/11/2026):
//   1. 👤 com quem: vem do comando (/dar usuario, /trocar usuario);
//   2. 🎒 o que entrega (menu da própria mochila) e, na troca, o que pede (menu da mochila do outro);
//      com mais de um, um formulário pergunta quantos;
//   3. ✅ Confirmar: a proposta vai para o canal e o outro aceita ou recusa (trocas.ts).
// O rascunho fica no banco (coleção "montagens", id = quem monta): sobrevive a reinício do bot.
//
// IDs: mont:da / mont:pede (menu) | mont:confirmar | mont:cancelar
//      formulário montform:<da|pede>:<item ou VALOR_DINHEIRO>

import { ButtonStyle, type Interaction, type ModalSubmitInteraction, type StringSelectMenuInteraction, type User } from "discord.js";
import { colecao } from "../data/banco.ts";
import {
  aviso, botao, cabecalho, cartao, divisoria, edicao, linha, menu, progresso, rodape, texto, tituloComIcone,
  type OpcaoMenu, type Payload,
} from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import { FICHAS } from "./ficha/dados.ts";
import {
  EMOJI_DINHEIRO, MOEDA, acharItem, dinheiroDe, formularioDeQuantidade, ienes, mochilaDe, quantidadeDoFormulario, retratoDe,
  type Coisa, type Mochila, type Recado,
} from "./mochila.ts";
import { VALOR_DINHEIRO, abrirOferta, conferirJogadores, efemera, textoDaCoisa, VALIDADE_MS } from "./trocas.ts";

export interface Montagem {
  tipo: "dar" | "troca";
  para: string;
  da?: Coisa;
  pede?: Coisa;
}

/** Coleção "montagens", id = quem está montando (uma por pessoa: abrir de novo recomeça). */
export const MONTAGENS = colecao<Montagem>("montagens");

type Lado = "da" | "pede";

/** Opções do menu: Mi-Yens (se tiver) e os itens, com o escolhido marcado. shortcut: até 25 (limite do menu); paginar se a mochila passar disso. */
function opcoesDaMochila(m: Mochila, escolhido?: Coisa): OpcaoMenu[] {
  const opcoes: OpcaoMenu[] = [];
  if (dinheiroDe(m) > 0) {
    opcoes.push({ valor: VALOR_DINHEIRO, rotulo: `${MOEDA} (tem ${ienes(dinheiroDe(m))})`, emoji: EMOJI_DINHEIRO, padrao: escolhido?.tipo === "dinheiro" });
  }
  for (const x of [...m.itens].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))) {
    opcoes.push({ valor: x.nome, rotulo: `${x.nome} (×${x.qtd})`.slice(0, 100), emoji: x.emoji, padrao: escolhido?.tipo === "item" && escolhido.nome === x.nome });
  }
  return opcoes.slice(0, 25);
}

const pronta = (m: Montagem) => !!m.da && (m.tipo === "dar" || !!m.pede);

/** Nome do personagem de `usuario` (a ficha), para as telas falarem do personagem e não da conta. */
export const nomeDoPersonagem = (usuario: string) => FICHAS.pegar(usuario)?.nome ?? "essa pessoa";

/** Tela de montar (efêmera): retrato do outro personagem à direita, pergunta no título, progresso. */
export async function telaMontagem(de: string, m: Montagem, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const troca = m.tipo === "troca";
  const outro = nomeDoPersonagem(m.para);
  const passos = troca ? 2 : 1;
  const feitos = (m.da ? 1 : 0) + (troca && m.pede ? 1 : 0);
  const ou = (c: Coisa | undefined, dono: string) => (c ? textoDaCoisa(dono, c) : "-# escolha no menu abaixo");
  const minhas = opcoesDaMochila(mochilaDe(de), m.da);
  const dele = troca ? opcoesDaMochila(mochilaDe(m.para), m.pede) : [];
  return cartao("personagens", [
    tituloComIcone(
      await retratoDe(a, m.para, troca ? "🔄" : "🎁"), troca ? "🔄" : "🎁",
      troca ? `O que você e ${outro} vão trocar?` : `O que você vai dar para ${outro}?`,
      `${troca ? "Troca com" : "Presente para"} <@${m.para}>`, troca ? "brilho" : "coracao",
      `-# ${progresso(feitos, passos)}`,
    ),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(troca
      ? [`${cabecalho("📤", "Você entrega")}\n${ou(m.da, de)}`, `${cabecalho("📥", "Você recebe")}\n${ou(m.pede, m.para)}`].join("\n\n")
      : `${cabecalho("🎁", "O presente")}\n${ou(m.da, de)}`),
    rodape(`Nada sai da sua mochila até ${outro} aceitar`, "fofo", de),
    divisoria(),
    minhas.length
      ? menu("mont:da", troca ? "📤 O que você entrega?" : "🎁 O que você quer dar?", minhas)
      : aviso("info", "Sua mochila está vazia: não tem o que entregar."),
    troca && (dele.length
      ? menu("mont:pede", `📥 O que você quer de ${outro}?`.slice(0, 150), dele)
      : aviso("info", `A mochila de ${outro} está vazia.`)),
    !pronta(m) && texto(`-# ${troca ? "Escolha o que entrega e o que recebe" : "Escolha o presente"} para liberar o **${troca ? "Propor troca" : "Confirmar"}**.`),
    linha(
      botao({ id: "mont:confirmar", rotulo: troca ? "Propor troca" : "Confirmar", emoji: "✅", estilo: ButtonStyle.Success, desativado: !pronta(m) }),
      botao({ id: "mont:cancelar", rotulo: "Cancelar", emoji: "↩️" }),
    ),
  ], { anexos: a.lista, efemera: true });
}

/** O comando: confere a pessoa, começa uma montagem do zero e mostra a tela. */
export async function abrirMontagem(de: string, tipo: Montagem["tipo"], alvo: User): Promise<Payload> {
  const erro = conferirJogadores(de, alvo.id, alvo.bot);
  if (erro) return efemera("bloqueio", erro);
  const m: Montagem = { tipo, para: alvo.id };
  MONTAGENS.gravar(de, m);
  return telaMontagem(de, m);
}

const fim = (tipo: "sucesso" | "info", frase: string): Payload =>
  cartao(tipo === "sucesso" ? "sucesso" : "aviso", [aviso(tipo, frase)], { efemera: true });

/** Trata `mont:*` e `montform:*`. Devolve true se era nosso. */
export async function tratarMontagem(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("mont:") && !id.startsWith("montform:")) return false;
  if (!i.isRepliable()) return true;
  const m = MONTAGENS.pegar(i.user.id);
  if (!m) {
    await i.reply(efemera("info", "Essa tela é antiga. Use **/dar** ou **/trocar** de novo."));
    return true;
  }
  if (i.isStringSelectMenu() && (id === "mont:da" || id === "mont:pede")) await coisaEscolhida(i, m, id.slice(5) as Lado);
  else if (i.isModalSubmit() && id.startsWith("montform:")) await quantidadeEnviada(i, m);
  else if (i.isButton() && id === "mont:cancelar") {
    MONTAGENS.apagar(i.user.id);
    await i.update(edicao(fim("info", "Cancelado. Nada mudou na sua mochila.")));
  } else if (i.isButton() && id === "mont:confirmar") {
    if (!pronta(m)) {
      await i.update(edicao(await telaMontagem(i.user.id, m, { tipo: "aviso", frase: "Falta escolher alguma coisa." })));
      return true;
    }
    if (m.da?.tipo === "dinheiro" && m.pede?.tipo === "dinheiro") {
      await i.update(edicao(await telaMontagem(i.user.id, m, { tipo: "erro", frase: `Trocar ${MOEDA} por ${MOEDA} não muda nada. Use **/dar**.` })));
      return true;
    }
    const canal = i.channel;
    if (!canal?.isSendable()) {
      await i.update(edicao(await telaMontagem(i.user.id, m, { tipo: "erro", frase: "Não consigo mandar mensagem neste canal. Use o comando em outro." })));
      return true;
    }
    const r = await abrirOferta({ tipo: m.tipo, de: i.user.id, para: m.para, da: m.da!, ...(m.tipo === "troca" ? { pede: m.pede! } : {}) });
    if (!r.ok) {
      await i.update(edicao(await telaMontagem(i.user.id, m, { tipo: "erro", frase: r.erro })));
      return true;
    }
    MONTAGENS.apagar(i.user.id);
    await canal.send(r.mensagem);
    await i.update(edicao(fim("sucesso", `Proposta enviada a ${nomeDoPersonagem(m.para)} (<@${m.para}>)! Ela está no canal e vale por **${VALIDADE_MS / 60000} minutos**; lá você também pode cancelar.`)));
  }
  return true;
}

/** De quem é a mochila de cada lado. */
const donoDoLado = (de: string, m: Montagem, lado: Lado) => (lado === "da" ? de : m.para);

/** Quanto dá para escolher no máximo daquele valor, naquela mochila (0 = não tem). */
function maximo(dono: string, valor: string): number {
  const mochila = mochilaDe(dono);
  return valor === VALOR_DINHEIRO ? dinheiroDe(mochila) : (acharItem(mochila, valor)?.qtd ?? 0);
}

function coisa(dono: string, valor: string, qtd: number): Coisa {
  return valor === VALOR_DINHEIRO ? { tipo: "dinheiro", valor: qtd } : { tipo: "item", nome: acharItem(mochilaDe(dono), valor)!.nome, qtd };
}

function gravarLado(de: string, m: Montagem, lado: Lado, c: Coisa): Montagem {
  return MONTAGENS.gravar(de, { ...m, [lado]: c });
}

async function coisaEscolhida(i: StringSelectMenuInteraction, m: Montagem, lado: Lado) {
  const dono = donoDoLado(i.user.id, m, lado);
  const valor = i.values[0] ?? "";
  const max = dono ? maximo(dono, valor) : 0;
  if (!dono || max < 1) return void (await i.update(edicao(await telaMontagem(i.user.id, m, { tipo: "erro", frase: "Isso não está mais na mochila. Escolha de novo." }))));
  // Item que só tem 1: não pergunta quantos.
  if (valor !== VALOR_DINHEIRO && max === 1) return void (await i.update(edicao(await telaMontagem(i.user.id, gravarLado(i.user.id, m, lado, coisa(dono, valor, 1))))));
  const nome = valor === VALOR_DINHEIRO ? MOEDA : valor;
  const quemTem = lado === "da" ? "Você tem" : "A outra pessoa tem";
  await i.showModal(formularioDeQuantidade(`montform:${lado}:${valor}`, `${lado === "da" ? "Entregar" : "Pedir"}: ${nome}`, {
    max, padrao: 1, ajuda: `${quemTem} ${valor === VALOR_DINHEIRO ? ienes(max) : `${max}`}.`,
  }));
}

async function quantidadeEnviada(i: ModalSubmitInteraction, m: Montagem) {
  const [, lado, ...resto] = i.customId.split(":") as [string, Lado, ...string[]];
  const valor = resto.join(":");
  const dono = donoDoLado(i.user.id, m, lado);
  const max = dono ? maximo(dono, valor) : 0;
  const qtd = quantidadeDoFormulario(i, Math.max(1, max));
  const tela = (p: Payload) => (i.isFromMessage() ? i.update(edicao(p)) : i.reply(p));
  if (!dono || max < 1) return void (await tela(await telaMontagem(i.user.id, m, { tipo: "erro", frase: "Isso não está mais na mochila. Escolha de novo." })));
  if (!qtd) return void (await tela(await telaMontagem(i.user.id, m, { tipo: "erro", frase: `Digite um número de **1** a **${max.toLocaleString("pt-BR")}**.` })));
  await tela(await telaMontagem(i.user.id, gravarLado(i.user.id, m, lado, coisa(dono, valor, qtd))));
}
