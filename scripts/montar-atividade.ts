// Monta a página da Activity: web/cozinha/*.ts (+ o SDK do Discord) viram um arquivo só, web/publico/cozinha.js.
// O arquivo montado VAI para o Git (a Square Cloud não precisa montar nada: o bot só serve a pasta web/publico).
// tests/atividade.test.ts confere que ele está em dia com o código.
//
//   npm run atividade            (depois de mexer em web/cozinha/)
//   npm run atividade -- --ver   remonta sozinho a cada mudança (junto com o npm run atividade:demo)

import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SAIDA_DA_ATIVIDADE = path.join(RAIZ, "web", "publico", "cozinha.js");
export const OPCOES_DA_ATIVIDADE = {
  entryPoints: [path.join(RAIZ, "web", "cozinha", "main.ts")],
  bundle: true,
  format: "esm",
  target: ["chrome110", "safari16"],
  minify: true,
  legalComments: "none",
} satisfies esbuild.BuildOptions;

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const opcoes: esbuild.BuildOptions = { ...OPCOES_DA_ATIVIDADE, outfile: SAIDA_DA_ATIVIDADE, logLevel: "info" };
  if (process.argv.includes("--ver")) {
    await (await esbuild.context(opcoes)).watch();
    console.log("Remontando a cada mudança em web/cozinha/ (Ctrl+C para parar).");
  } else {
    await esbuild.build(opcoes);
  }
}
