// Arte grande de um emoji Unicode (🌸, ☕, 🏫...) a partir do Twemoji em SVG
// (pacote @twemoji/svg, CC-BY 4.0 — crédito em assets/CREDITOS.md).
//
// O servidor usa emoji Unicode em tudo (nome de canal, cargo, título), então o
// "ícone grande" de banner e de seção com thumbnail sai daqui, nítido em
// qualquer tamanho, sem baixar nada em tempo de execução.

import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import sharp from "sharp";
import { AttachmentBuilder } from "discord.js";
import { PASTA_EMOJIS, arteDoEmoji } from "../data/emojis.ts";

const require = createRequire(import.meta.url);
const PASTA_TWEMOJI = path.dirname(require.resolve("@twemoji/svg/package.json"));

/** Nome do arquivo Twemoji de um emoji: "⛩️" -> "26e9", "🏳️‍🌈" -> "1f3f3-fe0f-200d-1f308". */
export function codigoTwemoji(emoji: string): string {
  // Convenção do Twemoji: o seletor de variação FE0F só fica no nome quando a
  // sequência tem ZWJ (200D).
  const bruto = emoji.includes("‍") ? emoji : emoji.replace(/️/g, "");
  return [...bruto].map((c) => c.codePointAt(0)!.toString(16)).join("-");
}

/** Existe arte para este emoji? */
export function temArte(emoji: string): boolean {
  return existsSync(path.join(PASTA_TWEMOJI, `${codigoTwemoji(emoji)}.svg`));
}

const cache = new Map<string, Buffer>();

/**
 * PNG quadrado do emoji, com fundo transparente. Usa a arte PRÓPRIA do projeto
 * (assets/emojis/rp_<nome>.png, skill pedir-emoji) quando existe; senão, o
 * Twemoji. Lança se não houver nenhuma das duas.
 */
export async function pngDoEmoji(emoji: string, tamanho = 160, soTwemoji = false): Promise<Buffer> {
  const chave = `${emoji}@${tamanho}${soTwemoji ? "@tw" : ""}`;
  const pronto = cache.get(chave);
  if (pronto) return pronto;
  // soTwemoji: o desenho "cru" do emoji, sem a arte própria (🥕 é o cesto de Ingredientes no catálogo, mas na
  // mesa da cozinha tem que ser uma cenoura).
  const propria = soTwemoji ? null : arteDoEmoji(emoji);
  const twemoji = path.join(PASTA_TWEMOJI, `${codigoTwemoji(emoji)}.svg`);
  if (!propria && !existsSync(twemoji)) throw new Error(`sem arte para ${emoji} (${codigoTwemoji(emoji)})`);
  const entrada = propria
    ? sharp(readFileSync(propria))
    : // O viewBox do Twemoji é 36x36: densidade proporcional para o SVG já nascer no tamanho.
      sharp(readFileSync(twemoji), { density: Math.max(72, (72 * tamanho) / 36) });
  const png = await entrada
    .resize(tamanho, tamanho, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  cache.set(chave, png);
  return png;
}

/** PNG da arte própria pelo NOME (`assets/emojis/rp_<nome>.png`), para arte que não está ligada a um Unicode; null se não existe. */
export async function pngPeloNome(nome: string, tamanho = 160): Promise<Buffer | null> {
  const chave = `rp:${nome}@${tamanho}`;
  const pronto = cache.get(chave);
  if (pronto) return pronto;
  const arquivo = path.join(PASTA_EMOJIS, `rp_${nome}.png`);
  if (!existsSync(arquivo)) return null;
  const png = await sharp(readFileSync(arquivo)).resize(tamanho, tamanho, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  cache.set(chave, png);
  return png;
}

/**
 * Ícone do emoji como ANEXO da mensagem, para `secaoComIcone`:
 *   const ic = await iconeAnexo("☕");
 *   cartao("tokyo", [secaoComIcone(ic.url, "Cafeteria Sakura", corpo)], { anexos: [ic.arquivo] })
 */
export interface IconeAnexo {
  /** `attachment://icone-<código>.png`, para usar no componente. */
  url: string;
  /** Anexo que precisa ir junto na mensagem (`anexos` do cartao). */
  arquivo: AttachmentBuilder;
}

export async function iconeAnexo(emoji: string, tamanho = 160): Promise<IconeAnexo> {
  const nome = `icone-${codigoTwemoji(emoji)}.png`;
  const png = await pngDoEmoji(emoji, tamanho);
  return { url: `attachment://${nome}`, arquivo: new AttachmentBuilder(png, { name: nome }) };
}

/**
 * Junta os anexos de uma tela (ícones e imagens) sem repetir nome:
 *   const a = anexos();
 *   const url = await a.icone("🧝");          // null se o emoji não tiver arte
 *   cartao(cor, [tituloComIcone(url, ...)], { anexos: a.lista })
 */
export interface Anexos {
  icone(emoji: string): Promise<string | null>;
  /** Anexo pronto (ex.: a aparência); devolve a url `attachment://` ou null. */
  incluir(a: { arquivo: AttachmentBuilder; url: string } | null | undefined): string | null;
  readonly lista: AttachmentBuilder[];
}

export function anexos(): Anexos {
  const porNome = new Map<string, AttachmentBuilder>();
  return {
    async icone(emoji) {
      try {
        const ic = await iconeAnexo(emoji);
        porNome.set(ic.arquivo.name ?? ic.url, ic.arquivo);
        return ic.url;
      } catch {
        return null;
      }
    },
    incluir(a) {
      if (!a) return null;
      porNome.set(a.arquivo.name ?? a.url, a.arquivo);
      return a.url;
    },
    get lista() {
      return [...porNome.values()];
    },
  };
}
