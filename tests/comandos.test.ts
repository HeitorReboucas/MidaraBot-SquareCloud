// Comandos de barra montam sem erro e seguem a regra: tudo é subcomando de um grupo
// (exceções: os comandos simples de membro, pedido do dono, que só pedem a pessoa).
// O banco guarda e lê documentos (em memória).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.MIDARA_BANCO = ":memory:";

test("todo comando é /raiz grupo subcomando e monta sem erro", async () => {
  const { COMANDOS, comandosEmJson } = await import("../src/comandos/index.ts");
  const json = comandosEmJson();
  assert.equal(json.length, COMANDOS.length);
  for (const c of json) {
    if (["perfil", "dar", "trocar", "celular", "guia", "premium", "mapa", "combate", "ping"].includes(c.name)) continue; // exceções: comandos simples de membro
    assert.ok(c.options?.length, `/${c.name} sem grupos`);
    for (const g of c.options ?? []) {
      assert.equal(g.type, 2, `/${c.name} ${g.name}: opção solta na raiz (tem que ser grupo)`);
      assert.ok("options" in g && g.options?.length, `/${c.name} ${g.name} sem subcomandos`);
    }
  }
  assert.deepEqual(json.map((c) => c.name), ["admin", "admin-economia", "admin-mundo", "perfil", "dar", "trocar", "celular", "guia", "premium", "mapa", "combate", "ping"]);
  for (const nome of ["dar", "trocar", "celular", "guia", "mapa", "combate"]) assert.equal(json.find((c) => c.name === nome)!.default_member_permissions, undefined, `/${nome} é para todo membro`);
  const ping = json.find((c) => c.name === "ping")!;
  assert.equal(ping.default_member_permissions, undefined, "/ping é para todo membro");
  const perfil = json.find((c) => c.name === "perfil")!;
  assert.equal(perfil.default_member_permissions, undefined, "/perfil é para todo membro");
  // Comando de membro pede só o necessário (a pessoa); item, quantidade etc. ficam no container (pedido do dono).
  for (const nome of ["perfil", "dar", "trocar"]) assert.deepEqual(json.find((c) => c.name === nome)!.options?.map((o) => o.name), ["usuario"], `/${nome}`);
  assert.deepEqual(json.find((c) => c.name === "celular")!.options ?? [], [], "/celular não pede nada: tudo é no celular");
  assert.deepEqual(json.find((c) => c.name === "guia")!.options ?? [], [], "/guia não pede nada: tudo é no menu");
  assert.deepEqual(json.find((c) => c.name === "mapa")!.options ?? [], [], "/mapa não pede nada: o lugar é o canal");
  assert.deepEqual(json.find((c) => c.name === "combate")!.options?.map((o) => o.name), ["usuario"], "/combate só pede quem desafiar");
});

test("opções obrigatórias vêm antes das opcionais (senão o Discord recusa TODOS os comandos)", async () => {
  const { comandosEmJson } = await import("../src/comandos/index.ts");
  type Op = { name: string; type: number; required?: boolean; options?: Op[] };
  const conferir = (caminho: string, ops: Op[] = []) => {
    const folhas = ops.filter((o) => o.type !== 1 && o.type !== 2);
    const primeiraOpcional = folhas.findIndex((o) => !o.required);
    if (primeiraOpcional >= 0) assert.ok(folhas.slice(primeiraOpcional).every((o) => !o.required), `${caminho}: obrigatória depois de opcional`);
    for (const o of ops) if (o.type === 1 || o.type === 2) conferir(`${caminho} ${o.name}`, o.options);
  };
  for (const c of comandosEmJson() as unknown as Op[]) conferir(`/${c.name}`, c.options);
});

test("comandos da equipe são diretos: nada de painel, toda ação pede motivo, e cada raiz cabe no limite do Discord", async () => {
  const { comandosEmJson } = await import("../src/comandos/index.ts");
  type Op = { name: string; description?: string; value?: unknown; required?: boolean; options?: Op[]; choices?: Op[] };
  for (const nome of ["admin", "admin-economia", "admin-mundo"]) {
  const admin = comandosEmJson().find((c) => c.name === nome) as unknown as Op;
  // Só olhar não precisa de motivo; editar ficha abre o formulário, que já pede o motivo.
  // "testar": a equipe joga um minigame para ver como é, sem mudar nada.
  const semMotivo = new Set(["ver", "pessoa", "pendentes", "auditoria", "atualizar-cartao", "editar", "testar"]);
  for (const g of admin.options ?? []) {
    for (const s of g.options ?? []) {
      assert.notEqual(s.name, "painel", `/${nome} ${g.name} painel: comando de admin é direto (pedido do dono)`);
      if (semMotivo.has(s.name)) continue;
      assert.ok(s.options?.some((o) => o.name === "motivo" && o.required), `/${nome} ${g.name} ${s.name} sem motivo obrigatório`);
    }
  }
  // O Discord recusa o comando se nomes + descrições + escolhas passarem de 8000 caracteres.
  const conta = (o: Op): number => o.name.length + (o.description?.length ?? 0) + (o.value !== undefined ? String(o.value).length : 0)
    + (o.options ?? []).reduce((s, x) => s + conta(x), 0) + (o.choices ?? []).reduce((s, x) => s + conta(x), 0);
  assert.ok(conta(admin) <= 8000, `/${nome} tem ${conta(admin)} caracteres (máximo 8000): encurte as descrições`);
  }
});

test("banco guarda, lista e apaga documentos", async () => {
  const { colecao } = await import("../src/data/banco.ts");
  const c = colecao<{ n: number }>("teste");
  c.gravar("a", { n: 1 });
  c.gravar("b", { n: 2 });
  c.gravar("a", { n: 3 });
  assert.deepEqual(c.pegar("a"), { n: 3 });
  assert.equal(c.todos().length, 2);
  // A data da última gravação (é ela que decide o tópico "parado há 2 h").
  const [, , quando] = c.todosComData().find(([id]) => id === "a")!;
  assert.ok(Math.abs(Date.now() - quando) < 5000);
  c.apagar("a");
  assert.equal(c.pegar("a"), null);
});

test("/ping: tempo ligado e qualidade em texto", async () => {
  const { tempoLigado, qualidade } = await import("../src/comandos/ping.ts");
  assert.equal(tempoLigado(20), "20 s");
  assert.equal(tempoLigado(45 * 60), "45 min");
  assert.equal(tempoLigado(3 * 3600 + 12 * 60), "3 h 12 min");
  assert.equal(tempoLigado(2 * 86_400 + 5 * 3600), "2 d 5 h");
  assert.equal(qualidade(80), "🟢 rápido");
  assert.equal(qualidade(300), "🟡 normal");
  assert.equal(qualidade(900), "🔴 lento");
});
