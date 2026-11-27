// A página da ACTIVITY da 🍳 cozinha (pedido do dono, 26/11/2026). Roda dentro do Discord (iframe da Activity):
//   1. login: o SDK do Discord pede a autorização da pessoa e o bot troca o código por uma sessão (api/token);
//   2. TELA INICIAL (27/11/2026): a receita, as 3 etapas e como jogar; quem cozinha começa sozinho ou chama alguém que
//      entrou na mesma Activity (👫 em dupla). O relógio só corre depois do Começar (api/comecar);
//   3. desenha a cozinha ao vivo (cena.ts) e manda cada clique ao bot (api/jogar), que julga com o MESMO motor dos
//      botões do Discord. A página nunca decide se acertou: só mostra o que o bot respondeu.
// Na tela inicial, na sala e na dupla (quando não é a sua vez), a página pergunta o estado a cada segundo (api/estado),
// e assim vê o outro jogar. Fora do Discord só abre no modo demonstração (`npm run atividade:demo`).

import { DiscordSDK, RPCCloseCodes } from "@discord/embedded-app-sdk";
import type { Configuracao, EtapaDaCozinha, NaSala, Pessoa, RespostaDoToken, Vista, VistaDaSala, VistaDoFim, VistaDoJogo } from "../../src/atividade/tipos.ts";
import { comVersao, definirVersaoDaArte, preCarregar, urlDoEmoji } from "./arte.ts";
import * as cena from "./cena.ts";
import { alternarMusica, musicaLigada, tocarSePuder } from "./musica.ts";
import { alternarSom, pararChiado, som } from "./som.ts";

/** Cada etapa, e como se faz com GESTOS (o padrão, estilo Cooking Mama) e com BOTÕES (a reserva). */
const ETAPAS: Record<EtapaDaCozinha, { emoji: string; nome: string; gesto: string; botao: string }> = {
  cesta: { emoji: "🧺", nome: "Cesta", gesto: "Arraste até a cesta os ingredientes que a ficha pede.", botao: "Toque nos pratinhos com o que a ficha pede." },
  cortar: { emoji: "🔪", nome: "Cortar", gesto: "Risque a faca de cima a baixo em cada linha; no fim, arraste os pedaços para o lado.", botao: "Corte cada um no número de pedaços da ficha e passe ao próximo." },
  panela: { emoji: "🥄", nome: "Panela", gesto: "Arraste para a panela na ordem, gire o dedo para mexer e leve a tampa até ela.", botao: "Ponha na ordem, gire a colher até encher a barra e tampe." },
  temperar: { emoji: "🧂", nome: "Temperar", gesto: "Pegue o pote e sacuda sobre a tigela; depois leve a colher até ela para provar.", botao: "As pitadas certas de cada pote, depois Provar." },
  fogo: { emoji: "🔥", nome: "Fogo", gesto: "No verde, segure a panela e puxe para cima, para fora do fogo.", botao: "Tire do fogo quando o relógio chegar no verde." },
  frigideira: { emoji: "🍳", nome: "Frigideira", gesto: "No verde, dê um puxão para cima para virar; no verde de novo, leve ao prato.", botao: "Vire no verde e tire no verde de novo." },
};

// ---------------- Gestos ou botões (pedido do dono, 27/11/2026: "algo tipo Cooking Mama") ----------------
// Com gestos, o dedo leva, risca, sacode e puxa as coisas na cena; cada gesto vira o mesmo valor do botão e quem julga
// é o bot. Os botões continuam como reserva ("Usar botões" embaixo). A escolha fica guardada neste navegador.
const CHAVE_DO_MODO = "midara-cozinha-modo";
function lerModo(): boolean {
  try {
    return localStorage.getItem(CHAVE_DO_MODO) !== "botoes";
  } catch {
    return true;
  }
}
let comGestos = lerModo();
cena.usarGestos(comGestos);
const comoFazer = (e: EtapaDaCozinha) => (comGestos ? ETAPAS[e].gesto : ETAPAS[e].botao);

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** Um emoji inteiro (com o seletor de variação e as junções ‍, como 👩‍🍳). */
const EMOJI = /(\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*)/u;
/** Escreve o texto trocando cada emoji pela figurinha do bot (a arte própria do Midara; sem ela, o Twemoji), em vez do
 *  emoji da fonte do aparelho. Emoji sem arte própria fica anotado em docs/pedidos-emoji/lote-38-atividade.md. */
function pintar(alvo: HTMLElement, texto: string): void {
  alvo.replaceChildren(...texto.split(EMOJI).filter(Boolean).map((parte) => {
    if (!EMOJI.test(parte)) return document.createTextNode(parte);
    const img = document.createElement("img");
    img.className = "emo";
    img.alt = parte;
    img.src = urlDoIcone(parte);
    img.onerror = () => { img.onerror = null; img.src = `${urlDoEmoji(parte)}&tw=1`; };
    return img;
  }));
}
/** Na cozinha, o utensílio de verdade no lugar do emoji (🧺 seria a lavanderia na arte própria). */
const NA_COZINHA: Record<string, string> = {
  "🧺": "arte/cozinha/cesta.webp", "🔪": "arte/cozinha/faca.webp", "🥄": "arte/cozinha/colher.webp",
  "🫕": "arte/cozinha/tampa.webp", "🍳": "arte/cozinha/frigideira.webp", "🧂": "arte/ing/sal.webp",
};
/** Ícones pedidos (docs/pedidos-emoji/lote-38-atividade.md): o Unicode já tem arte com outro sentido (🎵 é a vida noturna,
 *  📋 o conselho, 🧪 o estudo) ou não tem nenhuma. Enquanto a arte não chega, o servidor dá 404 e cai no Twemoji. */
const PEDIDOS: Record<string, string> = {
  "🎵": "musica", "🔊": "som", "🔇": "mudo", "😋": "provar", "📋": "ficha_da_receita", "🧪": "teste_da_equipe",
};
const urlDoIcone = (e: string) => {
  const url = NA_COZINHA[e] ?? (PEDIDOS[e] ? `arte/rp/${PEDIDOS[e]}.webp` : null);
  return url ? comVersao(url) : urlDoEmoji(e);
};
function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe = "", texto = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto) pintar(e, texto);
  return e;
}
function figurinha(emoji: string, id?: string): HTMLImageElement {
  const img = el("img", "figurinha");
  img.alt = emoji;
  img.src = id ? comVersao(`arte/ing/${id}.webp`) : urlDoEmoji(emoji);
  if (id) img.onerror = () => { img.onerror = null; img.src = urlDoEmoji(emoji); };
  return img;
}
/** A foto do Discord (ou a inicial, numa bolinha). */
function rosto(p: Pessoa, classe = "rosto"): HTMLElement {
  if (p.avatar) {
    const img = el("img", classe);
    img.src = p.avatar;
    img.alt = p.nome;
    return img;
  }
  return el("span", `${classe} inicial`, p.nome.slice(0, 1).toUpperCase());
}
const primeiro = (p: Pessoa) => p.nome.split(" ")[0]!;

// ---------------- Estado ----------------

let sdk: DiscordSDK | null = null;
let sessao = "";
/** A instância da Activity: quem entrou nela está na mesma "sala" (e pode cozinhar junto). */
let sala = "";
let vista: Vista | null = null;
/** Relógio do bot: agoraBot() = Date.now() + diferenca; meioRtt = quanto um clique leva para chegar lá. */
const relogio = { diferenca: 0, meioRtt: 80, melhor: Infinity };
const agoraBot = () => Date.now() + relogio.diferenca;
/** O que conta para o fogo e a frigideira: a hora em que um clique feito agora chega no bot. */
const agoraDoClique = () => agoraBot() + relogio.meioRtt;
const tempo = () => performance.now() / 1000;
const jogo = (): VistaDoJogo | null => (vista?.tipo === "jogo" ? vista : null);
/** A partida já começou (passou da tela inicial). */
const emJogo = (): VistaDoJogo | null => { const v = jogo(); return v && !v.esperando ? v : null; };
/** Rodada + tentativa: clique feito numa tentativa não vale na seguinte. */
const chaveDa = (v: VistaDoJogo) => `${v.rodada}:${v.inicio}`;
const minhaVez = (v: VistaDoJogo) => !v.dupla || v.dupla.vez === v.dupla.eu;
const daVez = (v: VistaDoJogo): Pessoa | null => (!v.dupla ? null : v.dupla.vez === v.dupla.quemChamou.id ? v.dupla.quemChamou : v.dupla.parceiro);

// ---------------- API ----------------

/** O login que deu certo (para refazer sozinho se a sessão sumir). */
let configuracao: Configuracao | null = null;
let relogando: Promise<void> | null = null;

async function api<T>(caminho: string, corpo?: unknown, refeito = false): Promise<T> {
  const t0 = performance.now();
  const r = await fetch(caminho, {
    method: corpo === undefined ? "GET" : "POST",
    headers: { ...(sessao ? { Authorization: `Bearer ${sessao}` } : {}), ...(corpo === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  });
  const t1 = performance.now();
  const dados = (await r.json().catch(() => ({}))) as T & { erro?: string; agora?: number };
  // A sessão sumiu (expirou, ou o bot reiniciou antes de guardar): faz o login de novo, sem a pessoa perceber, e repete.
  if (r.status === 401 && sessao && configuracao && !refeito && caminho !== "api/token") {
    relogando ??= entrar(configuracao).finally(() => (relogando = null));
    await relogando;
    return api<T>(caminho, corpo, true);
  }
  if (!r.ok) throw new Error(dados.erro ?? `O bot respondeu ${r.status}.`);
  // Acerta o relógio pela resposta mais rápida (a que menos sofreu com a rede).
  if (typeof dados.agora === "number") {
    const rtt = t1 - t0;
    if (rtt <= relogio.melhor * 1.5) {
      relogio.melhor = Math.min(relogio.melhor, rtt);
      relogio.diferenca = dados.agora + rtt / 2 - Date.now();
      relogio.meioRtt = Math.min(400, rtt / 2);
    }
  }
  return dados;
}
const perguntar = () => api<Vista>(`api/estado${sala ? `?sala=${encodeURIComponent(sala)}` : ""}`);

let fila: Promise<void> = Promise.resolve();
let ocupada = 0;
let tempoMandado = "";

/** Um clique: a animação começa na hora e o bot julga (um de cada vez, na ordem). */
function enviar(valor: string, animar = true): void {
  const v = emJogo();
  if (!v) return;
  if (valor !== "tempo" && !minhaVez(v)) return void avisar("info", `É a vez de ${primeiro(daVez(v)!)}. Torça daí! ♡`);
  const chave = chaveDa(v);
  // Os gestos já animaram na cena (animar = false); o som sai sempre.
  if (animar) cena.animarValor(valor, v, tempo());
  somDoValor(valor);
  ocupada++;
  fila = fila.then(async () => {
    const atual = emJogo();
    if (!atual || chaveDa(atual) !== chave) return; // a rodada mudou: esse clique era da anterior
    const nova = await api<Vista>("api/jogar", { valor });
    // Tirou da frigideira ou do fogo e a etapa acabou: segura a tela um instante para ver o prato saindo (senão ela
    // pula para a próxima etapa antes da animação e parece que o clique não pegou; o dono, 27/11/2026).
    if ((valor === "sair" || valor === "tirar") && (nova.tipo !== "jogo" || nova.rodada !== atual.rodada)) {
      await new Promise((ok) => setTimeout(ok, 650));
    }
    receber(nova);
  }).catch((e: Error) => avisar("erro", e.message)).finally(() => void ocupada--);
}

function somDoValor(valor: string): void {
  if (valor === "tempo") return;
  if (valor === "provar" || valor === "pronto") som.plop();
  else if (valor.startsWith("p")) som.pegar();
  else if (valor === "cortar") som.corte();
  else if (valor.startsWith("o")) som.plop();
  else if (valor === "mexer") som.mexer();
  else if (valor.startsWith("t") && valor !== "tampar" && valor !== "tirar") som.pitada();
  else if (valor === "tampar") som.tampa();
  else if (valor === "virar") som.virar();
  else if (valor === "tirar" || valor === "sair") som.plop();
}

/** Uma tela nova do bot. `doOutro`: veio da pergunta de cada segundo (o outro da dupla jogou, ou alguém chamou). */
function receber(nova: Vista, doOutro = false): void {
  const antes = emJogo();
  vista = nova;
  if (nova.tipo === "jogo") {
    if (nova.esperando) {
      telaInicial(nova);
      montarHud(nova);
      if (nova.recado) avisar(nova.recado.tipo, nova.recado.frase);
      return;
    }
    if (!antes) {
      // Começou agora (o Começar, ou alguém chamou para ajudar).
      fecharPorCima();
      cena.novaRodada();
      void preCarregar(Object.values(nova.ingredientes)).catch(() => null);
      mostrarEtapa(nova);
    } else {
      const mudou = chaveDa(antes) !== chaveDa(nova);
      if (mudou) cena.novaRodada();
      const passou = antes.rodada !== nova.rodada;
      if (doOutro && passou) {
        // O outro terminou a etapa dele: comemora (ou lamenta) junto.
        if (nova.resultados[antes.rodada]) { som.certo(); cena.comemorar(); } else { som.erro(); cena.tremer(tempo()); }
      } else if (nova.acertou) {
        som.certo();
        cena.comemorar();
      } else if (nova.recado?.tipo === "erro") {
        som.erro();
        cena.tremer(tempo());
      } else if (nova.recado?.tipo === "aviso") {
        som.chance();
        cena.tremer(tempo());
      }
      if (mudou && passou) mostrarEtapa(nova);
    }
    if (nova.recado) avisar(nova.recado.tipo, nova.recado.frase);
    montarHud(nova);
    return;
  }
  pararChiado();
  if (nova.tipo === "fim") mostrarFim(nova);
  else if (nova.tipo === "sala") telaDaSala(nova);
  else mostrarAviso(nova.frase);
}

/** Pergunta o estado a cada segundo quando alguém de fora pode mudar a tela: tela inicial, sala, dupla fora da vez. */
function precisaPerguntar(): boolean {
  const v = vista;
  if (!v || !sessao) return false;
  if (v.tipo === "jogo") return v.esperando || !minhaVez(v);
  if (v.tipo === "sala") return true;
  return v.tipo === "nada" && Boolean(sala);
}
function perguntarJa(): void {
  if (!precisaPerguntar() || ocupada) return;
  ocupada++;
  perguntar().then((v) => receber(v, true)).catch(() => null).finally(() => void ocupada--);
}
setInterval(perguntarJa, 1000);
// Voltou para a Activity (com o Discord sem foco o navegador segura os relógios): atualiza na hora.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") perguntarJa();
});

// ---------------- HUD (o que é HTML em volta da cena) ----------------

let assinatura = "";

function instrucao(v: VistaDoJogo): string {
  const d = v.dados;
  const vez = daVez(v);
  if (vez && !minhaVez(v)) return `👀 ${primeiro(vez)} está fazendo esta etapa. Acompanhe a ficha e torça! A sua vem já.`;
  if (comGestos) {
    const corte = d.cortes[d.atual];
    switch (cena.etapaDe(v)) {
      case "cesta": return "Arraste até a cesta os ingredientes que a ficha pede. Um que a receita não leva estraga a etapa.";
      case "cortar": return corte && d.feitos >= corte.pedacos - 1
        ? "Cortou tudo! Agora arraste os pedaços para o lado (um risco deitado na tábua)."
        : "Risque a faca de cima a baixo, uma linha pontilhada por vez. Um corte a mais estraga.";
      case "panela": return d.naPanela < d.ordem.length
        ? "Arraste os ingredientes do balcão para a panela, na ordem da ficha."
        : d.mexidas < d.precisa ? "Gire o dedo dentro da panela até a barra encher, nem uma volta a mais." : "Agora arraste a tampa até a panela.";
      case "temperar": return "Pegue um pote e sacuda sobre a tigela: cada chacoalhada é uma pitada, nem uma a mais. Depois leve a colher até a tigela para provar.";
      case "fogo": return "Quando o relógio chegar no verde, segure a panela e puxe para cima, para fora do fogo.";
      case "frigideira": return d.virouEm === null
        ? "Quando chegar no verde, dê um puxão para cima na frigideira para virar."
        : `No verde de novo, arraste ${(v.ingredientes[v.frigideira]?.nome ?? "o que frita").toLowerCase()} até o prato.`;
    }
  }
  switch (cena.etapaDe(v)) {
    case "cesta": return "Toque nos pratinhos com o que a ficha pede. Um que a receita não leva estraga a etapa.";
    case "cortar": return "Toque na tábua para cortar. Cada um no número de pedaços da ficha, depois ✅ Pronto. Um corte a mais estraga.";
    case "panela": return d.naPanela >= d.ordem.length
      ? "Gire o dedo dentro da panela (ou 🥄 Mexer) até a barra encher, nem uma volta a mais, e tampe."
      : "Ponha na panela na ordem da ficha.";
    case "temperar": return "Toque nos potes: as pitadas que a ficha pede, nem uma a mais. Depois 😋 Provar.";
    case "fogo": return "Tire do fogo quando o relógio chegar no verde (a panela brilha).";
    case "frigideira": return d.virouEm === null ? "Vire quando o relógio chegar no verde." : "Agora tire quando chegar no verde de novo.";
  }
}

function linhaDaFicha(emoji: string, id: string | undefined, texto: string, estado: "" | "feito" | "agora" = ""): HTMLElement {
  const li = el("li", estado);
  li.append(figurinha(emoji, id), el("span", "", texto));
  if (estado === "feito") li.append(el("b", "certo", "✓"));
  return li;
}

function montarFicha(v: VistaDoJogo): void {
  const d = v.dados;
  const ing = (id: string) => v.ingredientes[id] ?? { id, nome: id, emoji: "❓" };
  const faixa = $("faixa");
  faixa.replaceChildren(...d.etapas.map((e, k) => {
    const passo = el("span", k === v.rodada ? "passo agora" : k < v.rodada ? (v.resultados[k] ? "passo certo" : "passo errado") : "passo");
    pintar(passo, ETAPAS[e].emoji);
    if (k < v.rodada) passo.append(el("i", "", v.resultados[k] ? "✓" : "✗"));
    return passo;
  }));
  pintar($("instrucao"), instrucao(v));
  const lista = $("pede");
  const itens: HTMLElement[] = [];
  switch (cena.etapaDe(v)) {
    case "cesta": {
      const pegos = new Set(d.pegos.map((k) => d.mesa[k]));
      for (const id of v.receita) itens.push(linhaDaFicha(ing(id).emoji, id, ing(id).nome, pegos.has(id) ? "feito" : ""));
      break;
    }
    case "cortar":
      d.cortes.forEach((x, k) => itens.push(linhaDaFicha(ing(x.id).emoji, x.id, `${ing(x.id).nome} em ${x.pedacos} pedaços`, k < d.atual ? "feito" : k === d.atual ? "agora" : "")));
      break;
    case "panela":
      d.ordem.forEach((id, k) => itens.push(linhaDaFicha(ing(id).emoji, id, `${k + 1}º ${ing(id).nome}`, k < d.naPanela ? "feito" : k === d.naPanela ? "agora" : "")));
      itens.push(linhaDaFicha("🥄", undefined, `Mexer ${d.precisa} vezes (${d.mexidas}/${d.precisa})`, d.naPanela >= d.ordem.length ? "agora" : ""));
      break;
    case "temperar":
      d.pede.forEach((n, k) => {
        if (!n) return;
        const t = ing(v.temperos[k] ?? "");
        itens.push(linhaDaFicha(t.emoji, t.id, `${t.nome}: ${n} pitada${n > 1 ? "s" : ""} (${d.postos[k] ?? 0}/${n})`, (d.postos[k] ?? 0) >= n ? "feito" : ""));
      });
      break;
    case "fogo":
      for (const id of v.receita) itens.push(linhaDaFicha(ing(id).emoji, id, ing(id).nome));
      itens.push(linhaDaFicha("🔥", undefined, `No fogo por ${d.espera} s`, "agora"));
      break;
    case "frigideira": {
      const x = ing(v.frigideira);
      itens.push(linhaDaFicha(x.emoji, x.id, x.nome));
      itens.push(linhaDaFicha("🔄", undefined, `Virar com ${d.virar} s`, d.virouEm === null ? "agora" : "feito"));
      itens.push(linhaDaFicha("🍽️", undefined, `Tirar ${d.tirar} s depois`, d.virouEm === null ? "" : "agora"));
      break;
    }
  }
  lista.replaceChildren(...itens);
}

function botao(rotulo: string, valor: string, classe = "", desativado = false, imagem?: HTMLImageElement): HTMLButtonElement {
  const b = el("button", `bt ${classe}`);
  if (imagem) b.append(imagem);
  b.append(el("span", "", rotulo));
  b.disabled = desativado;
  b.onclick = () => enviar(valor);
  return b;
}

function montarBotoes(v: VistaDoJogo): void {
  const d = v.dados;
  const ing = (id: string) => v.ingredientes[id] ?? { id, nome: id, emoji: "❓" };
  const bts: HTMLElement[] = [];
  const vez = daVez(v);
  if (v.esperando) return void $("botoes").replaceChildren();
  if (vez && !minhaVez(v)) return void $("botoes").replaceChildren(el("span", "dica", `👀 Vez de ${primeiro(vez)} ・ torça daí! ♡`));
  const trocar = el("button", "bt troca", comGestos ? "Usar botões" : "Usar gestos");
  trocar.onclick = () => trocarModo();
  if (comGestos) {
    const corte = d.cortes[d.atual];
    const dica: Record<EtapaDaCozinha, string> = {
      cesta: "🧺 Arraste até a cesta",
      cortar: corte && d.feitos >= corte.pedacos - 1 ? "🔪 Arraste os pedaços para o lado ➜" : "🔪 Risque de cima a baixo",
      panela: d.naPanela < d.ordem.length ? "🥄 Arraste para a panela, na ordem" : d.mexidas < d.precisa ? "🥄 Gire o dedo na panela" : "🫕 Leve a tampa até a panela",
      temperar: "🧂 Pegue um pote e sacuda sobre a tigela",
      fogo: "🔥 No verde, puxe a panela para cima",
      frigideira: d.virouEm === null ? "🍳 No verde, puxe a frigideira para cima" : "🍽️ No verde, leve até o prato",
    };
    return void $("botoes").replaceChildren(el("span", "dica", dica[cena.etapaDe(v)]), trocar);
  }
  switch (cena.etapaDe(v)) {
    case "cesta": bts.push(el("span", "dica", "Toque no pratinho (ou aperte 1 a 8)")); break;
    // "Pronto" sozinho parecia "o prato está pronto" (o dono, 27/11/2026): o botão diz o que acontece agora.
    case "cortar": {
      const ultimo = d.atual >= d.cortes.length - 1;
      const proximo = d.cortes[d.atual + 1];
      bts.push(botao("🔪 Cortar", "cortar", "azul"),
        botao(ultimo ? "✅ Terminei de cortar" : `▶️ Próximo: ${ing(proximo?.id ?? "").nome}`, "pronto", "verde"));
      break;
    }
    case "panela": {
      // Uma parte por vez: primeiro pôr na ordem; só com tudo dentro aparecem o Mexer e o Tampar (o Tampar desde o
      // começo também parecia "terminar o prato").
      if (d.naPanela < d.ordem.length) {
        for (const k of d.botoes) bts.push(botao(ing(d.ordem[k]!).nome, `o${k}`, "", k < d.naPanela, figurinha(ing(d.ordem[k]!).emoji, d.ordem[k])));
      } else {
        bts.push(botao(`🥄 Mexer (${d.mexidas}/${d.precisa})`, "mexer", "azul"), botao("🫕 Tampar a panela", "tampar", "verde"));
      }
      break;
    }
    case "temperar": bts.push(botao("😋 Provar", "provar", "verde")); break;
    case "fogo": bts.push(botao("🧤 Tirar do fogo", "tirar", "vermelho")); break;
    case "frigideira": bts.push(d.virouEm === null ? botao("🔄 Virar", "virar", "azul") : botao("🍽️ Tirar da frigideira", "sair", "vermelho")); break;
  }
  $("botoes").replaceChildren(...bts, trocar);
}

/** Gestos ↔ botões (o botão embaixo e o da tela inicial). */
function trocarModo(): void {
  comGestos = !comGestos;
  try {
    localStorage.setItem(CHAVE_DO_MODO, comGestos ? "gestos" : "botoes");
  } catch {
    /* sem armazenamento: vale só nesta abertura */
  }
  cena.usarGestos(comGestos);
  assinatura = "";
  const v = jogo();
  if (!v) return;
  if (v.esperando) telaInicial(v);
  montarHud(v);
}

function montarHud(v: VistaDoJogo): void {
  $("prato-img").setAttribute("src", urlDoEmoji(v.prato.emoji));
  $("prato-nome").textContent = v.prato.nome;
  const quem = v.dupla ? `👫 ${primeiro(v.dupla.quemChamou)} e ${primeiro(v.dupla.parceiro)}` : v.personagem;
  pintar($("prato-sub"), `${v.modo === "teste" ? "🧪 Teste da equipe" : "👩‍🍳 Com capricho"} ・ ${quem}`);
  $("rodada").textContent = `Etapa ${v.rodada + 1}/${v.rodadas}`;
  pintar($("acertos"), `✅ ${v.acertos}`);
  pintar($("chances"), v.perdoes ? `🛡️ ${v.perdoes}` : "");
  $("chances").hidden = !v.perdoes;
  const vez = daVez(v);
  const selo = $("vez");
  selo.hidden = !vez || v.esperando;
  if (vez) {
    selo.replaceChildren(rosto(vez, "rosto mini"), el("span", "", minhaVez(v) ? "Sua vez!" : `Vez de ${primeiro(vez)}`));
    selo.classList.toggle("minha", minhaVez(v));
  }
  $("palco").classList.toggle("assistindo", Boolean(vez) && !minhaVez(v) && !v.esperando);
  montarFicha(v);
  const d = v.dados;
  const nova = `${chaveDa(v)}:${v.esperando}:${v.dupla?.vez}:${cena.etapaDe(v)}:${d.naPanela}:${d.mexidas}:${d.atual}:${d.virouEm}`;
  if (nova !== assinatura) {
    assinatura = nova;
    montarBotoes(v);
  }
}

/** A barra do tempo da rodada (a cada quadro). */
function atualizarTempo(v: VistaDoJogo): void {
  const total = v.prazo - v.inicio;
  const falta = v.esperando ? total : Math.max(0, v.prazo - agoraBot());
  const barra = $("tempo-barra");
  barra.style.width = `${(falta / total) * 100}%`;
  barra.classList.toggle("pouco", falta < 5000);
  $("tempo-num").textContent = `${Math.ceil(falta / 1000)} s`;
  // O tempo acabou: avisa o bot (ele confere o relógio dele e passa a rodada). Na dupla, qualquer um dos dois avisa.
  if (!v.esperando && falta <= 0 && agoraBot() > v.prazo + 300 && tempoMandado !== chaveDa(v)) {
    tempoMandado = chaveDa(v);
    enviar("tempo", false);
  }
}

let avisoTimer = 0;
function avisar(tipo: string, frase: string): void {
  // Com uma tela por cima (a inicial, a sala), o aviso do palco ficaria escondido atrás dela: usa o de fora.
  const a = $("por-cima").hidden ? $("aviso") : $("aviso-fora");
  a.className = `aviso t-${tipo} mostra`;
  pintar(a, frase);
  clearTimeout(avisoTimer);
  avisoTimer = window.setTimeout(() => a.classList.remove("mostra"), 2600);
}
function mostrarEtapa(v: VistaDoJogo): void {
  const e = ETAPAS[cena.etapaDe(v)];
  const vez = daVez(v);
  const b = $("etapa");
  pintar(b, `${e.emoji} Etapa ${v.rodada + 1}: ${e.nome}${vez ? (minhaVez(v) ? " ・ sua vez!" : ` ・ vez de ${primeiro(vez)}`) : ""}`);
  b.classList.remove("mostra");
  void b.offsetWidth;
  b.classList.add("mostra");
}

// ---------------- Telas por cima (carregando, tela inicial, sala, fim, aviso) ----------------

/** O que está na tela por cima agora (para não redesenhar igual a cada segundo e perder o clique no meio). */
let porCima = "";
function telaPorCima(chave: string, classe: string, ...filhos: HTMLElement[]): void {
  if (chave && chave === porCima) return;
  porCima = chave;
  const t = $("por-cima");
  const cartao = el("div", `cartao ${classe}`);
  cartao.append(...filhos);
  t.replaceChildren(cartao);
  t.hidden = false;
}
function fecharPorCima(): void {
  porCima = "";
  $("por-cima").hidden = true;
}
function fechar(): HTMLButtonElement {
  const b = el("button", "bt verde", "Fechar");
  b.onclick = () => (sdk ? sdk.close(RPCCloseCodes.CLOSE_NORMAL, "Fim da cozinha") : location.reload());
  return b;
}
function botaoDeMusica(): HTMLButtonElement {
  const b = el("button", "bt pequeno");
  const desenhar = () => pintar(b, musicaLigada() ? "🎵 Música ligada" : "🔇 Música desligada");
  desenhar();
  b.onclick = () => {
    alternarMusica();
    desenhar();
    pintarMusicaDoTopo();
  };
  return b;
}
function mostrarAviso(frase: string): void {
  telaPorCima(`aviso:${frase}`, "", el("div", "carinha", "૮꒰ ˶• ༝ •˶꒱ა"), el("p", "", frase), fechar());
}

/** As 3 etapas da receita (na dupla, de quem é cada uma). */
function listaDeEtapas(etapas: readonly EtapaDaCozinha[], segundos: number, deQuem?: (k: number) => string | null): HTMLElement {
  const ol = el("ol", "etapas");
  etapas.forEach((e, k) => {
    const li = el("li");
    const quem = deQuem?.(k);
    const texto = el("div");
    texto.append(el("b", "", `${k + 1}. ${ETAPAS[e].nome}`), el("span", "", comoFazer(e)));
    li.append(el("span", "icone", ETAPAS[e].emoji), texto);
    if (quem) li.append(el("span", "tag", quem));
    ol.append(li);
  });
  const rodape = el("p", "suave", `⏱️ ${segundos} s por etapa ・ 📋 a ficha à esquerda mostra o que falta ・ ⌨️ 1 a 8 na cesta, Espaço na ação principal`);
  const caixa = el("div");
  caixa.append(ol, rodape);
  return caixa;
}

/** A TELA INICIAL de quem vai cozinhar: a receita, as etapas, quem está na sala e o Começar. */
function telaInicial(v: VistaDoJogo): void {
  const souEu = !v.dupla || v.dupla.eu === v.dupla.quemChamou.id;
  const gente = v.sala ?? [];
  const chave = `inicio:${v.inicio}:${musicaLigada()}:${comGestos}:${gente.map((x) => `${x.id}${x.pode}`).join(",")}`;
  const cabeca = el("div", "cabeca");
  cabeca.append(figurinha(v.prato.emoji), el("h2", "", v.prato.nome));
  const sub = el("p", "suave", `${v.modo === "teste" ? "🧪 Teste da equipe: nada muda no personagem" : "👩‍🍳 Cozinhando com capricho"}${v.perdoes ? ` ・ 🛡️ ${v.perdoes} chance${v.perdoes > 1 ? "s" : ""} extra` : ""}`);
  const filhos: HTMLElement[] = [el("div", "moldura", "╭─────── ♡ COZINHA ♡ ───────╮"), cabeca, sub, listaDeEtapas(v.dados.etapas, v.segundos)];
  if (souEu) {
    const junto = el("div", "junto");
    junto.append(el("h3", "", "👫 Cozinhar junto"));
    if (!v.podeChamar && v.modo === "cozinha") {
      junto.append(el("p", "suave", "Em casa, cozinhar junto começa pelo 👫 da receita, no Discord."));
    } else if (!gente.length) {
      junto.append(el("p", "suave", "Ninguém mais entrou. Para cozinhar a quatro mãos, chame alguém para entrar nesta Activity (no canal, o botão Entrar). Quem chamou faz as etapas 1 e 3; quem ajuda, a 2."));
    } else {
      const lista = el("div", "gente");
      for (const x of gente) lista.append(linhaDaSala(x));
      junto.append(lista, el("p", "suave", "Você faz as etapas 1 e 3; quem você chamar faz a 2."));
    }
    const sozinho = el("button", "bt verde grande", "▶️ Começar sozinho(a)");
    sozinho.onclick = () => comecarCom();
    filhos.push(junto, sozinho);
  } else {
    filhos.push(el("p", "", `Esperando ${primeiro(v.dupla!.quemChamou)} começar...`));
  }
  const modo = el("button", "bt pequeno", comGestos ? "Jogando com gestos ・ usar botões" : "Jogando com botões ・ usar gestos");
  modo.onclick = () => trocarModo();
  const rodape = el("div", "rodape-inicial");
  rodape.append(botaoDeMusica(), modo);
  filhos.push(rodape, el("div", "moldura", "╰─────── ♡ ───────╯"));
  telaPorCima(chave, "largo", ...filhos);
}

function linhaDaSala(x: NaSala): HTMLElement {
  const linha = el("div", "pessoa");
  const nome = el("div");
  nome.append(el("b", "", x.nome), ...(x.porque ? [el("small", "", x.porque)] : []));
  linha.append(rosto(x), nome);
  if (x.pode) {
    const b = el("button", "bt azul", `👫 Cozinhar com ${primeiro(x)}`);
    b.onclick = () => comecarCom(x.id);
    linha.append(b);
  }
  return linha;
}

let comecando = false;
function comecarCom(com?: string): void {
  if (comecando) return;
  comecando = true;
  tocarSePuder();
  ocupada++;
  api<Vista>("api/comecar", com ? { com } : {})
    .then((v) => receber(v))
    .catch((e: Error) => avisar("erro", e.message))
    .finally(() => { comecando = false; ocupada--; });
}

/** Na sala de quem vai cozinhar: a receita dele e como funciona, esperando ser chamado. */
function telaDaSala(s: VistaDaSala): void {
  const cabeca = el("div", "cabeca");
  cabeca.append(figurinha(s.prato.emoji), el("h2", "", s.prato.nome));
  const anfitriao = el("div", "pessoa");
  const nome = el("div");
  nome.append(el("b", "", s.anfitriao.nome), el("small", "", "vai cozinhar"));
  anfitriao.append(rosto(s.anfitriao), nome);
  telaPorCima(`sala:${s.anfitriao.id}:${s.frase}:${musicaLigada()}`, "largo",
    el("div", "moldura", "╭─────── ♡ COZINHA ♡ ───────╮"), cabeca, anfitriao, el("p", "", s.frase),
    listaDeEtapas(s.etapas, s.segundos, (k) => (k === 1 ? "👫 Você" : null)),
    el("p", "suave", "Se for chamado(a), você faz a etapa 2."),
    botaoDeMusica(), el("div", "moldura", "╰─────── ♡ ───────╯"));
}

function mostrarFim(f: VistaDoFim): void {
  if (porCima === `fim:${f.prato.item}:${f.nota}:${f.acertos}`) return;
  som.fim(f.nota !== "mal");
  const filhos: HTMLElement[] = [el("div", "moldura", "╭─────── ♡ ───────╮")];
  if (f.imagem) {
    // O bot desenha o prato em paralelo: a tela sai na hora, com "Empratando..." até a imagem chegar.
    const caixa = el("div", "prato-caixa carregando");
    const img = el("img", "prato-pronto");
    img.alt = f.prato.nome;
    img.onload = () => caixa.classList.remove("carregando");
    img.onerror = () => caixa.remove();
    img.src = f.imagem;
    caixa.append(el("span", "empratando", "🍽️ Empratando..."), img);
    filhos.push(caixa);
  }
  filhos.push(el("h2", "", `${f.emojiDaNota} ${f.nomeDaNota} (${f.acertos}/3)`));
  if (f.com) filhos.push(el("p", "suave", `👫 Feito a quatro mãos com ${f.com}`));
  filhos.push(el("p", "", f.frase));
  if (f.cozinheiro) filhos.push(el("p", "suave", f.cozinheiro));
  filhos.push(fechar(), el("div", "moldura", "╰─────── ♡ ───────╯"));
  telaPorCima(`fim:${f.prato.item}:${f.nota}:${f.acertos}`, "", ...filhos);
}

// ---------------- O palco (escala, toque, teclado, quadros) ----------------

const tela = $<HTMLCanvasElement>("cena");
const c = tela.getContext("2d")!;
function encaixar(): void {
  const esc = Math.min(window.innerWidth / cena.L, window.innerHeight / cena.A);
  const palco = $("palco");
  palco.style.transform = `translate(${(window.innerWidth - cena.L * esc) / 2}px, ${(window.innerHeight - cena.A * esc) / 2}px) scale(${esc})`;
  const nitidez = Math.min(2, esc * (window.devicePixelRatio || 1));
  tela.width = Math.round(cena.L * nitidez);
  tela.height = Math.round(cena.A * nitidez);
  c.setTransform(nitidez, 0, 0, nitidez, 0, 0);
}
window.addEventListener("resize", encaixar);

function noPalco(e: PointerEvent): { x: number; y: number } {
  const r = tela.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * cena.L, y: ((e.clientY - r.top) / r.height) * cena.A };
}
tela.addEventListener("pointerdown", (e) => {
  const v = emJogo();
  if (!v) return;
  if (!minhaVez(v)) return void avisar("info", `É a vez de ${primeiro(daVez(v)!)}. Torça daí! ♡`);
  const p = noPalco(e);
  // Gestos: pega o que estiver sob o dedo (o gesto se completa ao arrastar ou ao soltar).
  if (comGestos) {
    if (cena.apertar(p.x, p.y, v, tempo())) tela.setPointerCapture(e.pointerId);
    return;
  }
  if (cena.pressionar(p.x, p.y, v)) return void tela.setPointerCapture(e.pointerId);
  const valor = cena.tocar(p.x, p.y, v);
  if (valor) enviar(valor);
});
tela.addEventListener("pointermove", (e) => {
  const p = noPalco(e);
  if (comGestos) {
    const v = emJogo();
    const valor = v && minhaVez(v) ? cena.arrastar(p.x, p.y, v, tempo()) : null;
    if (valor) enviar(valor, false);
    return;
  }
  if (cena.mover(p.x, p.y) === "mexer") enviar("mexer");
});
tela.addEventListener("pointerup", () => {
  if (!comGestos) return cena.soltarDedo();
  const v = emJogo();
  const valor = v ? cena.largar(v, tempo()) : null;
  if (valor && v && minhaVez(v)) enviar(valor, false);
});
// Toque cancelado (o sistema tomou o dedo): só solta, sem completar nada.
tela.addEventListener("pointercancel", () => (comGestos ? cena.largarSemFazer() : cena.soltarDedo()));
// O navegador só toca som depois do primeiro toque: a música começa nele.
window.addEventListener("pointerdown", () => tocarSePuder(), { capture: true });

window.addEventListener("keydown", (e) => {
  tocarSePuder();
  const v = emJogo();
  if (!v || e.repeat || !minhaVez(v)) return;
  const etapa = cena.etapaDe(v);
  const n = Number(e.key);
  if (etapa === "cesta" && n >= 1 && n <= v.dados.mesa.length && !v.dados.pegos.includes(n - 1)) return enviar(`p${n - 1}`);
  if (e.key !== " ") return;
  e.preventDefault();
  const principal: Partial<Record<EtapaDaCozinha, string>> = { cortar: "cortar", fogo: "tirar", frigideira: v.dados.virouEm === null ? "virar" : "sair" };
  const valor = principal[etapa] ?? (etapa === "panela" && v.dados.naPanela >= v.dados.ordem.length ? "mexer" : null);
  if (valor) enviar(valor);
});

$("som").onclick = () => {
  pintar($("som"), alternarSom() ? "🔊" : "🔇");
};
function pintarMusicaDoTopo(): void {
  const b = $("musica");
  pintar(b, "🎵");
  b.classList.toggle("desligado", !musicaLigada());
  b.title = musicaLigada() ? "Música: ligada" : "Música: desligada";
}
$("musica").onclick = () => {
  alternarMusica();
  pintarMusicaDoTopo();
};
pintarMusicaDoTopo();
pintar($("som"), "🔊");

function quadro(): void {
  const v = jogo();
  cena.desenhar(c, v, tempo(), agoraDoClique());
  if (v) atualizarTempo(v);
  requestAnimationFrame(quadro);
}

// ---------------- Login e começo ----------------

async function entrar(cfg: Configuracao): Promise<void> {
  const busca = new URLSearchParams(location.search);
  if (!busca.has("frame_id")) {
    if (!cfg.demo) throw new Error("Abra a cozinha pela Activity, dentro do Discord.");
    // Demonstração: ?quem=ana entra como outra pessoa (para testar a dupla em duas abas) na mesma sala.
    const quem = busca.get("quem");
    sala = busca.get("sala") ?? "demo";
    sessao = (await api<RespostaDoToken>("api/token", { code: quem ? `demo:${quem}` : "demo" })).sessao;
    return;
  }
  if (!sdk) {
    sdk = new DiscordSDK(cfg.clientId);
    await sdk.ready();
    sala = sdk.instanceId;
    // Entrou ou saiu alguém da Activity: atualiza a tela inicial (quem está na sala) na hora.
    void sdk.subscribe("ACTIVITY_INSTANCE_PARTICIPANTS_UPDATE", () => perguntarJa()).catch(() => null);
  }
  const { code } = await sdk.commands.authorize({ client_id: cfg.clientId, response_type: "code", state: "", prompt: "none", scope: ["identify"] });
  const r = await api<RespostaDoToken>("api/token", { code });
  sessao = r.sessao;
  await sdk.commands.authenticate({ access_token: r.access_token }).catch(() => null);
}

async function comecar(): Promise<void> {
  encaixar();
  telaPorCima("", "", el("div", "carinha", "(｡•̀ᴗ-)✧"), el("p", "", "🍳 Acendendo o fogão..."));
  try {
    const cfg = await api<Configuracao>("api/config");
    definirVersaoDaArte(cfg.arte);
    await entrar(cfg);
    configuracao = cfg;
    // Baixa a arte antes de mostrar (na tela inicial o relógio ainda não corre).
    const v = await perguntar();
    if (v.tipo === "jogo") await preCarregar(Object.values(v.ingredientes)).catch(() => null);
    // Já no meio (a partida veio do Discord, ou a página recarregou): o receber vai direto para a cozinha.
    receber(await perguntar());
  } catch (e) {
    mostrarAviso((e as Error).message || "Não deu para abrir a cozinha.");
  }
  requestAnimationFrame(quadro);
}

void comecar();
