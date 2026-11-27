// A música de fundo da cozinha (pedido do dono, 27/11/2026): "Apple Cider", de Zane Little Music, em domínio público
// (CC0; assets/atividade/musica.mp3, servida em /musica.mp3). Toca em volta, baixinho, com um botão só para ela
// (os efeitos têm o 🔊 deles). O navegador só deixa tocar som depois de um toque na página: `tocarSePuder` é chamado
// no primeiro clique. A escolha de mudo fica guardada neste navegador.

const CHAVE = "midara-cozinha-musica";
const VOLUME = 0.22;

let audio: HTMLAudioElement | null = null;
let ligada = lerEscolha();

function lerEscolha(): boolean {
  try {
    return localStorage.getItem(CHAVE) !== "mudo";
  } catch {
    return true;
  }
}
function guardarEscolha(): void {
  try {
    localStorage.setItem(CHAVE, ligada ? "ligada" : "mudo");
  } catch {
    /* sem armazenamento: vale só nesta abertura */
  }
}

function tocador(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio("musica.mp3");
    audio.loop = true;
    audio.volume = VOLUME;
    audio.preload = "auto";
  }
  return audio;
}

/** Começa a música (se não estiver no mudo). Chamar num clique: antes disso o navegador recusa. */
export function tocarSePuder(): void {
  if (!ligada) return;
  const a = tocador();
  if (a.paused) void a.play().catch(() => null);
}

/** Liga/desliga. Devolve se ficou ligada. */
export function alternarMusica(): boolean {
  ligada = !ligada;
  guardarEscolha();
  if (ligada) tocarSePuder();
  else audio?.pause();
  return ligada;
}

export const musicaLigada = () => ligada;
