// Onde a ficha guarda as coisas: coleções no banco (src/data/banco.ts) e as imagens
// de aparência em dados/imagens/ (o link do Discord expira; o arquivo não).

import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AttachmentBuilder, type Attachment } from "discord.js";
import { colecao } from "../../data/banco.ts";
import { chavePersonagem, parecidos, type AparenciaEmUso, type Ficha, type Rascunho, type Rolagem } from "./regras.ts";

export const FICHAS = colecao<Ficha>("fichas");
export const RASCUNHOS = colecao<Rascunho>("rascunhos");
export const ROLAGENS = colecao<Rolagem>("rolagens");
/** id = chave do personagem. */
export const APARENCIAS = colecao<AparenciaEmUso>("aparencias");
/** Nome que a staff juntou a outro: id = chave apelido, valor = chave principal. */
export const APELIDOS = colecao<{ alvo: string; nome: string }>("apelidos");
/** Última mensagem no servidor (para a inatividade da aparência). */
export const ATIVIDADE = colecao<{ ultima: number; avisado?: boolean }>("atividade");
/** Valores soltos (ex.: ids das mensagens da lista de aparências). */
export const GERAL = colecao<unknown>("geral");

// ---------------- Personagem de outra obra ----------------

/** Chave final do personagem, seguindo os apelidos que a staff juntou. */
export function chaveFinal(nome: string): string {
  let chave = chavePersonagem(nome);
  for (let i = 0; i < 5; i++) {
    const ap = APELIDOS.pegar(chave);
    if (!ap) break;
    chave = ap.alvo;
  }
  return chave;
}

export interface Uso {
  usuario: string;
  personagem: string;
  obra: string;
  chave: string;
  /** true: ainda está na análise da staff (rascunho enviado). */
  pendente: boolean;
}

/** Todo uso de personagem de outra obra: fichas aprovadas e fichas na análise. */
export function usos(): Uso[] {
  const lista: Uso[] = APARENCIAS.todos().map(([chave, a]) => ({ usuario: a.usuario, personagem: a.personagem, obra: a.obra, chave, pendente: false }));
  for (const [, r] of RASCUNHOS.todos()) {
    if (r.status === "pendente" && r.origem === "obra" && r.chavePersonagem && r.personagem) {
      lista.push({ usuario: r.usuario, personagem: r.personagem, obra: r.obra ?? "", chave: r.chavePersonagem, pendente: true });
    }
  }
  return lista;
}

/** Quem já usa EXATAMENTE este personagem (fora a própria pessoa). */
export function donoDe(chave: string, exceto: string): Uso | null {
  return usos().find((u) => u.chave === chave && u.usuario !== exceto) ?? null;
}

/** Personagens com nome parecido (podem ser o mesmo): a staff confere. */
export function parecidosCom(chave: string, exceto: string): Uso[] {
  return usos().filter((u) => u.usuario !== exceto && u.chave !== chave && parecidos(u.chave, chave));
}

// ---------------- Imagens ----------------

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
/** `MIDARA_IMAGENS` troca a pasta (o trailer usa as fotos de demonstração sem tocar nas de verdade). */
const PASTA_IMAGENS = process.env.MIDARA_IMAGENS ?? path.join(RAIZ, "dados", "imagens");
const TIPOS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
export const IMAGEM_MAX_MB = 8;

/** Baixa a imagem enviada no formulário e guarda. Devolve o nome do arquivo. */
export async function salvarImagem(usuario: string, anexo: Attachment): Promise<string> {
  const tipo = (anexo.contentType ?? "").split(";")[0]!.trim();
  const ext = TIPOS[tipo];
  if (!ext) throw new Error("A imagem precisa ser **PNG, JPG, WEBP ou GIF**.");
  if (anexo.size > IMAGEM_MAX_MB * 1024 * 1024) throw new Error(`A imagem passou de **${IMAGEM_MAX_MB} MB**. Envie uma menor.`);
  const resposta = await fetch(anexo.url);
  if (!resposta.ok) throw new Error("Não consegui baixar a imagem. Tente enviar de novo.");
  mkdirSync(PASTA_IMAGENS, { recursive: true });
  const nome = `${usuario}-${Date.now()}.${ext}`;
  writeFileSync(path.join(PASTA_IMAGENS, nome), Buffer.from(await resposta.arrayBuffer()));
  return nome;
}

/** Caminho da imagem guardada; null se não tem ou sumiu. */
export function caminhoDaImagem(nome: string | undefined): string | null {
  if (!nome) return null;
  const caminho = path.join(PASTA_IMAGENS, path.basename(nome));
  return existsSync(caminho) ? caminho : null;
}

/** Anexo da imagem guardada, com um nome fixo para usar em `attachment://`. null se sumiu. */
export function anexoDaImagem(nome: string | undefined, como = "aparencia"): { arquivo: AttachmentBuilder; url: string } | null {
  if (!nome) return null;
  const caminho = path.join(PASTA_IMAGENS, path.basename(nome));
  if (!existsSync(caminho)) return null;
  const arq = `${como}${path.extname(nome)}`;
  return { arquivo: new AttachmentBuilder(readFileSync(caminho), { name: arq }), url: `attachment://${arq}` };
}

/** Apaga a imagem, se nenhuma ficha nem rascunho usa mais. */
export function apagarImagemSemUso(nome: string | undefined): void {
  if (!nome) return;
  const emUso = FICHAS.todos().some(([, f]) => f.aparencia === nome) || RASCUNHOS.todos().some(([, r]) => r.aparencia === nome);
  if (emUso) return;
  try {
    unlinkSync(path.join(PASTA_IMAGENS, path.basename(nome)));
  } catch {
    // já não existia
  }
}
