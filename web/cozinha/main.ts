// A página da ACTIVITY da 🍳 cozinha (pedido do dono, 26/11/2026). Roda dentro do Discord (iframe da Activity):
//   1. login: o SDK do Discord pede a autorização da pessoa e o bot troca o código por uma sessão (api/token);
//   2. busca a partida dela (api/estado): o relógio só começa agora, com a página aberta;
//   3. desenha a cozinha ao vivo (cena.ts) e manda cada clique ao bot (api/jogar), que julga com o MESMO motor dos
//      botões do Discord. A página nunca decide se acertou: só mostra o que o bot respondeu.
// Fora do Discord só abre no modo demonstração (`npm run atividade:demo`).

import { DiscordSDK, RPCCloseCodes } from "@discord/embedded-app-sdk";
import type { Configuracao, RespostaDoToken, Vista, VistaDoFim, VistaDoJogo } from "../../src/atividade/tipos.ts";
import { preCarregar, urlDoEmoji } from "./arte.ts";
import * as cena from "./cena.ts";
import { alternarSom, pararChiado, som } from "./som.ts";

type Etapa = VistaDoJogo["dados"]["etapas"][number];
const ETAPAS: Record<Etapa, { emoji: string; nome: string }> = {
  cesta: { emoji: "🧺", nome: "Cesta" }, cortar: { emoji: "🔪", nome: "Cortar" }, panela: { emoji: "🥄", nome: "Panela" },
  temperar: { emoji: "🧂", nome: "Temperar" }, fogo: { emoji: "🔥", nome: "Fogo" }, frigideira: { emoji: "🍳", nome: "Frigideira" },
};

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe = "", texto = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto) e.textContent = texto;
  return e;
}
function figurinha(emoji: string, id?: string): HTMLImageElement {
  const img = el("img", "figurinha");
  img.alt = emoji;
  img.src = id ? `arte/ing/${id}.webp` : urlDoEmoji(emoji);
  if (id) img.onerror = () => { img.onerror = null; img.src = urlDoEmoji(emoji); };
  return img;
}

// ---------------- Estado ----------------

let sdk: DiscordSDK | null = null;
let sessao = "";
let vista: Vista | null = null;
/** Relógio do bot: agoraBot() = Date.now() + diferenca; meioRtt = quanto um clique leva para chegar lá. */
const relogio = { diferenca: 0, meioRtt: 80, melhor: Infinity };
const agoraBot = () => Date.now() + relogio.diferenca;
/** O que conta para o fogo e a frigideira: a hora em que um clique feito agora chega no bot. */
const agoraDoClique = () => agoraBot() + relogio.meioRtt;
const tempo = () => performance.now() / 1000;
const jogo = (): VistaDoJogo | null => (vista?.tipo === "jogo" ? vista : null);
/** Rodada + tentativa: clique feito numa tentativa não vale na seguinte. */
const chaveDa = (v: VistaDoJogo) => `${v.rodada}:${v.inicio}`;

// ---------------- API ----------------

async function api<T>(caminho: string, corpo?: unknown): Promise<T> {
  const t0 = performance.now();
  const r = await fetch(caminho, {
    method: corpo === undefined ? "GET" : "POST",
    headers: { ...(sessao ? { Authorization: `Bearer ${sessao}` } : {}), ...(corpo === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  });
  const t1 = performance.now();
  const dados = (await r.json().catch(() => ({}))) as T & { erro?: string; agora?: number };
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

let fila: Promise<void> = Promise.resolve();
let tempoMandado = "";

/** Um clique: a animação começa na hora e o bot julga (um de cada vez, na ordem). */
function enviar(valor: string, animar = true): void {
  const v = jogo();
  if (!v) return;
  const chave = chaveDa(v);
  if (animar) {
    cena.animarValor(valor, v, tempo());
    somDoValor(valor);
  }
  fila = fila.then(async () => {
    const atual = jogo();
    if (!atual || chaveDa(atual) !== chave) return; // a rodada mudou: esse clique era da anterior
    receber(await api<Vista>("api/jogar", { valor }));
  }).catch((e: Error) => avisar("erro", e.message));
}

function somDoValor(valor: string): void {
  if (valor.startsWith("p")) som.pegar();
  else if (valor === "cortar") som.corte();
  else if (valor.startsWith("o")) som.plop();
  else if (valor === "mexer") som.mexer();
  else if (valor.startsWith("t") && valor !== "tampar" && valor !== "tirar") som.pitada();
  else if (valor === "tampar") som.tampa();
  else if (valor === "virar") som.virar();
  else if (valor === "tirar" || valor === "sair") som.plop();
}

function receber(nova: Vista): void {
  const antes = jogo();
  vista = nova;
  if (nova.tipo === "jogo") {
    const mudou = !antes || chaveDa(antes) !== chaveDa(nova);
    if (mudou) cena.novaRodada();
    if (nova.acertou) {
      som.certo();
      cena.comemorar();
    } else if (nova.recado?.tipo === "erro") {
      som.erro();
      cena.tremer(tempo());
    } else if (nova.recado?.tipo === "aviso") {
      som.chance();
      cena.tremer(tempo());
    }
    if (nova.recado) avisar(nova.recado.tipo, nova.recado.frase);
    if (mudou && antes && antes.rodada !== nova.rodada) mostrarEtapa(nova);
    montarHud(nova);
    return;
  }
  pararChiado();
  if (nova.tipo === "fim") mostrarFim(nova);
  else mostrarAviso(nova.frase);
}

// ---------------- HUD (o que é HTML em volta da cena) ----------------

let assinatura = "";

function instrucao(v: VistaDoJogo): string {
  const d = v.dados;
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
    passo.textContent = ETAPAS[e].emoji;
    if (k < v.rodada) passo.append(el("i", "", v.resultados[k] ? "✓" : "✗"));
    return passo;
  }));
  $("instrucao").textContent = instrucao(v);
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
  switch (cena.etapaDe(v)) {
    case "cesta": bts.push(el("span", "dica", "Toque no pratinho (ou aperte 1 a 8)")); break;
    case "cortar": bts.push(botao("🔪 Cortar", "cortar", "azul"), botao("✅ Pronto", "pronto", "verde")); break;
    case "panela": {
      const todos = d.naPanela >= d.ordem.length;
      for (const k of d.botoes) bts.push(botao(ing(d.ordem[k]!).nome, `o${k}`, "", k < d.naPanela, figurinha(ing(d.ordem[k]!).emoji, d.ordem[k])));
      bts.push(botao("🥄 Mexer", "mexer", "azul", !todos), botao("🫕 Tampar", "tampar", "verde"));
      break;
    }
    case "temperar": bts.push(botao("😋 Provar", "provar", "verde")); break;
    case "fogo": bts.push(botao("🧤 Tirar do fogo", "tirar", "vermelho")); break;
    case "frigideira": bts.push(d.virouEm === null ? botao("🔄 Virar", "virar", "azul") : botao("🍽️ Tirar da frigideira", "sair", "vermelho")); break;
  }
  $("botoes").replaceChildren(...bts);
}

function montarHud(v: VistaDoJogo): void {
  $("prato-img").setAttribute("src", urlDoEmoji(v.prato.emoji));
  $("prato-nome").textContent = v.prato.nome;
  $("prato-sub").textContent = `${v.modo === "teste" ? "🧪 Teste da equipe" : "👩‍🍳 Cozinhando com capricho"} ・ ${v.personagem}`;
  $("rodada").textContent = `Etapa ${v.rodada + 1}/${v.rodadas}`;
  $("acertos").textContent = `✅ ${v.acertos}`;
  $("chances").textContent = v.perdoes ? `🛡️ ${v.perdoes}` : "";
  $("chances").hidden = !v.perdoes;
  montarFicha(v);
  const d = v.dados;
  const nova = `${chaveDa(v)}:${cena.etapaDe(v)}:${d.naPanela}:${d.naPanela >= d.ordem.length}:${d.virouEm}`;
  if (nova !== assinatura) {
    assinatura = nova;
    montarBotoes(v);
  }
}

/** A barra do tempo da rodada (a cada quadro). */
function atualizarTempo(v: VistaDoJogo): void {
  const total = v.prazo - v.inicio;
  const falta = Math.max(0, v.prazo - agoraBot());
  const barra = $("tempo-barra");
  barra.style.width = `${(falta / total) * 100}%`;
  barra.classList.toggle("pouco", falta < 5000);
  $("tempo-num").textContent = `${Math.ceil(falta / 1000)} s`;
  // O tempo acabou: avisa o bot (ele confere o relógio dele e passa a rodada).
  if (falta <= 0 && agoraBot() > v.prazo + 300 && tempoMandado !== chaveDa(v)) {
    tempoMandado = chaveDa(v);
    enviar("tempo", false);
  }
}

let avisoTimer = 0;
function avisar(tipo: string, frase: string): void {
  const a = $("aviso");
  a.className = `aviso t-${tipo} mostra`;
  a.textContent = frase;
  clearTimeout(avisoTimer);
  avisoTimer = window.setTimeout(() => a.classList.remove("mostra"), 2600);
}
function mostrarEtapa(v: VistaDoJogo): void {
  const e = ETAPAS[cena.etapaDe(v)];
  const b = $("etapa");
  b.textContent = `${e.emoji} Etapa ${v.rodada + 1}: ${e.nome}`;
  b.classList.remove("mostra");
  void b.offsetWidth;
  b.classList.add("mostra");
}

// ---------------- Telas por cima (carregando, fim, aviso) ----------------

function telaPorCima(...filhos: HTMLElement[]): void {
  const t = $("por-cima");
  const cartao = el("div", "cartao");
  cartao.append(...filhos);
  t.replaceChildren(cartao);
  t.hidden = false;
}
function fechar(): HTMLButtonElement {
  const b = el("button", "bt verde", "Fechar");
  b.onclick = () => (sdk ? sdk.close(RPCCloseCodes.CLOSE_NORMAL, "Fim da cozinha") : location.reload());
  return b;
}
function mostrarAviso(frase: string): void {
  telaPorCima(el("div", "carinha", "૮꒰ ˶• ༝ •˶꒱ა"), el("p", "", frase), fechar());
}
function mostrarFim(f: VistaDoFim): void {
  som.fim(f.nota !== "mal");
  const filhos: HTMLElement[] = [el("div", "moldura", "╭─────── ♡ ───────╮")];
  if (f.imagem) {
    const img = el("img", "prato-pronto");
    img.src = f.imagem;
    img.alt = f.prato.nome;
    filhos.push(img);
  }
  filhos.push(el("h2", "", `${f.emojiDaNota} ${f.nomeDaNota} (${f.acertos}/3)`), el("p", "", f.frase));
  if (f.cozinheiro) filhos.push(el("p", "suave", f.cozinheiro));
  filhos.push(fechar(), el("div", "moldura", "╰─────── ♡ ───────╯"));
  telaPorCima(...filhos);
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
  const v = jogo();
  if (!v) return;
  const p = noPalco(e);
  if (cena.pressionar(p.x, p.y, v)) return void tela.setPointerCapture(e.pointerId);
  const valor = cena.tocar(p.x, p.y, v);
  if (valor) enviar(valor);
});
tela.addEventListener("pointermove", (e) => {
  const p = noPalco(e);
  if (cena.mover(p.x, p.y) === "mexer") enviar("mexer");
});
const largar = () => cena.soltarDedo();
tela.addEventListener("pointerup", largar);
tela.addEventListener("pointercancel", largar);

window.addEventListener("keydown", (e) => {
  const v = jogo();
  if (!v || e.repeat) return;
  const etapa = cena.etapaDe(v);
  const n = Number(e.key);
  if (etapa === "cesta" && n >= 1 && n <= v.dados.mesa.length && !v.dados.pegos.includes(n - 1)) return enviar(`p${n - 1}`);
  if (e.key !== " ") return;
  e.preventDefault();
  const principal: Partial<Record<Etapa, string>> = { cortar: "cortar", fogo: "tirar", frigideira: v.dados.virouEm === null ? "virar" : "sair" };
  const valor = principal[etapa] ?? (etapa === "panela" && v.dados.naPanela >= v.dados.ordem.length ? "mexer" : null);
  if (valor) enviar(valor);
});

$("som").onclick = () => {
  $("som").textContent = alternarSom() ? "🔊" : "🔇";
};

function quadro(): void {
  const v = jogo();
  cena.desenhar(c, v, tempo(), agoraDoClique());
  if (v) atualizarTempo(v);
  requestAnimationFrame(quadro);
}

// ---------------- Login e começo ----------------

async function entrar(cfg: Configuracao): Promise<void> {
  const dentroDoDiscord = new URLSearchParams(location.search).has("frame_id");
  if (!dentroDoDiscord) {
    if (!cfg.demo) throw new Error("Abra a cozinha pela Activity, dentro do Discord.");
    sessao = (await api<RespostaDoToken>("api/token", { code: "demo" })).sessao;
    return;
  }
  sdk = new DiscordSDK(cfg.clientId);
  await sdk.ready();
  const { code } = await sdk.commands.authorize({ client_id: cfg.clientId, response_type: "code", state: "", prompt: "none", scope: ["identify"] });
  const r = await api<RespostaDoToken>("api/token", { code });
  sessao = r.sessao;
  await sdk.commands.authenticate({ access_token: r.access_token }).catch(() => null);
}

async function comecar(): Promise<void> {
  encaixar();
  telaPorCima(el("div", "carinha", "(｡•̀ᴗ-)✧"), el("p", "", "🍳 Acendendo o fogão..."));
  try {
    const cfg = await api<Configuracao>("api/config");
    await entrar(cfg);
    // Primeiro só olha (o relógio ainda não corre), baixa a arte e aí sim começa: carregar não come o tempo da rodada.
    const v = await api<Vista>("api/estado?armar=0");
    if (v.tipo === "jogo") await preCarregar(Object.values(v.ingredientes)).catch(() => null);
    const atual = v.tipo === "jogo" ? await api<Vista>("api/estado") : v;
    $("por-cima").hidden = atual.tipo === "jogo";
    receber(atual);
    if (atual.tipo === "jogo") mostrarEtapa(atual);
  } catch (e) {
    mostrarAviso((e as Error).message || "Não deu para abrir a cozinha.");
  }
  requestAnimationFrame(quadro);
}

void comecar();
