// Telas da VIAGEM (regras em viagem.ts).
//   - Bilheteria: botão "🎫 Abrir bilheteria" (o Passe de trem fica lá dentro) no cartão fixado dos canais de transporte (trem, ônibus, táxi).
//   - Veículo próprio: "🚗 Viajar" no /perfil e no /celular → MiMap (bicicleta, moto, carro).
//   - Carona (moto, carro, táxi): o motorista escolhe quem chamar; o convite sai no canal onde ele está, com
//     "✅ Embarcar"; quem embarcou (na mesma cidade) vai junto quando ele parte.
//
// IDs: via:b:<cidade> (bilheteria) | via:v (veículo) | via:dest:<o> (menu) | via:m:<o>:<destino>:<meio>
//      via:p:<o>:<destino>:<meio>:<pagamento> | via:c:<o>:<destino>:<meio> (→ formulário viaform:c:...)
//      via:e:<carona> (embarcar) | via:go:<carona>:<pagamento> | via:x:<carona> (cancelar)
//      via:passe:<cidade> (Passe de trem, da bilheteria) | via:passe:<cidade>:<carteira|banco> (comprar)
//      via:j (🪟 olhar pela janela durante a viagem)
//      <o> = b (bilheteria) ou v (veículo)

import { abreNovaMensagem } from "./mapa-mensagens.ts";
import { botaoDoPerfil } from "./perfil-botao.ts";
import { sincronizarMoradiasDe } from "./moradia-canais.ts";
import { randomUUID } from "node:crypto";
import {
  AttachmentBuilder, ButtonStyle, LabelBuilder, MessageFlags, ModalBuilder, UserSelectMenuBuilder,
  type Guild, type Interaction, type MessageComponentInteraction, type ModalSubmitInteraction, type ButtonBuilder,
} from "discord.js";
import { colecao } from "../data/banco.ts";
import { CIDADES, type ChaveCidade } from "../data/cidades.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, texto, tituloComIcone, type Payload, type TipoAviso } from "../ui/container.ts";
import { anexos } from "../ui/icone.ts";
import { desenharMapaDaCidade } from "../ui/mapa-cidade.ts";
import { EMPRESAS } from "../data/empresas.ts";
import { lojaDa } from "../data/lojas.ts";
import { desenharBilhete, desenharRotas } from "../ui/viagem-imagem.ts";
import { desenharJanela, janelaDoMeio } from "../ui/janela-imagem.ts";
import { abrirChatDaViagem, chatDe, janelaNoVagao } from "./viagem-chat.ts";
import { botaoDoGuia } from "../guias/atalho.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { FICHAS } from "./ficha/dados.ts";
import { ienes } from "./mochila.ts";
import { saldoDe } from "./economia.ts";
import {
  GRUPO_MAXIMO, MEIOS, MEIOS_PUBLICOS, MODELOS, aceitaGrupo, partirEmGrupo, PRECO_DO_PASSE, comprarPasse, cotar, cotarPara, definirCidade, distancia, manutencaoDe, localDe, nomeDaCidade, ondeEsta, pagarManutencao, parado, partir, passesDe, sincronizarLocalizacao, temAsas, temPasse, veiculosDe,
  type Meio, type Pagamento,
} from "./viagem.ts";
import { ehContaAdmin } from "./conta-admin.ts";

/** O banner da categoria do veículo (pedido do dono): motos, carros e luxo. */
const bannerDo = (m: Meio) => ({ moto: "motos", carro: "carros", aeronave: "luxo" } as Record<string, string>)[MEIOS[m]?.classe ?? ""] ?? null;
/** Tempo para mostrar: aeronave chega na hora. */
const tempo = (m: Meio, minutos: number) => (MEIOS[m]?.instantaneo ? "chega na hora" : `${minutos} min`);

type Recado = { tipo: TipoAviso; frase: string };
type Origem = "b" | "v";
const nome = (u: string) => FICHAS.pegar(u)?.nome ?? "Alguém";
const DISTANCIA = { perto: "perto", longe: "longe", muito: "muito longe" } as const;
const meiosDa = (u: string, o: Origem): Meio[] => (o === "b" ? MEIOS_PUBLICOS : veiculosDe(u));

/** Convite de carona (id = uuid). Vale 10 min. */
/** `grupo`: trem ou ônibus em grupo (cada um paga a sua, escolhida ao entrar: `pagamentos`). Sem ele: carona (quem chama paga). */
interface Carona { motorista: string; destino: ChaveCidade; meio: Meio; convidados: string[]; embarcados: string[]; canal: string; mensagem: string; expira: number; grupo?: boolean; pagamentos?: Record<string, Pagamento> }
const CARONAS = colecao<Carona>("caronas");
const CARONA_VALE_MS = 10 * 60 * 1000;

// ---------------- Telas efêmeras ----------------

/** As colunas da tela de rotas: os 3 públicos, ou até 3 veículos (os que chegam a mais cidades, e os mais rápidos). */
function colunasDa(u: string, o: Origem): Meio[] {
  const meios = meiosDa(u, o);
  if (o === "b") return meios.slice(0, 3);
  const aqui = localDe(u).cidade;
  const nota = (m: Meio) => {
    const qs = CIDADES.filter((c) => c.chave !== aqui).map((c) => cotarPara(u, aqui, c.chave, m));
    return { alcance: qs.filter((q) => q.ok).length, tempo: qs.reduce((s, q) => s + (q.ok ? q.minutos : 0), 0) };
  };
  return [...meios].sort((a, b) => nota(b).alcance - nota(a).alcance || nota(a).tempo - nota(b).tempo).slice(0, 3);
}

/** O custo de uma viagem em texto curto (para as imagens). */
const custoEmTexto = (m: Meio, custo: number) => (custo ? ienes(custo) : MEIOS[m]?.manutencao ? "manutenção semanal" : "grátis");

const ARQUIVO_ROTAS = "rotas.webp";
/** A imagem das rotas: o mapa com você e as cidades, e a tabela de tempo e custo por transporte. */
async function imagemDasRotas(u: string, o: Origem, cor: number) {
  const aqui = localDe(u).cidade;
  const colunas = colunasDa(u, o);
  const veiculos = meiosDa(u, o);
  const png = await desenharRotas(cor, {
    titulo: o === "b" ? `Bilheteria de ${nomeDaCidade(aqui)}` : "Viajar com meu veículo",
    emoji: o === "b" ? "🎫" : "🚗",
    sub: o === "b" ? "Escolha o destino no menu e depois o transporte" : "O combustível volta para a reserva do MiBank",
    aqui: { chave: aqui, nome: nomeDaCidade(aqui) },
    colunas: colunas.map((m) => ({ emoji: MEIOS[m]!.emoji, nome: MEIOS[m]!.nome })),
    destinos: CIDADES.filter((c) => c.chave !== aqui).map((c) => ({
      chave: c.chave, nome: c.nome, distancia: distancia(aqui, c.chave)!,
      opcoes: colunas.map((m) => {
        const q = cotarPara(u, aqui, c.chave, m);
        return q.ok ? { emoji: MEIOS[m]!.emoji, tempo: tempo(m, q.minutos), custo: custoEmTexto(m, q.custo), vai: true } : { emoji: MEIOS[m]!.emoji, tempo: "", custo: "", vai: false };
      }),
    })),
    rodape: o === "b"
      ? [
        ...(temPasse(u) ? [{ emoji: "🚃", texto: `${passesDe(u)} Passe${passesDe(u) > 1 ? "s" : ""} de trem` }] : []),
        { emoji: "💴", texto: `Carteira ${ienes(saldoDe(`carteira:${u}`))}` },
        { emoji: "🏦", texto: `Conta ${ienes(saldoDe(`banco:${u}`))}` },
      ]
      : [
        ...(veiculos.length > colunas.length ? [{ emoji: "🔑", texto: `${veiculos.length} veículos (todos no menu)` }] : []),
        { emoji: "💴", texto: `Carteira ${ienes(saldoDe(`carteira:${u}`))}` },
        { emoji: "🏦", texto: `Conta ${ienes(saldoDe(`banco:${u}`))}` },
      ],
  });
  return { url: `attachment://${ARQUIVO_ROTAS}`, arquivo: new AttachmentBuilder(png, { name: ARQUIVO_ROTAS }) };
}

export async function telaDestino(u: string, o: Origem, cor: number, recado?: Recado, volta?: ButtonBuilder): Promise<Payload> {
  const a = anexos();
  const aqui = localDe(u).cidade;
  const meios = meiosDa(u, o);
  const opcoes = CIDADES.filter((c) => c.chave !== aqui).map((c) => {
    const d = distancia(aqui, c.chave)!;
    const mais = meios.map((m) => [m, cotarPara(u, aqui, c.chave, m)] as const).filter(([, q]) => q.ok)
      .map(([m, q]) => `${MEIOS[m].nome} ${(q as { minutos: number }).minutos} min`).join(" ・ ");
    return { valor: c.chave, rotulo: c.nome, descricao: `${DISTANCIA[d]} ・ ${mais || "nenhum transporte seu vai até lá"}`.slice(0, 100) };
  });
  // A imagem mostra onde você está, os destinos, tempos, custos, passes e saldo: o texto não repete.
  const rotas = a.incluir(await imagemDasRotas(u, o, cor));
  return cartao(cor, [
    rotas ? imagem(rotas, o === "b" ? `Bilheteria de ${nomeDaCidade(aqui)}` : "Viajar com meu veículo") : null,
    recado ? aviso(recado.tipo, recado.frase) : null,
    menu(`via:dest:${o}`, "🧭 Para onde?", opcoes),
    // O Voltar do guia reabre esta tela (via:b:<cidade> ou via:v).
    linha(
      ...(o === "b" ? [botao({ id: `via:passe:${aqui}`, rotulo: `Passe de trem ・ ${ienes(PRECO_DO_PASSE)}`, emoji: "🚃" })] : []),
      botaoDoGuia("viagem", o === "b" ? `via:b:${aqui}` : "via:v"),
      ...(volta ? [volta] : o === "v" ? [botaoDoPerfil(u)] : []),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "viagem" });
}

async function telaMeios(u: string, o: Origem, destino: ChaveCidade, cor: number, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const aqui = localDe(u).cidade;
  const botoes = meiosDa(u, o).map((m) => {
    const q = cotarPara(u, aqui, destino, m);
    if (MEIOS[m]!.manutencao && parado(u, m)) {
      return botao({ id: `via:pm:${o}:${destino}:${m}`, emoji: "💸", rotulo: `${MEIOS[m]!.nome} parado ・ pagar ${ienes(manutencaoDe(u, MODELOS[m]!))}`, estilo: ButtonStyle.Danger });
    }
    return botao({
      id: `via:m:${o}:${destino}:${m}`, emoji: MEIOS[m]!.emoji, desativado: !q.ok,
      rotulo: q.ok ? `${MEIOS[m]!.nome} ・ ${tempo(m, q.minutos)} ・ ${q.custo ? ienes(q.custo) : "sem combustível"}`.slice(0, 80) : `${MEIOS[m]!.nome} ・ não vai`,
    });
  });
  const linhas = Array.from({ length: Math.ceil(botoes.length / 5) }, (_, n) => linha(...botoes.slice(n * 5, n * 5 + 5)));
  const mapa = await mapaDoDestino(destino, cor);
  return cartao(cor, [
    tituloComIcone(await a.icone("🧭"), "🧭", `${nomeDaCidade(aqui)} → ${nomeDaCidade(destino)}`, `Distância: ${DISTANCIA[distancia(aqui, destino)!]}`, "brilho"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    mapa ? imagem("attachment://mapa-destino.webp", `Mapa de ${nomeDaCidade(destino)}, com os lugares da cidade`) : null,
    divisoria(),
    texto(o === "b" ? "-# Como você quer ir? Trem e ônibus levam só você; o táxi leva você e mais 3." : `-# Cada modelo tem velocidade, consumo e lugares próprios: ${meiosDa(u, o).map((m) => `${MEIOS[m]!.emoji} ${MEIOS[m]!.passageiros} lugar(es)`).join(" ・ ")}`.slice(0, 300)),
    ...linhas,
    linha(botao({ id: o === "b" ? `via:b:${aqui}` : "via:v", rotulo: "Trocar o destino", emoji: "↩️" })),
  ], { anexos: [...a.lista, ...(mapa ? [new AttachmentBuilder(mapa, { name: "mapa-destino.webp" })] : [])], efemera: true, modulo: "viagem" });
}

/**
 * O mapa da cidade de DESTINO (pedido do dono, 30/11/2026: "aproveitar e mostrar o mapa da cidade que tu quer ir"): o mesmo do
 * MiMap (mapa-cidade.ts), com os lugares e as lojas/empresas marcadas. Se o desenho falhar, a tela segue sem ele.
 */
async function mapaDoDestino(destino: ChaveCidade, cor: number): Promise<Buffer | null> {
  const c = CIDADES.find((x) => x.chave === destino);
  if (!c) return null;
  const lugares = c.lugares.map((l) => {
    const e = EMPRESAS.find((x) => x.canal === `${c.chave}_${l.slug}`);
    return { slug: l.slug, emoji: l.emoji, nome: l.titulo, marca: e ? (lojaDa(e.id) ? "loja" as const : "empresa" as const) : undefined };
  });
  const hora = new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return desenharMapaDaCidade(cor, { chave: c.chave, nome: c.nome, jp: c.jp, lugares, aqui: false, hora }).catch((e) => {
    console.error("Viagem (mapa do destino):", e);
    return null;
  });
}

/** O Passe de trem na bilheteria: o preço, quantos você tem e pagar com a carteira ou a conta. */
async function telaPasse(u: string, cidade: ChaveCidade, cor: number, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const tem = passesDe(u);
  return cartao(cor, [
    tituloComIcone(await a.icone("🚃"), "🚃", "Passe de trem", `${ienes(PRECO_DO_PASSE)} ・ uma viagem de trem para qualquer cidade`, "brilho",
      "-# Vai para a mochila (ocupa 1 espaço). Na hora de pagar a viagem de trem, toque em 🚃 Usar Passe. Dá para dar ou trocar com alguém."),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    texto(`-# 🎫 Você tem **${tem}** passe(s) ・ 💴 Carteira **${ienes(saldoDe(`carteira:${u}`))}** ・ 🏦 Conta **${ienes(saldoDe(`banco:${u}`))}**`),
    linha(
      botao({ id: `via:passe:${cidade}:carteira`, rotulo: "Pagar com a carteira", emoji: "💴", estilo: ButtonStyle.Success }),
      botao({ id: `via:passe:${cidade}:banco`, rotulo: "Pagar com a conta", emoji: "🏦", estilo: ButtonStyle.Success }),
    ),
    linha(botao({ id: `via:b:${cidade}`, rotulo: "Voltar à bilheteria", emoji: "↩️" })),
  ], { anexos: a.lista, efemera: true, modulo: "viagem" });
}

/** Botões de pagar (e partir) da viagem: carteira, conta, passe (trem) ou grátis. */
function botoesDePagar(u: string, meio: Meio, custo: number, id: (p: Pagamento) => string) {
  if (!custo) return [botao({ id: id("carteira"), rotulo: "Partir", emoji: MEIOS[meio].emoji, estilo: ButtonStyle.Success })];
  return [
    ...(meio === "trem" && temPasse(u) ? [botao({ id: id("passe"), rotulo: "Usar Passe", emoji: "🚃", estilo: ButtonStyle.Primary })] : []),
    botao({ id: id("carteira"), rotulo: "Pagar com a carteira", emoji: "💴", estilo: ButtonStyle.Success }),
    botao({ id: id("banco"), rotulo: "Pagar com a conta", emoji: "🏦", estilo: ButtonStyle.Success }),
  ];
}

const ARQUIVO_BILHETE = "bilhete.webp";

export async function telaConfirmar(u: string, o: Origem, destino: ChaveCidade, meio: Meio, cor: number, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const aqui = localDe(u).cidade;
  const q = cotarPara(u, aqui, destino, meio);
  if (!q.ok) return telaMeios(u, o, destino, cor, { tipo: "erro", frase: q.erro });
  const t = MEIOS[meio];
  const nota = t.publico ? "A passagem vai para o caixa da Estação."
    : t.manutencao ? `Sem combustível por viagem: a manutenção de ${ienes(manutencaoDe(u, MODELOS[meio]!))} sai da conta toda semana.`
      : q.custo ? `O combustível volta para a reserva do MiBank.${q.garagem ? ` Saindo de casa: −${Math.round(q.garagem * 100)}% pela Garagem.` : ""}`
        : "Pedalando: não custa nada.";
  // Destino e Dotes: o desconto que já está no preço, e as Asas do céu (sem passageiros, chega na hora).
  const dotes = q.dotes ? `-# ✨ Destino e Dotes: −${Math.round(q.dotes * 100)}% ${t.publico ? "na passagem" : "no combustível"} (já no preço).` : null;
  const asas = !t.instantaneo && temAsas(u) ? "-# 🪽 **Asas do céu**: partindo sem passageiros, esta viagem chega na hora (e as asas se gastam)." : null;
  const png = await desenharBilhete(cor, {
    tipo: t.publico ? `BILHETE DE ${t.nome.toUpperCase()}` : t.instantaneo ? "PLANO DE VOO" : "VEÍCULO PRÓPRIO",
    emoji: t.emoji, meio: t.nome, origem: nomeDaCidade(aqui), destino: nomeDaCidade(destino), distancia: distancia(aqui, destino)!,
    tempo: tempo(meio, q.minutos), custo: custoEmTexto(meio, q.custo), lugares: t.passageiros ? `Você + ${t.passageiros}` : "Só você", nota,
  });
  const bilhete = a.incluir({ url: `attachment://${ARQUIVO_BILHETE}`, arquivo: new AttachmentBuilder(png, { name: ARQUIVO_BILHETE }) });
  return cartao(cor, [
    bilhete ? imagem(bilhete, `${t.nome}: ${nomeDaCidade(aqui)} → ${nomeDaCidade(destino)}`) : null,
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto([
      t.instantaneo ? "✈️ **Chega na hora**: a cidade de destino aparece assim que você decola." : `🕐 Tempo real: durante os **${q.minutos} min** de viagem, **nenhuma cidade aparece**.`,
      dotes, asas,
      t.passageiros ? `-# 👥 Quer levar alguém? Chame até ${t.passageiros} pessoa(s): o convite sai neste canal.` : null,
      aceitaGrupo(meio) ? `-# 👥 Em grupo: chame até ${GRUPO_MAXIMO - 1} amigos; cada um paga a própria passagem (ou usa o Passe) ao entrar, e vocês partem juntos.` : null,
    ].filter(Boolean).join("\n")),
    linha(...botoesDePagar(u, meio, q.custo, (p) => `via:p:${o}:${destino}:${meio}:${p}`)),
    linha(
      ...(t.passageiros ? [botao({ id: `via:c:${o}:${destino}:${meio}`, rotulo: "Levar passageiros", emoji: "👥" })] : []),
      ...(aceitaGrupo(meio) ? [botao({ id: `via:c:${o}:${destino}:${meio}`, rotulo: "Viajar em grupo", emoji: "👥" })] : []),
      botao({ id: `via:dest:${o}:${destino}`, rotulo: "Voltar", emoji: "↩️" }),
    ),
  ], { anexos: a.lista, efemera: true, modulo: "viagem", banner: bannerDo(meio) });
}

const ARQUIVO_JANELA = "janela.gif";

/**
 * A JANELA (pedido do dono, 27/11/2026): a tela de "loading" da viagem, a vista da janela do passageiro pelo transporte
 * (src/ui/janela-imagem.ts). Aparece ao partir, ao olhar de novo (via:j) e no lugar do "você já está viajando". A paisagem
 * segue o ponto da viagem: quem olha de novo na metade vê outra coisa.
 */
async function telaJanela(u: string, cor: number, chegou?: { destino: ChaveCidade; meio: Meio; origem: ChaveCidade }, juntos = 0, chat = chatDe(u)): Promise<Payload> {
  const l = localDe(u);
  const v = chegou ? null : l.viagem;
  if (!chegou && !v) return cartao(cor, [aviso("info", `Você não está viajando: ${ondeEsta(u)}.`)], { efemera: true, modulo: "viagem" });
  // Com o 🚆 chat da viagem aberto, a janela é a de LÁ (para todos do tópico): aqui só o caminho até ela, sem uma 2ª cópia do GIF
  // (pedido do dono, 01/12/2026: uma versão só).
  if (v && chat) {
    return cartao(cor, [
      texto(`🪟 **A janela está no chat da viagem:** <#${chat}>\n-# Indo para **${nomeDaCidade(v.destino)}** ・ chega <t:${Math.ceil(v.chega / 1000)}:R>. Cada 🪟 Olhar pela janela manda uma nova para todos de lá.`),
      linha(botaoDaJanela()),
    ], { efemera: true, modulo: "viagem" });
  }
  const origem = chegou?.origem ?? l.cidade;
  const destino = chegou?.destino ?? v!.destino;
  const meio = chegou?.meio ?? v!.meio;
  const t = MEIOS[meio]!;
  const agora = Date.now();
  const progresso = v ? Math.min(1, Math.max(0, (agora - v.saiu) / Math.max(1, v.chega - v.saiu))) : 1;
  const faltam = v ? Math.max(1, Math.ceil((v.chega - agora) / 60_000)) : 0;
  const hora = Number(new Date(agora).toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false })) % 24;
  const q = t.publico ? cotarPara(u, origem, destino, meio) : null;
  const { imagem: gif } = await desenharJanela(cor, {
    janela: janelaDoMeio(meio, t.classe),
    origem: { chave: origem, nome: nomeDaCidade(origem) },
    destino: { chave: destino, nome: nomeDaCidade(destino) },
    distancia: distancia(origem, destino) ?? "perto",
    progresso, hora, emoji: t.emoji, chegou: !!chegou,
    titulo: chegou ? `Chegou em ${nomeDaCidade(destino)}` : `Indo para ${nomeDaCidade(destino)}`,
    linha: `${t.nome} ・ ${chegou ? "chegou na hora" : `chega em ${faltam} min`}${juntos ? ` ・ com ${juntos} passageiro(s)` : ""}`,
    taximetro: q?.ok ? ienes(q.custo) : undefined,
  });
  return cartao(cor, [
    imagem(`attachment://${ARQUIVO_JANELA}`, `${t.nome}: ${nomeDaCidade(origem)} → ${nomeDaCidade(destino)}`),
    texto(chegou
      ? `-# 🗺️ Você já está em **${nomeDaCidade(destino)}**: a categoria de lá já apareceu.`
      : `-# 🗺️ Chega <t:${Math.ceil(v!.chega / 1000)}:R> ・ enquanto viaja, nenhuma cidade aparece; ao chegar, a de lá aparece sozinha.${chat ? `\n-# 🚆 O chat da viagem, com a janela para todos: <#${chat}>` : ""}`),
    chegou ? null : linha(botaoDaJanela()),
  ], { anexos: [new AttachmentBuilder(gif, { name: ARQUIVO_JANELA })], efemera: true, modulo: "viagem" });
}

/** Partiu: a janela logo de cara (a aeronave já chegou). */
async function telaPartiu(u: string, origem: ChaveCidade, destino: ChaveCidade, meio: Meio, cor: number, juntos: number, naHora = false): Promise<Payload> {
  return telaJanela(u, cor, MEIOS[meio]!.instantaneo || naHora ? { origem, destino, meio } : undefined, juntos);
}

// ---------------- Carona (convite no canal) ----------------

/** O convite do GRUPO (trem e ônibus): cada um entra escolhendo como paga a própria passagem. */
function cartaoDoGrupo(id: string, c: Carona, fim?: string): Payload {
  const t = MEIOS[c.meio];
  const q = cotarPara(c.motorista, localDe(c.motorista).cidade, c.destino, c.meio);
  const preco = q.ok ? ienes(q.custo) : "a passagem";
  const comoPaga = (x: string) => ({ carteira: "💴", banco: "🏦", passe: "🚃" } as Record<string, string>)[c.pagamentos?.[x] ?? "carteira"] ?? "";
  const p = cartao("personagens", [
    texto([
      `## ${t.emoji} ${t.nome} em grupo para ${nomeDaCidade(c.destino)}`,
      `**${nome(c.motorista)}** vai de ${t.nome.toLowerCase()} e chamou: ${c.convidados.map((x) => `<@${x}>`).join(" ")}`,
      `-# Cada um paga a própria passagem (**${preco}**${c.meio === "trem" ? " ou um Passe de trem" : ""}) ao entrar. Durante a viagem, vocês têm um chat só de vocês.`,
      `-# No grupo: ${c.embarcados.length ? c.embarcados.map((x) => `${comoPaga(x)} ${nome(x)}`).join(", ") : "ninguém ainda"} ・ ${fim ?? `vale até <t:${Math.ceil(c.expira / 1000)}:t>`}`,
    ].join("\n")),
    linha(
      botao({ id: `via:e:${id}:carteira`, rotulo: "Entrar: carteira", emoji: "💴", estilo: ButtonStyle.Success, desativado: !!fim }),
      botao({ id: `via:e:${id}:banco`, rotulo: "Entrar: conta", emoji: "🏦", estilo: ButtonStyle.Success, desativado: !!fim }),
      ...(c.meio === "trem" ? [botao({ id: `via:e:${id}:passe`, rotulo: "Entrar: Passe", emoji: "🚃", estilo: ButtonStyle.Primary, desativado: !!fim })] : []),
    ),
  ], { modulo: "social" });
  return { ...p, allowedMentions: { users: fim ? [] : c.convidados } };
}

function cartaoDaCarona(id: string, c: Carona, fim?: string): Payload {
  const t = MEIOS[c.meio];
  if (c.grupo) return cartaoDoGrupo(id, c, fim);
  const p = cartao("personagens", [
    texto([
      `## ${t.emoji} Carona para ${nomeDaCidade(c.destino)}`,
      `**${nome(c.motorista)}** vai de ${t.nome.toLowerCase()} e chamou: ${c.convidados.map((x) => `<@${x}>`).join(" ")}`,
      `-# Embarcou: ${c.embarcados.length ? c.embarcados.map(nome).join(", ") : "ninguém ainda"} ・ ${fim ?? `vale até <t:${Math.ceil(c.expira / 1000)}:t>`}`,
    ].join("\n")),
    linha(botao({ id: `via:e:${id}`, rotulo: "Embarcar", emoji: "✅", estilo: ButtonStyle.Success, desativado: !!fim })),
  ], { modulo: "social" });
  return { ...p, allowedMentions: { users: fim ? [] : c.convidados } };
}

async function telaCarona(id: string, c: Carona, cor: number, recado?: Recado): Promise<Payload> {
  const a = anexos();
  const q = cotarPara(c.motorista, localDe(c.motorista).cidade, c.destino, c.meio);
  return cartao(cor, [
    tituloComIcone(await a.icone("👥"), "👥", "Convite enviado", `${MEIOS[c.meio].nome} para ${nomeDaCidade(c.destino)}`, "brilho",
      `-# Embarcou: ${c.embarcados.length ? c.embarcados.map(nome).join(", ") : "ninguém ainda"} ・ quem não embarcar fica`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
    linha(...botoesDePagar(c.motorista, c.meio, q.ok ? q.custo : 0, (p) => `via:go:${id}:${p}`)),
    linha(botao({ id: `via:x:${id}`, rotulo: "Cancelar a carona", emoji: "❌", estilo: ButtonStyle.Danger })),
  ], { anexos: a.lista, efemera: true, modulo: "viagem" });
}

async function editarConvite(guild: Guild | null, id: string, c: Carona, fim?: string) {
  const canal = guild ? await guild.channels.fetch(c.canal).catch(() => null) : null;
  const msg = canal?.isTextBased() ? await canal.messages.fetch(c.mensagem).catch(() => null) : null;
  await msg?.edit(edicao(cartaoDaCarona(id, c, fim), { trocarAnexos: false })).catch(() => {});
}

// ---------------- Cliques ----------------

/** Trata `via:*` e `viaform:*`. Devolve true se era nosso. */
export async function tratarViagem(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("via:") && !id.startsWith("viaform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isModalSubmit())) return false;
  const u = i.user.id;
  const erro = (frase: string) => i.reply(cartao("aviso", [aviso("info", frase)], { efemera: true }));
  if (!FICHAS.pegar(u)) return void (await erro("Você ainda não tem ficha aprovada.")), true;
  const [prefixo, acao = "", a1 = "", a2 = "", a3 = "", a4 = ""] = id.split(":");

  // Embarcar: no convite público do canal.
  if (acao === "e" && i.isButton()) {
    const c = CARONAS.pegar(a1);
    if (!c || Date.now() > c.expira) return void (await erro("Esse convite já acabou.")), true;
    if (!c.convidados.includes(u)) return void (await erro("Esse convite não é para você.")), true;
    const lu = localDe(u);
    if (ehContaAdmin(u) && !lu.viagem) { definirCidade(u, localDe(c.motorista).cidade); lu.cidade = localDe(c.motorista).cidade; }
    if (lu.viagem || lu.cidade !== localDe(c.motorista).cidade) return void (await erro("Para embarcar, esteja na mesma cidade e parado(a).")), true;
    // No grupo, cada um diz como paga a SUA passagem (a cobrança é na partida, de todos juntos).
    const pg = (["carteira", "banco", "passe"] as const).find((x) => x === a2) ?? "carteira";
    if (c.grupo && pg === "passe" && !temPasse(u)) return void (await erro("Você não tem Passe de trem: entre pagando com a carteira ou a conta.")), true;
    const nova = CARONAS.gravar(a1, { ...c, embarcados: [...new Set([...c.embarcados, u])], ...(c.grupo ? { pagamentos: { ...c.pagamentos, [u]: pg } } : {}) });
    return void (await i.update(edicao(cartaoDaCarona(a1, nova), { trocarAnexos: false }))), true;
  }
  // Passageiros: o formulário abre sem adiar.
  if (acao === "c" && i.isButton()) {
    const max = aceitaGrupo(a3 as Meio) ? GRUPO_MAXIMO - 1 : MEIOS[a3 as Meio]?.passageiros || 1;
    return void (await i.showModal(new ModalBuilder().setCustomId(`viaform:c:${a1}:${a2}:${a3}`).setTitle(aceitaGrupo(a3 as Meio) ? "Viajar em grupo" : "Levar passageiros").addLabelComponents(
      new LabelBuilder().setLabel(`Quem você chama (até ${max})`).setUserSelectMenuComponent(new UserSelectMenuBuilder().setCustomId("quem").setMinValues(1).setMaxValues(max)),
    ))), true;
  }

  // 🪟 no próprio chat da viagem: a janela nova vai para TODOS do tópico (pedido do dono), sem resposta só para quem apertou.
  if (acao === "j" && i.isButton() && i.guild && localDe(u).viagem && i.channelId === chatDe(u)) {
    await i.deferUpdate();
    await janelaNoVagao(i.guild, u).catch((e) => console.error("Chat da viagem (🪟):", e));
    return true;
  }

  // Do cartão fixado ou do /mapa: tela nova só para quem clicou (o mapa não some); de uma tela só sua, no lugar.
  const publico = abreNovaMensagem(i);
  if (publico) await i.deferReply({ flags: MessageFlags.Ephemeral });
  else await (i as MessageComponentInteraction | ModalSubmitInteraction).deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  const l = localDe(u);
  // Em viagem, qualquer tela da viagem (e o 🪟) mostra a janela.
  // 🪟 de fora do tópico (o /perfil): a janela vai também para todos do chat da viagem.
  if (l.viagem && acao === "j" && i.guild) await janelaNoVagao(i.guild, u).catch((e) => console.error("Chat da viagem (🪟):", e));
  if (l.viagem && acao !== "x") return void (await mostrar(await telaJanela(u, cor))), true;
  if (acao === "j") return void (await mostrar(await telaJanela(u, cor))), true;

  if (prefixo === "viaform" && i.isModalSubmit() && acao === "c") {
    const o = a1 as Origem;
    const destino = a2 as ChaveCidade;
    const meio = a3 as Meio;
    const grupo = aceitaGrupo(meio);
    const convidados = [...(i.fields.getSelectedUsers("quem")?.keys() ?? [])].filter((x) => x !== u).slice(0, grupo ? GRUPO_MAXIMO - 1 : MEIOS[meio].passageiros);
    if (!convidados.length || !i.channel?.isSendable()) return void (await mostrar(await telaConfirmar(u, o, destino, meio, cor, { tipo: "erro", frase: "Escolha alguém (e use num canal onde o bot fala)." }))), true;
    const cid = randomUUID().slice(0, 8);
    const c: Carona = { motorista: u, destino, meio, convidados, embarcados: [], canal: i.channel.id, mensagem: "", expira: Date.now() + CARONA_VALE_MS, ...(grupo ? { grupo: true, pagamentos: {} } : {}) };
    const msg = await i.channel.send(cartaoDaCarona(cid, c));
    const salva = CARONAS.gravar(cid, { ...c, mensagem: msg.id });
    return void (await mostrar(await telaCarona(cid, salva, cor))), true;
  }

  switch (acao) {
    case "b": {
      const cidade = a1 as ChaveCidade;
      // Conta de admin está em toda cidade: a bilheteria que ela abre vira o ponto de partida.
      if (ehContaAdmin(u) && !l.viagem && l.cidade !== cidade) { definirCidade(u, cidade); l.cidade = cidade; }
      if (l.cidade !== cidade) return void (await mostrar(cartao(cor, [aviso("bloqueio", `Essa bilheteria é de **${nomeDaCidade(cidade)}**, e você está em **${nomeDaCidade(l.cidade)}**.`)], { efemera: true }))), true;
      return void (await mostrar(await telaDestino(u, "b", cor))), true;
    }
    case "passe": {
      const cidade = a1 as ChaveCidade;
      // Conta de admin está em toda cidade: a bilheteria que ela abre vira o ponto de partida.
      if (ehContaAdmin(u) && !l.viagem && l.cidade !== cidade) { definirCidade(u, cidade); l.cidade = cidade; }
      if (l.cidade !== cidade) return void (await mostrar(cartao(cor, [aviso("bloqueio", `Essa bilheteria é de **${nomeDaCidade(cidade)}**, e você está em **${nomeDaCidade(l.cidade)}**.`)], { efemera: true }))), true;
      if (a2 !== "carteira" && a2 !== "banco") return void (await mostrar(await telaPasse(u, cidade, cor))), true;
      const r = comprarPasse(u, a2);
      return void (await mostrar(await telaPasse(u, cidade, cor, r.ok ? { tipo: "sucesso", frase: "Passe de trem na mochila! Na próxima viagem de trem, toque em 🚃 Usar Passe." } : { tipo: "erro", frase: r.erro }))), true;
    }
    case "v": {
      if (!veiculosDe(u).length) return void (await mostrar(cartao(cor, [aviso("info", "Você não tem veículo. 🚲 Bicicleta no Shopping Hoshizora; 🏍️ moto e 🚗 carro na Minato Motors. Sem veículo, viaje pela bilheteria de uma estação.")], { efemera: true }))), true;
      const volta = a1 === "c" ? botao({ id: "cel:map:todas", rotulo: "MiMap", emoji: "↩️" }) : botaoDoPerfil(u);
      return void (await mostrar(await telaDestino(u, "v", cor, undefined, volta))), true;
    }
    case "dest": {
      const destino = (i.isStringSelectMenu() ? i.values[0] : a2) as ChaveCidade;
      return void (await mostrar(await telaMeios(u, a1 as Origem, destino, cor))), true;
    }
    case "m": return void (await mostrar(await telaConfirmar(u, a1 as Origem, a2 as ChaveCidade, a3 as Meio, cor))), true;
    case "pm": {
      const r = pagarManutencao(u, a3);
      return void (await mostrar(await telaMeios(u, a1 as Origem, a2 as ChaveCidade, cor, r.ok ? { tipo: "sucesso", frase: "Manutenção paga: pode voar." } : { tipo: "erro", frase: r.erro }))), true;
    }
    case "p": {
      const saiuDe = l.cidade;
      const r = partir(u, a2 as ChaveCidade, a3 as Meio, a4 as Pagamento);
      if (!r.ok) return void (await mostrar(await telaConfirmar(u, a1 as Origem, a2 as ChaveCidade, a3 as Meio, cor, { tipo: "erro", frase: r.erro }))), true;
      if (i.guild) {
        await sincronizarLocalizacao(i.guild, r.viajantes).catch(() => 0);
        await sincronizarMoradiasDe(i.guild, r.viajantes).catch(() => {});
      }
      // As Asas do céu chegam na hora: sem chat da viagem.
      if (i.guild && !r.instantaneo) await abrirChatDaViagem(i.guild, r.viajantes, saiuDe, a2 as ChaveCidade, a3 as Meio, localDe(u).viagem?.saiu ?? Date.now(), r.chega).catch((e) => console.error("Chat da viagem:", e));
      return void (await mostrar(await telaPartiu(u, saiuDe, a2 as ChaveCidade, a3 as Meio, cor, 0, r.instantaneo))), true;
    }
    case "go": {
      const c = CARONAS.pegar(a1);
      if (!c || c.motorista !== u) return void (await mostrar(await telaDestino(u, "v", cor, { tipo: "erro", frase: "Essa carona já acabou." }))), true;
      const saiuDe = l.cidade;
      const r = c.grupo
        ? partirEmGrupo(u, c.destino, c.meio, a2 as Pagamento, c.embarcados.map((x) => ({ u: x, pagamento: c.pagamentos?.[x] ?? "carteira" })))
        : partir(u, c.destino, c.meio, a2 as Pagamento, c.embarcados);
      if (!r.ok) return void (await mostrar(await telaCarona(a1, c, cor, { tipo: "erro", frase: r.erro }))), true;
      CARONAS.apagar(a1);
      const sobrou = ("ficaram" in r ? r.ficaram : undefined) as string[] | undefined;
      const ficaram = sobrou?.length ? ` ・ ficaram (sem passagem ou fora da cidade): ${sobrou.map(nome).join(", ")}` : "";
      await editarConvite(i.guild, a1, { ...c, embarcados: r.viajantes.filter((x) => x !== u) }, `partiu! ${MEIOS[c.meio]!.emoji}💨${ficaram}`);
      if (i.guild) {
        await sincronizarLocalizacao(i.guild, r.viajantes).catch(() => 0);
        await sincronizarMoradiasDe(i.guild, r.viajantes).catch(() => {});
      }
      if (i.guild && !r.instantaneo) await abrirChatDaViagem(i.guild, r.viajantes, saiuDe, c.destino, c.meio, localDe(u).viagem?.saiu ?? Date.now(), r.chega).catch((e) => console.error("Chat da viagem:", e));
      return void (await mostrar(await telaPartiu(u, saiuDe, c.destino, c.meio, cor, r.viajantes.length - 1, r.instantaneo))), true;
    }
    case "x": {
      const c = CARONAS.pegar(a1);
      if (c && c.motorista === u) {
        CARONAS.apagar(a1);
        await editarConvite(i.guild, a1, c, "cancelada");
      }
      return void (await mostrar(cartao(cor, [aviso("info", "Carona cancelada.")], { efemera: true }))), true;
    }
  }
  return true;
}

/** Botão da bilheteria (vai no cartão fixado dos canais de transporte). */
export const botaoDaBilheteria = (cidade: ChaveCidade) => botao({ id: `via:b:${cidade}`, rotulo: "Abrir bilheteria", emoji: "🎫", estilo: ButtonStyle.Primary });
/** 🪟 Olhar pela janela (em viagem: no /perfil e na própria janela). */
export const botaoDaJanela = () => botao({ id: "via:j", rotulo: "Olhar pela janela", emoji: "🪟", estilo: ButtonStyle.Primary });
/** Botão de viajar com o próprio veículo (perfil e MiMap). */
/** 🚗 Viajar com o veículo. `de` = "c" quando sai do MiMap (o ↩️ volta para ele; sem, volta ao /perfil). */
export const botaoDoVeiculo = (de?: "c") => botao({ id: de ? "via:v:c" : "via:v", rotulo: "Viajar", emoji: "🚗" });
