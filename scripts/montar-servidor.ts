// Monta (ou atualiza) o servidor inteiro a partir de src/data/:
// cargos com divisórias, @everyone seguro, categorias, canais, permissões,
// ordem, canal AFK e as mensagens fixas — TODAS em container (CLAUDE.md, regra 1).
//
//   npm run montar:seco   # não fala com o Discord: monta e mede todas as mensagens
//   npm run montar        # cria/edita tudo no servidor do DISCORD_GUILD_ID
//   npm run montar -- --mensagens   # só reposta/edita as mensagens fixas
//   npm run montar -- --mensagens --so=tokyo_bar-midnight-rose,tokyo_clube-neon-heart   # só as desses canais (chaves)
//
// Idempotente: os ids criados ficam em dados/estado.json; rodar de novo EDITA
// cargos, canais e mensagens em vez de duplicar. Nada que não foi criado por
// este script é apagado.
//
// NUNCA recria o que foi apagado no servidor (pedido do dono, 24/11/2026): cargo,
// categoria ou canal que já tem id no estado e sumiu foi apagado DE PROPÓSITO e
// fica de fora. Só cria o que nunca existiu. E nunca apaga canal para recriar.
// Para só atualizar as mensagens, use `--mensagens` (não toca em canal nem cargo).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  ChannelType,
  Client,
  GatewayIntentBits,
  MessageType,
  OverwriteType,
  PermissionFlagsBits as P,
  type Message,
  type NonThreadGuildBasedChannel,
  type OverwriteResolvable,
  type Role,
} from "discord.js";
import { CARGOS, STAFF } from "../src/data/cargos.ts";
import { CARGOS_DE_ADMIN } from "../src/sistemas/equipe.ts";
import { ARQUIVO_ESTADO, type Estado } from "../src/data/estado.ts";
import { CATEGORIAS, MIGRACOES, TODOS_OS_CANAIS, type Canal, type CanalNaCategoria, type Categoria, type Perfil } from "../src/data/estrutura.ts";
import { mensagensDoCanal, type Ctx, type MensagemFixa } from "../src/mensagens/index.ts";
import { edicao, foraDosLimitesV2, medirV2, type MedidaV2 } from "../src/ui/container.ts";

const seco = process.argv.includes("--seco");
const soMensagens = process.argv.includes("--mensagens");
/** `--so=a,b`: mexe só nas mensagens fixas desses canais (chaves de estrutura.ts). */
const soCanais = new Set((process.argv.find((a) => a.startsWith("--so="))?.slice(5) ?? "").split(",").filter(Boolean));

const estado: Estado = existsSync(ARQUIVO_ESTADO)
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

function validarNomes(): string[] {
  const erros: string[] = [];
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

type AoMontar = (canal: CanalNaCategoria, payloads: MensagemFixa[]) => Promise<void>;

async function montarMensagens(ctx: Ctx, aoMontar?: AoMontar): Promise<string[]> {
  const problemas: string[] = [];
  for (const canal of TODOS_OS_CANAIS) {
    const fns = mensagensDoCanal(canal, ctx);
    const payloads: { p: MensagemFixa; m: MedidaV2 }[] = [];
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
  const ctx: Ctx = { c: (k) => `<#${falso}>·${k}`, r: () => `<@&${falso}>` };
  console.log(`${CARGOS.length} cargos, ${CATEGORIAS.length} categorias, ${TODOS_OS_CANAIS.length} canais.`);
  const erros = [...validarNomes()];
  // Toda chave citada por menção precisa existir na estrutura.
  const chavesCanal = new Set(TODOS_OS_CANAIS.map((c) => c.chave));
  const chavesCargo = new Set(CARGOS.map((c) => c.chave));
  const ctxConferido: Ctx = {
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
await new Promise<void>((ok) => (client.isReady() ? ok() : client.once("clientReady", () => ok())));
if (!client.isReady()) throw new Error("o bot não ficou pronto");
const botUser = client.user;
console.log(`Bot online como ${botUser.tag}`);

try {
  const guild = await client.guilds.fetch(DISCORD_GUILD_ID);
  await guild.roles.fetch();
  await guild.channels.fetch();
  const eu = await guild.members.fetchMe();
  // Apagados no servidor de propósito: não são recriados (ver o topo do arquivo).
  const apagados: string[] = [];

  // ---- Cargos ----
  if (!soMensagens) {
    await guild.roles.everyone.setPermissions(BASE_EVERYONE, "Permissões base seguras");
    console.log("@everyone: permissões base aplicadas (sem marcar @everyone)");
    const semHierarquia: string[] = [];

    for (const def of CARGOS) {
      const dados = {
        name: def.nome,
        colors: { primaryColor: def.cor ?? 0 },
        hoist: Boolean(def.separado),
        permissions: def.perms ?? [],
        mentionable: def.chave.startsWith("ping_") && def.mencionavel !== false,
      };
      const idSalvo = estado.cargos[def.chave];
      let role = guild.roles.cache.get(idSalvo ?? "") ?? guild.roles.cache.find((r) => r.name === def.nome && !r.managed);
      if (!role && idSalvo) {
        apagados.push(`cargo ${def.nome}`);
        continue;
      }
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
    const ordem = CARGOS.map((d) => guild.roles.cache.get(estado.cargos[d.chave] ?? "")).filter((r): r is Role => !!r);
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
  const cargo = (k: string): string | undefined => estado.cargos[k];
  const exigirCargo = (k: string): string => {
    const id = cargo(k);
    if (!id) throw new Error(`cargo sem id no estado: ${k}`);
    return id;
  };
  const staffIds = STAFF.map(cargo).filter((id): id is string => !!id);
  const adminIds = CARGOS_DE_ADMIN.map(cargo).filter((id): id is string => !!id);
  const everyone = guild.roles.everyone.id;
  const bot = { id: botUser.id, type: OverwriteType.Member, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles, P.EmbedLinks, P.Connect] };

  const permissoes = (perfil: Perfil, cat: Categoria, def?: Canal): OverwriteResolvable[] => {
    const staffEscreve = staffIds.map((id) => ({ id, type: OverwriteType.Role, allow: [P.ViewChannel, ...ESCREVER] }));
    switch (perfil) {
      case "leitura":
        return [{ id: everyone, type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory, P.AddReactions], deny: ESCREVER }, ...staffEscreve, bot];
      case "rp": {
        // Ver = estar na cidade (cargo de localização, trocado pelo sistema de viagem).
        // Escrever = ficha aprovada. A equipe vê e escreve em tudo.
        const local = cargo(`loc_${cat.chave}`);
        const escreve = [P.SendMessages, P.SendMessagesInThreads, P.CreatePublicThreads, P.AttachFiles, P.EmbedLinks, P.AddReactions];
        // soCargo (o dormitório): a ficha aprovada não basta; só quem tem o cargo escreve.
        const quemEscreve = def?.soCargo ? exigirCargo(def.soCargo) : exigirCargo("ficha_aprovada");
        return [
          { id: everyone, type: OverwriteType.Role, deny: [P.ViewChannel, ...ESCREVER] },
          ...(local ? [{ id: local, type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory] }] : []),
          ...(def?.soCargo ? [{ id: exigirCargo("ficha_aprovada"), type: OverwriteType.Role, allow: [P.SendMessagesInThreads, P.AddReactions] }] : []),
          { id: quemEscreve, type: OverwriteType.Role, allow: escreve },
          ...staffEscreve,
          // O bot abre os quartos do hotel (tópicos privados) nos canais de RP.
          { ...bot, allow: [...bot.allow, P.CreatePrivateThreads, P.ManageThreads, P.SendMessagesInThreads] },
        ];
      }
      case "celular": {
        // Leitura, mas só para quem tem celular (o bot dá e tira o cargo 📱 Celular sozinho).
        return [
          { id: everyone, type: OverwriteType.Role, deny: [P.ViewChannel, ...ESCREVER] },
          { id: exigirCargo("celular"), type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory, P.AddReactions], deny: ESCREVER },
          // O bot abre os tópicos privados do 🔞・mifans e libera o criador a escrever no dele.
          ...staffEscreve, { ...bot, allow: [...bot.allow, P.CreatePrivateThreads, P.ManageThreads, P.SendMessagesInThreads, P.ManageRoles] },
        ];
      }
      case "viagem": {
        // Só quem está viajando vê (o bot dá e tira o cargo 🚆 Em viagem); fala só dentro do tópico privado da viagem.
        return [
          { id: everyone, type: OverwriteType.Role, deny: [P.ViewChannel, ...ESCREVER] },
          { id: exigirCargo("em_viagem"), type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory, P.SendMessagesInThreads, P.AttachFiles, P.EmbedLinks, P.AddReactions], deny: [P.SendMessages, P.CreatePublicThreads, P.CreatePrivateThreads] },
          ...staffEscreve,
          { ...bot, allow: [...bot.allow, P.CreatePrivateThreads, P.ManageThreads, P.SendMessagesInThreads] },
        ];
      }
      case "moradia": {
        // Quem vê: quem está na cidade da categoria (cat.local; os apartamentos são em Tokyo) ou, sem ela, quem tem ficha.
        // No canal ninguém escreve, só dentro dos tópicos (apartamentos) que o bot abre.
        const local = cat.local ? exigirCargo(`loc_${cat.local}`) : null;
        const ver = [P.ViewChannel, P.ReadMessageHistory];
        return [
          { id: everyone, type: OverwriteType.Role, deny: [P.ViewChannel, ...ESCREVER] },
          ...(local ? [{ id: local, type: OverwriteType.Role, allow: ver }] : []),
          { id: exigirCargo("ficha_aprovada"), type: OverwriteType.Role, allow: [...(local ? [] : ver), P.SendMessagesInThreads, P.AttachFiles, P.EmbedLinks, P.AddReactions], deny: [P.SendMessages, P.CreatePublicThreads, P.CreatePrivateThreads] },
          ...staffEscreve,
          { ...bot, allow: [...bot.allow, P.CreatePrivateThreads, P.ManageThreads, P.SendMessagesInThreads, P.ManageChannels, P.ManageRoles] },
        ];
      }
      case "oculto":
        return [
          { id: everyone, type: OverwriteType.Role, deny: [P.ViewChannel] },
          ...(def?.soAdmin ? adminIds : staffIds).map((id) => ({ id, type: OverwriteType.Role, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.Connect, P.Speak] })),
          bot,
        ];
      case "voz":
        return [{ id: everyone, type: OverwriteType.Role, allow: [P.ViewChannel, P.Connect, P.Speak] }, bot];
      case "ticket":
        // Não posta no canal nem cria tópico; fala só dentro do tópico privado que o bot abre.
        return [
          { id: everyone, type: OverwriteType.Role, allow: [P.ViewChannel, P.ReadMessageHistory, P.SendMessagesInThreads, P.AttachFiles, P.EmbedLinks], deny: [P.SendMessages, P.CreatePublicThreads, P.CreatePrivateThreads] },
          ...(def?.soAdmin
            // Compras: só admin para cima vê os tópicos privados (o resto da equipe perde "Gerenciar tópicos" aqui).
            ? [...adminIds.map((id) => ({ id, type: OverwriteType.Role, allow: [P.ViewChannel, ...ESCREVER, P.ManageThreads] })),
              ...staffIds.filter((id) => !adminIds.includes(id)).map((id) => ({ id, type: OverwriteType.Role, deny: [P.ManageThreads] }))]
            : staffEscreve),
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

  // Divisória: quem vê é o mesmo da categoria; ninguém escreve, reage, abre tópico nem entra (o bot continua podendo).
  const TRAVA = [P.SendMessages, P.SendMessagesInThreads, P.CreatePublicThreads, P.CreatePrivateThreads, P.AddReactions, P.Connect, P.Speak];
  const trancar = (lista: OverwriteResolvable[]): OverwriteResolvable[] => lista.map((o) => {
    const x = o as { id: string; type: OverwriteType; allow?: bigint[]; deny?: bigint[] };
    if (x.id === botUser.id) return o;
    return { ...x, allow: (x.allow ?? []).filter((p) => !TRAVA.includes(p)), deny: [...(x.deny ?? []), ...TRAVA] };
  });
  const desmarcarAMao: string[] = [];
  const marcarAMao: string[] = [];
  const semRestricao: string[] = [];

  if (!soMensagens) {
    for (const cat of CATEGORIAS) {
      const achada = guild.channels.cache.get(estado.categorias[cat.chave] ?? "")
        ?? guild.channels.cache.find((x) => x.type === ChannelType.GuildCategory && x.name === cat.nome);
      if (!achada && estado.categorias[cat.chave]) {
        apagados.push(`categoria ${cat.nome} (e os canais dela)`);
        continue;
      }
      const dadosCat = { name: cat.nome, permissionOverwrites: permissoes(cat.perfil, cat) };
      let c;
      if (achada?.type === ChannelType.GuildCategory) c = await achada.edit(dadosCat);
      else {
        c = await guild.channels.create({ ...dadosCat, type: ChannelType.GuildCategory });
        console.log(`+ categoria ${cat.nome}`);
      }
      estado.categorias[cat.chave] = c.id;

      for (const def of cat.canais) {
        const tipo = def.tipo === "voz" ? ChannelType.GuildVoice : def.tipo === "forum" ? ChannelType.GuildForum : ChannelType.GuildText;
        const perfil = def.perfil ?? cat.perfil;
        const achado = guild.channels.cache.get(estado.canais[def.chave] ?? "")
          ?? guild.channels.cache.find((x) => x.type === tipo && x.parentId === c.id && x.name.toLowerCase() === def.nome.toLowerCase());
        // Tópico nunca é canal da estrutura: um id de tópico aqui seria estado corrompido.
        let ch: NonThreadGuildBasedChannel | null = achado && !achado.isThread() ? achado : null;
        if (!ch && estado.canais[def.chave]) {
          apagados.push(`${def.nome} (em ${cat.nome})`);
          continue;
        }

        // Mudou de tipo (texto → fórum): o Discord não converte. O antigo NUNCA é
        // apagado: vira "-antigo" e o dono apaga à mão se quiser.
        if (ch && ch.type !== tipo) {
          await ch.edit({ name: `${def.nome}-antigo` });
          console.log(`  ~ ${def.nome}: tipo mudou, o antigo virou ${def.nome}-antigo (apague à mão se quiser)`);
          delete estado.mensagens[def.chave];
          ch = null;
        }

        // Nenhum canal é +18 (pedido do dono, 25/11/2026). O Discord NÃO deixa bot mudar a restrição de idade
        // de canal que já existe, nem para tirar nem para pôr (erro 50307): o canal fica como
        // está. Se a staff mudou à mão, é de propósito; só avisamos no fim.
        // +18 só na CRIAÇÃO: em canal que já existe o Discord recusa marcar e desmarcar (50307).
        let nsfw = !!def.adulto;
        if (ch && "nsfw" in ch && ch.nsfw !== nsfw && def.adulto) {
          marcarAMao.push(def.nome);
          nsfw = ch.nsfw;
        } else if (ch && "nsfw" in ch && ch.nsfw !== nsfw) {
          if (ch.nsfw) desmarcarAMao.push(def.nome);
          else semRestricao.push(def.nome);
          nsfw = ch.nsfw;
        }

        const dados = {
          name: def.nome,
          // categoriaLivre: canal que já existe fica na categoria onde a staff o pôs.
          parent: ch && def.categoriaLivre ? ch.parentId : c.id,
          nsfw,
          permissionOverwrites: def.divisoria ? trancar(permissoes(perfil, cat, def)) : permissoes(perfil, cat, def),
          ...(tipo === ChannelType.GuildText ? { topic: def.topico ?? null, rateLimitPerUser: def.lento ?? 0 } : {}),
          ...(tipo === ChannelType.GuildForum ? {
            topic: def.topico ?? null,
            rateLimitPerUser: def.lento ?? 0,
            defaultReactionEmoji: def.reacao ? { id: null, name: def.reacao } : null,
            // Mantém o id das tags que já existem (posts marcados não perdem a tag).
            availableTags: (def.tags ?? []).map((t) => ({
              id: ch && "availableTags" in ch ? ch.availableTags.find((x) => x.name === t.nome)?.id : undefined,
              name: t.nome, emoji: { id: null, name: t.emoji }, moderated: Boolean(t.equipe),
            })),
          } : {}),
        };
        // O tipo do canal só é conhecido em tempo de execução: as sobrecargas do
        // discord.js (uma por tipo) não acompanham, daí as conversões.
        let salvo: { id: string };
        if (ch) salvo = await (ch as Extract<NonThreadGuildBasedChannel, { type: ChannelType.GuildText }>).edit(dados as never);
        else {
          salvo = await guild.channels.create({ ...dados, type: tipo } as never);
          console.log(`  + ${def.nome}`);
        }
        estado.canais[def.chave] = salvo.id;
      }
      salvar();
    }

    // Ordem: nossas categorias primeiro (na ordem da lista), as antigas depois.
    await guild.channels.fetch();
    const nossas = CATEGORIAS.map((cat) => estado.categorias[cat.chave]).filter((id): id is string => !!id);
    const antigas = guild.channels.cache.filter((x) => x.type === ChannelType.GuildCategory && !nossas.includes(x.id)).map((x) => x.id);
    await guild.channels.setPositions([...nossas, ...antigas].map((id, i) => ({ channel: id, position: i })));
    // Só a posição: todo canal já foi criado/editado na categoria certa, e o
    // Discord recusa a chamada se mais de um canal trocar de `parent` de uma vez.
    const dentro = CATEGORIAS.flatMap((cat) => cat.canais.flatMap((def, i) => {
      const id = estado.canais[def.chave];
      return id && !def.categoriaLivre ? [{ channel: id, position: i }] : [];
    }));
    await guild.channels.setPositions(dentro);
    console.log("Canais na ordem.");
    if (marcarAMao.length) console.log(`  ! ${marcarAMao.length} canal(is) +18 que já existiam sem a marca: marque "restrito por idade" à mão:\n    ${marcarAMao.join("\n    ")}`);
    if (desmarcarAMao.length) {
      console.log(`  ! ${desmarcarAMao.length} canal(is): desmarque "restrito por idade" à mão (o bot não consegue):\n    ${desmarcarAMao.join("\n    ")}`);
    }
    if (semRestricao.length) {
      console.log(`  · ${semRestricao.length} canal(is) de RP sem "restrito por idade" no servidor (a staff mudou; deixei como está):\n    ${semRestricao.join("\n    ")}`);
    }
    if (apagados.length) {
      console.log(`  · ${apagados.length} apagado(s) no servidor, NÃO recriado(s) (tire de src/data/ se não volta mais):\n    ${apagados.join("\n    ")}`);
    }

    const afk = estado.canais.voz_afk;
    if (afk) await guild.edit({ afkChannel: afk, afkTimeout: 900 });

    // Dono do servidor: cargos de dono, membro, ficha e as divisórias (para ver o efeito no perfil).
    try {
      const dono = await guild.members.fetch(guild.ownerId);
      const dar = CARGOS.filter((d) => d.divisoria || ["owner", "membro", "ficha_aprovada"].includes(d.chave))
        .map((d) => estado.cargos[d.chave]).filter((id): id is string => !!id);
      await dono.roles.add(dar, "Montagem do servidor: cargos do dono");
      console.log(`Dono (${dono.user.tag}): ${dar.length} cargos.`);
    } catch (err) {
      console.warn("  ! não deu para dar os cargos ao dono:", (err as Error).message);
    }
  }

  // ---- Mensagens fixas ----
  const ctx: Ctx = {
    c: (k) => (estado.canais[k] ? `<#${estado.canais[k]}>` : `#${k}`),
    r: (k) => (estado.cargos[k] ? `<@&${estado.cargos[k]}>` : `@${k}`),
  };
  let novas = 0;
  let editadas = 0;
  let fixadas = 0;
  const problemas = await montarMensagens(ctx, async (def, payloads) => {
    if (!payloads.length) return;
    if (soCanais.size && !soCanais.has(def.chave)) return;
    const idDoCanal = estado.canais[def.chave];
    const ch = idDoCanal ? await guild.channels.fetch(idDoCanal).catch(() => null) : null;
    if (!ch) return console.warn(`  ! canal ${def.nome} não encontrado`);

    // Fórum: cada mensagem vira um POST fixado e trancado (membro lê, não responde).
    if (ch.type === ChannelType.GuildForum) {
      const posts = estado.mensagens[def.chave] ?? [];
      const novos: string[] = [];
      for (const [i, p] of payloads.entries()) {
        const { nomeDoPost = def.nome, tagsDoPost = [], ...corpo } = p;
        const tags = tagsDoPost.map((n) => ch.availableTags.find((t) => t.name === n)?.id).filter((id): id is string => !!id);
        const idDoPost = posts[i];
        const achado = idDoPost ? await guild.channels.fetch(idDoPost).catch(() => null) : null;
        let post = achado?.isThread() ? achado : null;
        if (post) {
          if (post.archived) await post.setArchived(false);
          const inicial = await post.fetchStarterMessage();
          if (!inicial) throw new Error(`post ${nomeDoPost} sem a mensagem inicial`);
          await inicial.edit(edicao(corpo));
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

    if (!ch.isTextBased()) return console.warn(`  ! canal ${def.nome} não aceita mensagens`);
    const antigas = estado.mensagens[def.chave] ?? [];
    const msgs: Message[] = [];
    for (const [i, p] of payloads.entries()) {
      const idDaMsg = antigas[i];
      const msg = idDaMsg ? await ch.messages.fetch(idDaMsg).catch(() => null) : null;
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
    if ((["aberto", "rp"].includes(perfil) || def.fixar) && def.tipo !== "voz") {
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
          if (r.type === MessageType.ChannelPinnedMessage && r.author.id === botUser.id) await r.delete().catch(() => {});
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
