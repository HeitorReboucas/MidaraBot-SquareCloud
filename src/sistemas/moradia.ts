// Regras da MORADIA (pedido do dono, 25/11/2026). Catálogo e preços em src/data/moradias.ts; os canais do
// Discord em moradia-canais.ts; as telas (app 🏠 MiHome, painel da casa, hotel, dormitório) em moradia-telas.ts.
//
//   - Uma moradia de cada tipo por personagem (apartamento, casa, mansão), SÓ POR COMPRA (sem aluguel: alugar é
//     só no hotel). Paga da CONTA do MiBank para a reserva. A mansão ainda paga IPTU semanal.
//   - IPTU vencido sem saldo: 3 dias de atraso e a mansão é perdida (o baú volta para a mochila do dono).
//   - Vender devolve 50% (da reserva).
//   - Começa PRIVADA (só o dono, os moradores e os convidados entram). Quem pode o quê: convivencia.ts (dono,
//     responsável, morador, convidado; o dono ajusta as permissões).
//   - Contas da casa (luz, água e gás) toda semana em TODAS; a mansão paga também o IPTU. Não passou: sem luz até pagar.
//   - Baú: guarda itens da mochila (veículo não), com espaço pelos Armazéns (e a Adega, só bebidas).
//   - Cômodos e obras (o que era a qualidade): src/sistemas/casa.ts; baú, moradores e IPTU vêm deles (casa-efeitos.ts).
//   - Hotel: quarto por noite (1 a 7), pago ao caixa do hotel; renovar volta para o mesmo quarto.
//   - Estudante (dormitório): quem está matriculado(a) num curso (src/sistemas/estudos.ts) ou a equipe marca.

import { colecao, transacao } from "../data/banco.ts";
import { itemPorId } from "../data/itens.ts";
import type { Comodo, Obra, TipoDeComodo } from "../data/comodos.ts";
import { pode, podeTirar, semAPessoa, type CargoAjustavel, type Permissao } from "./convivencia.ts";
import {
  CIDADE_DOS_APARTAMENTOS, CIDADES_DE_MORADIA, EMPRESA_DO_HOTEL, MAX_NOITES, MORADIAS, PARTE_DA_VENDA, QUARTOS, type Qualidade, type TipoDeMoradia,
  type TipoDeQuarto,
} from "../data/moradias.ts";
import { cabeNoBau, comPrecoGrande, comodosIniciais, espacoDoBau, maxMoradores, ocupadoNoBau, semanalTotal, textoDoBau, valorDe } from "./casa-efeitos.ts";
import { SemSaldo, mover, saldoDaConta } from "./economia.ts";
import { FICHAS } from "./ficha/dados.ts";
import { MOCHILAS, mochilaDe, semEspaco, transferirVarias, type Item, type Mochila } from "./mochila.ts";
import { gastoQueNaoPassa } from "./equipamento.ts";
import { estaNaCidade, localDe } from "./viagem.ts";
import { matriculaAtiva } from "./estudos-dados.ts";
import { cursoPorId } from "../data/estudos.ts";

export interface Moradia {
  dono: string;
  tipo: TipoDeMoradia;
  /** ANTIGO: a qualidade de antes dos cômodos (a migração, src/sistemas/casa.ts, troca por `comodos`). */
  qualidade?: Qualidade;
  /** Os cômodos (src/data/comodos.ts). Ausente = moradia de antes dos cômodos (lida pela qualidade). */
  comodos?: Comodo[];
  /** A obra em andamento (uma por vez). */
  obra?: Obra;
  /** Quanto já se pagou em obras (patrimônio e venda). */
  investido?: number;
  /** Moradia antiga: o baú e os moradores que ela tinha (nunca fica com menos). */
  minimo?: { bau: number; moradores: number };
  /** Mansão: o post do fórum de cada cômodo (id do cômodo → id do post). */
  posts?: Record<string, string>;
  /** Horta: o dia (Brasília, "AAAA-MM-DD") em que foi regada. */
  regadaEm?: string;
  /** Moradores promovidos a 🔑 responsável (convivencia.ts). */
  responsaveis?: string[];
  /** O que cada cargo pode (ausente: o padrão de convivencia.ts). */
  permissoes?: Partial<Record<CargoAjustavel, Permissao[]>>;
  /** Convidados liberados para usar um tipo de cômodo: usuário → cômodo → até (ms). */
  liberados?: Record<string, Partial<Record<TipoDeComodo, number>>>;
  /** Pedidos de convidados para usar um cômodo. */
  pedidos?: { de: string; comodo: TipoDeComodo; em: number }[];
  /** Contas que não passaram (M¥): enquanto houver, a casa fica sem luz e água. */
  devendo?: number;
  /** Chave da cidade do endereço. */
  cidade: string;
  /** Só o dono, os moradores e os convidados entram. */
  privada: boolean;
  moradores: string[];
  convidados: string[];
  bau: Item[];
  /** Canal (casa, mansão) ou tópico (apartamento) no Discord; null até ser criado. */
  canal: string | null;
  /** Próxima cobrança do IPTU semanal; 0 = não paga nada por semana. */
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
/** Está na cidade da moradia agora (em viagem, não está em lugar nenhum). Só assim vê o canal, descansa e usa o baú. */
export const naCidade = (u: string, m: Moradia) => estaNaCidade(u, m.cidade);
export const nomeDaMoradia = (m: Moradia) =>
  `${MORADIAS[m.tipo].emoji} ${MORADIAS[m.tipo].nome} de ${FICHAS.pegar(m.dono)?.nome ?? "alguém"}`;
export const cidadeDe = (m: Moradia) => CIDADES_DE_MORADIA.find((c) => c.chave === m.cidade)?.nome ?? m.cidade;
// Baú, moradores e IPTU vêm dos cômodos (casa-efeitos.ts).
export { espacoDoBau, maxMoradores, ocupadoNoBau };
/** O que sai por semana: contas da casa (todas) + IPTU (só a mansão). */
export const semanalDe = (m: Moradia) => semanalTotal(m);

function pagar(u: string, valor: number, descricao: string): void {
  mover(`banco:${u}`, "mibank", valor, "moradia", descricao);
}

/** O preço da moradia para quem compra (Destino e Dotes: `precoGrande`, casa-efeitos.ts). */
export const precoDaMoradia = (u: string, tipo: TipoDeMoradia) => comPrecoGrande(u, MORADIAS[tipo].compra);

/** Compra (vem com a planta inicial no nível 1; melhorar é por obra, src/sistemas/casa.ts). Paga da CONTA do MiBank. */
export function comprar(u: string, tipo: TipoDeMoradia, cidadeEscolhida: string, agora = Date.now()): Resultado {
  const cidade = tipo === "apartamento" ? CIDADE_DOS_APARTAMENTOS : cidadeEscolhida;
  if (!FICHAS.pegar(u)) return erro("Você ainda não tem ficha aprovada.");
  if (moradiaDe(u, tipo)) return erro(`Você já tem um(a) ${MORADIAS[tipo].nome.toLowerCase()}. É uma de cada tipo.`);
  if (!CIDADES_DE_MORADIA.some((c) => c.chave === cidade)) return erro("Escolha uma cidade.");
  const valor = precoDaMoradia(u, tipo);
  try {
    transacao(() => {
      pagar(u, valor, `Compra: ${MORADIAS[tipo].nome}`);
      MORADIAS_.gravar(idDaMoradia(u, tipo), {
        dono: u, tipo, comodos: comodosIniciais(tipo), investido: 0, cidade, privada: true, moradores: [], convidados: [], bau: [], canal: null,
        vence: agora + SEMANA, desde: agora,
      });
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro(`${e.message} Custa ${ienes(valor)} (na conta: ${ienes(saldoDaConta(u))}).`);
    throw e;
  }
  return { ok: true, frase: `Comprado: ${MORADIAS[tipo].emoji} ${MORADIAS[tipo].nome} por ${ienes(valor)}.` };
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

/** Vende: recebe 50% do que ela vale (compra + obras; da reserva). */
export function sair(u: string, tipo: TipoDeMoradia): Resultado & { moradia?: Moradia } {
  const m = moradiaDe(u, tipo);
  if (!m) return erro("Você não tem essa moradia.");
  const volta = Math.floor(valorDe(m) * PARTE_DA_VENDA);
  try {
    transacao(() => {
      if (volta) mover("mibank", `banco:${u}`, volta, "moradia", `Venda: ${MORADIAS[tipo].nome}`);
      desocupar(idDaMoradia(u, tipo));
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro("O MiBank está sem reserva para comprar agora. Tente mais tarde.");
    throw e;
  }
  return { ok: true, frase: `Vendida: ${ienes(volta)} na sua conta. O baú voltou para a mochila.`, moradia: m };
}

/**
 * Cobra a semana (contas da casa + IPTU da mansão) e tenta quitar o que está devendo. Conta que não passa vira
 * DÍVIDA (`devendo`): a casa fica sem luz e água até alguém pagar (a rotina cobra sozinha quando entra saldo).
 * Só a MANSÃO é perdida: 3 dias de atraso. Moradia sem `vence` (as antigas sem cobrança) começa a pagar daqui a
 * uma semana. Devolve as moradias perdidas (o canal delas precisa sumir) e os avisos para o celular.
 */
export function cobrarMoradias(agora = Date.now()): { perdidas: Moradia[]; avisos: { dono: string; frase: string }[] } {
  const perdidas: Moradia[] = [];
  const avisos: { dono: string; frase: string }[] = [];
  for (const [id, original] of MORADIAS_.todos()) {
    let m = original;
    if (!m.vence) {
      MORADIAS_.gravar(id, { ...m, vence: agora + SEMANA });
      continue;
    }
    // Quitar a dívida assim que der (do dono).
    if (m.devendo) {
      try {
        pagar(m.dono, m.devendo, `Contas atrasadas: ${MORADIAS[m.tipo].nome}`);
        const { devendo: _d, atrasada: _a, ...resto } = m;
        m = MORADIAS_.gravar(id, resto);
        avisos.push({ dono: m.dono, frase: `💡 As contas atrasadas de ${nomeDaMoradia(m)} foram pagas: a luz e a água voltaram.` });
      } catch (e) {
        if (!(e instanceof SemSaldo)) throw e;
      }
    }
    if (agora >= m.vence) {
      const valor = semanalDe(m);
      try {
        if (m.devendo) throw new SemSaldo("ainda devendo");
        pagar(m.dono, valor, `Contas da semana: ${MORADIAS[m.tipo].nome}`);
        m = MORADIAS_.gravar(id, { ...m, vence: m.vence + SEMANA });
      } catch (e) {
        if (!(e instanceof SemSaldo)) throw e;
        const perde = MORADIAS[m.tipo].iptu > 0;
        m = MORADIAS_.gravar(id, { ...m, vence: m.vence + SEMANA, devendo: (m.devendo ?? 0) + valor, atrasada: m.atrasada ?? agora });
        avisos.push({ dono: m.dono, frase: `💡 As contas de ${nomeDaMoradia(m)} (${ienes(valor)}) não passaram: falta saldo na conta. A casa está sem luz e água até pagar (${ienes(m.devendo!)}; qualquer morador paga pelo painel).${perde ? ` Em ${DIAS_DE_ATRASO} dias sem pagar, a mansão é perdida.` : ""}` });
      }
    }
    // Só a mansão é perdida por atraso.
    if (MORADIAS[m.tipo].iptu > 0 && m.devendo && m.atrasada && agora - m.atrasada >= DIAS_DE_ATRASO * DIA) {
      const fora = desocupar(id);
      if (fora) {
        perdidas.push(fora);
        avisos.push({ dono: m.dono, frase: `🏚️ Você perdeu ${nomeDaMoradia(m)}: ${DIAS_DE_ATRASO} dias sem pagar o IPTU e as contas. O baú voltou para a sua mochila.` });
      }
    }
  }
  return { perdidas, avisos };
}

/** Quem mora (dono, responsável ou morador) paga as contas atrasadas com a PRÓPRIA conta: a luz volta. */
export function pagarContas(quem: string, dono: string, tipo: TipoDeMoradia): Resultado {
  const m = moradiaDe(dono, tipo);
  if (!m || !moraEm(quem, m)) return erro("Só quem mora aqui paga as contas.");
  if (!m.devendo) return erro("Não há conta atrasada.");
  const valor = m.devendo;
  try {
    transacao(() => {
      pagar(quem, valor, `Contas atrasadas: ${MORADIAS[tipo].nome}${quem === dono ? "" : " (pagou por quem mora)"}`);
      const { devendo: _d, atrasada: _a, ...resto } = m;
      MORADIAS_.gravar(idDaMoradia(dono, tipo), resto);
    });
  } catch (e) {
    if (e instanceof SemSaldo) return erro(`As contas atrasadas são ${ienes(valor)} e saem da sua conta (você tem ${ienes(saldoDaConta(quem))}).`);
    throw e;
  }
  return { ok: true, frase: `💡 Contas pagas (${ienes(valor)}): a luz e a água voltaram.` };
}

// ---------------- Moradores, convidados, privacidade ----------------

/** Adiciona um morador (o dono, ou quem tem a permissão "moradores"). */
export function adicionarMorador(quem: string, dono: string, tipo: TipoDeMoradia, alvo: string): Resultado {
  const m = moradiaDe(dono, tipo);
  if (!m || !pode(quem, m, "moradores")) return erro("Você não escolhe os moradores desta casa.");
  if (alvo === dono) return erro("O dono já mora aqui.");
  if (!FICHAS.pegar(alvo)) return erro("Essa pessoa não tem personagem.");
  if (m.moradores.includes(alvo)) return erro("Já mora aqui.");
  if (m.moradores.length >= maxMoradores(m)) return erro(`Cabem ${maxMoradores(m)} moradores: construa ou melhore um Quarto para caber mais.`);
  const sem = semAPessoa(m, alvo);
  MORADIAS_.gravar(idDaMoradia(dono, tipo), { ...sem, moradores: [...m.moradores, alvo] });
  return { ok: true, frase: `${FICHAS.pegar(alvo)!.nome} agora mora aqui.` };
}

/** Convida alguém (o dono, ou quem tem a permissão "convidar"). */
export function convidar(quem: string, dono: string, tipo: TipoDeMoradia, alvo: string): Resultado {
  const m = moradiaDe(dono, tipo);
  if (!m || !pode(quem, m, "convidar")) return erro("Você não convida ninguém para esta casa.");
  if (alvo === dono || m.moradores.includes(alvo) || m.convidados.includes(alvo)) return erro("Essa pessoa já entra aqui.");
  if (!FICHAS.pegar(alvo)) return erro("Essa pessoa não tem personagem.");
  if (m.convidados.length >= 25) return erro("Até 25 convidados: tire alguém antes.");
  MORADIAS_.gravar(idDaMoradia(dono, tipo), { ...m, convidados: [...m.convidados, alvo] });
  return { ok: true, frase: `${FICHAS.pegar(alvo)!.nome} foi convidado(a).` };
}

/** Tira um morador ou convidado (regras em convivencia.ts: a pessoa pode sair sozinha; ninguém tira o dono). */
export function tirarPessoa(quem: string, dono: string, tipo: TipoDeMoradia, alvo: string): Resultado {
  const m = moradiaDe(dono, tipo);
  if (!m) return erro("Essa moradia não existe mais.");
  if (!podeTirar(quem, m, alvo)) return erro(alvo === dono ? "Ninguém tira o dono." : "Você não pode tirar essa pessoa.");
  MORADIAS_.gravar(idDaMoradia(dono, tipo), semAPessoa(m, alvo));
  return { ok: true, frase: quem === alvo ? "Você saiu desta moradia." : `${FICHAS.pegar(alvo)?.nome ?? "A pessoa"} não entra mais.` };
}

export function mudarPrivacidade(quem: string, dono: string, tipo: TipoDeMoradia, privada: boolean): Resultado {
  const m = moradiaDe(dono, tipo);
  if (!m || !pode(quem, m, "privacidade")) return erro("Você não muda a privacidade desta casa.");
  MORADIAS_.gravar(idDaMoradia(dono, tipo), { ...m, privada });
  return { ok: true, frase: privada ? "Agora é privada." : "Agora é aberta a visitas." };
}

export const gravarCanal = (dono: string, tipo: TipoDeMoradia, canal: string | null) => {
  const m = moradiaDe(dono, tipo);
  if (m) MORADIAS_.gravar(idDaMoradia(dono, tipo), { ...m, canal });
};

// ---------------- Baú ----------------

/** Guarda `qtd` do item `nome` da mochila no baú (quem tem a permissão "bau_guardar"). */
export function guardar(u: string, dono: string, tipo: TipoDeMoradia, nome: string, qtd: number): Resultado {
  const m = moradiaDe(dono, tipo);
  if (!m || !pode(u, m, "bau_guardar")) return erro("Você não guarda coisas no baú desta casa.");
  if (!naCidade(u, m)) return erro(`O baú fica em ${cidadeDe(m)}: viaje até lá.`);
  const item = mochilaDe(u).itens.find((x) => x.nome === nome);
  if (!item) return erro("Esse item não está na sua mochila.");
  if (itemPorId(item.id)?.veiculo) return erro("Veículo não cabe no baú.");
  const gasto = gastoQueNaoPassa(u, [nome]);
  if (gasto) return erro(gasto);
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > item.qtd) return erro(`Escolha de 1 a ${item.qtd}.`);
  if (!cabeNoBau(m, item, qtd)) return erro(`O baú está cheio: ${textoDoBau(m)}. Um Armazém maior (obra) guarda mais.`);
  return transacao(() => {
    const r = transferirVarias(mochilaDe(u), { itens: m.bau }, [{ tipo: "item", nome, qtd }]);
    if (!r.ok) return erro(r.erro);
    MOCHILAS.gravar(u, r.de);
    MORADIAS_.gravar(idDaMoradia(dono, tipo), { ...m, bau: r.para.itens });
    return { ok: true as const, frase: `Guardado: ${qtd}× ${nome}.` };
  });
}

/** Pega do baú para a mochila (quem tem a permissão "bau_pegar"). */
export function retirar(u: string, dono: string, tipo: TipoDeMoradia, nome: string, qtd: number): Resultado {
  const m = moradiaDe(dono, tipo);
  if (!m || !pode(u, m, "bau_pegar")) return erro("Você não pega coisas do baú desta casa.");
  if (!naCidade(u, m)) return erro(`O baú fica em ${cidadeDe(m)}: viaje até lá.`);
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

/**
 * Estudante (usa o dormitório da Universidade): matrícula ativa numa FACULDADE (pedido do dono, 27/11/2026: automático; o técnico
 * é na escola de Hanazono e não dá dormitório) ou a marca da equipe (`/admin-mundo moradia estudante`, para casos especiais).
 */
export const ehEstudante = (u: string) => !!ESTUDANTES.pegar(u) || cursoPorId(matriculaAtiva(u)?.curso)?.tipo === "faculdade";
