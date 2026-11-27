// Ver a cozinha da Activity num navegador comum, sem o Discord: liga só o site (sem o bot), com um banco em memória
// e o login de mentira "demo". Cada vez que a página abre (ou recarrega), começa um teste de uma receita, na tela inicial.
// Para ver uma etapa: `-- gyudon` repete a mesma receita (as etapas são sorteadas a cada vez).
//
//   npm run atividade:demo                 receita sorteada, em http://localhost:5173
//   npm run atividade:demo -- gyudon       uma receita (o id do prato: refeicao_caseira, curry_caseiro, nabe...)
//   http://localhost:5173/?etapa=fogo      começa direto numa etapa (cesta, cortar, panela, temperar, fogo, frigideira)
//   http://localhost:5173/?quem=ana        outra aba entra como "Ana" na mesma sala (não começa receita): para a dupla
//
// Não toca no dados/midara.db nem no Discord.

process.env.MIDARA_BANCO = ":memory:";
process.env.ATIVIDADE_DEMO = "1";
process.env.ATIVIDADE_PORTA ??= "5173";
process.env.HOST ??= "127.0.0.1";
delete process.env.PORT;

const { RECEITAS } = await import("../src/data/comodos.ts");
const { comecarTesteNaAtividade } = await import("../src/atividade/cozinha.ts");
const { atender, USUARIO_DEMO } = await import("../src/atividade/servidor.ts");
const { PARTIDAS } = await import("../src/sistemas/minigames/motor.ts");
const { createServer } = await import("node:http");

const pedida = process.argv[2];
if (pedida && !RECEITAS.some((r) => r.item === pedida)) {
  console.error(`Não existe a receita "${pedida}". Existem: ${RECEITAS.map((r) => r.item).join(", ")}.`);
  process.exit(1);
}
const ETAPAS = ["cesta", "cortar", "panela", "temperar", "fogo", "frigideira"];
const novoTeste = (etapa: string | null) => {
  const item = pedida ?? RECEITAS[Math.floor(Math.random() * RECEITAS.length)]!.item;
  const p = comecarTesteNaAtividade(USUARIO_DEMO, `cozinha_${item}`)!;
  // A 1ª rodada na etapa pedida (os dados de todas as etapas já vêm sorteados).
  if (etapa && ETAPAS.includes(etapa)) {
    const d = p.dados as { etapas: string[] };
    PARTIDAS.gravar(USUARIO_DEMO, { ...p, dados: { ...d, etapas: [etapa, ...d.etapas.slice(1)] } });
  }
  console.log(`Nova partida: ${item}${etapa ? ` (começando em ${etapa})` : ""}`);
};

const porta = Number(process.env.ATIVIDADE_PORTA);
createServer((req, res) => {
  // Abrir (ou recarregar) a página começa uma receita nova.
  const url = new URL(req.url ?? "/", "http://demo");
  if (url.pathname === "/" && !url.searchParams.has("quem")) novoTeste(url.searchParams.get("etapa"));
  atender(req, res).catch((e) => {
    console.error(e);
    res.writeHead(500).end();
  });
}).listen(porta, process.env.HOST, () => console.log(`Cozinha de demonstração em http://localhost:${porta} (Ctrl+C para parar).`));
