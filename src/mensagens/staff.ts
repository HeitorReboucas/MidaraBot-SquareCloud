// STAFF (oculto) e VOZ.
import type { Fixa } from "./tipos.ts";
import { cartao, divisoria, rodape, secao, texto } from "../ui/container.ts";
import { tela } from "./tela.ts";
import { galhos, kaomoji, lista } from "../ui/enfeites.ts";
import { cargosDaSecao } from "../data/cargos.ts";

const modelo = (linhas: string[]) => ["```", ...linhas, "```"].join("\n");

export const STAFF: Record<string, Fixa> = {
  staff_chat: (ctx) => {
    const adm = cargosDaSecao("administracao");
    return cartao("staff", [
      texto(`-# Bastidores. Nada daqui sai desta categoria. ${kaomoji("ok", "staff")}`),
      divisoria(),
      secao("👑", "Hierarquia", adm.map((c) => `${ctx.r(c.chave)}\n-# ${c.descricao}`).join("\n")),
      divisoria(),
      secao("🤝", "Combinados da equipe", lista([
        "Toda punição é registrada em 🛡️ moderação",
        "Na dúvida, pergunte aqui antes de agir",
        "Nunca discuta caso de moderação em canal público",
        "Ninguém da equipe tem permissão de administrador além do Owner",
      ], "fita")),
      rodape("Obrigado por cuidar da cidade", "amor", "staff-fim"),
    ], { banner: "staff" });
  },

  staff_moderacao: () =>
    tela("staff", ["🛡️", "Moderação", "Registro de punições", "fita"], [
      secao("⚖️", "Escada", galhos([
        "Aviso (registrado aqui)",
        "Silenciamento: 1 h → 24 h",
        "Expulsão",
        "Banimento",
      ]), "Assédio, conteúdo com menores e ameaças: banimento direto."),
      divisoria(),
      secao("📝", "Registro", modelo(["Membro: (@ e ID)", "Regra quebrada: (número)", "Prova: (link/print)", "Punição:", "Responsável:"])),
    ]),

  staff_denuncias: (ctx) =>
    tela("staff", ["🚨", "Denúncias e tickets", "Os avisos de ticket novo chegam aqui", "fita"], [
      secao("🔍", "Fluxo", galhos([
        `Membro abre ticket em ${ctx.c("suporte")}: vira um **tópico privado** (só ele e a equipe)`,
        `O aviso chega aqui marcando ${ctx.r("moderator")}`,
        "Quem pegar o caso responde **neste aviso** para ninguém repetir",
        "Ouça os dois lados e junte provas dentro do tópico",
        "Resolveu? **Encerrar (equipe)** no tópico: ele tranca, arquiva e o aviso daqui fica verde",
        "Decisão e punição vão para 🛡️ moderação",
      ])),
      divisoria(),
      secao("📝", "Modelo", modelo(["Denunciante:", "Denunciado(a):", "O que aconteceu:", "Provas:", "Quem está cuidando:"])),
    ]),

  staff_fichas: (ctx) =>
    tela("staff", ["📥", "Análise de Fichas", "Fichas novas e edições chegam aqui", "fita"], [
      secao("🔍", "Fluxo", galhos([
        `O jogador cria a ficha pelos botões de ${ctx.c("fichas")} e envia; o cartão chega aqui marcando ${ctx.r("moderator")}`,
        "**Aprovar**: dá o cargo e a cidade e publica a ficha completa em " + ctx.c("aprovacao"),
        "**Pedir ajustes**: marque **uma ou mais partes** e escreva o que mudar; o jogador refaz só elas",
        "**Recusar**: escreva o motivo; raça e atributos sorteados continuam os mesmos",
      ])),
      divisoria(),
      secao("👀", "Confira sempre", lista([
        "Aparência **adulta** em qualquer raça e idade (o cartão lembra nas raças longevas)",
        "Arte, nunca foto de pessoa real",
        "**Possível repetido**: se for o mesmo personagem, use **/admin aparencia juntar**",
      ], "fita")),
      texto("-# Outras ferramentas: **/admin ficha** (ver, editar, pendentes, reiniciar, apagar, apagar-rolagem), **/admin progresso** (xp, nivel, zerar...), **/admin mochila** (dar, tirar, dinheiro, fome...), **/admin aparencia** (liberar, juntar) e **/admin aniversario** (definir, remover). Economia em **/admin-economia** (banco, empresas, lojas); moradia, viagem e celular em **/admin-mundo**. Comandos diretos: tudo nas opções, com motivo, no 📋 logs."),
    ]),

  staff_logs: () =>
    tela("staff", ["📋", "Logs", "Toda edição da equipe no jogo", "fita"], [
      secao("✅", "Já aparece aqui", lista([
        "Cada mudança feita pela equipe (**/admin**, **/admin-economia**, **/admin-mundo**): ficha, progressão, mochila, Mi-Yens, barras do corpo, trocas, aparências e aniversários",
        "Quem fez, de quem era o personagem, **antes → depois** e o **motivo** (sempre obrigatório)",
      ], "coracao"), "Fica guardado também no banco do bot."),
      divisoria(),
      secao("🛠️", "Ainda vai aparecer", lista([
        "Mensagens apagadas e editadas",
        "Entradas e saídas de membros",
        "Punições aplicadas (silenciar, expulsar, banir)",
      ], "fita"), "Os de moderação vão sair separados dos do jogo."),
    ]),

  staff_pagamentos: () =>
    tela("staff", ["💳", "Pagamentos", "Os pedidos de Onyra", "fita"], [
      secao("📲", "Como funciona", lista([
        "A pessoa escolhe o pacote no 💎 loja-premium ou no **/premium → 💳 Comprar Onyra** e o bot abre um tópico privado com um **Pix só dela** (Mercado Pago, vale 30 min)",
        "Pagou, a Onyra cai **sozinha** (a 1ª compra vem com 50% a mais) e o tópico fecha. Pix não pago vence e fecha sozinho",
        "Cada pedido aparece aqui (aberto, pago, vencido ou recusado) e se atualiza sozinho; estorno ou contestação do Mercado Pago chega aqui como aviso",
        "Tudo automático, sem comprovante: se o Mercado Pago não gerar o Pix, o pedido não abre e o erro aparece aqui. Os botões **✅ Confirmar** e **✖️ Cancelar** do tópico ficam para emergência (só admin)",
      ], "coracao"), "Tudo também vai para o 📋 logs."),
    ]),

  staff_planejamento: () =>
    tela("staff", ["🗓️", "Planejamento", "Ideias de eventos e mudanças", "fita"], [
      texto(modelo(["🗓️ Evento:", "Data e horário:", "Cidade/canais:", "Responsáveis:", "O que precisa: (cargos, canais, prêmios)", "Anúncio pronto? sim / não"])),
    ]),

  staff_relatorios: () =>
    tela("staff", ["📊", "Relatórios", "Um por semana", "fita"], [
      texto(modelo(["📊 Semana de __/__ a __/__", "Fichas aprovadas:", "Punições:", "Eventos:", "Problemas:", "Ideias:"])),
    ]),

  voz_criar: () =>
    tela("voz", ["🎙️", "Criar Sala", "Canais de voz temporários (em breve)", "nuvem"], [
      secao("✨", "Como vai funcionar", galhos([
        "Entre neste canal de voz",
        "O bot cria uma sala só sua e te move para ela",
        "Você pode renomear, pôr limite de pessoas ou trancar",
        "Quando todo mundo sair, a sala some sozinha",
      ])),
      rodape("Sua salinha particular", "fofo", "voz-criar"),
    ]),
};
