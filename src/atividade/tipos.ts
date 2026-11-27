// O que o bot e a página da ACTIVITY (web/cozinha/) trocam pela API (src/atividade/servidor.ts). Só tipos: a página
// importa este arquivo com `import type`, então nada aqui pode depender do Node nem do discord.js.

export type EtapaDaCozinha = "cesta" | "cortar" | "panela" | "temperar" | "fogo" | "frigideira";
export type NotaDaCozinha = "excelente" | "bom" | "raspando" | "mal";

/** Um ingrediente ou tempero: a arte fica em /arte/ing/<id>.webp. */
export interface IngNaTela { id: string; nome: string; emoji: string }

/** O estado da etapa (o mesmo DadosDaCozinha do motor, src/sistemas/minigames/jogos-cozinha.ts). */
export interface DadosNaTela {
  etapas: EtapaDaCozinha[];
  mesa: string[];
  pegos: number[];
  cortes: { id: string; pedacos: number }[];
  atual: number;
  feitos: number;
  ordem: string[];
  botoes: number[];
  naPanela: number;
  mexidas: number;
  precisa: number;
  pede: number[];
  postos: number[];
  espera: number;
  virar: number;
  tirar: number;
  virouEm: number | null;
}

/** Alguém na cozinha: o nome do personagem (sem ficha, o do Discord) e a foto (/arte/avatar/<id>.webp, se tiver). */
export interface Pessoa { id: string; nome: string; avatar: string | null }

/** Quem está na mesma Activity (a "sala" é a instância do Discord) e se pode cozinhar junto agora. */
export interface NaSala extends Pessoa { pode: boolean; porque?: string }

/** Cozinhando junto (👫): quem chamou faz as etapas 1 e 3, quem ajuda faz a 2. `vez` é o id de quem joga agora. */
export interface DuplaNaTela { quemChamou: Pessoa; parceiro: Pessoa; vez: string; eu: string }

export interface Recado { tipo: "sucesso" | "erro" | "aviso" | "info"; frase: string }

/** A partida em andamento. Os tempos são do relógio do BOT (ms): a página acerta o dela pelo `agora`. */
export interface VistaDoJogo {
  tipo: "jogo";
  modo: "teste" | "cozinha";
  prato: { item: string; nome: string; emoji: string };
  personagem: string;
  rodada: number;
  rodadas: number;
  acertos: number;
  perdoes: number;
  resultados: boolean[];
  inicio: number;
  prazo: number;
  agora: number;
  /** Quanto o fogo e a frigideira perdoam, para cada lado (ms). */
  folgaMs: number;
  /** O que a receita leva (a ficha), os potes da prateleira e o que vai à frigideira. */
  receita: string[];
  temperos: string[];
  frigideira: string;
  /** Todos os ingredientes e temperos que podem aparecer, por id. */
  ingredientes: Record<string, IngNaTela>;
  dados: DadosNaTela;
  /** Segundos de cada etapa e de quem é cada uma (na dupla). */
  segundos: number;
  /** A tela inicial: a partida está pronta, mas o relógio só corre quando alguém aperta Começar (api/comecar). */
  esperando: boolean;
  /** Só na tela inicial: quem mais está nesta Activity. */
  sala?: NaSala[];
  /** Só de quem chamou: pode chamar alguém da sala para cozinhar junto. */
  podeChamar?: boolean;
  dupla?: DuplaNaTela;
  recado?: Recado;
  /** Acertou a rodada que acabou de passar (a página comemora). */
  acertou?: boolean;
}

export interface VistaDoFim {
  tipo: "fim";
  modo: "teste" | "cozinha";
  prato: { item: string; nome: string; emoji: string };
  nota: NotaDaCozinha;
  nomeDaNota: string;
  emojiDaNota: string;
  acertos: number;
  frase: string;
  /** O prato pronto em GIF/PNG (o mesmo desenho do Discord), em /api/imagem/<id>. */
  imagem: string | null;
  cozinheiro: string | null;
  /** Feito em dupla: com quem. */
  com?: string;
}

/** Na sala de alguém que ainda vai começar: espera ser chamado (ou só olha). */
export interface VistaDaSala {
  tipo: "sala";
  anfitriao: Pessoa;
  prato: { item: string; nome: string; emoji: string };
  etapas: EtapaDaCozinha[];
  segundos: number;
  frase: string;
}

/** Nada para jogar agora (sem partida, ou a partida não é da cozinha). */
export interface VistaDeNada { tipo: "nada"; frase: string }

export type Vista = VistaDoJogo | VistaDoFim | VistaDaSala | VistaDeNada;

export interface RespostaDoToken { access_token: string; sessao: string }
/** `arte`: a versão da arte (muda quando um PNG muda): vai em todo endereço de imagem, para o navegador não ficar com a velha. */
export interface Configuracao { clientId: string; demo: boolean; arte: string }
