// UMA cópia do bot no ar: duas ligadas respondem o mesmo clique e brigam pelo banco.
// dados/bot.pid guarda o processo que está no ar; esta regra diz se o número salvo é MESMO outro bot.
//
// Na Square Cloud o container reinicia e o arquivo fica: o número salvo pode ter sido reaproveitado
// por outro programa (ex.: o shell que inicia o bot, o pai deste processo). Então só conta como
// "outro bot" se estiver vivo, não for este processo nem o pai, e (no Linux, que tem /proc) se a
// linha de comando dele for a do bot (`index.ts`).

import { readFileSync } from "node:fs";

export interface Ambiente {
  eu: number;
  pai: number;
  vivo(pid: number): boolean;
  /** Linha de comando do processo (Linux: /proc/<pid>/cmdline); null se não dá para saber. */
  comando(pid: number): string | null;
}

export function ehOutroBot(pid: number, amb: Ambiente): boolean {
  if (!Number.isInteger(pid) || pid <= 0 || pid === amb.eu || pid === amb.pai) return false;
  if (!amb.vivo(pid)) return false;
  const cmd = amb.comando(pid);
  return cmd === null ? true : /index\.ts/.test(cmd); // sem /proc (Windows): confia que está vivo
}

export const AMBIENTE_REAL: Ambiente = {
  eu: process.pid,
  pai: process.ppid,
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
      return readFileSync(`/proc/${pid}/cmdline`, "utf8").replace(/\0/g, " ");
    } catch {
      return null;
    }
  },
};
