// Catálogo das EMPRESAS (economia, etapa 2: empregos; tabela aprovada pelo dono em 25/11/2026).
// Cada empresa fica num LUGAR de RP (o canal onde se trabalha: o turno conta o RP escrito ali) e tem
// 3 cargos. Os valores abaixo são o PADRÃO: a equipe muda vagas, salários e requisitos pelo
// /admin empresas sem mexer aqui (coleção "empresas-config", src/sistemas/empregos.ts).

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
 * Os 3 cargos padrão. ENTRAR É DIFÍCIL (pedido do dono, 25/11/2026): o inicial pede atributo 5 e
 * nível 10, e ainda a ENTREVISTA (o minigame da empresa, src/sistemas/minigames/). O chefe pede 7,
 * que cabe no teto do humano. Quem foi contratado antes com os requisitos fáceis continua no cargo.
 */
const SALARIOS: Record<TipoDeEmpresa, [number, number, number]> = { publica: [170, 250, 360], comercio: [150, 220, 320] };
function cargos(tipo: TipoDeEmpresa, [a, b, c]: [string, string, string]): [Cargo, Cargo, Cargo] {
  const [s1, s2, s3] = SALARIOS[tipo];
  return [
    { nome: a, vagas: 3, salario: s1, reqAtributo: 5, reqNivel: 10, reqTurnos: 0 },
    { nome: b, vagas: 2, salario: s2, reqAtributo: 6, reqNivel: 20, reqTurnos: 30 },
    { nome: c, vagas: 1, salario: s3, reqAtributo: 7, reqNivel: 30, reqTurnos: 80 },
  ];
}

const empresa = (id: string, nome: string, emoji: string, tipo: TipoDeEmpresa, canal: string, atributo: ChaveAtributo, resumo: string, nomes: [string, string, string]): Empresa =>
  ({ id, nome, emoji, tipo, canal, atributo, resumo, cargos: cargos(tipo, nomes) });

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
