// UMA cópia do bot no ar: duas ligadas respondem o mesmo clique e brigam pelo banco.
// dados/bot.pid guarda o processo que está no ar; esta regra diz se o número salvo é MESMO outro bot.
//
// Na Square Cloud o container reinicia e o arquivo fica: o número salvo pode ter sido reaproveitado
// por outro programa, inclusive pelos que iniciam o bot (shell, supervisor), cuja linha de comando
// também tem "index.ts". Então só conta como "outro bot" se estiver vivo, não for este processo nem
// NENHUM dos que estão acima dele, e (no Linux, que tem /proc) se a linha de comando for a do bot.

import { readFileSync } from "node:fs";

export interface Ambiente {
  eu: number;
  /** Os processos acima deste (pai, avô...): nunca são "outro bot". */
  acima: readonly number[];
  vivo(pid: number): boolean;
  /** Linha de comando do processo (Linux: /proc/<pid>/cmdline); null se não dá para saber. */
  comando(pid: number): string | null;
}

export function ehOutroBot(pid: number, amb: Ambiente): boolean {
  if (!Number.isInteger(pid) || pid <= 0 || pid === amb.eu || amb.acima.includes(pid)) return false;
  if (!amb.vivo(pid)) return false;
  const cmd = amb.comando(pid);
  return cmd === null ? true : /index\.ts/.test(cmd); // sem /proc (Windows): confia que está vivo
}

/** Pai de um processo pelo /proc (Linux); null se não dá para saber. */
function paiDe(pid: number): number | null {
  try {
    // /proc/<pid>/stat: "pid (nome) estado ppid ..."; o nome pode ter espaço, então corta no último ")".
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    const ppid = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
    return Number.isInteger(ppid) && ppid > 0 ? ppid : null;
  } catch {
    return null;
  }
}

/** Os processos acima deste: o pai do Node e, no Linux, a cadeia inteira até o topo. */
function processosAcima(): number[] {
  const lista = [process.ppid];
  for (let p = paiDe(process.ppid); p && !lista.includes(p) && lista.length < 64; p = paiDe(p)) lista.push(p);
  return lista;
}

export const AMBIENTE_REAL: Ambiente = {
  eu: process.pid,
  acima: processosAcima(),
  vivo(pid) {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  },
  comando(pid) {
    try {
      return readFileSync(`/proc/${pid}/cmdline`, "utf8").replace(/\0/g, " ").trim();
    } catch {
      return null;
    }
  },
};
