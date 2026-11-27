// A arte da cozinha, servida pelo bot em WebP leve (src/atividade/servidor.ts): utensílios, ingredientes e emojis.
// Imagem que ainda não chegou (ou não existe) devolve null, e a cena desenha uma forma simples no lugar.

/** A versão da arte (api/config): vai no fim de todo endereço, para arte nova não ficar presa no cache do navegador. */
let versao = "";
export const definirVersaoDaArte = (v: string) => void (versao = v);
export const comVersao = (url: string) => (versao ? `${url}${url.includes("?") ? "&" : "?"}v=${versao}` : url);

const CACHE = new Map<string, HTMLImageElement | null>();
const CARREGANDO = new Map<string, Promise<HTMLImageElement | null>>();

function carregar(url: string): Promise<HTMLImageElement | null> {
  const ja = CARREGANDO.get(url);
  if (ja) return ja;
  const p = new Promise<HTMLImageElement | null>((ok) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  }).then((img) => (CACHE.set(url, img), img));
  CARREGANDO.set(url, p);
  return p;
}

/** A imagem, se já carregou (pede para carregar se ainda não). */
function pronta(url: string): HTMLImageElement | null {
  if (!CACHE.has(url)) void carregar(url);
  return CACHE.get(url) ?? null;
}

export const UTENSILIOS = ["mesa", "tabua", "faca", "colher", "cesta", "pratinho", "panela_cima", "panela_lado", "tampa", "fogao_lado", "frigideira", "boca_cima", "tigela", "prato"] as const;
export type Utensilio = (typeof UTENSILIOS)[number];

export const urlDoEmoji = (emoji: string) => comVersao(`arte/emoji?e=${encodeURIComponent(emoji)}`);
export const utensilio = (nome: Utensilio) => pronta(comVersao(`arte/cozinha/${nome}.webp`));
export const emoji = (e: string) => pronta(urlDoEmoji(e));

/** O ingrediente pela arte própria; sem ela, o emoji. */
export function ingrediente(id: string, e: string): HTMLImageElement | null {
  const url = comVersao(`arte/ing/${id}.webp`);
  if (CACHE.get(url) === null) return emoji(e);
  return pronta(url) ?? (CACHE.has(url) ? emoji(e) : null);
}

/** Carrega o que a cozinha usa antes de mostrar (a tela de "acendendo o fogão"). */
export async function preCarregar(ings: readonly { id: string; emoji: string }[]): Promise<void> {
  await Promise.all([
    ...UTENSILIOS.map((u) => carregar(comVersao(`arte/cozinha/${u}.webp`))),
    ...ings.map(async (x) => ((await carregar(comVersao(`arte/ing/${x.id}.webp`))) ? null : carregar(urlDoEmoji(x.emoji)))),
  ]);
}
