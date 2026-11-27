// 💞 OS MOMENTOS do casal em imagem (pedido do dono, 27/11/2026): monta os dados de src/ui/momento-imagem.ts.
//   - pedido enviado (💌), pedido aceito (o status novo; o casamento com o arco de flores), encontro (convite e confirmado,
//     com os corações das respostas) e nascimento (o bebê com a raça).
//   - O casamento e o nascimento também viram a FOTO da notícia automática do MiNews (`momento` na notícia; a rotina que posta
//     desenha antes de mandar ao canal: `fotoDoMomento`).

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { racaPorChave } from "../data/racas.ts";
import { desenharMomento, type Momento } from "../ui/momento-imagem.ts";
import { afinidadeEntre } from "./afinidade.ts";
import { NOTICIAS, type Noticia } from "./celular/dados.ts";
import { FICHAS, caminhoDaImagem } from "./ficha/dados.ts";
import { STATUS, TROCAS_DO_ENCONTRO, nomeDoShip, relacaoEntre, type Status } from "./relacionamentos.ts";

const nomeDe = (u: string) => FICHAS.pegar(u)?.nome ?? "Alguém";
const pessoa = (u: string) => ({ nome: nomeDe(u), foto: caminhoDaImagem(FICHAS.pegar(u)?.aparencia), emoji: racaPorChave(FICHAS.pegar(u)?.raca)?.emoji });
const hoje = (agora = Date.now()) => new Date(agora).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
const hora = (ms: number) => new Date(ms).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const shipDe = (a: string, b: string) => relacaoEntre(a, b)?.ship ?? nomeDoShip(a, b);

/** O que cada status diz quando chega. */
const CHEGOU: Record<Status, { titulo: (a: string, b: string) => string; sub: string }> = {
  amizade: { titulo: () => "Agora vocês são amigos!", sub: "a afinidade sobe com presentes, RP juntos, encontros e MiChat" },
  interesse: { titulo: () => "Rolou um interesse!", sub: "o próximo passo é o namoro (afinidade 400)" },
  namoro: { titulo: () => "Agora vocês namoram!", sub: "o ship de vocês já tem nome (os dois podem mudar)" },
  noivado: { titulo: () => "Noivos!", sub: "a Aliança foi entregue ・ o casamento pede 3 dias de noivado" },
  casamento: { titulo: (a, b) => `${a} e ${b} se casaram!`, sub: "a notícia saiu no MiNews ・ escolham o sobrenome da família" },
};

export function momentoDoPedido(de: string, para: string, tipo: Status, esperando: readonly string[]): Momento {
  const s = STATUS[tipo];
  return {
    tipo: "pedido", emoji: "💌", selo: `PEDIDO: ${s.nome.toUpperCase()}`,
    titulo: `${s.acao}: pedido enviado`,
    sub: `esperando o sim de ${esperando.map(nomeDe).join(", ")} ・ a resposta chega pelo MiChat`,
    esquerda: pessoa(de), direita: pessoa(para),
    pilulas: [{ emoji: s.emoji, texto: s.nome }, { emoji: "💗", texto: `afinidade ${afinidadeEntre(de, para)}` }],
  };
}

export function momentoDoStatus(a: string, b: string, status: Status, agora = Date.now()): Momento {
  const s = STATUS[status];
  return {
    tipo: status === "casamento" ? "casamento" : "status", emoji: s.emoji, selo: s.nome.toUpperCase(),
    titulo: CHEGOU[status].titulo(nomeDe(a), nomeDe(b)), sub: CHEGOU[status].sub,
    esquerda: pessoa(a), direita: pessoa(b),
    pilulas: [
      ...(s.romance ? [{ emoji: "💘", texto: shipDe(a, b) }] : []),
      { emoji: "💗", texto: `afinidade ${afinidadeEntre(a, b)}` },
      { emoji: "📅", texto: hoje(agora) },
    ],
  };
}

export function momentoDoEncontro(de: string, para: string, lugar: string, aceito: boolean, trocas: number, ate: number): Momento {
  return {
    tipo: "encontro", emoji: "🌸", selo: aceito ? "ENCONTRO MARCADO" : "CONVITE PARA UM ENCONTRO",
    titulo: lugar,
    sub: aceito
      ? `troquem RP lá, um respondendo ao outro: ${TROCAS_DO_ENCONTRO} respostas de cada = afinidade e XP para os dois`
      : `esperando ${nomeDe(para)} aceitar ・ o convite vale até as ${hora(ate)}`,
    esquerda: pessoa(de), direita: pessoa(para),
    ...(aceito ? { trocas: { feitas: trocas, total: TROCAS_DO_ENCONTRO } } : {}),
    pilulas: [{ emoji: "🕐", texto: `até as ${hora(ate)}` }, { emoji: "💗", texto: `afinidade ${afinidadeEntre(de, para)}` }],
  };
}

export function momentoDoNascimento(a: string, b: string, raca: string, sobrenome?: string, agora = Date.now()): Momento {
  const r = racaPorChave(raca);
  return {
    tipo: "nascimento", emoji: "👶", selo: "NASCEU!",
    titulo: sobrenome ? `Um bebê na família ${sobrenome}` : `O bebê de ${nomeDe(a)} e ${nomeDe(b)}`,
    sub: "a vaga espera em 💞 Relações → 👶 Filhos esperando: alguém de nível 10+ pode assumir",
    esquerda: pessoa(a), direita: pessoa(b),
    bebe: { emoji: r?.emoji ?? "👶", raca: r?.nome ?? "?" },
    pilulas: [{ emoji: "📅", texto: hoje(agora) }, ...(sobrenome ? [{ emoji: "🏷️", texto: sobrenome }] : [])],
  };
}

export const imagemDoMomento = (cor: number, m: Momento) => desenharMomento(cor, m);

// ---------------- A foto das notícias automáticas ----------------

/** O que a notícia automática guarda para desenhar a foto (casamento e nascimento). */
export interface MomentoDaNoticia { tipo: "casamento" | "nascimento"; a: string; b: string; raca?: string; sobrenome?: string }
const PASTA_NEWS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "dados", "news");
/** Rosa da casa (a notícia é do servidor, não de uma pessoa). */
const COR_DA_NOTICIA = 0xd9659f;

/** Desenha a foto da notícia (dados/news/<id>.webp) e grava; se falhar, a notícia segue sem foto. */
export async function fotoDoMomento(id: string, n: Noticia): Promise<Noticia> {
  const m = n.momento;
  if (!m || n.foto) return n;
  try {
    const momento = m.tipo === "casamento" ? momentoDoStatus(m.a, m.b, "casamento", n.em) : momentoDoNascimento(m.a, m.b, m.raca ?? "humano", m.sobrenome, n.em);
    mkdirSync(PASTA_NEWS, { recursive: true });
    writeFileSync(path.join(PASTA_NEWS, `${id}.webp`), await desenharMomento(COR_DA_NOTICIA, momento));
    return NOTICIAS.gravar(id, { ...n, foto: `${id}.webp` });
  } catch (e) {
    console.error("Foto do momento:", e);
    return n;
  }
}
