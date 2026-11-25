// Catálogo das EMPRESAS (economia, etapa 2: empregos; tabela aprovada pelo dono em 25/11/2026).
// Cada empresa fica num LUGAR de RP (o canal onde se trabalha: o turno conta o RP escrito ali) e tem
// 3 cargos. Os valores abaixo são o PADRÃO: a equipe muda vagas, salários e requisitos pelo
// /admin empresas sem mexer aqui (coleção "empresas-config", src/sistemas/empregos.ts).

import { sorteador } from "../ui/banner.ts";
import type { ChaveAtributo } from "./racas.ts";

export type TipoDeEmpresa = "publica" | "comercio";

export interface Cargo {
  nome: string;
  /** Vagas deste cargo. */
  vagas: number;
  /** Salário por turno (M¥, inteiro). */
  salario: number;
  /** Requisitos OBRIGATÓRIOS (decisão do dono): atributo-chave da empresa, nível e turnos nela. */
  reqAtributo: number;
  reqNivel: number;
  reqTurnos: number;
}

export interface Empresa {
  id: string;
  nome: string;
  emoji: string;
  tipo: TipoDeEmpresa;
  /** Chave do canal de RP onde se trabalha (estrutura.ts / dados/estado.json). */
  canal: string;
  /** Atributo que os requisitos olham. */
  atributo: ChaveAtributo;
  /** Uma linha sobre o trabalho (aparece no cartaz da vaga). */
  resumo: string;
  cargos: [Cargo, Cargo, Cargo];
}

/**
 * Os 3 cargos de cada empresa são SORTEADOS (pedido do dono, 25/11/2026), com a semente do id da empresa:
 * sempre os mesmos números para a mesma empresa, mas diferentes entre empresas.
 *   - Salário: um valor dentro da faixa do nível do cargo (público paga um pouco mais).
 *   - Requisitos DERIVADOS do salário: quanto mais paga dentro da faixa, mais pede (atributo, nível, turnos).
 *     O atributo vai além do teto de algumas raças (humano para em 7): os cargos mais bem pagos ficam
 *     fora do alcance delas, de propósito.
 *   - Vagas: 10 a 20 no inicial, 5 a 15 no intermediário, 1 a 5 no avançado.
 * Entrar ainda pede a ENTREVISTA (o minigame da empresa, src/sistemas/minigames/). Quem já foi contratado
 * continua no cargo. A equipe muda tudo pelo /admin empresas, por cima deste padrão.
 */
type Faixa = [number, number];
interface Nivel { salario: Record<TipoDeEmpresa, Faixa>; vagas: Faixa; atributo: Faixa; nivel: Faixa; turnos: Faixa }
export const NIVEIS_DE_CARGO: [Nivel, Nivel, Nivel] = [
  { salario: { publica: [140, 220], comercio: [120, 200] }, vagas: [10, 20], atributo: [4, 6], nivel: [8, 15], turnos: [0, 0] },
  { salario: { publica: [230, 330], comercio: [200, 300] }, vagas: [5, 15], atributo: [5, 8], nivel: [16, 26], turnos: [20, 45] },
  { salario: { publica: [340, 480], comercio: [300, 440] }, vagas: [1, 5], atributo: [6, 9], nivel: [28, 40], turnos: [60, 100] },
];

function cargos(id: string, tipo: TipoDeEmpresa, nomes: [string, string, string]): [Cargo, Cargo, Cargo] {
  const sorte = sorteador(`empresa:${id}`);
  const entre = ([a, b]: Faixa) => a + Math.floor(sorte() * (b - a + 1));
  const naFaixa = ([a, b]: Faixa, f: number) => a + Math.round(f * (b - a));
  let piso = 0; // um cargo acima nunca pede atributo menor que o de baixo (as faixas se cruzam)
  return NIVEIS_DE_CARGO.map((n, i) => {
    const [min, max] = n.salario[tipo];
    const salario = Math.round(entre([min, max]) / 5) * 5;
    const f = (salario - min) / (max - min); // 0 = paga o mínimo da faixa, 1 = o máximo
    return {
      nome: nomes[i]!, vagas: entre(n.vagas), salario,
      reqAtributo: (piso = Math.max(piso, naFaixa(n.atributo, f))), reqNivel: naFaixa(n.nivel, f), reqTurnos: naFaixa(n.turnos, f),
    };
  }) as [Cargo, Cargo, Cargo];
}

const empresa = (id: string, nome: string, emoji: string, tipo: TipoDeEmpresa, canal: string, atributo: ChaveAtributo, resumo: string, nomes: [string, string, string]): Empresa =>
  ({ id, nome, emoji, tipo, canal, atributo, resumo, cargos: cargos(id, tipo, nomes) });

export const EMPRESAS: readonly Empresa[] = [
  // ---- Públicas ----
  empresa("prefeitura", "Prefeitura de Hanazono", "🏢", "publica", "hanazono_prefeitura-de-hanazono", "social", "Atender a cidade, papéis e eventos públicos.", ["Estagiário(a)", "Servidor(a)", "Secretário(a)"]),
  empresa("hospital", "Hospital Minato", "🏥", "publica", "yokohama_hospital-minato", "mental", "Cuidar de quem chega, de plantão em plantão.", ["Auxiliar", "Enfermeiro(a)", "Médico(a)-chefe"]),
  empresa("delegacia", "Delegacia de Namba", "🚓", "publica", "osaka_delegacia-de-namba", "corpo", "Patrulha, ocorrências e a paz de Osaka.", ["Recruta", "Policial", "Delegado(a)"]),
  empresa("banco", "Banco Mitsuboshi", "🏦", "publica", "yokohama_banco-mitsuboshi", "mental", "Contas, contratos e clientes exigentes.", ["Caixa", "Gerente de contas", "Diretor(a)"]),
  empresa("escola", "Escola Técnica Hanazono", "🏫", "publica", "colegio_sala-de-aula", "mental", "Aulas, monitorias e um festival por ano.", ["Monitor(a)", "Professor(a)", "Diretor(a)"]),
  empresa("universidade", "Universidade Seiran", "🎓", "publica", "universidade_auditório", "mental", "Pesquisa, aulas lotadas e café requentado.", ["Assistente", "Professor(a)", "Reitor(a)"]),
  // ---- Comércios ----
  empresa("konbini", "Konbini 24h", "🏪", "comercio", "hanazono_konbini-24h", "destreza", "Balcão, prateleiras e o movimento da madrugada.", ["Atendente", "Supervisor(a)", "Gerente"]),
  empresa("cafeteria", "Cafeteria Sakura", "☕", "comercio", "tokyo_cafeteria-sakura", "destreza", "Cafés desenhados e fila na hora do almoço.", ["Barista", "Barista-chefe", "Gerente"]),
  empresa("salao", "Salão Bijou", "💇", "comercio", "tokyo_salão-bijou", "social", "Cortes, cores e conversa boa na cadeira.", ["Assistente", "Cabeleireiro(a)", "Dono(a)"]),
  empresa("casa_de_cha", "Casa de Chá Uji", "🍵", "comercio", "kyoto_casa-de-chá-uji", "social", "Cerimônia, matchá e silêncio respeitoso.", ["Atendente", "Mestre de chá", "Gerente"]),
  empresa("livraria", "Livraria Kotonoha", "📚", "comercio", "kyoto_livraria-kotonoha", "mental", "Estantes, recomendações e cheiro de papel.", ["Atendente", "Livreiro(a)", "Gerente"]),
  empresa("ramen", "Ramen Kuidaore", "🍜", "comercio", "osaka_ramen-kuidaore", "destreza", "Caldo no fogo desde cedo e balcão cheio.", ["Ajudante", "Cozinheiro(a)", "Chef"]),
  empresa("hotel", "Hotel Lumière", "🏨", "comercio", "yokohama_recepção-lumière", "social", "Check-in, malas e hóspedes do mundo todo.", ["Mensageiro(a)", "Recepcionista", "Gerente"]),
  empresa("padaria", "Padaria Croissant de Lune", "🥐", "comercio", "yokohama_padaria-croissant-de-lune", "destreza", "Forno às 4h e vitrine cheia às 7h.", ["Ajudante", "Padeiro(a)", "Mestre padeiro(a)"]),
  empresa("sushi", "Sushi Bar Otaru", "🍣", "comercio", "sapporo_sushi-bar-otaru", "destreza", "Peixe fresco, faca afiada e balcão de cedro.", ["Ajudante", "Sushiman", "Itamae-chefe"]),
  empresa("academia", "Academia Polaris", "🏋️", "comercio", "sapporo_academia-polaris", "corpo", "Treinos, fichas e incentivo no último set.", ["Recepcionista", "Instrutor(a)", "Treinador(a)-chefe"]),
];

export const empresaPorId = (id: string | null | undefined) => EMPRESAS.find((e) => e.id === id) ?? null;
