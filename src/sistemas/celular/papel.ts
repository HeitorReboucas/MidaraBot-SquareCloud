// PAPEL DE PAREDE da tela inicial do celular (pedido do dono, 26/11/2026). Três tipos, todos grátis:
//   - "cor": o fundo de sempre, na cor pessoal (o padrão);
//   - "arte:<id>": um do catálogo, desenhado pelo Codex (assets/celular/papeis/<id>.webp, lote 27);
//   - "gram:<post>": uma foto que a PRÓPRIA pessoa postou no 📸 MidaraGram (já passou pelo canal público, onde a
//     equipe modera; o dono liberou). Post apagado: volta para a cor pessoal sozinho.
// Só a tela inicial usa; dentro dos apps o fundo continua liso (leitura).

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { colecao } from "../../data/banco.ts";
import { POSTS, postsRecentes } from "./dados.ts";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PASTA_ARTE = path.join(RAIZ, "assets", "celular", "papeis");
const PASTA_GRAM = path.join(RAIZ, "dados", "gram");

export interface PapelDoCatalogo { id: string; nome: string; emoji: string }
export const CATALOGO_DE_PAPEIS: readonly PapelDoCatalogo[] = [
  { id: "sakura", nome: "Sakura no parque", emoji: "🌸" },
  { id: "shinjuku", nome: "Neon de Shinjuku", emoji: "🌃" },
  { id: "praia", nome: "Praia ao pôr do sol", emoji: "🏖️" },
  { id: "neve", nome: "Cidade na neve", emoji: "❄️" },
  { id: "torii", nome: "Torii no outono", emoji: "⛩️" },
  { id: "yokohama", nome: "Roda-gigante na baía", emoji: "🎡" },
  { id: "estrelas", nome: "Céu estrelado", emoji: "🌌" },
  { id: "cafe", nome: "Café num dia de chuva", emoji: "☕" },
  { id: "gatinho", nome: "Gatinho na janela", emoji: "🐈" },
  { id: "verao", nome: "Girassóis de verão", emoji: "🌻" },
];

export const PAPEIS_DE_PAREDE = colecao<{ papel: string }>("papeis-de-parede");
export const papelEscolhido = (u: string) => PAPEIS_DE_PAREDE.pegar(u)?.papel ?? "cor";

const arquivoDaArte = (id: string) => {
  const f = path.join(PASTA_ARTE, `${id}.webp`);
  return existsSync(f) ? f : null;
};
/** A foto do post (a grande; sem ela, a miniatura). Só se o post existe e é de `u`. */
function arquivoDoGram(u: string, post: string): string | null {
  if (POSTS.pegar(post)?.autor !== u) return null;
  for (const f of [path.join(PASTA_GRAM, `${post}-g.jpg`), path.join(PASTA_GRAM, `${post}.png`)]) if (existsSync(f)) return f;
  return null;
}
/** O arquivo de um papel ("cor" ou o que sumiu: null, o fundo na cor pessoal). */
export function arquivoDoPapel(u: string, papel: string): string | null {
  if (papel.startsWith("arte:")) return arquivoDaArte(papel.slice(5));
  if (papel.startsWith("gram:")) return arquivoDoGram(u, papel.slice(5));
  return null;
}
/** O papel de parede da tela inicial de `u` (null: a cor pessoal). */
export const papelDaTela = (u: string) => arquivoDoPapel(u, papelEscolhido(u));

export interface OpcaoDePapel { papel: string; nome: string; emoji: string; arquivo: string | null }
/** Tudo o que `u` pode escolher: a cor pessoal, o catálogo (as artes que existem) e as fotos dele no Gram. */
export function opcoesDePapel(u: string): OpcaoDePapel[] {
  const catalogo = CATALOGO_DE_PAPEIS.flatMap((c) => {
    const arquivo = arquivoDaArte(c.id);
    return arquivo ? [{ papel: `arte:${c.id}`, nome: c.nome, emoji: c.emoji, arquivo }] : [];
  });
  const fotos = postsRecentes().filter(([, p]) => p.autor === u).flatMap(([id, p]) => {
    const arquivo = arquivoDoGram(u, id);
    return arquivo ? [{ papel: `gram:${id}`, nome: (p.legenda || "Foto do Gram").slice(0, 60), emoji: "📸", arquivo }] : [];
  });
  return [{ papel: "cor", nome: "Cor pessoal", emoji: "🎨", arquivo: null }, ...catalogo, ...fotos];
}

/** Troca o papel de parede. Só aceita o que está em `opcoesDePapel`. */
export function escolherPapel(u: string, papel: string): { ok: true; nome: string } | { ok: false; erro: string } {
  const o = opcoesDePapel(u).find((x) => x.papel === papel);
  if (!o) return { ok: false, erro: "Esse papel de parede não está disponível (a foto foi apagada?)." };
  if (papel === "cor") PAPEIS_DE_PAREDE.apagar(u);
  else PAPEIS_DE_PAREDE.gravar(u, { papel });
  return { ok: true, nome: o.nome };
}
