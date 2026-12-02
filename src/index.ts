// O bot em funcionamento: responde aos sistemas que já existem.
// Hoje: tickets (`ticket:*`), ficha (`ficha:*`, painel do 📝・criação-de-fichas), perfil
// (`perfil:*`, botão da mochila), o comando da equipe /admin e o /perfil dos membros.
// Toda resposta sai em container (CLAUDE.md, regra 1).
//
//   npm start            (e `npm run comandos` quando um comando mudar)
//
// Precisa ficar LIGADO para os botões responderem.

import { atualizarChatsDeViagem } from "./sistemas/viagem-chat.ts";
import { existsSync } from "node:fs";
import { Client, Events, GatewayIntentBits, Partials } from "discord.js";
import { comandosEmJson, tratarComando } from "./comandos/index.ts";
import { lembrarComandos } from "./comandos/mencoes.ts";
import { tratarGuia } from "./guias/telas.ts";
import { rodarAniversarios, tratarAniversario } from "./sistemas/aniversarios.ts";
import { atualizarListaDeAparencias, registrarMensagem, verificarInatividade } from "./sistemas/ficha/aparencias.ts";
import { registrarRP } from "./sistemas/progresso.ts";
import { abrirEmpresas, migrarCargosAntigos, reajustarCaixas, contarNoTurno, rotinaDosEmpregos } from "./sistemas/empregos.ts";
import { prepararEconomia } from "./sistemas/economia.ts";
import { fecharTopicosParados, migrarFichasSemPotencial, migrarGenerosAntigos, redesenharFichasNaImagem } from "./sistemas/ficha/analise.ts";
import { consertarTelas, tratarFicha } from "./sistemas/ficha/fluxo.ts";
import { tratarMochila } from "./sistemas/mochila.ts";
import { tratarAcessorios } from "./sistemas/acessorios.ts";
import { enviarResumos, tratarHoje } from "./sistemas/hoje.ts";
import { tratarRelacoes } from "./sistemas/relacionamentos-telas.ts";
import { nascimentos } from "./sistemas/familia.ts";
import { tratarPerfil } from "./sistemas/perfil.ts";
import { tratarPainelDeMochila } from "./comandos/admin/mochila.ts";
import { tratarMontagem } from "./sistemas/montagem.ts";
import { tratarMesa } from "./sistemas/mesa.ts";
import { tratarPontos } from "./sistemas/pontos.ts";
import { tratarPremium } from "./sistemas/premium.ts";
import { tratarDestino } from "./sistemas/destino-telas.ts";
import { tratarDotes } from "./sistemas/dotes-telas.ts";
import { pagarConquistasAntigas } from "./sistemas/missoes.ts";
import { tratarBanco } from "./sistemas/banco.ts";
import { tratarInvestir } from "./sistemas/investir-telas.ts";
import { tratarTrabalho } from "./sistemas/trabalho.ts";
import { tratarEstudos } from "./sistemas/estudos-telas.ts";
import { contarNaAula, rotinaDosEstudos } from "./sistemas/estudos.ts";
import { tratarCeo } from "./sistemas/ceo.ts";
import { rotinaDoFans, tratarFans } from "./sistemas/celular/fans.ts";
import { atualizarCartoesDasMoradias, rotinaDasMoradias, tratarMoradia } from "./sistemas/moradia-telas.ts";
import { migrarParaComodos } from "./sistemas/casa.ts";
import { migrarPotencial3x, migrarRacasPorRaridade } from "./sistemas/pontos.ts";
import { tratarComodo } from "./sistemas/casa-telas.ts";
import { tratarConvivencia } from "./sistemas/convivencia-telas.ts";
import { sincronizarMatricula, sincronizarMoradiasDe } from "./sistemas/moradia-canais.ts";
import { ehEstudante } from "./sistemas/moradia.ts";
import { FICHAS } from "./sistemas/ficha/dados.ts";
import { garantirPaineisDasLojas, tratarLoja } from "./sistemas/compras.ts";
import { reajustarPrecosDasLojas } from "./sistemas/lojas.ts";
import { postarNoticiasPendentes, redesenharCanaisDoHub, tratarCelular } from "./sistemas/celular/telas.ts";
import { sincronizarCelulares } from "./sistemas/celular/cargo.ts";
import { chegadas, sincronizarLocalizacao } from "./sistemas/viagem.ts";
import { tratarViagem } from "./sistemas/viagem-telas.ts";
import { tratarAdminBanco } from "./comandos/admin/banco.ts";
import { tratarEditorDeFicha } from "./comandos/admin/ficha-editor.ts";
import { tratarOferta } from "./sistemas/trocas.ts";
import { tratarBotaoDeTicket } from "./sistemas/tickets.ts";
import { aviso, cartao, texto } from "./ui/container.ts";
import { lerEstado } from "./data/estado.ts";
import { ARQUIVO_ESTADO } from "./data/estado.ts";
import { ARQUIVO_BANCO } from "./data/banco.ts";
import { pegarTrava } from "./sistemas/instancia.ts";
import { ligarAtividade } from "./atividade/servidor.ts";
import { tratarDiversaoEmDupla, tratarLazer } from "./sistemas/lazer.ts";
import { tratarBandejao } from "./sistemas/bandejao.ts";
import { chaveDoCanal, tratarMapa } from "./sistemas/mapa.ts";
import { rotinaDasLutas, tratarLuta } from "./sistemas/luta-discord.ts";
import { tratarMagia } from "./sistemas/magia-telas.ts";
import { aulasNoRP, tratarArtes } from "./sistemas/artes-marciais-telas.ts";
import { tratarEquipamento } from "./sistemas/equipamento-telas.ts";
import { rpNoShinsekai } from "./sistemas/equipamento.ts";
import { rotinaDosPagamentos, tratarPagamento } from "./sistemas/pagamentos.ts";
import { tratarBoost } from "./sistemas/boosts.ts";
import { rotinaDasVotacoes, tratarVotacao } from "./sistemas/votacao.ts";
import { aoAvisoDeBoost, aoMudarBooster, contarBoostersAtuais, garantirCanalDeBoosts, recuperarBoostsPerdidos } from "./sistemas/boosts.ts";
import { aoEntrar, aoSair } from "./sistemas/entradas.ts";
import { conviteCriado, lembrarConvites, registrarConvite } from "./sistemas/convites.ts";
import { avisarSubidaDeNivel } from "./sistemas/aviso-de-nivel.ts";

// UMA cópia só: duas ligadas respondem o mesmo clique e brigam pelo banco. A trava é uma batida de ponto no banco
// que vence sozinha (src/sistemas/instancia.ts): sem arquivo bot.pid para apagar à mão.
await pegarTrava();
for (const sinal of ["SIGINT", "SIGTERM"] as const) process.on(sinal, () => process.exit(0));

// Erro solto em algum canto (promessa sem catch, evento do Discord) não derruba o bot: vai para o console e segue.
// Só um erro do próprio banco (disco cheio, arquivo estragado) fecha, para a Square Cloud religar limpo.
const fatal = (e: unknown) => /sqlite|database/i.test(String((e as Error)?.message ?? e)) && !/busy|locked/i.test(String((e as Error)?.message ?? e));
process.on("unhandledRejection", (e) => console.error("Promessa sem tratamento:", e));
process.on("uncaughtException", (e) => {
  console.error("Erro sem tratamento:", e);
  if (fatal(e)) process.exit(1);
});

// GuildMessages: QUANDO alguém falou (inatividade da aparência) e o XP do RP.
// MessageContent: o XP do RP mede o texto da mensagem (src/sistemas/progresso.ts). Ligado no Developer Portal.
// GuildMembers: o cartão de quem entra e de quem sai (src/sistemas/entradas.ts). Ligado no Developer Portal; o partial
// GuildMember faz a saída chegar mesmo de quem não estava no cache.
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildInvites],
  partials: [Partials.GuildMember],
});

const UMA_HORA = 60 * 60 * 1000;
const DEZ_MINUTOS = 10 * 60 * 1000;

client.once(Events.ClientReady, async (c) => {
  console.log(`Bot online como ${c.user.tag}`);
  // Hospedagem nova sem a pasta dados/ (ela não vai pelo Git): os botões de ficha, ticket e
  // aniversário quebram. Avisa alto no console, para quem olhar o painel saber o que subir.
  if (!existsSync(ARQUIVO_ESTADO)) console.error(`⚠️ FALTA ${ARQUIVO_ESTADO}: suba a pasta dados/ (estado.json, midara.db, imagens/) ao lado de src/. Sem ela os botões dão "Algo deu errado".`);
  else if (!existsSync(ARQUIVO_BANCO)) console.warn(`⚠️ Sem ${ARQUIVO_BANCO}: o bot começa com o banco vazio (sem as fichas de antes).`);
  // Aniversários: na virada do dia (Brasília) comemora; confere de 10 em 10 min.
  const rodarAniv = () => rodarAniversarios(c).catch((e) => console.error("Aniversários:", e));
  await rodarAniv();
  setInterval(rodarAniv, 10 * 60 * 1000);
  const rodarInatividade = () => verificarInatividade(c).catch((e) => console.error("Inatividade:", e));
  await rodarInatividade();
  // Onyra das conquistas ganhas antes dela existir: paga uma vez (o registro `pagas` impede repetir).
  try { const n = pagarConquistasAntigas(); if (n) console.log(`[onyra] ${n} pagas por conquistas antigas`); } catch (e) { console.error("Onyra (conquistas antigas):", e); }
  setInterval(rodarInatividade, UMA_HORA);
  const guild = process.env.DISCORD_GUILD_ID ? await c.guilds.fetch(process.env.DISCORD_GUILD_ID).catch(() => null) : null;
  if (!guild) return;
  void lembrarConvites(guild); // 📨 quem convidou quem (convites.ts)
  // Registra os comandos de barra a cada ligada: o deploy já leva comando novo (sem `npm run comandos`).
  await guild.commands.set(comandosEmJson()).then((l) => {
    lembrarComandos(l.values()); // os textos (ex.: o /guia) viram menção clicável
    console.log(`Comandos registrados: ${l.map((x) => `/${x.name}`).join(" ")}`);
  })
    .catch((e) => console.error("Registrar comandos:", e));
  await migrarFichasSemPotencial(guild).catch((e) => console.error("Migrar fichas:", e));
  await migrarGenerosAntigos(guild).catch((e) => console.error("Migrar sexo e gênero:", e));
  void redesenharFichasNaImagem(guild).catch((e) => console.error("Fichas na imagem:", e));
  try {
    const n = migrarPotencial3x();
    if (n) console.log(`Potencial 2,5× → 3×: ${n} ficha(s)/rolagem(ns) reescalada(s).`);
  } catch (e) {
    console.error("Migrar potencial:", e);
  }
  try {
    const n = migrarRacasPorRaridade(); // "quanto mais rara, mais forte": iniciais novos (uma vez)
    if (n) console.log(`Raças por raridade: ${n} ficha(s)/rolagem(ns) ajustada(s).`);
  } catch (e) {
    console.error("Migrar raças por raridade:", e);
  }
  // Economia: reserva inicial do MiBank (uma vez) e os 2.000 M¥ de quem já tinha ficha (retroativo, uma vez).
  try {
    const e = prepararEconomia();
    if (e.ligou || e.creditados) console.log(`Economia: ${e.ligou ? "reserva inicial emitida; " : ""}${e.creditados} personagem(ns) creditado(s).`);
    const migrados = migrarCargosAntigos();
    if (migrados) console.log(`Empregos: ${migrados} chefe(s) foram para o cargo antes do CEO.`);
    const abertas = abrirEmpresas();
    if (abertas) console.log(`Economia: ${abertas} empresa(s) abriram o caixa.`);
    const reajuste = reajustarCaixas();
    if (reajuste) console.log(`Economia: reajuste dos salários, M¥ ${reajuste.toLocaleString("pt-BR")} da reserva para os caixas.`);
    const precos = reajustarPrecosDasLojas();
    if (precos) console.log(`Lojas: ${precos} preço(s) fixado(s) subiram 25%.`);
  } catch (e) {
    console.error("Economia:", e);
  }
  // Empregos: turnos de 3 h, inatividade, repasse do dia 1 e salários pendentes.
  const rodarEmpregos = () => rotinaDosEmpregos(Date.now(), c).catch((e) => console.error("Empregos:", e));
  await rodarEmpregos();
  setInterval(rodarEmpregos, DEZ_MINUTOS);
  // Estudos: aulas de 3 h e matrícula que tranca com 14 dias sem aula (tira o cargo 🎓 Matriculado(a); a marca da equipe fica).
  const rodarEstudos = () => rotinaDosEstudos(Date.now(), c)
    .then((trancados) => Promise.all(trancados.map((u) => sincronizarMatricula(guild, u, ehEstudante(u)))))
    .catch((e) => console.error("Estudos:", e));
  await rodarEstudos();
  setInterval(rodarEstudos, DEZ_MINUTOS);
  // Moradia: as antigas (qualidade) viram cômodos, uma vez (src/sistemas/casa.ts).
  try {
    const n = migrarParaComodos();
    if (n) console.log(`Moradia: ${n} moradia(s) antiga(s) viraram cômodos.`);
  } catch (e) {
    console.error("Moradia (cômodos):", e);
  }
  // Moradia: IPTU semanal (atraso de 3 dias = perde), obras prontas e os quartos de hotel vencidos.
  const rodarMoradias = () => rotinaDasMoradias(guild).catch((e) => console.error("Moradias:", e));
  await rodarMoradias();
  setInterval(rodarMoradias, DEZ_MINUTOS);
  // 🚀 Boosts: o 🚀・boosts recebe os avisos de boost do Discord (se o servidor não tem canal de sistema) e quem já impulsiona é contado.
  await garantirCanalDeBoosts(guild).catch((e) => console.error("Boosts (canal de sistema):", e));
  // Primeiro os avisos que chegaram com o bot desligado (com cartão), depois quem impulsiona e ainda não foi contado.
  void recuperarBoostsPerdidos(guild).catch((e) => console.error("Boosts (recuperar):", e))
    .then(() => contarBoostersAtuais(guild)).catch((e) => console.error("Boosts (contagem):", e));
  // 💳 Pix da Onyra (Mercado Pago): de minuto em minuto, os abertos pagos são creditados e os vencidos fecham.
  const rodarPagamentos = () => rotinaDosPagamentos(guild).catch((e) => console.error("Pagamentos:", e));
  await rodarPagamentos();
  setInterval(rodarPagamentos, 60 * 1000);
  // 🗳️ Votações: as que passaram do prazo encerram (a tela mostra a vencedora e os botões travam).
  const rodarVotacoes = () => rotinaDasVotacoes(guild).catch((e) => console.error("Votações:", e));
  await rodarVotacoes();
  setInterval(rodarVotacoes, 60 * 1000);
  // ⚔️ Lutas: desafios sem resposta expiram e quem perdeu o prazo da vez fica em Defender (luta-discord.ts).
  setInterval(() => rotinaDasLutas(guild).catch((e) => console.error("Lutas:", e)), 15 * 1000);
  // MiFans: assinaturas vencidas renovam (ou acabam, e a pessoa sai do tópico).
  const rodarFans = () => rotinaDoFans(guild).catch((e) => console.error("MiFans:", e));
  await rodarFans();
  setInterval(rodarFans, DEZ_MINUTOS);
  // Lojas: o painel fixado no canal de cada uma (posta se faltar, atualiza se já existir).
  await garantirPaineisDasLojas(guild).catch((e) => console.error("Painéis das lojas:", e));
  // MiNews: as notícias (automáticas, da equipe e do jornal) também vão para o canal 📰・minews.
  const rodarNews = () => postarNoticiasPendentes(guild).catch((e) => console.error("MiNews:", e));
  await rodarNews();
  // Posts, notícias e anúncios antigos viram imagem (uma vez cada; em segundo plano).
  void redesenharCanaisDoHub(guild).catch((e) => console.error("MiHub (imagens):", e));
  setInterval(rodarNews, 60 * 1000);
  // Cargo 📱 Celular (libera a MIHUB): para quem tem celular na mochila, de 10 em 10 minutos.
  const rodarCelulares = () => sincronizarCelulares(guild).catch((e) => console.error("Cargo do celular:", e));
  await rodarCelulares();
  setInterval(rodarCelulares, DEZ_MINUTOS);
  // Cargo 🎓 Matriculado(a) (o dormitório): segue a matrícula na faculdade sozinho, para todo personagem, ao ligar.
  void (async () => { for (const [u] of FICHAS.todos()) await sincronizarMatricula(guild, u, ehEstudante(u)).catch(() => {}); })();
  // Gestações que chegaram ao fim viram vagas de filho (familia.ts).
  setInterval(() => { try { nascimentos(); } catch (e) { console.error("Nascimentos:", e); } }, DEZ_MINUTOS);
  // Resumo do dia por DM (só para quem ligou na tela 📅 Hoje), uma vez por dia a partir das 10h.
  setInterval(() => enviarResumos(c).catch((e) => console.error("Resumo do dia:", e)), DEZ_MINUTOS);
  // Viagem: ao ligar, cada personagem fica só com o cargo da cidade onde está; de 30 em 30 s, quem chegou muda de cidade.
  await sincronizarLocalizacao(guild).catch((e) => console.error("Localização:", e));
  await sincronizarMoradiasDe(guild).catch((e) => console.error("Moradias (cidade):", e));
  // Cartão fixado e descrição das moradias antigas: refeitos uma vez quando o cartão muda.
  void atualizarCartoesDasMoradias(guild).catch((e) => console.error("Moradias (cartões):", e));
  setInterval(() => {
    const chegaram = chegadas();
    if (chegaram.length) {
      sincronizarLocalizacao(guild, chegaram).catch((e) => console.error("Chegadas:", e));
      sincronizarMoradiasDe(guild, chegaram).catch((e) => console.error("Moradias (chegada):", e));
    }
    // O chat da viagem: a janela muda com o caminho e o tópico fecha na chegada (src/sistemas/viagem-chat.ts).
    atualizarChatsDeViagem(guild).catch((e) => console.error("Chats de viagem:", e));
  }, 30 * 1000);
  // Tela presa num quadro de animação (bot reiniciou no meio) volta a ter os botões.
  await consertarTelas(guild).catch((e) => console.error("Consertar telas:", e));
  await atualizarListaDeAparencias(guild).catch((e) => console.error("Lista de aparências:", e));
  // Tópico de criação parado há 2 h some (o progresso fica salvo).
  const rodarTopicos = () => fecharTopicosParados(guild).catch((e) => console.error("Tópicos parados:", e));
  await rodarTopicos();
  setInterval(rodarTopicos, DEZ_MINUTOS);
});

client.on(Events.MessageCreate, (m) => {
  // 🚀 Aviso de boost do Discord: vira o cartão do 🚀・boosts (boosts.ts).
  aoAvisoDeBoost(m).catch((e) => console.error("Boosts:", e));
  registrarMensagem(m).catch((e) => console.error("Atividade:", e));
  registrarRP(m)
    .then((r) => {
      if (!r) return;
      contarNoTurno(m.author.id, r.canal, r.contados);
      contarNaAula(m.author.id, r.canal, r.contados);
      aulasNoRP(m).catch((e) => console.error("Aula de jogador:", e));
      // 🕶️ RP no Shinsekai acha o mercado ilegal (aparece na tela do 🗡️ Equipamento).
      rpNoShinsekai(m.author.id, chaveDoCanal(r.canal));
    })
    .catch((e) => console.error("XP:", e));
});

client.on(Events.InviteCreate, conviteCriado); // 📨 convites.ts: o de uso único usado logo depois
client.on(Events.GuildMemberAdd, (m) => { if (!m.user.bot) void registrarConvite(m); aoEntrar(m).catch((e) => console.error("Entrada:", e)); });
client.on(Events.GuildMemberRemove, (m) => { aoSair(m).catch((e) => console.error("Saída:", e)); });
client.on(Events.GuildMemberUpdate, (antes, depois) => { aoMudarBooster(antes, depois).catch((e) => console.error("Boosts:", e)); });

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (await tratarComando(interaction)) return;
    if (await tratarGuia(interaction)) return;
    if (await tratarFicha(interaction)) return;
    if (await tratarPerfil(interaction)) return;
    if (await tratarMochila(interaction)) return;
    if (await tratarAcessorios(interaction)) return;
    if (await tratarHoje(interaction)) return;
    if (await tratarRelacoes(interaction)) return;
    if (await tratarLazer(interaction)) return;
    if (await tratarBandejao(interaction)) return;
    if (await tratarMapa(interaction)) return;
    if (await tratarLuta(interaction)) return;
    if (await tratarMagia(interaction)) return;
    if (await tratarArtes(interaction)) return;
    if (await tratarEquipamento(interaction)) return;
    if (await tratarDiversaoEmDupla(interaction)) return;
    if (await tratarOferta(interaction)) return;
    if (await tratarMontagem(interaction)) return;
    if (await tratarMesa(interaction)) return;
    if (await tratarPontos(interaction)) return;
    if (await tratarPagamento(interaction)) return;
    if (await tratarBoost(interaction)) return;
    if (await tratarVotacao(interaction)) return;
    if (await tratarPremium(interaction)) return;
    if (await tratarDestino(interaction)) return;
    if (await tratarDotes(interaction)) return;
    if (await tratarBanco(interaction)) return;
    if (await tratarInvestir(interaction)) return;
    if (await tratarTrabalho(interaction)) return;
    if (await tratarEstudos(interaction)) return;
    if (await tratarCeo(interaction)) return;
    if (await tratarFans(interaction)) return;
    if (await tratarMoradia(interaction)) return;
    if (await tratarComodo(interaction)) return;
    if (await tratarConvivencia(interaction)) return;
    if (await tratarLoja(interaction)) return;
    if (await tratarViagem(interaction)) return;
    if (await tratarCelular(interaction)) return;
    if (await tratarAdminBanco(interaction)) return;
    if (await tratarEditorDeFicha(interaction)) return;
    if (await tratarPainelDeMochila(interaction)) return;
    if (await tratarAniversario(interaction)) return;
    if (interaction.isButton() && (await tratarBotaoDeTicket(interaction))) return;
  } catch (err) {
    console.error("Erro ao tratar interação:", err);
    // O detalhe vai para o 📋・logs da equipe (o console da hospedagem quase ninguém olha): o que foi clicado e o erro.
    const qual = "customId" in interaction ? interaction.customId : interaction.isChatInputCommand() ? `/${interaction.commandName} ${interaction.options.getSubcommandGroup(false) ?? ""} ${interaction.options.getSubcommand(false) ?? ""}`.trim() : interaction.type;
    const e = err as { message?: string; code?: unknown; stack?: string };
    // A linha do NOSSO código (o caminho do discord.js também tem "src", e era ele que aparecia).
    const onde = (e.stack ?? "").split("\n").find((l) => l.includes("src") && !l.includes("node_modules")) ?? "";
    // 10062 = o clique passou dos 3 s do Discord: quanto tempo depois do clique o bot respondeu diz se foi o bot que travou.
    const atraso = e.code === 10062 ? `\nrespondeu ${((Date.now() - interaction.createdTimestamp) / 1000).toFixed(1)} s depois do clique` : "";
    const logs = interaction.guild && lerEstado().canais.staff_logs ? await interaction.guild.channels.fetch(lerEstado().canais.staff_logs!).catch(() => null) : null;
    if (logs?.isSendable()) {
      await logs.send({ ...cartao("erro", [texto(`## ⚠️ Erro numa interação\n-# <@${interaction.user.id}> ・ \`${String(qual).slice(0, 100)}\`\n\`\`\`\n${String(e.message ?? err).slice(0, 900)}${e.code ? ` (código ${String(e.code)})` : ""}${atraso}\n${onde.trim().slice(0, 300)}\n\`\`\``)]), allowedMentions: { parse: [] } }).catch(() => {});
    }
    if (!interaction.isRepliable()) return;
    const p = cartao("erro", [aviso("erro", "Algo deu errado. Tente de novo ou fale com a equipe.")], { efemera: true });
    if (interaction.deferred || interaction.replied) await interaction.followUp(p).catch(() => {});
    else await interaction.reply(p).catch(() => {});
  } finally {
    // 🎉 Subiu de nível desde a última vez? O aviso que só a pessoa vê, como efêmera a mais (src/sistemas/aviso-de-nivel.ts).
    await avisarSubidaDeNivel(interaction).catch((e) => console.error("Aviso de nível:", e));
  }
});

// O site da Activity do Discord (a 🍳 cozinha; src/atividade/servidor.ts), no mesmo processo.
ligarAtividade();

// Queda da conexão com o Discord: o discord.js reconecta sozinho; aqui só registra.
client.on(Events.Error, (e) => console.error("Discord (erro):", e));
client.on(Events.ShardError, (e, id) => console.error(`Discord (conexão ${id}):`, e));
await client.login(process.env.DISCORD_TOKEN);
