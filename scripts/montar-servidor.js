// Monta (ou atualiza) o servidor inteiro a partir de src/data/:
// cargos com divisórias, @everyone seguro, categorias, canais (+18), permissões,
// ordem, canal AFK e as mensagens fixas — TODAS em container (CLAUDE.md, regra 1).
//
//   npm run montar:seco   # não fala com o Discord: monta e mede todas as mensagens
//   npm run montar        # cria/edita tudo no servidor do DISCORD_GUILD_ID
//   npm run montar -- --mensagens   # só reposta/edita as mensagens fixas
//
// Idempotente: os ids criados ficam em dados/estado.json; rodar de novo EDITA
// cargos, canais e mensagens em vez de duplicar. Nada que não foi criado por
// este script é apagado.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ChannelType, Client, GatewayIntentBits, MessageType, OverwriteType, PermissionFlagsBits as P } from "discord.js";
import { CARGOS, STAFF } from "../src/data/cargos.js";
import { CATEGORIAS, MIGRACOES, TODOS_OS_CANAIS } from "../src/data/estrutura.js";
import { mensagensDoCanal } from "../src/mensagens/index.js";
import { edicao, foraDosLimitesV2, medirV2 } from "../src/ui/container.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARQUIVO_ESTADO = path.join(RAIZ, "dados", "estado.json");
const seco = process.argv.includes("--seco");
const soMensagens = process.argv.includes("--mensagens");

const estado = existsSync(ARQUIVO_ESTADO)
  ? JSON.parse(readFileSync(ARQUIVO_ESTADO, "utf8"))
  : { cargos: {}, categorias: {}, canais: {}, mensagens: {} };
// Canais que mudaram de categoria: o id antigo passa para a chave nova (o canal é movido, não duplicado).
for (const [antiga, nova] of Object.entries(MIGRACOES)) {
  for (const tabela of [estado.canais, estado.mensagens]) {
    if (tabela?.[antiga] && !tabela[nova]) tabela[nova] = tabela[antiga];
    if (tabela) delete tabela[antiga];
  }
}

const salvar = () => {
  mkdirSync(path.dirname(ARQUIVO_ESTADO), { recursive: true });
  writeFileSync(ARQUIVO_ESTADO, JSON.stringify(estado, null, 2) + "\n");
};

// Permissões base de @everyone: o necessário para conversar, sem marcar @everyone.
const BASE_EVERYONE = [
  P.ViewChannel, P.CreateInstantInvite, P.ChangeNickname, P.SendMessages, P.SendMessagesInThreads,
  P.CreatePublicThreads, P.EmbedLinks, P.AttachFiles, P.AddReactions, P.UseExternalEmojis, P.UseExternalStickers,
  P.ReadMessageHistory, P.UseApplicationCommands, P.SendVoiceMessages, P.SendPolls, P.Connect, P.Speak, P.Stream,
  P.UseVAD, P.UseEmbeddedActivities, P.UseSoundboard, P.UseExternalSounds, P.RequestToSpeak,
];
const ESCREVER = [P.SendMessages, P.SendMessagesInThreads, P.CreatePublicThreads, P.CreatePrivateThreads];

// ---------------- Validação (roda sempre, inclusive no modo seco) ----------------

function validarNomes() {
  const erros = [];
  for (const c of CARGOS) if ([...c.nome].length > 100) erros.push(`cargo longo: ${c.nome}`);
  for (const cat of CATEGORIAS) if ([...cat.nome].length > 100) erros.push(`categoria longa: ${cat.nome}`);
  for (const c of TODOS_OS_CANAIS) {
    if ([...c.nome].length > 100) erros.push(`canal longo: ${c.nome}`);
    if (c.topico && c.topico.length > 1024) erros.push(`tópico longo: ${c.nome}`);
  }
  const chaves = TODOS_OS_CANAIS.map((c) => c.chave);
  for (const k of chaves) if (chaves.indexOf(k) !== chaves.lastIndexOf(k)) erros.push(`chave de canal repetida: ${k}`);
  if (CATEGORIAS.some((cat) => cat.canais.length > 50)) erros.push("categoria com mais de 50 canais");
  return erros;
}

async function montarMensagens(ctx, aoMontar) {
  const problemas = [];
  for (const canal of TODOS_OS_CANAIS) {
    const fns = mensagensDoCanal(canal, ctx);
    const payloads = [];
    for (const fn of fns) {
      const p = await fn();
      const m = medirV2(p.components);
      const erros = foraDosLimitesV2(m);
      if (erros.length) problemas.push(`${canal.nome}: ${erros.join(", ")}`);
      if (!(p.flags & 32768)) problemas.push(`${canal.nome}: mensagem sem a flag de container`);
      payloads.push({ p, m });
    }
    if (aoMontar) await aoMontar(canal, payloads.map((x) => x.p));
    else if (payloads.length) console.log(`  ${canal.nome.padEnd(40)} ${payloads.map((x) => `${x.m.componentes}c/${x.m.caracteres}ch`).join(" + ")}`);
  }
  return problemas;
}

// ---------------- Modo seco ----------------

if (seco) {
  const falso = "000000000000000000";
  const ctx = { c: (k) => `<#${falso}>·${k}`, r: (k) => `<@&${falso}>` };
  console.log(`${CARGOS.length} cargos, ${CATEGORIAS.length} categorias, ${TODOS_OS_CANAIS.length} canais.`);
  const erros = [...validarNomes()];
  // Toda chave citada por menção precisa existir na estrutura.
  const chavesCanal = new Set(TODOS_OS_CANAIS.map((c) => c.chave));
  const chavesCargo = new Set(CARGOS.map((c) => c.chave));
  const ctxConferido = {
    c: (k) => { if (!chavesCanal.has(k)) erros.push(`menção a canal inexistente: ${k}`); return ctx.c(k); },
    r: (k) => { if (!chavesCargo.has(k)) erros.push(`menção a cargo inexistente: ${k}`); return ctx.r(k); },
  };
  erros.push(...(await montarMensagens(ctxConferido)));
  if (erros.length) {
    console.error("\nPROBLEMAS:\n" + erros.map((e) => "  - " + e).join("\n"));
    process.exit(1);
  }
  console.log("\nTudo dentro dos limites.");
  process.exit(0);
}

// ---------------- Montagem de verdade ----------------

const { DISCORD_TOKEN, DISCORD_GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !DISCORD_GUILD_ID) throw new Error("DISCORD_TOKEN e DISCORD_GUILD_ID precisam estar no .env");
const errosDeNome = validarNomes();
if (errosDeNome.length) throw new Error(errosDeNome.join("\n"));

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
await client.login(DISCORD_TOKEN);
await new Promise((ok) => (client.isReady() ? ok() : client.once("clientReady", ok)));
console.log(`Bot online como ${client.user.tag}`);

try {
  const guild = await client.guilds.fetch(DISCORD_GUILD_ID);
  await guild.roles.fetch();
  await guild.channels.fetch();
  const eu = await guild.members.fetchMe();

  // ---- Cargos ----
  if (!soMensagens) {
    await guild.roles.everyone.setPermissions(BASE_EVERYONE, "Permissões base seguras");
    console.log("@everyone: permissões base aplicadas (sem marcar @everyone)");
    const semHierarquia = [];

    for (const def of CARGOS) {
      const dados = {
        name: def.nome,
        colors: { primaryColor: def.cor ?? 0 },
        hoist: Boolean(def.separado),
        permissions: def.perms ?? [],
        mentionable: def.chave.startsWith("ping_") && def.mencionavel !== false,
      };
      let role = guild.roles.cache.get(estado.cargos[def.chave]) ?? guild.roles.cache.find((r) => r.name === def.nome && !r.managed);
      if (role) {
        estado.cargos[def.chave] = role.id;
        // O bot só mexe em cargo ABAIXO do cargo dele (comparePositionTo desempata por id, como o Discord).
        if (eu.roles.highest.comparePositionTo(role) <= 0) {
          semHierarquia.push(def.nome);
          continue;
        }
        role = await role.edit({ ...dados, reason: "Montagem do servidor" });
      } else {
        role = await guild.roles.create({ ...dados, reason: "Montagem do servidor" });
        console.log(`  + cargo ${def.nome}`);
      }
      estado.cargos[def.chave] = role.id;
    }
    salvar();

    if (semHierarquia.length) console.warn(`  ! ${semHierarquia.length} cargo(s) não editados: estão no nível do cargo do bot ou acima.`);

    // Ordem: logo abaixo do cargo do bot, na ordem da lista. Só dá se o cargo do
    // bot estiver ACIMA de todos (o bot não sobe o próprio cargo: o dono arrasta).
    await guild.roles.fetch();
    const euAgora = await guild.members.fetchMe();
    // rawPosition é a posição de verdade da API; `position` do discord.js é calculada
    // com desempate e esconde o caso "tudo empatado na posição 1".
    const topo = euAgora.roles.highest.rawPosition;
    const ordem = CARGOS.map((d) => guild.roles.cache.get(estado.cargos[d.chave])).filter(Boolean);
    if (topo <= ordem.length) {
      // Cargos empatados: o Discord desempata pela ordem de criação, então o bot já
      // fica acima de todos e tudo funciona. Só a ordem dos cargos criados depois
      // (cores novas, localização) não segue a lista. O dono decidiu ignorar (24/11/2026).
      console.log(`Cargos: empatados na posição ${topo} (ordem de criação). Funciona; ordem fina ignorada.`);
    } else {
      await guild.roles.setPositions(ordem.map((role, i) => ({ role: role.id, position: topo - 1 - i })));
      console.log(`Cargos: ${ordem.length} na ordem.`);
    }
  }

  // ---- Categorias e canais ----
  const cargo = (k) => estado.cargos[k];
  const staffIds = STAFF.map(cargo).filter(Boolean);
  const everyone = guild.roles.everyone.id;
  const bot = { id: client.user.id, type: OverwriteType.Member, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles, P.EmbedLinks, P.Connect] };

  const permissoes = (perfil, cat) => {
    const staffEscreve = staffIds.map((id) => ({ id, type: OverwriteType.Role, allow: [P.ViewChannel, ...ESCREVER] }));
    switch (perfil) {
      case "leitura":
        return [{ id: everyone, type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory, P.AddReactions], deny: ESCREVER }, ...staffEscreve, bot];
      case "rp": {
        // Ver = estar na cidade (cargo de localização, trocado pelo sistema de viagem).
        // Escrever = ficha aprovada. A equipe vê e escreve em tudo.
        const local = cargo(`loc_${cat.chave}`);
        return [
          { id: everyone, type: OverwriteType.Role, deny: [P.ViewChannel, ...ESCREVER] },
          ...(local ? [{ id: local, type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory] }] : []),
          { id: cargo("ficha_aprovada"), type: OverwriteType.Role, allow: [P.SendMessages, P.SendMessagesInThreads, P.CreatePublicThreads, P.AttachFiles, P.EmbedLinks, P.AddReactions] },
          ...staffEscreve, bot,
        ];
      }
      case "oculto":
        return [
          { id: everyone, type: OverwriteType.Role, deny: [P.ViewChannel] },
          ...staffIds.map((id) => ({ id, type: OverwriteType.Role, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.Connect, P.Speak] })),
          bot,
        ];
      case "voz":
        return [{ id: everyone, type: OverwriteType.Role, allow: [P.ViewChannel, P.Connect, P.Speak] }, bot];
      case "ticket":
        // Não posta no canal nem cria tópico; fala só dentro do tópico privado que o bot abre.
        return [
          { id: everyone, type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory, P.SendMessagesInThreads, P.AttachFiles, P.EmbedLinks], deny: [P.SendMessages, P.CreatePublicThreads, P.CreatePrivateThreads] },
          ...staffEscreve,
          { ...bot, allow: [...bot.allow, P.CreatePrivateThreads, P.ManageThreads, P.SendMessagesInThreads] },
        ];
      case "forum":
        // Fórum: SendMessages = criar post; SendMessagesInThreads = responder dentro dos posts.
        return [
          { id: everyone, type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory, P.SendMessages, P.SendMessagesInThreads, P.AddReactions, P.AttachFiles, P.EmbedLinks] },
          ...staffIds.map((id) => ({ id, type: OverwriteType.Role, allow: [P.ViewChannel, P.ManageThreads, ...ESCREVER] })),
          { ...bot, allow: [...bot.allow, P.ManageThreads, P.SendMessagesInThreads] },
        ];
      default: // aberto
        return [{ id: everyone, type: OverwriteType.Role, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory] }, bot];
    }
  };

  /** O canal só tem mensagens/tópicos do próprio bot (pode ser apagado sem perder nada de membro)? */
  const soTemCoisaDoBot = async (ch) => {
    if (ch.type === ChannelType.GuildForum) {
      const ativos = await ch.threads.fetchActive().catch(() => null);
      const arquivados = await ch.threads.fetchArchived().catch(() => null);
      const todos = [...(ativos?.threads.values() ?? []), ...(arquivados?.threads.values() ?? [])];
      return todos.every((t) => t.ownerId === client.user.id);
    }
    if (!ch.isTextBased()) return true;
    const msgs = await ch.messages.fetch({ limit: 100 }).catch(() => null);
    if (!msgs) return false;
    if (msgs.some((m) => !m.author.bot)) return false;
    // Tópicos (ex.: tickets privados) também contam como conversa de membro.
    if (ch.threads) {
      const ativos = await ch.threads.fetchActive().catch(() => null);
      if (ativos?.threads.size) return false;
    }
    return true;
  };
  const desmarcarAMao = [];

  if (!soMensagens) {
    for (const cat of CATEGORIAS) {
      let c = guild.channels.cache.get(estado.categorias[cat.chave])
        ?? guild.channels.cache.find((x) => x.type === ChannelType.GuildCategory && x.name === cat.nome);
      const dadosCat = { name: cat.nome, permissionOverwrites: permissoes(cat.perfil, cat) };
      if (c) c = await c.edit(dadosCat);
      else {
        c = await guild.channels.create({ ...dadosCat, type: ChannelType.GuildCategory });
        console.log(`+ categoria ${cat.nome}`);
      }
      estado.categorias[cat.chave] = c.id;

      for (const def of cat.canais) {
        const tipo = { voz: ChannelType.GuildVoice, forum: ChannelType.GuildForum }[def.tipo] ?? ChannelType.GuildText;
        const perfil = def.perfil ?? cat.perfil;
        let ch = guild.channels.cache.get(estado.canais[def.chave])
          ?? guild.channels.cache.find((x) => x.type === tipo && x.parentId === c.id && x.name.toLowerCase() === def.nome.toLowerCase());

        // Mudou de tipo (texto → fórum): o Discord não converte. O canal antigo só é
        // apagado se tiver apenas mensagens do bot; senão vira "-antigo" e fica.
        if (ch && ch.type !== tipo) {
          const msgs = ch.isTextBased() ? await ch.messages.fetch({ limit: 100 }).catch(() => null) : null;
          const deMembro = msgs?.some((m) => !m.author.bot) ?? true;
          if (deMembro) await ch.edit({ name: `${def.nome}-antigo` });
          else await ch.delete("Trocado por um canal de outro tipo");
          console.log(`  ~ ${def.nome}: tipo mudou, antigo ${deMembro ? "renomeado" : "apagado"}`);
          delete estado.mensagens[def.chave];
          ch = null;
        }

        // +18 só no RP (pedido do dono). O Discord NÃO deixa bot tirar a restrição de
        // idade (erro 50307): canal que precisa sair dela é recriado se só tiver
        // mensagem do bot; se tiver conversa de membro, fica e o dono desmarca à mão.
        let nsfw = perfil === "rp";
        if (ch && ch.nsfw && !nsfw) {
          // Canal de regras / avisos da Comunidade não pode ser apagado: vai para a lista manual.
          const apagou = (await soTemCoisaDoBot(ch)) && (await ch.delete("Recriado sem restrição de idade (bot não pode desmarcar)").then(() => true, () => false));
          if (apagou) {
            console.log(`  ~ ${def.nome}: recriado sem restrição de idade`);
            delete estado.mensagens[def.chave];
            ch = null;
          } else {
            desmarcarAMao.push(def.nome);
            nsfw = true;
          }
        }

        const dados = {
          name: def.nome,
          parent: c.id,
          nsfw,
          permissionOverwrites: permissoes(perfil, cat),
          ...(tipo === ChannelType.GuildText ? { topic: def.topico ?? null, rateLimitPerUser: def.lento ?? 0 } : {}),
          ...(tipo === ChannelType.GuildForum ? {
            topic: def.topico ?? null,
            rateLimitPerUser: def.lento ?? 0,
            defaultReactionEmoji: def.reacao ? { id: null, name: def.reacao } : null,
            // Mantém o id das tags que já existem (posts marcados não perdem a tag).
            availableTags: (def.tags ?? []).map((t) => ({
              id: ch?.availableTags?.find((x) => x.name === t.nome)?.id,
              name: t.nome, emoji: { id: null, name: t.emoji }, moderated: Boolean(t.equipe),
            })),
          } : {}),
        };
        if (ch) ch = await ch.edit(dados);
        else {
          ch = await guild.channels.create({ ...dados, type: tipo });
          console.log(`  + ${def.nome}`);
        }
        estado.canais[def.chave] = ch.id;
      }
      salvar();
    }

    // Ordem: nossas categorias primeiro (na ordem da lista), as antigas depois.
    await guild.channels.fetch();
    const nossas = CATEGORIAS.map((cat) => estado.categorias[cat.chave]);
    const antigas = guild.channels.cache.filter((x) => x.type === ChannelType.GuildCategory && !nossas.includes(x.id)).map((x) => x.id);
    await guild.channels.setPositions([...nossas, ...antigas].map((id, i) => ({ channel: id, position: i })));
    // Só a posição: todo canal já foi criado/editado na categoria certa, e o
    // Discord recusa a chamada se mais de um canal trocar de `parent` de uma vez.
    const dentro = CATEGORIAS.flatMap((cat) => cat.canais.map((def, i) => ({ channel: estado.canais[def.chave], position: i })));
    await guild.channels.setPositions(dentro);
    console.log("Canais na ordem.");
    if (desmarcarAMao.length) {
      console.log(`  ! ${desmarcarAMao.length} canal(is) com conversa de membro: desmarque "restrito por idade" à mão:\n    ${desmarcarAMao.join("\n    ")}`);
    }

    const afk = estado.canais.voz_afk;
    if (afk) await guild.edit({ afkChannel: afk, afkTimeout: 900 });

    // Dono do servidor: cargos de dono, membro, ficha e as divisórias (para ver o efeito no perfil).
    try {
      const dono = await guild.members.fetch(guild.ownerId);
      const dar = CARGOS.filter((d) => d.divisoria || ["owner", "membro", "ficha_aprovada"].includes(d.chave))
        .map((d) => estado.cargos[d.chave]).filter(Boolean);
      await dono.roles.add(dar, "Montagem do servidor: cargos do dono");
      console.log(`Dono (${dono.user.tag}): ${dar.length} cargos.`);
    } catch (err) {
      console.warn("  ! não deu para dar os cargos ao dono:", err.message);
    }
  }

  // ---- Mensagens fixas ----
  const ctx = {
    c: (k) => (estado.canais[k] ? `<#${estado.canais[k]}>` : `#${k}`),
    r: (k) => (estado.cargos[k] ? `<@&${estado.cargos[k]}>` : `@${k}`),
  };
  let novas = 0;
  let editadas = 0;
  let fixadas = 0;
  const problemas = await montarMensagens(ctx, async (def, payloads) => {
    if (!payloads.length) return;
    const ch = await guild.channels.fetch(estado.canais[def.chave]).catch(() => null);
    if (!ch) return console.warn(`  ! canal ${def.nome} não encontrado`);

    // Fórum: cada mensagem vira um POST fixado e trancado (membro lê, não responde).
    if (ch.type === ChannelType.GuildForum) {
      const posts = estado.mensagens[def.chave] ?? [];
      const novos = [];
      for (const [i, p] of payloads.entries()) {
        const { nomeDoPost, tagsDoPost = [], ...corpo } = p;
        const tags = tagsDoPost.map((n) => ch.availableTags.find((t) => t.name === n)?.id).filter(Boolean);
        let post = posts[i] ? await guild.channels.fetch(posts[i]).catch(() => null) : null;
        if (post) {
          if (post.archived) await post.setArchived(false);
          await (await post.fetchStarterMessage()).edit(edicao(corpo));
          await post.edit({ name: nomeDoPost, appliedTags: tags });
          editadas++;
        } else {
          post = await ch.threads.create({ name: nomeDoPost, message: corpo, appliedTags: tags });
          novas++;
        }
        if (!post.flags.has("Pinned")) await post.pin();
        await post.setLocked(true);
        novos.push(post.id);
      }
      estado.mensagens[def.chave] = novos;
      salvar();
      return;
    }

    const antigas = estado.mensagens[def.chave] ?? [];
    const msgs = [];
    for (const [i, p] of payloads.entries()) {
      const msg = antigas[i] ? await ch.messages.fetch(antigas[i]).catch(() => null) : null;
      if (msg) {
        msgs.push(await msg.edit(edicao(p)));
        editadas++;
      } else {
        msgs.push(await ch.send(p));
        novas++;
      }
    }
    // Sobrou mensagem antiga do bot (a lista encolheu): apaga.
    for (const id of antigas.slice(payloads.length)) await ch.messages.delete(id).catch(() => {});
    estado.mensagens[def.chave] = msgs.map((m) => m.id);
    salvar();

    // Onde os membros escrevem, a conversa empurra a mensagem do bot para cima:
    // ela vai FIXADA (pedido do dono). Fixa de trás para frente, para a primeira
    // (a porta da cidade) ficar no topo da lista de fixados.
    const perfil = def.perfil ?? def.categoria.perfil;
    if (["aberto", "rp"].includes(perfil) && def.tipo !== "voz") {
      let fixou = false;
      for (const m of [...msgs].reverse()) {
        if (!m.pinned) {
          await m.pin("Mensagem fixa do canal");
          fixou = true;
          fixadas++;
        }
      }
      // Apaga o aviso "fixou uma mensagem" que o próprio bot gerou.
      if (fixou) {
        const recentes = await ch.messages.fetch({ limit: 10 }).catch(() => null);
        for (const r of recentes?.values() ?? []) {
          if (r.type === MessageType.ChannelPinnedMessage && r.author.id === client.user.id) await r.delete().catch(() => {});
        }
      }
    }
  });
  console.log(`Mensagens: ${novas} novas, ${editadas} editadas, ${fixadas} fixadas.`);
  if (problemas.length) console.warn("Problemas:\n" + problemas.join("\n"));
} finally {
  salvar();
  await client.destroy();
  console.log("Bot desligado.");
}
