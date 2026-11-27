// O MUNDO DE DEMONSTRAÇÃO dos trailers das atualizações de 27/11/2026: banco em memória e fotos numa pasta só do trailer
// (`MIDARA_IMAGENS`), com a Akemi (a mascote, demônio), a Rin (anja, o par dela; aparência escolhida pelo dono) e uns
// amigos. As telas saem dos sistemas DE VERDADE (telaRelacoes, telaPar, telaFamilia...): `imagemDe` tira a imagem do anexo.
// Importe este arquivo ANTES de qualquer sistema (ele liga o banco em memória e a pasta das fotos).

import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FOTOS = path.join(RAIZ, "dados", "trailer", "_fotos-de-demonstracao");
process.env.MIDARA_BANCO = ":memory:";
process.env.MIDARA_IMAGENS = FOTOS;
mkdirSync(FOTOS, { recursive: true });
/** As aparências (fora do git: só existem neste PC). */
const APARENCIAS: Record<string, string> = {
  akemi: path.join(RAIZ, "assets/emojis/_bruto/ref_mascote/ref3.png"),
  rin: path.join(RAIZ, "assets/emojis/_bruto/ref_rin/rin.png"),
};
for (const [k, f] of Object.entries(APARENCIAS)) if (existsSync(f)) copyFileSync(f, path.join(FOTOS, `${k}.png`));

const { FICHAS } = await import("../../src/sistemas/ficha/dados.ts");
const { colecao } = await import("../../src/data/banco.ts");
const { RELACOES } = await import("../../src/sistemas/relacionamentos.ts");
type Atributos = import("../../src/data/racas.ts").Atributos;

/** Os ids de demonstração (parecem ids do Discord só no formato). */
export const U = { akemi: "900000000000000001", rin: "900000000000000002", haru: "900000000000000003", sora: "900000000000000004", ren: "900000000000000005", yuki: "900000000000000006", mei: "900000000000000007" } as const;
/** A cor do trailer (rosa da casa). */
export const COR = 0xe58fb5;

const ficha = (u: string, nome: string, raca: string, sexo: string, genero: string, atributos: Atributos, potencial: Atributos, foto?: string) =>
  FICHAS.gravar(u, {
    usuario: u, nome, sexo, genero, origem: "oc", aparencia: foto ?? "", personalidade: "p", historia: "h", cidade: "tokyo", raca, idade: raca === "anjo" ? 220 : 24,
    atributos, potencial, aprovadaEm: "2026-11-01", aprovadaPor: "0",
  } as never);
ficha(U.akemi, "Akemi Kurogane", "demonio", "feminino", "mulher", { corpo: 7, destreza: 6, mental: 5, social: 6 }, { corpo: 15, destreza: 12, mental: 12, social: 12 }, "akemi.png");
ficha(U.rin, "Rin Hoshino", "anjo", "feminino", "mulher", { corpo: 4, destreza: 5, mental: 6, social: 7 }, { corpo: 9, destreza: 12, mental: 15, social: 15 }, "rin.png");
ficha(U.haru, "Haru Tanaka", "humano", "masculino", "homem", { corpo: 4, destreza: 4, mental: 3, social: 4 }, { corpo: 9, destreza: 9, mental: 9, social: 9 });
ficha(U.sora, "Sora Miyazaki", "feerico", "feminino", "mulher", { corpo: 2, destreza: 4, mental: 4, social: 5 }, { corpo: 6, destreza: 12, mental: 12, social: 12 });
ficha(U.ren, "Ren Ishikawa", "demi_humano", "masculino", "homem", { corpo: 5, destreza: 5, mental: 2, social: 3 }, { corpo: 15, destreza: 15, mental: 6, social: 9 });
ficha(U.yuki, "Yuki Amane", "elfo", "feminino", "nao-binario", { corpo: 2, destreza: 4, mental: 5, social: 3 }, { corpo: 6, destreza: 12, mental: 15, social: 9 });
ficha(U.mei, "Mei Sakuraba", "humano", "feminino", "mulher", { corpo: 3, destreza: 3, mental: 4, social: 4 }, { corpo: 9, destreza: 9, mental: 12, social: 12 });

const AFINIDADES = colecao<{ pontos: number }>("afinidades");
const par = (a: string, b: string) => [a, b].sort().join(":");
export const afinidade = (a: string, b: string, pontos: number) => AFINIDADES.gravar(par(a, b), { pontos });
export const relacao = (a: string, b: string, status: "amizade" | "interesse" | "namoro" | "noivado" | "casamento", pontos: number, extra: Record<string, unknown> = {}) => {
  afinidade(a, b, pontos);
  RELACOES.gravar(par(a, b), { status, desde: Date.now() - 20 * 86400e3, ...extra } as never);
};

// As relações da Akemi (além da Rin, que cada cena muda).
relacao(U.akemi, U.haru, "amizade", 640);
relacao(U.akemi, U.sora, "amizade", 380);
relacao(U.akemi, U.ren, "amizade", 210);
relacao(U.akemi, U.yuki, "amizade", 120);
// Outros casais (para o pódio dos ships).
relacao(U.haru, U.mei, "namoro", 560, { ship: "HaruMei" });
relacao(U.sora, U.ren, "interesse", 330, { ship: "SoRen" });

/** A imagem anexada de uma tela (o primeiro anexo que não é banner; ou o de nome `nome`). */
export function imagemDe(p: { files?: unknown[] }, nome?: string): Buffer {
  const arqs = (p.files ?? []) as { attachment: unknown; name?: string | null }[];
  const a = (nome ? arqs.find((f) => f.name === nome) : null) ?? arqs.find((f) => !String(f.name).startsWith("banner")) ?? arqs[0];
  if (!a || !Buffer.isBuffer(a.attachment)) throw new Error(`Tela sem imagem anexada (${arqs.map((f) => f.name).join(", ")})`);
  return a.attachment;
}
