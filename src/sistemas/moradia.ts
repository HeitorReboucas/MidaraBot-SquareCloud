// Regras da MORADIA (pedido do dono, 25/11/2026). Catálogo e preços em src/data/moradias.ts; os canais do
// Discord em moradia-canais.ts; as telas (app 🏠 MidaraHome, painel da casa, hotel, dormitório) em moradia-telas.ts.
//
//   - Uma moradia de cada tipo por personagem (apartamento, casa, mansão). Alugar cobra a 1ª semana; comprar
//     cobra o preço inteiro (a mansão ainda paga IPTU semanal). Tudo da CONTA do MiBank para a reserva.
//   - Semana vencida sem saldo: 3 dias de atraso e a moradia é perdida (o baú volta para a mochila do dono).
//   - Vender o que foi comprado devolve 50% (da reserva). Devolver o alugado não devolve nada.
//   - Começa PRIVADA (só o dono, os moradores e os convidados entram). Moradores também descansam e usam o baú.
//   - Baú: guarda itens da mochila (veículo não), com espaço pela qualidade.
//   - Melhorar a qualidade: comprada paga a diferença; alugada passa a pagar o aluguel novo na próxima semana.
//   - Hotel: quarto por noite (1 a 7), pago ao caixa do hotel; renovar volta para o mesmo quarto.
//   - Estudante (dormitório): a equipe marca até o sistema de estudos existir.

import { colecao, transacao } from "../data/banco.ts";
import { itemPorId } from "../data/itens.ts";
import {
  CIDADES_DE_MORADIA, EMPRESA_DO_HOTEL, MAX_NOITES, MORADIAS, PARTE_DA_VENDA, QUALIDADES, QUARTOS, aluguelSemanal, iptuSemanal,
  precoDeCompra, type Qualidade, type TipoDeMoradia, type TipoDeQuarto,
} from "../data/moradias.ts";
import { SemSaldo, mover, saldoDaConta } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { MOCHILAS, mochilaDe, semEspaco, transferirVarias, type Item, type Mochila } from "./mochila.ts";

export type Modo = "aluguel" | "compra";

export interface Moradia {
  dono: string;
  tipo: TipoDeMoradia;
  qualidade: Qualidade;
  /** Chave da cidade do endereço. */
  cidade: string;
  modo: Modo;
  /** Só o dono, os moradores e os convidados entram. */
  privada: boolean;
  /** +18. No apartamento muda o canal do tópico; na casa e na mansão o próprio dono marca no canal. */
  adulta: boolean;
  moradores: string[];
  convidados: string[];
  bau: Item[];
  /** Canal (casa, mansão) ou tópico (apartamento) no Discord; null até ser criado. */
  canal: string | null;
  /** Próxima cobrança semanal (aluguel ou IPTU); 0 = não paga nada por semana. */
  vence: number;
  /** Desde quando a semana está atrasada. */
  atrasada?: number;
  desde: number;
}

/** id = "<dono>:<tipo>". */
export const MORADIAS_ = colecao<Moradia>("moradias");
export const ESTUDANTES = colecao<{ desde: number; por: string }>("estudantes");

/** `fechado`: o tópico já foi trancado pela rotina (pagar de novo grava sem ele). */
export interface Hospedagem { tipo: TipoDeQuarto; ate: number; topico: string | null; convidados: string[]; fechado?: boolean }
/** id = hóspede. Fica guardada depois de vencer: pagar de novo reabre o mesmo tópico. */
export const HOSPEDAGENS = colecao<Hospedagem>("hospedagens");

export const DIA = 24 * 60 * 60 * 1000;
export const SEMANA = 7 * DIA;
export const DIAS_DE_ATRASO = 3;

export type Resultado = { ok: true; frase: string } | { ok: false; erro: string };
const erro = (e: string) => ({ ok: false as const, erro: e });
const ienes = (n: number) => `M¥ ${n.toLocaleString("pt-BR")}`;
export const idDaMoradia = (dono: string, tipo: TipoDeMoradia) => `${dono}:${tipo}`;
export const moradiaDe = (dono: string, tipo: TipoDeMoradia) => MORADIAS_.pegar(idDaMoradia(dono, tipo));
export const moradiasDe = (dono: string) => MORADIAS_.todos().filter(([, m]) => m.dono === dono);
/** Onde a pessoa mora sem ser dona. */
export const ondeEMorador = (u: string) => MORADIAS_.todos().filter(([, m]) => m.moradores.includes(u));
export const moraEm = (u: string, m: Moradia) => m.dono === u || m.moradores.includes(u);
export const entraEm = (u: string, m: Moradia) => moraEm(u, m) || m.convidados.includes(u);
export const nomeDaMoradia = (m: Moradia) =>
  `${MORADIAS[m.tipo].emoji} ${MORADIAS[m.tipo].nome} de ${FICHAS.pegar(m.dono)?.nome ?? "alguém"}`;
export const cidadeDe = (m: Moradia) => CIDADES_DE_MORADIA.find((c) => c.chave === m.cidade)?.nome ?? m.cidade;
export const espacoDoBau = (m: Moradia) => MORADIAS[m.tipo].bau[m.qualidade];
export const ocupadoNoBau = (m: Moradia) => m.bau.reduce((s, x) => s + x.qtd, 0);
export const maxMoradores = (m: Moradia) => MORADIAS[m.tipo].moradores[m.qualidade];
/** Quanto a moradia cobra por semana agora (aluguel ou IPTU). */
export const semanalDe = (m: Moradia) => (m.modo === "aluguel" ? aluguelSemanal(m.tipo, m.qualidade) ?? 0 : iptuSemanal(m.tipo, m.qualidade));

function pagar(u: string, valor: number, descricao: string): void {
  mover(`banco:${u}`, "mibank", valor, "moradia", descricao);
}

/** Aluga ou compra. Paga da CONTA do MiBank (pelo celular). */
export function adquirir(u: string, tipo: TipoDeMoradia, qualidade: Qualidade, cidade: string, modo: Modo, agora = Date.now()): Resultado {
  if (!FICHAS.pegar(u)) return erro("Você ainda não tem ficha aprovada.");
  if (moradiaDe(u, tipo)) return erro(`Você já tem um(a) ${MORADIAS[tipo].nome.toLowerCase()}. É uma de cada tipo.`);
  if (!CIDADES_DE_MORADIA.some((c) => c.chave === cidade)) return erro("Escolha uma cidade.");
  const aluguel = aluguelSemanal(tipo, qualidade);
  if (modo === "aluguel" && aluguel === null) return erro(`${MORADIAS[tipo].nome} não se aluga: só compra.`);
  const valor = modo === "aluguel" ? aluguel! : precoDeCompra(tipo, qualidade);
  const semanal = modo === "aluguel" ? aluguel! : iptuSemanal(tipo, qualidade);
  try {
    transacao(() => {
      pagar(u, valor, `${modo === "aluguel" ? "Aluguel (1ª semana)" : "Compra"}: ${MORADIAS[tipo].nome} ${QUALIDADES[qualidade].nome}`);
      MORADIAS_.gravar(idDaMoradia(u, tipo), {
        dono: u, tipo, qualidade, cidade, modo, privada: true, adulta: false, moradores: [], convidados: [], bau: [], canal: null,
        vence: semanal ? agora + SEMANA : 0, desde: agora,
      });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro(`${e.message} Custa ${ienes(valor)} (na conta: ${ienes(saldoDaConta(u))}).`);
    throw e;
  }
  return { ok: true, frase: `${modo === "aluguel" ? "Alugado" : "Comprado"}: ${MORADIAS[tipo].emoji} ${MORADIAS[tipo].nome} ${QUALIDADES[qualidade].nome} por ${ienes(valor)}.` };
}

/** Melhora a qualidade (não dá para piorar). */
export function melhorar(u: string, tipo: TipoDeMoradia, nova: Qualidade): Resultado {
  const m = moradiaDe(u, tipo);
  if (!m) return erro("Você não tem essa moradia.");
  if (QUALIDADES[nova].fator <= QUALIDADES[m.qualidade].fator) return erro("Só dá para melhorar a qualidade.");
  try {
    transacao(() => {
      if (m.modo === "compra") pagar(u, precoDeCompra(tipo, nova) - precoDeCompra(tipo, m.qualidade), `Reforma: ${MORADIAS[tipo].nome} ${QUALIDADES[nova].nome}`);
      MORADIAS_.gravar(idDaMoradia(u, tipo), { ...m, qualidade: nova });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro(e.message);
    throw e;
  }
  return { ok: true, frase: m.modo === "compra" ? `Reformada para ${QUALIDADES[nova].nome}!` : `Agora é ${QUALIDADES[nova].nome}: o aluguel novo vale a partir da próxima semana.` };
}

/** Tira a moradia do dono (venda, devolução, despejo ou equipe): o baú volta para a mochila. Devolve o que era. */
export function desocupar(id: string): Moradia | null {
  const m = MORADIAS_.pegar(id);
  if (!m) return null;
  transacao(() => {
    const mochila = mochilaDe(m.dono);
    const itens = [...mochila.itens];
    for (const x of m.bau) {
      const ja = itens.find((y) => y.nome === x.nome);
      if (ja) ja.qtd += x.qtd;
      else itens.push({ ...x });
    }
    MOCHILAS.gravar(m.dono, { ...mochila, itens });
    MORADIAS_.apagar(id);
  });
  return m;
}

/** Vende (comprada: recebe 50% da reserva) ou devolve (alugada: nada volta). */
export function sair(u: string, tipo: TipoDeMoradia): Resultado & { moradia?: Moradia } {
  const m = moradiaDe(u, tipo);
  if (!m) return erro("Você não tem essa moradia.");
  const volta = m.modo === "compra" ? Math.floor(precoDeCompra(tipo, m.qualidade) * PARTE_DA_VENDA) : 0;
  try {
    transacao(() => {
      if (volta) mover("mibank", `banco:${u}`, volta, "moradia", `Venda: ${MORADIAS[tipo].nome}`);
      desocupar(idDaMoradia(u, tipo));
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro("O MiBank está sem reserva para comprar agora. Tente mais tarde.");
    throw e;
  }
  return { ok: true, frase: volta ? `Vendida: ${ienes(volta)} na sua conta. O baú voltou para a mochila.` : "Devolvida. O baú voltou para a mochila.", moradia: m };
}

/** Cobra as semanas vencidas. Devolve as moradias perdidas por atraso (o canal delas precisa sumir). */
export function cobrarMoradias(agora = Date.now()): { perdidas: Moradia[]; avisos: { dono: string; frase: string }[] } {
  const perdidas: Moradia[] = [];
  const avisos: { dono: string; frase: string }[] = [];
  for (const [id, m] of MORADIAS_.todos()) {
    if (!m.vence || agora < m.vence) continue;
    const valor = semanalDe(m);
    const oque = m.modo === "aluguel" ? "Aluguel" : "IPTU";
    try {
      pagar(m.dono, valor, `${oque} da semana: ${MORADIAS[m.tipo].nome}`);
      const { atrasada: _, ...resto } = m;
      MORADIAS_.gravar(id, { ...resto, vence: m.vence + SEMANA });
    } catch (e) {
      if (!(e instanceof SemSaldo)) throw e;
      const desde = m.atrasada ?? agora;
      if (agora - desde >= DIAS_DE_ATRASO * DIA) {
        const fora = desocupar(id);
        if (fora) {
          perdidas.push(fora);
          avisos.push({ dono: m.dono, frase: `🏚️ Você perdeu ${nomeDaMoradia(m)}: ${DIAS_DE_ATRASO} dias sem pagar o ${oque.toLowerCase()}. O baú voltou para a sua mochila.` });
        }
      } else if (!m.atrasada) {
        MORADIAS_.gravar(id, { ...m, atrasada: agora });
        avisos.push({ dono: m.dono, frase: `⚠️ O ${oque.toLowerCase()} de ${nomeDaMoradia(m)} (${ienes(valor)}) não passou: falta saldo na conta. Em ${DIAS_DE_ATRASO} dias sem pagar, você perde a moradia.` });
      }
    }
  }
  return { perdidas, avisos };
}

// ---------------- Moradores, convidados, privacidade ----------------

function doDono(u: string, tipo: TipoDeMoradia): Moradia | null {
  return moradiaDe(u, tipo);
}

export function adicionarMorador(u: string, tipo: TipoDeMoradia, alvo: string): Resultado {
  const m = doDono(u, tipo);
  if (!m) return erro("Só o dono escolhe os moradores.");
  if (alvo === u) return erro("Você já mora aqui.");
  if (!FICHAS.pegar(alvo)) return erro("Essa pessoa não tem personagem.");
  if (m.moradores.includes(alvo)) return erro("Já mora aqui.");
  if (m.moradores.length >= maxMoradores(m)) return erro(`Cabem ${maxMoradores(m)} moradores nesta qualidade.`);
  MORADIAS_.gravar(idDaMoradia(u, tipo), { ...m, moradores: [...m.moradores, alvo], convidados: m.convidados.filter((x) => x !== alvo) });
  return { ok: true, frase: `${FICHAS.pegar(alvo)!.nome} agora mora aqui.` };
}

export function convidar(u: string, tipo: TipoDeMoradia, alvo: string): Resultado {
  const m = doDono(u, tipo);
  if (!m) return erro("Só o dono convida.");
  if (alvo === u || m.moradores.includes(alvo) || m.convidados.includes(alvo)) return erro("Essa pessoa já entra aqui.");
  if (!FICHAS.pegar(alvo)) return erro("Essa pessoa não tem personagem.");
  if (m.convidados.length >= 25) return erro("Até 25 convidados: tire alguém antes.");
  MORADIAS_.gravar(idDaMoradia(u, tipo), { ...m, convidados: [...m.convidados, alvo] });
  return { ok: true, frase: `${FICHAS.pegar(alvo)!.nome} foi convidado(a).` };
}

/** Tira um morador ou convidado (o dono tira qualquer um; a pessoa pode sair sozinha). */
export function tirarPessoa(quem: string, dono: string, tipo: TipoDeMoradia, alvo: string): Resultado {
  const m = moradiaDe(dono, tipo);
  if (!m || (quem !== dono && quem !== alvo)) return erro("Só o dono tira alguém.");
  MORADIAS_.gravar(idDaMoradia(dono, tipo), { ...m, moradores: m.moradores.filter((x) => x !== alvo), convidados: m.convidados.filter((x) => x !== alvo) });
  return { ok: true, frase: `${FICHAS.pegar(alvo)?.nome ?? "A pessoa"} não entra mais.` };
}

export function mudar(u: string, tipo: TipoDeMoradia, campo: "privada" | "adulta", valor: boolean): Resultado {
  const m = doDono(u, tipo);
  if (!m) return erro("Só o dono muda isso.");
  if (campo === "adulta" && tipo !== "apartamento") return erro("Na casa e na mansão, você mesmo marca o +18 nas configurações do canal.");
  MORADIAS_.gravar(idDaMoradia(u, tipo), { ...m, [campo]: valor });
  return { ok: true, frase: campo === "privada" ? (valor ? "Agora é privada." : "Agora é aberta a visitas.") : valor ? "Agora é +18." : "Não é mais +18." };
}

export const gravarCanal = (dono: string, tipo: TipoDeMoradia, canal: string | null) => {
  const m = moradiaDe(dono, tipo);
  if (m) MORADIAS_.gravar(idDaMoradia(dono, tipo), { ...m, canal });
};

// ---------------- Baú ----------------

/** Guarda `qtd` do item `nome` da mochila no baú (dono ou morador). */
export function guardar(u: string, dono: string, tipo: TipoDeMoradia, nome: string, qtd: number): Resultado {
  const m = moradiaDe(dono, tipo);
  if (!m || !moraEm(u, m)) return erro("Só quem mora aqui usa o baú.");
  const item = mochilaDe(u).itens.find((x) => x.nome === nome);
  if (!item) return erro("Esse item não está na sua mochila.");
  if (itemPorId(item.id)?.veiculo) return erro("Veículo não cabe no baú.");
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > item.qtd) return erro(`Escolha de 1 a ${item.qtd}.`);
  if (ocupadoNoBau(m) + qtd > espacoDoBau(m)) return erro(`O baú está cheio: ${ocupadoNoBau(m)}/${espacoDoBau(m)}.`);
  return transacao(() => {
    const r = transferirVarias(mochilaDe(u), { itens: m.bau }, [{ tipo: "item", nome, qtd }]);
    if (!r.ok) return erro(r.erro);
    MOCHILAS.gravar(u, r.de);
    MORADIAS_.gravar(idDaMoradia(dono, tipo), { ...m, bau: r.para.itens });
    return { ok: true as const, frase: `Guardado: ${qtd}× ${nome}.` };
  });
}

export function retirar(u: string, dono: string, tipo: TipoDeMoradia, nome: string, qtd: number): Resultado {
  const m = moradiaDe(dono, tipo);
  if (!m || !moraEm(u, m)) return erro("Só quem mora aqui usa o baú.");
  const item = m.bau.find((x) => x.nome === nome);
  if (!item) return erro("Esse item não está no baú.");
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > item.qtd) return erro(`Escolha de 1 a ${item.qtd}.`);
  return transacao(() => {
    const antes = mochilaDe(u);
    const r = transferirVarias({ itens: m.bau } as Mochila, antes, [{ tipo: "item", nome, qtd }]);
    if (!r.ok) return erro(r.erro);
    const cheio = semEspaco(u, antes, r.para);
    if (cheio) return erro(cheio);
    MOCHILAS.gravar(u, r.para);
    MORADIAS_.gravar(idDaMoradia(dono, tipo), { ...m, bau: r.de.itens });
    return { ok: true as const, frase: `Retirado: ${qtd}× ${nome}.` };
  });
}

// ---------------- Hotel ----------------

export const hospedagemDe = (u: string) => HOSPEDAGENS.pegar(u);
export const hospedado = (u: string, agora = Date.now()) => (hospedagemDe(u)?.ate ?? 0) > agora;

/** Aluga (ou renova) um quarto. Renovar antes de vencer soma as noites. */
export function alugarQuarto(u: string, tipo: TipoDeQuarto, noites: number, de: "carteira" | "banco", agora = Date.now()): Resultado {
  if (!FICHAS.pegar(u)) return erro("Você ainda não tem ficha aprovada.");
  if (!Number.isInteger(noites) || noites < 1 || noites > MAX_NOITES) return erro(`De 1 a ${MAX_NOITES} noites.`);
  const valor = QUARTOS[tipo].noite * noites;
  const h = hospedagemDe(u);
  try {
    transacao(() => {
      mover(`${de}:${u}`, `empresa:${EMPRESA_DO_HOTEL}`, valor, "hotel", `Hotel Lumière: ${noites} noite(s), quarto ${QUARTOS[tipo].nome}`);
      const base = h && h.ate > agora ? h.ate : agora;
      HOSPEDAGENS.gravar(u, { tipo, ate: base + noites * DIA, topico: h?.topico ?? null, convidados: h?.convidados ?? [] });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro(`${e.message} Custa ${ienes(valor)}.`);
    throw e;
  }
  return { ok: true, frase: `Quarto ${QUARTOS[tipo].nome} por ${noites} noite(s): ${ienes(valor)}.` };
}

/** Hóspedes cujo prazo acabou e o tópico ainda está aberto (a rotina tranca). */
export const hospedagensVencidas = (agora = Date.now()) => HOSPEDAGENS.todos().filter(([, h]) => h.ate <= agora && h.topico && !h.fechado);

// ---------------- Estudante ----------------

export const ehEstudante = (u: string) => !!ESTUDANTES.pegar(u);
