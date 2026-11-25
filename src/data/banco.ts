// Banco do bot: SQLite que já vem no Node (`node:sqlite`), em dados/midara.db (não versionado).
//
// Por enquanto é um guarda-documentos: cada COLEÇÃO guarda objetos JSON por id
// (ficha, rascunho, aparência em uso...). Os tipos de cada documento ficam junto do
// sistema que o usa. A economia, quando vier, ganha tabelas próprias aqui.
//
// MIDARA_BANCO=":memory:" usa um banco em memória (testes).

import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const ARQUIVO_BANCO = process.env.MIDARA_BANCO ?? path.join(RAIZ, "dados", "midara.db");

let aberto: DatabaseSync | null = null;

export function banco(): DatabaseSync {
  if (aberto) return aberto;
  if (ARQUIVO_BANCO !== ":memory:") mkdirSync(path.dirname(ARQUIVO_BANCO), { recursive: true });
  const db = new DatabaseSync(ARQUIVO_BANCO);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS docs (
      colecao TEXT NOT NULL,
      id TEXT NOT NULL,
      dados TEXT NOT NULL,
      atualizado INTEGER NOT NULL,
      PRIMARY KEY (colecao, id)
    );
  `);
  aberto = db;
  return db;
}

export interface Colecao<T> {
  pegar(id: string): T | null;
  gravar(id: string, valor: T): T;
  apagar(id: string): void;
  todos(): [id: string, valor: T][];
  /** Como `todos`, com a hora (ms) da última gravação de cada um. */
  todosComData(): [id: string, valor: T, gravadoEm: number][];
}

/**
 * Roda `fn` numa transação: ou tudo grava, ou nada (erro desfaz). Use para mexer em mais de um
 * documento de uma vez (ex.: dinheiro saindo de um e entrando em outro). `fn` é síncrona, como o banco.
 */
let dentroDeTransacao = false;

export function transacao<T>(fn: () => T): T {
  // Aninhada (ex.: mover dinheiro dentro de outra transação): roda dentro da de fora; um erro desfaz tudo.
  if (dentroDeTransacao) return fn();
  const db = banco();
  db.exec("BEGIN IMMEDIATE");
  dentroDeTransacao = true;
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  } finally {
    dentroDeTransacao = false;
  }
}

/** Coleção de documentos JSON (ex.: `colecao<Ficha>("fichas")`). */
export function colecao<T>(nome: string): Colecao<T> {
  const ler = (dados: unknown) => JSON.parse(String(dados)) as T;
  return {
    pegar(id) {
      const linha = banco().prepare("SELECT dados FROM docs WHERE colecao = ? AND id = ?").get(nome, id);
      return linha ? ler(linha.dados) : null;
    },
    gravar(id, valor) {
      banco()
        .prepare("INSERT INTO docs (colecao, id, dados, atualizado) VALUES (?, ?, ?, ?) ON CONFLICT (colecao, id) DO UPDATE SET dados = excluded.dados, atualizado = excluded.atualizado")
        .run(nome, id, JSON.stringify(valor), Date.now());
      return valor;
    },
    apagar(id) {
      banco().prepare("DELETE FROM docs WHERE colecao = ? AND id = ?").run(nome, id);
    },
    todos() {
      return banco()
        .prepare("SELECT id, dados FROM docs WHERE colecao = ? ORDER BY atualizado")
        .all(nome)
        .map((l) => [String(l.id), ler(l.dados)]);
    },
    todosComData() {
      return banco()
        .prepare("SELECT id, dados, atualizado FROM docs WHERE colecao = ? ORDER BY atualizado")
        .all(nome)
        .map((l) => [String(l.id), ler(l.dados), Number(l.atualizado)]);
    },
  };
}
