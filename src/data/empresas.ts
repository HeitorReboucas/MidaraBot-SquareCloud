// Catálogo das EMPRESAS (economia, etapa 2: empregos; tabela aprovada pelo dono em 25/11/2026).
// Cada empresa fica num LUGAR de RP (o canal onde se trabalha: o turno conta o RP escrito ali) e tem
// de 4 a 6 cargos (o último é o CEO, vaga única). Os valores abaixo são o PADRÃO: a equipe muda vagas, salários e requisitos pelo
// /admin empresas sem mexer aqui (coleção "empresas-config", src/sistemas/empregos.ts).

import { sorteador } from "../ui/banner.ts";
import { AREA_DA_EMPRESA, nivelTecnico, type Exigencia } from "./estudos.ts";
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
  /**
   * Pede estudo (pedido do dono, 25/11/2026; OBRIGATÓRIO desde os estudos, 26/11/2026): um degrau do Técnico Geral ou a
   * faculdade de uma área (src/data/estudos.ts). Quem já estava no cargo continua; só promoção e contratação novas pedem.
   */
  estudo?: Exigencia;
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
  /** Do inicial ao CEO (o último: 1 vaga, administra a empresa). */
  cargos: Cargo[];
}

/**
 * Os cargos de cada empresa são SORTEADOS (pedido do dono, 25/11/2026), com a semente do id da empresa:
 * sempre os mesmos números para a mesma empresa, mas diferentes entre empresas.
 *   - Quantos: depende da empresa (4 a 6, pedido do dono). O primeiro usa a faixa "inicial", o último é o
 *     CEO (vaga única), e os do meio vão do "efetivo" ao "chefe", em degraus.
 *   - Salário: um valor dentro da faixa do nível do cargo (público paga um pouco mais).
 *   - Requisitos DERIVADOS do salário: quanto mais paga dentro da faixa, mais pede (atributo, nível, turnos).
 *     O atributo vai além do teto de algumas raças (humano para em 7): os cargos mais bem pagos ficam
 *     fora do alcance delas, de propósito.
 * Entrar ainda pede a ENTREVISTA (o minigame da empresa, src/sistemas/minigames/). A equipe muda tudo pelo
 * /admin empresas, por cima deste padrão.
 */
type Faixa = [number, number];
export interface Nivel { salario: Record<TipoDeEmpresa, Faixa>; vagas: Faixa; atributo: Faixa; nivel: Faixa; turnos: Faixa }
/**
 * Inicial, efetivo (o 2º cargo) e chefe (o último antes do CEO). Salários ×8 no reajuste do dono (25/11/2026: "as
 * coisas estão caras e os empregos pagam pouco"), mantendo a desigualdade: faixas largas, público acima do comércio
 * e o sorteio por empresa. Um bem grande (apartamento, carro) ainda pede semanas de turno do primeiro cargo.
 */
export const NIVEIS_DE_CARGO: [Nivel, Nivel, Nivel] = [
  { salario: { publica: [1_120, 1_760], comercio: [960, 1_600] }, vagas: [10, 20], atributo: [5, 7], nivel: [8, 15], turnos: [0, 0] },
  { salario: { publica: [1_840, 2_640], comercio: [1_600, 2_400] }, vagas: [5, 15], atributo: [6, 10], nivel: [16, 26], turnos: [20, 45] },
  { salario: { publica: [2_720, 3_840], comercio: [2_400, 3_520] }, vagas: [1, 5], atributo: [7, 11], nivel: [28, 40], turnos: [60, 100] },
];
/** O CEO: uma vaga, o maior salário e os maiores requisitos. Os atributos subiram ×1,2 em 26/11/2026 (o potencial foi a 3×). */
export const NIVEL_CEO: Nivel = { salario: { publica: [4_160, 5_600], comercio: [3_840, 5_200] }, vagas: [1, 1], atributo: [8, 12], nivel: [40, 50], turnos: [120, 180] };

const mistura = (a: Faixa, b: Faixa, t: number): Faixa => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t)];
/** O nível do cargo `n` numa empresa de `total` cargos. */
export function nivelDoCargo(n: number, total: number): Nivel {
  if (n === 0) return NIVEIS_DE_CARGO[0];
  if (n === total - 1) return NIVEL_CEO;
  const [a, b] = [NIVEIS_DE_CARGO[1], NIVEIS_DE_CARGO[2]];
  const t = total <= 3 ? 1 : (n - 1) / Math.max(1, total - 3);
  return {
    salario: { publica: mistura(a.salario.publica, b.salario.publica, t), comercio: mistura(a.salario.comercio, b.salario.comercio, t) },
    vagas: mistura(a.vagas, b.vagas, t), atributo: mistura(a.atributo, b.atributo, t), nivel: mistura(a.nivel, b.nivel, t), turnos: mistura(a.turnos, b.turnos, t),
  };
}

/**
 * Nome do cargo com o estudo marcado no fim: "Enfermeiro(a)@t" (técnico: o degrau sai da altura do cargo, `nivelTecnico`)
 * ou "Médico(a)@f" (faculdade: a área da empresa, `AREA_DA_EMPRESA`).
 */
function areaDa(empresa: string) {
  const area = AREA_DA_EMPRESA[empresa];
  if (!area) throw new Error(`A empresa ${empresa} tem cargo "@f" mas não está em AREA_DA_EMPRESA (src/data/estudos.ts).`);
  return area;
}

function cargos(id: string, tipo: TipoDeEmpresa, nomes: string[]): Cargo[] {
  const sorte = sorteador(`empresa:${id}`);
  const entre = ([a, b]: Faixa) => a + Math.floor(sorte() * (b - a + 1));
  const naFaixa = ([a, b]: Faixa, f: number) => a + Math.round(f * (b - a));
  let piso = { atributo: 0, nivel: 0, turnos: 0, salario: 0 }; // um cargo acima nunca pede nem paga menos que o de baixo
  return nomes.map((bruto, i) => {
    const [nome, marca] = bruto.split("@") as [string, string | undefined];
    const n = nivelDoCargo(i, nomes.length);
    const [min, max] = n.salario[tipo];
    const salario = Math.max(piso.salario + 10, Math.round(entre([min, max]) / 10) * 10);
    const f = Math.min(1, Math.max(0, (salario - min) / Math.max(1, max - min))); // 0 = paga o mínimo da faixa, 1 = o máximo
    piso = {
      salario,
      atributo: Math.max(piso.atributo, naFaixa(n.atributo, f)),
      nivel: Math.max(piso.nivel, naFaixa(n.nivel, f)),
      turnos: Math.max(piso.turnos, naFaixa(n.turnos, f)),
    };
    return {
      nome, vagas: entre(n.vagas), salario, reqAtributo: piso.atributo, reqNivel: piso.nivel, reqTurnos: piso.turnos,
      ...(marca === "t" ? { estudo: { tipo: "tecnico" as const, nivel: nivelTecnico(i, nomes.length) } } : marca === "f" ? { estudo: { tipo: "faculdade" as const, area: areaDa(id) } } : {}),
    };
  });
}

const empresa = (id: string, nome: string, emoji: string, tipo: TipoDeEmpresa, canal: string, atributo: ChaveAtributo, resumo: string, nomes: string[]): Empresa =>
  ({ id, nome, emoji, tipo, canal, atributo, resumo, cargos: cargos(id, tipo, nomes) });

/** O índice do CEO (o último cargo). */
export const indiceDoCeo = (e: Empresa) => e.cargos.length - 1;

export const EMPRESAS: readonly Empresa[] = [
  // ---- Públicas ----
  empresa("prefeitura", "Prefeitura de Hanazono", "🏢", "publica", "hanazono_prefeitura-de-hanazono", "social", "Atender a cidade, papéis e eventos públicos.", ["Estagiário(a)", "Servidor(a)", "Analista@f", "Coordenador(a)@f", "Secretário(a)@f", "Prefeito(a)@f"]),
  empresa("hospital", "Hospital Minato", "🏥", "publica", "yokohama_hospital-minato", "mental", "Cuidar de quem chega, de plantão em plantão.", ["Auxiliar", "Técnico(a) de enfermagem@t", "Enfermeiro(a)@f", "Médico(a)@f", "Médico(a)-chefe@f", "Diretor(a)-geral@f"]),
  empresa("delegacia", "Delegacia de Namba", "🚓", "publica", "osaka_delegacia-de-namba", "corpo", "Patrulha, ocorrências e a paz de Osaka.", ["Recruta", "Policial@t", "Investigador(a)@t", "Delegado(a)@f", "Delegado(a)-geral@f"]),
  empresa("banco", "Banco Mitsuboshi", "🏦", "publica", "yokohama_banco-mitsuboshi", "mental", "Contas, contratos e clientes exigentes.", ["Caixa", "Atendente de contas", "Gerente de contas@f", "Diretor(a)@f", "Presidente@f"]),
  empresa("escola", "Escola Técnica Hanazono", "🏫", "publica", "colegio_sala-de-aula", "mental", "Aulas, monitorias e um festival por ano.", ["Monitor(a)", "Professor(a) auxiliar@t", "Professor(a)@f", "Coordenador(a)@f", "Diretor(a)-geral@f"]),
  empresa("universidade", "Universidade Seiran", "🎓", "publica", "universidade_auditório", "mental", "Pesquisa, aulas lotadas e café requentado.", ["Assistente", "Pesquisador(a)@f", "Professor(a)@f", "Coordenador(a) de curso@f", "Reitor(a)@f"]),
  // ---- Comércios ----
  empresa("konbini", "Konbini 24h", "🏪", "comercio", "hanazono_konbini-24h", "destreza", "Balcão, prateleiras e o movimento da madrugada.", ["Atendente", "Supervisor(a)", "Gerente", "Dono(a) da rede (CEO)"]),
  empresa("cafeteria", "Cafeteria Sakura", "☕", "comercio", "tokyo_cafeteria-sakura", "destreza", "Cafés desenhados e fila na hora do almoço.", ["Atendente", "Barista", "Barista-chefe@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("salao", "Salão Bijou", "💇", "comercio", "tokyo_salão-bijou", "social", "Cortes, cores e conversa boa na cadeira.", ["Assistente", "Cabeleireiro(a)@t", "Colorista@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("casa_de_cha", "Casa de Chá Uji", "🍵", "comercio", "kyoto_casa-de-chá-uji", "social", "Cerimônia, matchá e silêncio respeitoso.", ["Atendente", "Mestre de chá@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("livraria", "Livraria Kotonoha", "📚", "comercio", "kyoto_livraria-kotonoha", "mental", "Estantes, recomendações e cheiro de papel.", ["Atendente", "Livreiro(a)", "Gerente", "Dono(a) (CEO)"]),
  empresa("ramen", "Ramen Kuidaore", "🍜", "comercio", "osaka_ramen-kuidaore", "destreza", "Caldo no fogo desde cedo e balcão cheio.", ["Ajudante", "Cozinheiro(a)", "Chef@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("hotel", "Hotel Lumière", "🏨", "comercio", "yokohama_recepção-lumière", "social", "Check-in, malas e hóspedes do mundo todo.", ["Mensageiro(a)", "Camareiro(a)", "Recepcionista", "Concierge", "Gerente@f", "Diretor(a) (CEO)@f"]),
  empresa("padaria", "Padaria Croissant de Lune", "🥐", "comercio", "yokohama_padaria-croissant-de-lune", "destreza", "Forno às 4h e vitrine cheia às 7h.", ["Ajudante", "Padeiro(a)@t", "Mestre padeiro(a)@t", "Dono(a) (CEO)"]),
  empresa("sushi", "Sushi Bar Otaru", "🍣", "comercio", "sapporo_sushi-bar-otaru", "destreza", "Peixe fresco, faca afiada e balcão de cedro.", ["Ajudante", "Sushiman@t", "Itamae-chefe@t", "Dono(a) (CEO)"]),
  empresa("academia", "Academia Polaris", "🏋️", "comercio", "sapporo_academia-polaris", "corpo", "Treinos, fichas e incentivo no último set.", ["Recepcionista", "Instrutor(a)@f", "Personal trainer@f", "Treinador(a)-chefe@f", "Dono(a) (CEO)"]),
  // ---- Lojas (economia, etapa 3, 25/11/2026): lugares de RP que viraram comércio ----
  empresa("farmacia", "Farmácia Hanazono", "💊", "comercio", "hanazono_farmácia-hanazono", "mental", "Receitas, remédios e conselho de quem entende.", ["Balconista", "Técnico(a) de farmácia@t", "Farmacêutico(a)@f", "Farmacêutico(a)-chefe@f", "Dono(a) (CEO)"]),
  empresa("shopping", "Shopping Hoshizora", "🛍️", "comercio", "tokyo_shopping-hoshizora", "social", "Vitrines, celulares novos e clientes indecisos.", ["Vendedor(a)", "Consultor(a)", "Supervisor(a)", "Gerente de loja", "Gerente-geral@f", "CEO do shopping@f"]),
  empresa("mercado", "Mercado Nishiki", "🥬", "comercio", "kyoto_mercado-nishiki", "destreza", "Bancas, balança e o ingrediente mais fresco de Kyoto.", ["Feirante", "Comerciante", "Dono(a) da banca", "Presidente do mercado (CEO)"]),
  empresa("estacao", "Estação de Shibuya", "🚉", "comercio", "tokyo_estação-de-shibuya", "mental", "Bilheteria, plataformas e a hora do rush.", ["Bilheteiro(a)", "Agente de estação", "Maquinista@t", "Supervisor(a)@t", "Chefe da estação (CEO)"]),
  empresa("floricultura", "Floricultura Hanakotoba", "💐", "comercio", "yokohama_floricultura-hanakotoba", "social", "Buquês com significado, flor por flor.", ["Ajudante", "Florista", "Mestre florista@t", "Dono(a) (CEO)"]),
  empresa("chocolateria", "Chocolateria Shirayuki", "🍫", "comercio", "sapporo_chocolateria-shirayuki", "destreza", "Chocolate temperado no mármore, à moda de Sapporo.", ["Ajudante", "Chocolatier@t", "Mestre chocolatier@t", "Dono(a) (CEO)"]),
  empresa("doceria", "Doceria Tsukimi", "🍡", "comercio", "kyoto_doceria-tsukimi", "destreza", "Doces tradicionais, vapor e paciência.", ["Ajudante", "Doceiro(a)", "Mestre doceiro(a)@t", "Dono(a) (CEO)"]),
  empresa("confeitaria", "Confeitaria Ribbon", "🎂", "comercio", "yokohama_confeitaria-ribbon", "destreza", "Bolos de encomenda e vitrine cor-de-rosa.", ["Ajudante", "Confeiteiro(a)@t", "Chef confeiteiro(a)@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("bubble_tea", "Bubble Tea Momo", "🧋", "comercio", "tokyo_bubble-tea-momo", "social", "Fila na porta e pérolas de todos os sabores.", ["Atendente", "Preparador(a)", "Gerente", "Dono(a) (CEO)"]),
  empresa("lanchonete", "Lanchonete Yume", "🍔", "comercio", "osaka_lanchonete-yume", "destreza", "Chapa quente e lanche do jeito que o ticket manda.", ["Chapeiro(a)", "Cozinheiro(a)", "Gerente", "Dono(a) (CEO)"]),
  empresa("izakaya", "Izakaya Tanuki", "🏮", "comercio", "osaka_izakaya-tanuki", "social", "Petiscos, brindes e mesas cheias depois do expediente.", ["Garçom/Garçonete", "Cozinheiro(a)", "Chef@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("restaurante", "Restaurante Familiar Okan", "🍱", "comercio", "osaka_restaurante-familiar-okan", "destreza", "Comida de mãe, bandeja completa.", ["Ajudante", "Cozinheiro(a)", "Chef@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("pet_shop", "Pet Shop Nekomimi", "🐾", "comercio", "sapporo_pet-shop-nekomimi", "social", "Ração, banho e tosa e muito carinho.", ["Atendente", "Tosador(a)@t", "Veterinário(a)@f", "Gerente", "Dono(a) (CEO)"]),
  // O jornal (pedido do dono, 25/11/2026: jornalista é emprego): quem trabalha aqui escreve no MiNews pelo celular.
  empresa("jornal", "Midara Shimbun", "📰", "comercio", "tokyo_redação-midara-shimbun", "mental", "Pautas, entrevistas e a manchete de amanhã.", ["Estagiário(a)", "Repórter@f", "Editor(a)@f", "Editor(a)-chefe@f", "Diretor(a) de redação (CEO)@f"]),
  // Viagem (pedido do dono, 25/11/2026): vende moto e carro (a bicicleta é no Shopping).
  empresa("concessionaria", "Minato Motors", "🚗", "comercio", "yokohama_minato-motors", "destreza", "Carros, do compacto ao esportivo de luxo.", ["Vendedor(a)", "Mecânico(a)@t", "Consultor(a) de vendas", "Gerente", "Diretor(a) (CEO)"]),
  empresa("motokaze", "Moto Kaze", "🏍️", "comercio", "osaka_moto-kaze", "destreza", "Scooters, motos urbanas e esportivas.", ["Vendedor(a)", "Mecânico(a)@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("hangar", "Hangar Haneda", "🛫", "comercio", "tokyo_hangar-haneda", "mental", "Helicópteros, jatos e clientes milionários.", ["Atendente de pista", "Mecânico(a) de aeronaves@t", "Piloto@f", "Chefe do hangar@f", "Diretor(a) (CEO)"]),
  // Acessórios (pedido do dono, 26/11/2026): moda, tecnologia e luxo vendem acessórios; a lavanderia limpa.
  empresa("boutique", "Boutique Harajuku", "👗", "comercio", "tokyo_boutique-harajuku", "social", "Moda de Harajuku, vitrine nova toda semana.", ["Vendedor(a)", "Estilista", "Consultor(a) de imagem@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("games", "Games de Akihabara", "🎮", "comercio", "tokyo_games-de-akihabara", "destreza", "Consoles, peças e equipamento de quem trabalha com as mãos.", ["Atendente", "Técnico(a) de montagem@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("galeria", "Galeria Midōsuji", "♦️", "comercio", "osaka_avenida-midosuji", "social", "As grifes de luxo da avenida, peça por peça.", ["Vendedor(a)", "Consultor(a) de luxo", "Gerente da galeria", "Diretor(a) (CEO)"]),
  empresa("lavanderia", "Lavanderia Bolhas", "🧺", "comercio", "hanazono_lavanderia-bolhas", "destreza", "Máquinas girando e acessórios como novos.", ["Atendente", "Passador(a)", "Gerente", "Dono(a) (CEO)"]),
  empresa("brinquedos", "Brinquedos Kuma", "🧸", "comercio", "osaka_brinquedos-kuma", "social", "Prateleiras coloridas e ursos de todos os tamanhos.", ["Repositor(a)", "Vendedor(a)", "Gerente", "Dono(a) (CEO)"]),
  // ---- Lazer (pedido do dono, 29/11/2026): os 12 lugares de lazer viram empresas; a entrada vai para o caixa (70%, como as lojas) ----
  empresa("onsen", "Onsen Jōzankei", "♨️", "comercio", "sapporo_onsen-jōzankei", "social", "Banhos quentes, yukatas dobradas e hóspedes relaxados.", ["Atendente", "Recepcionista", "Gerente", "Dono(a) (CEO)"]),
  empresa("mirante", "Mirante Moiwa", "🌌", "comercio", "sapporo_mirante-moiwa", "mental", "Teleférico, vista da cidade e o sino dos namorados.", ["Bilheteiro(a)", "Guia", "Supervisor(a)", "Diretor(a) (CEO)"]),
  empresa("aquario", "Aquário Umi no Hoshi", "🐠", "comercio", "yokohama_aquário-umi-no-hoshi", "mental", "Tanques gigantes, ração na hora certa e visitantes encantados.", ["Monitor(a)", "Tratador(a)@t", "Tratador(a)-chefe@t", "Curador(a)", "Diretor(a) (CEO)"]),
  empresa("zoologico", "Zoológico Maruyama", "🦒", "comercio", "sapporo_zoológico-maruyama", "corpo", "Recintos limpos, comida certa e bichos felizes.", ["Ajudante", "Tratador(a)@t", "Tratador(a)-chefe@t", "Diretor(a) (CEO)"]),
  empresa("karaoke", "Karaokê Utahime", "🎤", "comercio", "tokyo_karaokê-utahime", "social", "Salas de todos os tamanhos e microfone até o primeiro trem.", ["Atendente", "Supervisor(a)", "Gerente", "Dono(a) (CEO)"]),
  empresa("boliche", "Boliche Strike", "🎳", "comercio", "osaka_boliche-strike", "destreza", "Sapatos, bolas e pistas sempre lisinhas.", ["Atendente", "Mecânico(a) de pista@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("fliperama", "Fliperama Game Center", "🕹️", "comercio", "osaka_fliperama-game-center", "destreza", "Fichas, máquinas piscando e pelúcias no pegador.", ["Atendente", "Técnico(a) de máquinas@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("patinacao", "Pista de Patinação", "⛸️", "comercio", "sapporo_pista-de-patinação", "corpo", "Patins no tamanho certo e gelo bem cuidado.", ["Atendente de pista", "Instrutor(a)@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("yumeland", "Parque Yumeland", "🎡", "comercio", "osaka_parque-yumeland", "social", "Bilheteria, filas e a roda-gigante ao pôr do sol.", ["Monitor(a) de brinquedo", "Atendente", "Supervisor(a)", "Gerente", "Diretor(a) (CEO)"]),
  empresa("bar", "Bar Midnight Rose", "🍸", "comercio", "tokyo_bar-midnight-rose", "destreza", "Coqueteleira, gelo certo e conversa baixa no balcão.", ["Garçom/Garçonete", "Bartender@t", "Bartender-chefe@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("clube", "Clube Neon Heart", "🎶", "comercio", "tokyo_clube-neon-heart", "social", "A porta, a lista VIP e a pista cheia até de manhã.", ["Segurança", "Promoter", "DJ@t", "Gerente", "Dono(a) (CEO)"]),
  empresa("cinema", "Cinema Starlight", "🎬", "comercio", "tokyo_cinema-starlight", "mental", "Bilheteria, pipoca e a sessão das dez lotada.", ["Bilheteiro(a)", "Projecionista@t", "Gerente", "Dono(a) (CEO)"]),
];
/** A empresa de um canal de RP (o lugar de lazer vende a entrada para o caixa dela). */
export const empresaDoCanal = (canal: string) => EMPRESAS.find((e) => e.canal === canal) ?? null;

export const empresaPorId = (id: string | null | undefined) => EMPRESAS.find((e) => e.id === id) ?? null;

/**
 * As empresas em grupos de até 25 (o teto de opções de um menu do Discord): as públicas e os comércios, que
 * passam de 25 e viram "Comércios e lojas (1/2)", "(2/2)". Toda tela que lista empresas num menu usa isto.
 */
export function gruposDeEmpresas(): { id: string; rotulo: string; lista: Empresa[] }[] {
  const grupos: { id: string; rotulo: string; lista: Empresa[] }[] = [];
  for (const [tipo, nome] of [["publica", "🏛️ Empresas públicas"], ["comercio", "🏪 Comércios e lojas"]] as const) {
    const todas = EMPRESAS.filter((e) => e.tipo === tipo);
    const partes = Math.ceil(todas.length / 25);
    for (let n = 0; n < partes; n++) grupos.push({ id: `${tipo}${n}`, rotulo: partes > 1 ? `${nome} (${n + 1}/${partes})` : nome, lista: todas.slice(n * 25, (n + 1) * 25) });
  }
  return grupos;
}
