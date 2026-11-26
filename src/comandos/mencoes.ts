// Menção clicável de comando (</perfil:123>): o Discord só dá o id ao registrar, então o bot guarda os ids
// quando registra (src/index.ts) e os textos escrevem o comando entre crases ("`/perfil`"). Sem o id (antes de
// registrar, nos testes), o texto fica como está.

const IDS = new Map<string, string>();

/** Guarda os ids devolvidos pelo registro dos comandos. */
export function lembrarComandos(lista: Iterable<{ id: string; name: string }>): void {
  IDS.clear();
  for (const c of lista) IDS.set(c.name, c.id);
}

/** Troca "`/nome`" e "`/nome grupo sub`" pela menção do comando registrado. */
export function mencionarComandos(texto: string): string {
  return texto.replace(/`\/([a-z0-9-]+(?: [a-z0-9-]+){0,2})`/g, (inteiro, caminho: string) => {
    const id = IDS.get(caminho.split(" ")[0]!);
    return id ? `</${caminho}:${id}>` : inteiro;
  });
}
