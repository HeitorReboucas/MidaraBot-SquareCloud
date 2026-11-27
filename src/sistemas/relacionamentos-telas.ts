// Telas dos RELACIONAMENTOS (regras em relacionamentos.ts): 💞 Relações (as suas, pedidos e convites para responder,
// abrir uma relação) pelo /perfil, e 💞 Relação com uma pessoa (o /perfil dela): pedir o próximo passo, encontro, ship,
// torcida e terminar. Tudo efêmero; os avisos para o outro vão pelo MiChat.
//
// A lista e a relação com uma pessoa são IMAGENS (src/ui/relacoes-imagem.ts); ↩️ Perfil volta ao /perfil (o seu, ou o da pessoa).
// IDs: rel:ver | rel:par:<alvo> | rel:resp (menu a|r:<pedido>) | rel:enc (menu: aceitar encontro) | rel:abrir (menu)
//      rel:pedir:<alvo> | rel:fim:<alvo> | rel:fimok:<alvo> | rel:ranking | rel:local:<alvo> (menu do lugar)
//      rel:shipcom:<alvo> (menu de usuário) | rel:nome:<alvo> (formulário relform:nome:<alvo>)

import {
  ActionRowBuilder, ButtonStyle, LabelBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder,
  type Interaction, type MessageComponentInteraction,
} from "discord.js";
import { CIDADES } from "../data/cidades.ts";
import { lerEstado } from "../data/estado.ts";
import { aviso, botao, cartao, divisoria, edicao, linha, menu, secao, texto, type Payload, type TipoAviso } from "../ui/container.ts";
import { lista } from "../ui/enfeites.ts";
import { MAX_AFINIDADE, POR_CORACAO, afinidadeEntre } from "./afinidade.ts";
import { NA_TELA, desenharPar, desenharRelacoes } from "../ui/relacoes-imagem.ts";
import { botaoDoPerfil } from "./perfil.ts";
import { caminhoDaImagem } from "./ficha/dados.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { FICHAS } from "./ficha/dados.ts";
import {
  ENCONTROS, MELHORES_AMIGOS, ORDEM, PEDIDOS, STATUS, aceitarEncontro, convidarEncontro, encontrosPara, nomeDoShip, pedidosPara, pedir, proximoPasso,
  rankingDeShips, relacaoEntre, relacoesDe, renomearShip, responder, shippa, shippar, terminar, torcidaDe, type Resultado,
} from "./relacionamentos.ts";
import { localDe } from "./viagem.ts";
import { AttachmentBuilder } from "discord.js";
import { desenharArvore, desenharShips, desenharVagas, type PessoaNaArvore } from "../ui/familia-imagem.ts";
import { imagem } from "../ui/container.ts";
import { criarFichaDeFilho } from "./ficha/fluxo.ts";
import {
  GESTACOES, IMPOSTO_DA_HERANCA, NIVEL_PARA_TROCAR, VAGAS, avosDe, ehNpc, parentesDe, escolherSobrenome, filhosDe, irmaosDe, netosDe, nomeNaArvore, paisDe, pedirFilho,
  racaNaArvore, responderFilho, soAMae, sobrenomeDoCasal, vagasAbertas,
} from "./familia.ts";
import { racaPorChave } from "../data/racas.ts";

type Recado = { tipo: TipoAviso; frase: string };
const nomeDe = (u: string) => FICHAS.pegar(u)?.nome ?? "alguém";
const res = (r: Resultado): Recado => (r.ok ? { tipo: "sucesso", frase: r.frase } : { tipo: "erro", frase: r.erro });
const rotuloDo = (status: keyof typeof STATUS, af: number) =>
  status === "amizade" && af >= MELHORES_AMIGOS ? "🫶 Melhores amigos" : `${STATUS[status].emoji} ${STATUS[status].nome}`;

const foto = (u: string) => caminhoDaImagem(FICHAS.pegar(u)?.aparencia);
const webp = (b: Buffer, nome: string) => new AttachmentBuilder(b, { name: nome });
/** "🫶 Melhores amigos" → emoji e nome separados (para a pílula da imagem). */
const partesDo = (rotulo: string) => {
  const [emoji = "🤝", ...nome] = rotulo.split(" ");
  return { emoji, nome: nome.join(" ") };
};

export async function telaRelacoes(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const minhas = relacoesDe(u).sort(([a], [b]) => afinidadeEntre(u, b) - afinidadeEntre(u, a));
  const pedidos = pedidosPara(u);
  const convites = encontrosPara(u);
  // A imagem (src/ui/relacoes-imagem.ts) mostra as relações, os corações e os ships: o texto só traz pedidos e convites.
  const img = await desenharRelacoes(cor, {
    titulo: `Relações de ${nomeDe(u)}`,
    sub: "a afinidade sobe com presentes, RP juntos, encontros e MiChat",
    chips: [
      ...(pedidos.length ? [{ emoji: "📨", texto: `${pedidos.length} pedido${pedidos.length > 1 ? "s" : ""}` }] : []),
      ...(convites.length ? [{ emoji: "🌸", texto: `${convites.length} convite${convites.length > 1 ? "s" : ""}` }] : []),
      { emoji: "💗", texto: String(minhas.length) },
    ],
    relacoes: minhas.slice(0, NA_TELA).map(([o, r]) => {
      const af = afinidadeEntre(u, o);
      return {
        nome: nomeDe(o), foto: foto(o), status: partesDo(rotuloDo(r.status, af)), romance: STATUS[r.status].romance, afinidade: af,
        ship: STATUS[r.status].romance ? r.ship ?? nomeDoShip(u, o) : null,
      };
    }),
    mais: Math.max(0, minhas.length - NA_TELA),
    vazio: "Nenhuma relação ainda: abra o /perfil de alguém e toque em Relação",
    max: MAX_AFINIDADE, porCoracao: POR_CORACAO,
  });
  return cartao(cor, [
    imagem("attachment://relacoes.webp", `Relações de ${nomeDe(u)}: ${minhas.map(([o]) => nomeDe(o)).join(", ") || "nenhuma"}`.slice(0, 1000)),
    recado ? aviso(recado.tipo, recado.frase) : null,
    pedidos.length ? secao("📨", "Pedidos para você", lista(pedidos.map(([, p]) => `${STATUS[p.tipo].emoji} **${nomeDe(p.de)}** → ${p.para === u ? "você" : nomeDe(p.para)}: ${STATUS[p.tipo].acao.toLowerCase()}${p.para === u ? "" : " (precisa do seu sim)"}`))) : null,
    convites.length ? secao("🌸", "Convites de encontro", lista(convites.map(([, e]) => `**${nomeDe(e.de)}** em **${e.lugar}**`))) : null,
    pedidos.length ? menu("rel:resp", "📨 Responder um pedido", pedidos.slice(0, 12).flatMap(([id, p]) => [
      { valor: `a:${id}`, rotulo: `Aceitar: ${nomeDe(p.de)} (${STATUS[p.tipo].nome})`, emoji: "✅" },
      { valor: `r:${id}`, rotulo: `Recusar: ${nomeDe(p.de)} (${STATUS[p.tipo].nome})`, emoji: "❌" },
    ])) : null,
    convites.length ? menu("rel:enc", "🌸 Aceitar um encontro", convites.slice(0, 25).map(([, e]) => ({ valor: e.de, rotulo: `${nomeDe(e.de)} em ${e.lugar}`.slice(0, 100), emoji: "🌸" }))) : null,
    minhas.length ? menu("rel:abrir", "💞 Abrir uma relação", minhas.slice(0, 25).map(([o, r]) => ({
      valor: o, rotulo: nomeDe(o).slice(0, 100), emoji: STATUS[r.status].emoji,
      descricao: `${partesDo(rotuloDo(r.status, afinidadeEntre(u, o))).nome} ・ afinidade ${afinidadeEntre(u, o)}`,
    }))) : null,
    linha(
      botao({ id: "rel:familia", rotulo: "Minha família", emoji: "🌳", estilo: ButtonStyle.Primary }),
      botao({ id: "rel:vagas", rotulo: `Filhos esperando (${vagasAbertas().length})`, emoji: "👶" }),
      botao({ id: "rel:ranking", rotulo: "Ships", emoji: "🏆" }),
      botao({ id: "rel:ver", rotulo: "Atualizar", emoji: "🔄" }),
      botaoDoPerfil(),
    ),
  ], { anexos: [webp(img, "relacoes.webp")], efemera: true, modulo: "perfil" });
}

export async function telaPar(u: string, alvo: string, cor: number, recado?: Recado): Promise<Payload> {
  const r = relacaoEntre(u, alvo);
  const af = afinidadeEntre(u, alvo);
  const prox = proximoPasso(u, alvo);
  const aberto = PEDIDOS.pegar([u, alvo].sort().join(":"));
  const romance = !!r && STATUS[r.status].romance;
  const encontro = ENCONTROS.pegar([u, alvo].sort().join(":"));
  const cidade = CIDADES.find((c) => c.chave === localDe(u).cidade);
  const canais = lerEstado().canais;
  const lugares = (cidade?.lugares ?? []).filter((l) => canais[`${cidade!.chave}_${l.slug}`]).slice(0, 25);
  const fas = torcidaDe(u, alvo);
  const atual = r ? STATUS[r.status].ordem : 0;
  // A imagem (src/ui/relacoes-imagem.ts): os dois, a afinidade, a escada do status e as notas.
  const img = await desenharPar(cor, {
    eu: { nome: nomeDe(u), foto: foto(u) }, outro: { nome: nomeDe(alvo), foto: foto(alvo) },
    status: r ? partesDo(rotuloDo(r.status, af)) : null,
    afinidade: af, max: MAX_AFINIDADE, porCoracao: POR_CORACAO,
    degraus: ORDEM.map((s) => ({
      emoji: STATUS[s].emoji, nome: STATUS[s].nome, afinidade: STATUS[s].afinidade,
      estado: STATUS[s].ordem < atual ? "feito" as const : STATUS[s].ordem === atual ? "atual" as const : s === prox ? "proximo" as const : "depois" as const,
    })),
    notas: [
      romance ? `💘 Ship: ${r!.ship ?? nomeDoShip(u, alvo)} ・ ${fas} pessoa(s) shippam vocês` : fas ? `💘 ${fas} pessoa(s) shippam vocês` : null,
      aberto ? `📨 Pedido aberto: ${STATUS[aberto.tipo].acao.toLowerCase()} (esperando ${aberto.precisa.filter((x) => !aberto.aceitaram.includes(x)).map(nomeDe).join(", ")})` : null,
      encontro && encontro.ate > Date.now() ? `🌸 Encontro em ${encontro.lugar}: ${encontro.aceito ? "aceito, escrevam o RP lá" : "esperando resposta"}` : null,
      prox ? `${STATUS[prox].emoji} Próximo passo: ${STATUS[prox].acao.toLowerCase()} (afinidade ${STATUS[prox].afinidade}${prox === "noivado" ? " e a Aliança" : prox === "casamento" ? " e 3 dias de noivado" : ""})` : null,
    ].filter((x): x is string => !!x),
  });
  return cartao(cor, [
    imagem("attachment://relacao.webp", `Você e ${nomeDe(alvo)}: ${r ? STATUS[r.status].nome : "sem relação"}, afinidade ${af}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    linha(
      ...(prox ? [botao({ id: `rel:pedir:${alvo}`, rotulo: STATUS[prox].acao, emoji: STATUS[prox].emoji, estilo: ButtonStyle.Success, desativado: !!aberto || af < STATUS[prox].afinidade })] : []),
      ...(romance ? [botao({ id: `rel:nome:${alvo}`, rotulo: "Nome do ship", emoji: "✏️" })] : []),
      ...(r ? [botao({ id: `rel:fim:${alvo}`, rotulo: romance ? "Terminar" : "Desfazer amizade", emoji: "💔", estilo: ButtonStyle.Danger })] : []),
      botao({ id: "rel:ver", rotulo: "Minhas relações", emoji: "💞" }),
      botaoDoPerfil(alvo, `Perfil de ${nomeDe(alvo)}`.slice(0, 80)),
    ),
    familiaDoPar(u, alvo),
    lugares.length ? menu(`rel:local:${alvo}`, `🌸 Convidar para um encontro (${cidade!.nome})`, lugares.map((l) => ({ valor: l.slug, rotulo: l.titulo.slice(0, 100), emoji: l.emoji }))) : null,
    new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
      new UserSelectMenuBuilder().setCustomId(`rel:shipcom:${alvo}`).setPlaceholder(`💘 Shippar ${nomeDe(alvo)} com… (escolha a pessoa)`.slice(0, 150)),
    ),
  ], { anexos: [webp(img, "relacao.webp")], efemera: true, modulo: "perfil" });
}

/** A linha da família no 💞 Relação: ter um filho (noivos e casados), responder o pedido e o sobrenome (casados). */
function familiaDoPar(u: string, alvo: string) {
  const r = relacaoEntre(u, alvo);
  if (r?.status !== "noivado" && r?.status !== "casamento") return null;
  const g = GESTACOES.pegar([u, alvo].sort().join(":"));
  const nasce = g?.nasce ? new Date(g.nasce).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }) : "";
  return linha(
    ...(g?.aceito ? [botao({ id: "rel:nada", rotulo: `Nasce em ${nasce}`, emoji: "🤰", desativado: true })]
      : g && g.para === u ? [botao({ id: `rel:filhosim:${alvo}`, rotulo: "Aceitar ter um filho", emoji: "👶", estilo: ButtonStyle.Success }), botao({ id: `rel:filhonao:${alvo}`, rotulo: "Recusar", emoji: "❌" })]
        : [botao({ id: `rel:filho:${alvo}`, rotulo: g ? "Pedido de filho enviado" : "Ter um filho", emoji: "👶", estilo: ButtonStyle.Primary, desativado: !!g })]),
    ...(r.status === "casamento" ? [botao({ id: `rel:sobrenome:${alvo}`, rotulo: `Sobrenome: ${sobrenomeDoCasal(u, alvo) ?? "escolher"}`.slice(0, 80), emoji: "🏷️" })] : []),
  );
}

/** 🌳 A árvore em imagem (src/ui/familia-imagem.ts): as gerações em faixas, você no meio. */
export async function telaFamilia(u: string, cor: number): Promise<Payload> {
  const conjuges = relacoesDe(u).filter(([, r]) => r.status === "casamento").map(([o]) => o);
  const sobrenome = conjuges.map((c) => sobrenomeDoCasal(u, c)).find(Boolean);
  // parentesDe devolve os grupos por papel; cada faixa junta os papéis da mesma geração.
  const grupos = new Map(parentesDe(u).map(([ids, papel, emoji]) => [papel, { ids, emoji }] as const));
  const pessoas = (...papeis: string[]): PessoaNaArvore[] => papeis.flatMap((papel) => {
    const g = grupos.get(papel);
    return (g?.ids ?? []).map((x) => ({
      nome: nomeNaArvore(x), papel, emoji: g!.emoji, raca: racaNaArvore(x)?.nome ?? null,
      foto: ehNpc(x) ? null : foto(x), npc: ehNpc(x), voce: x === u,
    }));
  });
  const faixas = [
    pessoas("Avô/avó"),
    pessoas("Pai/mãe", "Sogro(a)"),
    pessoas("Irmão(ã)", "Você", "Cônjuge", "Cunhado(a)"),
    pessoas("Filho(a)", "Enteado(a)"),
    pessoas("Neto(a)"),
  ];
  const parentes = faixas.flat().length - 1;
  const img = await desenharArvore(cor, {
    titulo: `Família de ${nomeNaArvore(u)}`, sub: "avós, pais, você, cônjuges, filhos e netos",
    chips: [
      ...(sobrenome ? [{ emoji: "🏷️", texto: sobrenome }] : []),
      { emoji: "👪", texto: `${parentes} ${parentes === 1 ? "parente" : "parentes"}` },
    ],
    faixas,
  });
  return cartao(cor, [
    imagem("attachment://familia.webp", `Árvore de ${nomeNaArvore(u)}: ${faixas.flat().map((p) => `${p.nome} (${p.papel})`).join(", ")}`.slice(0, 1000)),
    linha(botao({ id: "rel:ver", rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: [webp(img, "familia.webp")], efemera: true, modulo: "perfil" });
}

/** 👶 Vagas de filho: quem tem nível 10+ assume (troca de personagem). A grade é imagem (src/ui/familia-imagem.ts). */
const VAGAS_NA_TELA = 6;
async function telaVagas(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const vagas = vagasAbertas();
  const img = await desenharVagas(cor, {
    titulo: "Filhos esperando", sub: "assumir um é trocar de personagem",
    regra: `Assumir um filho é TROCAR de personagem (nível ${NIVEL_PARA_TROCAR}+): o atual vira NPC na árvore e o filho herda dinheiro, imóveis e veículos (${Math.round(IMPOSTO_DA_HERANCA * 100)}% de imposto). A troca só acontece quando a ficha for aprovada.`,
    vagas: vagas.slice(0, VAGAS_NA_TELA).map(([, v]) => {
      const raca = racaPorChave(v.raca);
      const mae = soAMae(v);
      return {
        pais: `${nomeNaArvore(v.pais[0])} & ${nomeNaArvore(v.pais[1])}`,
        raca: raca ? { emoji: raca.emoji, nome: raca.nome } : null,
        familia: v.sobrenome ?? null,
        selos: [
          ...(v.reservada ? [{ emoji: "✍️", texto: "alguém está criando" }] : []),
          ...(mae ? [{ emoji: "🤰", texto: `só a mãe: ${nomeNaArvore(mae)}`, alerta: true }] : []),
        ],
      };
    }),
    mais: Math.max(0, vagas.length - VAGAS_NA_TELA),
  });
  return cartao(cor, [
    imagem("attachment://vagas.webp", `Filhos esperando: ${vagas.length}`),
    texto("-# Itens, nível, emprego, estudos e relações não passam. A ficha do filho passa pela análise da equipe."),
    recado ? aviso(recado.tipo, recado.frase) : null,
    vagas.length ? menu("rel:vaga", "👶 Ver um filho para assumir", vagas.slice(0, 25).map(([id, v]) => ({ valor: id, rotulo: `${nomeNaArvore(v.pais[0])} & ${nomeNaArvore(v.pais[1])}`.slice(0, 100), emoji: "👶", descricao: racaPorChave(v.raca)?.nome ?? "" }))) : null,
    linha(botao({ id: "rel:ver", rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: [webp(img, "vagas.webp")], efemera: true, modulo: "perfil" });
}

async function telaConfirmarVaga(u: string, id: string, cor: number): Promise<Payload> {
  const v = VAGAS.pegar(id);
  if (!v) return telaVagas(u, cor, { tipo: "erro", frase: "Esse filho já foi assumido." });
  const raca = racaPorChave(v.raca);
  return cartao(cor, [
    texto(`## 👶 Assumir o filho de ${nomeNaArvore(v.pais[0])} e ${nomeNaArvore(v.pais[1])}?\nRaça: **${raca?.emoji ?? ""} ${raca?.nome ?? v.raca}**${raca ? ` ・ começa com Corpo ${raca.inicial.corpo}, Destreza ${raca.inicial.destreza}, Mental ${raca.inicial.mental}, Social ${raca.inicial.social}` : ""}${v.sobrenome ? `\nFamília **${v.sobrenome}**` : ""}`),
    soAMae(v) && soAMae(v) !== u ? aviso("bloqueio", `Os pais se separaram: só a mãe (**${nomeNaArvore(soAMae(v)!)}**) pode assumir este filho.`) : null,
    aviso("aviso", `Quando a ficha for aprovada, **${nomeNaArvore(u)}** vira NPC e você passa a jogar com o filho. Não tem volta.`),
    linha(botao({ id: `rel:assumir:${id}`, rotulo: "Criar a ficha do filho", emoji: "📝", estilo: ButtonStyle.Success }), botao({ id: "rel:vagas", rotulo: "Voltar", emoji: "↩️" })),
  ], { efemera: true, modulo: "perfil" });
}

/** 🏆 Ships mais shippados: pódio e lista em imagem (src/ui/familia-imagem.ts). */
async function telaRanking(cor: number): Promise<Payload> {
  const top = rankingDeShips();
  const img = await desenharShips(cor, {
    titulo: "Ships mais shippados", sub: "qualquer um shippa qualquer par pelo /perfil → Relação",
    ships: top.map((s) => ({ nome: s.nome, a: { nome: nomeDe(s.a), foto: foto(s.a) }, b: { nome: nomeDe(s.b), foto: foto(s.b) }, torcida: s.torcida })),
  });
  return cartao(cor, [
    imagem("attachment://ships.webp", top.length ? `Ships: ${top.map((s, n) => `${n + 1}. ${s.nome} (${s.torcida})`).join(", ")}`.slice(0, 1000) : "Ninguém shippou ninguém ainda"),
    linha(botao({ id: "rel:ver", rotulo: "Voltar", emoji: "↩️" })),
  ], { anexos: [webp(img, "ships.webp")], efemera: true, modulo: "perfil" });
}

async function telaConfirmarFim(u: string, alvo: string, cor: number): Promise<Payload> {
  const r = relacaoEntre(u, alvo);
  const romance = !!r && STATUS[r.status].romance;
  return cartao(cor, [
    aviso("aviso", romance ? `Terminar com **${nomeDe(alvo)}**? Vocês voltam a ser amigos e a afinidade cai 200.` : `Desfazer a amizade com **${nomeDe(alvo)}**?`),
    linha(botao({ id: `rel:fimok:${alvo}`, rotulo: "Sim, terminar", emoji: "💔", estilo: ButtonStyle.Danger }), botao({ id: `rel:par:${alvo}`, rotulo: "Voltar", emoji: "↩️" })),
  ], { efemera: true, modulo: "perfil" });
}

/** Trata `rel:*` e `relform:*`. Devolve true se era nosso. */
export async function tratarRelacoes(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("rel:") && !id.startsWith("relform:")) return false;
  if (!(i.isButton() || i.isStringSelectMenu() || i.isUserSelectMenu() || i.isModalSubmit())) return true;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) return void (await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true }))), true;
  const [, acao = "", alvo = ""] = id.split(":");
  // Abrir a ficha do filho abre um tópico (responde por conta própria): antes do deferUpdate.
  if (acao === "assumir" && i.isButton() && i.inCachedGuild()) return void (await criarFichaDeFilho(i, alvo)), true;
  if (acao === "sobrenome" && i.isButton()) {
    return void (await i.showModal(new ModalBuilder().setCustomId(`relform:sobrenome:${alvo}`).setTitle("Sobrenome da família").addLabelComponents(
      new LabelBuilder().setLabel("O sobrenome (o filho nasce com ele)").setTextInputComponent(
        new TextInputBuilder().setCustomId("nome").setStyle(TextInputStyle.Short).setMinLength(2).setMaxLength(30),
      ),
    ))), true;
  }
  if (acao === "nome" && i.isButton()) {
    const r = relacaoEntre(u, alvo);
    return void (await i.showModal(new ModalBuilder().setCustomId(`relform:nome:${alvo}`).setTitle("Nome do ship").addLabelComponents(
      new LabelBuilder().setLabel("Como o casal se chama?").setTextInputComponent(
        new TextInputBuilder().setCustomId("nome").setStyle(TextInputStyle.Short).setMinLength(2).setMaxLength(30).setValue((r?.ship ?? nomeDoShip(u, alvo)).slice(0, 30)),
      ),
    ))), true;
  }
  if (i.isModalSubmit()) {
    if (i.isFromMessage()) await i.deferUpdate();
    else await i.deferReply({ flags: 64 });
    const cor = await corDoUsuario(i.guild, u);
    const valor = i.fields.getTextInputValue("nome");
    const r = acao === "sobrenome" ? escolherSobrenome(u, alvo, valor) : renomearShip(u, alvo, valor);
    return void (await i.editReply(edicao(await telaPar(u, alvo, cor, res(r))))), true;
  }
  await (i as MessageComponentInteraction).deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const mostrar = async (p: Promise<Payload>) => void (await i.editReply(edicao(await p)));
  if (acao === "ver") return mostrar(telaRelacoes(u, cor)), true;
  if (acao === "ranking") return mostrar(telaRanking(cor)), true;
  if (acao === "abrir" && i.isStringSelectMenu()) return mostrar(telaPar(u, i.values[0] ?? "", cor)), true;
  if (acao === "par") return mostrar(telaPar(u, alvo, cor)), true;
  if (acao === "resp" && i.isStringSelectMenu()) {
    const [o = "", pedido = ""] = (i.values[0] ?? "").split(/:(.*)/s);
    return mostrar(telaRelacoes(u, cor, res(responder(u, pedido, o === "a")))), true;
  }
  if (acao === "enc" && i.isStringSelectMenu()) return mostrar(telaRelacoes(u, cor, res(aceitarEncontro(u, i.values[0] ?? "")))), true;
  if (acao === "pedir") {
    const prox = proximoPasso(u, alvo);
    return mostrar(telaPar(u, alvo, cor, prox ? res(pedir(u, alvo, prox)) : { tipo: "info", frase: "Vocês já chegaram ao último passo." })), true;
  }
  if (acao === "fim") return mostrar(telaConfirmarFim(u, alvo, cor)), true;
  if (acao === "familia") return mostrar(telaFamilia(u, cor)), true;
  if (acao === "vagas") return mostrar(telaVagas(u, cor)), true;
  if (acao === "vaga" && i.isStringSelectMenu()) return mostrar(telaConfirmarVaga(u, i.values[0] ?? "", cor)), true;
  if (acao === "filho") return mostrar(telaPar(u, alvo, cor, res(pedirFilho(u, alvo)))), true;
  if (acao === "filhosim" || acao === "filhonao") return mostrar(telaPar(u, alvo, cor, res(responderFilho(u, alvo, acao === "filhosim")))), true;
  if (acao === "fimok") return mostrar(telaPar(u, alvo, cor, res(terminar(u, alvo)))), true;
  if (acao === "local" && i.isStringSelectMenu()) {
    const cidade = CIDADES.find((c) => c.chave === localDe(u).cidade);
    const l = cidade?.lugares.find((x) => x.slug === i.values[0]);
    const canal = l && lerEstado().canais[`${cidade!.chave}_${l.slug}`];
    return mostrar(telaPar(u, alvo, cor, l && canal ? res(convidarEncontro(u, alvo, canal, l.titulo, cidade!.chave)) : { tipo: "erro", frase: "Esse lugar não existe mais." })), true;
  }
  if (acao === "shipcom" && i.isUserSelectMenu()) {
    const outro = i.values[0] ?? "";
    const r = shippar(u, alvo, outro);
    const frase = r.ok && shippa(u, alvo, outro) ? `${r.frase} (${torcidaDe(alvo, outro)} fã(s))` : r.ok ? r.frase : r.erro;
    return mostrar(telaPar(u, alvo, cor, { tipo: r.ok ? "sucesso" : "erro", frase })), true;
  }
  return true;
}
