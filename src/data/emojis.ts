// Emojis PRÓPRIOS do bot (emojis do APLICATIVO, não do servidor) — skill pedir-emoji.
//
// O código continua escrevendo o emoji Unicode (🌸, ☕, 📜...). Quando um deles
// ganha arte própria em assets/emojis/rp_<nome>.png:
//   - banners e ícones grandes passam a usar a arte (src/ui/icone.ts) — rode
//     `npm run banners` para redesenhar;
//   - depois de `npm run emojis -- executar`, o texto das mensagens pode trocar
//     o Unicode pelo `<:rp_nome:id>` com `emTexto(...)`.
// Sem arte ou sem id, fica o Unicode: nada quebra.
//
// ⚠️ Nome de CANAL, CATEGORIA e CARGO só aceita emoji Unicode: emoji próprio não
// entra lá (limite do Discord), só em mensagens, botões e imagens.
//
// Os emojis dos cargos de COR (🍓 🍊 🩵 🖤...) ficam Unicode de propósito
// (decisão do dono, 24/11/2026): não entram em nenhum lote de emoji próprio.
//
//   nome (sem "rp_") -> emojis Unicode que ele substitui

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PASTA_EMOJIS = path.join(RAIZ, "assets", "emojis");
export const ARQUIVO_IDS = path.join(RAIZ, "src", "data", "emojis-ids.json");

export const EMOJIS: Record<string, readonly string[]> = {
  // Medalhões dos banners (os primeiros a ganhar arte própria).
  sakura: ["🌸"],
  pergaminho: ["📜"],
  mapa: ["🗺️", "🗾"],
  megafone: ["📢"],
  ticket: ["🎫"],
  laco: ["🎀"],
  paleta: ["🎨"],
  estrela: ["🌟", "⭐"],
  ideia: ["💡"],
  bolo: ["🎂"],
  ficha: ["📝", "📂", "🗂️", "✍️", "📏"],
  calendario: ["📅", "🗓️"],
  escudo: ["🛡️"],
  torre_tokyo: ["🗼"],
  torii: ["⛩️"],
  polvo: ["🐙"],
  ponte: ["🌉"],
  boneco_de_neve: ["⛄"],
  tulipa: ["🌷"],
  escola: ["🏫"],
  capelo: ["🎓"],

  // Ícones grandes dos lugares: UM por TIPO de lugar, não um por lugar (decisão
  // do dono, 24/11/2026: 12 em vez de 78). Lugar cujo emoji já é de banner
  // (⛩️ santuário, 🌸 parque...) usa a arte do banner.
  comida: ["🍜"],
  doces_e_cafe: ["☕"],
  loja: ["🛍️"],
  transporte: ["🚉", "🚇", "🚦"],
  rua: ["🌆", "🌃", "🏙️", "🏯", "🏮"],
  vida_noturna: ["🍸", "🎵", "🍻"],
  lazer: ["🎡"],
  natureza: ["🌳", "🏞️", "🏖️", "🌤️"],
  moradia: ["🏠", "🏡", "🏨"],
  servicos: ["🏢"],
  estudo: ["📖", "📚", "🧪", "🎼", "🔬", "🏛️", "🎸"],
  esporte: ["🏀", "⚽", "🏊", "🏟️", "🥋"],

  // Kit mínimo do TEXTO das mensagens (os que mais se repetem). O resto do texto fica Unicode.
  sucesso: ["✅", "👍"],
  erro: ["❌"],
  aviso: ["⚠️"],
  ideias: ["💭"],
  ambiente: ["🎐"],
  local: ["📍"],
  brilho: ["✨"],
  carta: ["💌", "📩"],

  // Lote 4 (24/11/2026): os 12 que faltavam no texto das mensagens. Os outros
  // genéricos do texto foram somados acima a emojis próprios que já existiam
  // (lista dos que podem ganhar arte própria depois: .claude/emojis.md).
  // Oficina: também o ícone das concessionárias (Minato Motors e Moto Kaze).
  ferramenta: ["🛠️"],
  sino: ["🔔"],
  sirene: ["🚨"],
  parceria: ["🤝"],
  lupa: ["🔍", "🔎", "👀"],
  conversa: ["💬"],
  coracao: ["💗", "💞"],
  coroa: ["👑", "🏅"],
  cadeado: ["🔒"],
  festa: ["🎉"],
  teatro: ["🎭"],
  camera: ["📸"],

  // Lotes 5 e 6 (25/11/2026): genéricos do texto que emprestavam uma arte que não combinava.
  // Era o ➕, que todas as telas usam como "mais" (Comprar, Guardar, Seguir...): o fone com + aparecia nelas (27/11/2026).
  criar_sala: ["🎙️"],
  maioridade: ["🔞"],
  relatorio: ["📊"],
  etiqueta: ["🏷️"],
  balanca: ["⚖️"],
  ampulheta: ["⏳"],
  outono: ["🍁", "🍂"],
  broto: ["🌱"],
  robo: ["🤖"],
  bule: ["🫖"],
  memes: ["😹"],
  borboleta: ["🦋"],
  novidade: ["🆕"],
  espiral: ["🌀"],
  // O 💎 é da Onyra desde 30/11/2026 (pedido do dono: o copinho rosa); o diamante (Galeria, Luxo, Patrimônio, nível 35) é o ♦️ (o 💠 já é o anel de prata).
  diamante: ["♦️"],
  onyra: ["💎"],

  // Lotes 7 e 8 (25/11/2026): um ícone por LUGAR nos tipos mais misturados (pedido do
  // dono; desfaz o "um por tipo" em lazer, serviços, comida, doces e lojas). O ícone do
  // tipo ficou com o lugar que ele desenha (lámen, café, sacola, roda-gigante, balcão).
  karaoke: ["🎤"],
  cinema: ["🎬"],
  fliperama: ["🕹️"],
  boliche: ["🎳"],
  aquario: ["🐠"],
  fogos: ["🎆"],
  patinacao: ["⛸️"],
  zoologico: ["🦒"],
  lavanderia: ["🧺"],
  farmacia: ["💊"],
  enfermaria: ["🩹"],
  conselho: ["📋"],
  salao: ["💇"],
  delegacia: ["🚓"],
  banco: ["🏦"],
  hospital: ["🏥"],
  bento: ["🍱"],
  curry: ["🍛"],
  oden: ["🍢"],
  hamburguer: ["🍔"],
  sushi: ["🍣"],
  bubble_tea: ["🧋"],
  cha: ["🍵"],
  dango: ["🍡"],
  croissant: ["🥐"],
  bolo_fatia: ["🍰"],
  chocolate: ["🍫"],
  konbini: ["🏪"],
  roupa: ["👗"],
  cosmeticos: ["💄"],
  games: ["🎮"],
  pelucia: ["🧸"],
  flores: ["💐"],
  petshop: ["🐈"],

  // Lote 9 (25/11/2026): ficha e raças. Cores do próprio assunto, não o rosa (pedido do dono).
  humano: ["🧑"],
  elfo: ["🧝"],
  feerico: ["🧚"],
  anjo: ["😇"],
  demonio: ["😈"],
  demi_humano: ["🐾"],
  // Lote 73 (02/12/2026): a Slime. O 🫧 dela já era o ramune; a raça usa o 🪼, que nada mais usa.
  slime: ["🪼"],
  // Inventário e as categorias de item (lote 11): Unicode que nenhum item do catálogo usa.
  mochila: ["🎒"],
  roupas: ["👚"],
  acessorios: ["📿"],
  eletronicos: ["🔌"],
  alimentos: ["🥢"],
  moveis: ["🪞"],
  especiais: ["🔮"],
  // Lote 12: as categorias novas do catálogo (25/11/2026), o dinheiro (Mi-Yens) e "Outros".
  bebidas: ["🫗"],
  saude: ["🩺"],
  presentes: ["🎊"],
  dinheiro: ["💴"],
  outros: ["📦"],
  // Lote 13: um por item do catálogo (o Unicode é só a chave: ver src/data/itens.ts), os botões da
  // mochila e os debuffs de fome e sede.
  ingredientes: ["🥕"],
  onigiri: ["🍙"],
  ramen_instantaneo: ["🍥"],
  agua: ["💧"],
  suco: ["🧃"],
  cafe: ["🧉"],
  energetico: ["⚡"],
  remedio: ["💉"],
  kit_socorros: ["⛑️"],
  celular_basico: ["📱"],
  celular_intermediario: ["📲"],
  celular_top: ["📳"],
  alianca: ["💒"],
  racao: ["🦴"],
  caixa_misteriosa: ["🪅"],
  consumir: ["🍽️"],
  voltar: ["↩️"],
  anterior: ["◀️"],
  proxima: ["▶️"],
  inanicao: ["💀"],
  desidratacao: ["🥵"],
  doenca: ["🤒"],
  corpo: ["💪"],
  destreza: ["🏃"],
  mental: ["🧠"],
  racas: ["🧬"],
  dado: ["🎲"],
  aparencia: ["🖼️"],
  outra_obra: ["📺"],
  enviar: ["📨"],
  lixeira: ["🗑️"],
  entrada: ["📥"],
  editar: ["✏️"],

  // Lotes 14 a 19 (25/11/2026): itens das lojas, bolsas, veículos, apps do celular, sistemas.
  // Cores do próprio objeto (rosa só onde faz sentido, pedido do dono).
  mochi: ["🥮"],
  pao_de_melao: ["🍞"],
  karaage: ["🍗"],
  shake_de_proteina: ["🥤"],
  cerveja: ["🍺"],
  rosa: ["🌹"],
  caixa_de_bombons: ["💝"],
  bolsa: ["👜"],
  mochila_escolar: ["👝"],
  mala_de_viagem: ["🧳"],
  scooter: ["🛵"],
  moto: ["🏍️"],
  moto_esportiva: ["🛞"],
  carro_compacto: ["🚙"],
  carro: ["🚗"],
  minivan: ["🚐"],
  esportivo_luxo: ["🏎️"],
  helicoptero: ["🚁"],
  jato: ["🛩️"],
  app_gram: ["📷"],
  app_chat: ["🗨️"],
  noticias: ["📰", "🗞️"],
  carteira_pay: ["💳"],
  trabalho: ["💼"],
  mercado: ["🛒"],
  match: ["💘"],
  takoyaki: ["🧆"],
  presente: ["🎁"],
  relogio: ["🕐", "⏱️", "⏰"],
  chave: ["🔑"],
  recibo: ["🧾"],
  grafico: ["📈"],
  bussola: ["🧭"],
  grupo: ["👥"],
  transferencia: ["💸", "💰"],
  trofeu: ["🏆"],
  sinal: ["📶"],
  sem_sinal: ["📵"],
  loja_departamento: ["🏬"],

  // Lote 24 (26/11/2026): o que faltava. Carinhas (😴 🥱 😵 😅) = a mascote do servidor (lote 25).
  genero: ["🚻"],
  masculino: ["♂️"],
  feminino: ["♀️"],
  intersexo: ["🌗"],
  agenero: ["🌫️"],
  homem: ["👨"],
  mulher: ["👩"],
  fluido: ["🌈"],
  curtida: ["❤️"],
  descurtida: ["💔"],
  contatos: ["📇"],
  bloquear: ["🚫"],
  nova_conversa: ["✉️"],
  link: ["🔗"],
  pausar: ["⏸️"],
  continuar: ["🔄"],
  tela_parada: ["💤"],
  celular_popular: ["☎️"],
  descansar: ["😴"],
  mansao: ["🏰"],
  moradores: ["🫂"],
  planta: ["🪴"],
  sofa: ["🛋️"],
  despejo: ["🏚️"],
  cama: ["🛏️"],
  campainha: ["🛎️"],
  porta: ["🚪"],
  bicicleta: ["🚲"],
  sake: ["🍶"],
  caneta: ["🖋️"],
  aviso_oficial: ["📣"],
  funcionario: ["👤"],
  rebaixar: ["📉"],
  preco: ["💲"],
  cadeira_ceo: ["🪑"],
  trocar_cracha: ["🔁"],
  encerrar: ["🏁"],
  hakusai: ["🥬"],
  ouro: ["🥇"],
  prata: ["🥈"],
  bronze: ["🥉"],
  saida: ["📤"],
  cansaco: ["🥱"],
  exaustao: ["😵"],
  aviao: ["✈️"],
  shinkansen: ["🚆"],
  fumaca: ["💨"],
  raspando: ["😅"],
  suor: ["💦"],
  teclado: ["⌨️"],
  soroban: ["🔢"],

  // Lote 29 (26/11/2026): higiene e debuffs novos; os que mostram rosto são a mascote.
  lenco_umedecido: ["🧻"],
  desodorante: ["🧴"],
  kit_de_higiene: ["🪥"],
  higiene: ["🧼"],
  ferido: ["🤕"],
  inconsciente: ["💫"],
  mal_cheiroso: ["🦨"],
  imundo: ["🪰"],

  // Lote 30 (26/11/2026): cômodos da moradia, obras e comida caseira.
  banheiro: ["🚿"],
  cozinha: ["🍳"],
  escritorio: ["💻"],
  garagem: ["🅿️"],
  spa: ["🧖"],
  adega: ["🍷"],
  heliponto: ["🛬"],
  academia: ["🏋️"],
  projeto: ["🏗️"],
  construir: ["🧱"],
  obra: ["🔨"],
  refeicao_caseira: ["🍚"],
  marmita_caseira: ["🥡"],
  curry_caseiro: ["🥘"],
  nabe: ["🍲"],
  // Lote 32 (26/11/2026): receitas novas da cozinha.
  tamagoyaki: ["🥞"],
  missoshiro: ["🥣"],
  gyudon: ["🍖"],
  legumes_salteados: ["🥗"],
  gyoza: ["🥟"],
  tempura: ["🍤"],
  // Lote 33 (26/11/2026): nível de cozinheiro e "Com capricho" (chapéu de chef, sem rosto).
  cozinheiro: ["👩‍🍳", "🧑‍🍳"],
  // Lote 34: comidas, bebidas e presentes (26/11/2026).
  agua_de_coco: ["🥥"],
  caixa_de_balas: ["🍬"],
  calpis: ["🥛"],
  caranguejo: ["🦀"],
  cha_de_jasmim: ["🌼"],
  champanhe: ["🍾"],
  chaveiro: ["🗝️"],
  chuhai: ["🍹"],
  cupcake: ["🧁"],
  donut: ["🍩"],
  edamame: ["🫛"],
  energetico_duplo: ["🔋"],
  girassois: ["🏵️"],
  grou_de_papel: ["🕊️"],
  highball: ["🥂"],
  ingressos_de_cinema: ["🎞️"],
  iogurte_de_beber: ["🍼"],
  isotonico: ["🧊"],
  kakigori: ["🍧"],
  kare_pan: ["🥯"],
  katsu_sando: ["🥪"],
  leite_com_mel: ["🍯"],
  leque: ["🪭"],
  limonada: ["🍋"],
  marcador_de_livro: ["🔖"],
  matcha_latte: ["🌿"],
  melao_premium: ["🍈"],
  milkshake: ["🍨"],
  morangos: ["🍒"],
  nikuman: ["🫔"],
  okonomiyaki: ["🫓"],
  omamori: ["🧿"],
  pelucia_gigante: ["🐻"],
  perfume: ["🪷"],
  pessego_branco: ["🍐"],
  pizza: ["🍕"],
  pudim: ["🍮"],
  ramune: ["🫧"],
  refrigerante: ["🥫"],
  relogio_de_pulso: ["⌚"],
  sakura_latte: ["💮"],
  senbei: ["🍘"],
  sopa_de_milho: ["🌽"],
  sorvete: ["🍦"],
  suco_de_laranja: ["🫙"],
  suco_de_maca: ["🍎"],
  taiyaki: ["🎏"],
  udon: ["🫕"],
  unaju: ["🐟"],
  waffle: ["🧇"],
  yaki_imo: ["🍠"],
  yakiniku: ["🥩"],
  yakisoba: ["🍝"],
  // Lote 35: acessórios (tiers e marcas).
  anel_de_artesao: ["🔷"],
  anel_de_prata: ["💠"],
  bandana_de_trabalho: ["🧣"],
  bone_esportivo: ["🧢"],
  broche_de_coruja: ["🦉"],
  broche_de_estrela: ["✴️"], // era 🌠, que virou o Destino (lote 66)
  broche_de_fita: ["🎗️"],
  chapeu_de_aba: ["👒"],
  colar_de_perolas: ["🦪"],
  faixa_de_cabeca: ["🎽"],
  fones_esportivos: ["🎧"],
  gravata_de_seda: ["👔"],
  laco_de_cetim: ["🪢"],
  lupa_de_joalheiro: ["🔭"],
  luvas_de_precisao: ["🧤"],
  monoculo_de_cristal: ["🧐"],
  munhequeira: ["🤾"],
  oculos_de_armacao_fina: ["🤓"],
  oculos_de_leitura: ["👓"],
  oculos_de_ouro: ["🌝"],
  oculos_de_protecao: ["🥽"],
  oculos_esportivos: ["🕶️"],
  pingente_de_ampulheta: ["⌛"],
  presilha_de_cabelo: ["🪮"],
  pulseira_de_titanio: ["🎖️"],
  relogio_de_bolso: ["🕓"],
  relogio_de_corrida: ["⏲️"],
  relogio_social: ["🕰️"],
  // Lote 36: genéricos que faltavam (MiFans, investimentos, convivência, guias).
  mifans: ["💋"],
  cancelar_renovacao: ["🛑"],
  denunciar: ["🚩"],
  globo: ["🌐"],
  poupanca: ["🐷"],
  micoin: ["🪙"],
  montanha_russa: ["🎢"],
  flor_murcha: ["🥀"],
  porta_moedas: ["👛"],
  pedido: ["🙋"],
  cozinhar_junto: ["👫"],
  cortar_acesso: ["⛔"],
  alvo: ["🎯"],
  como_funciona: ["❓", "❔"],
  indice: ["📑"],
  escada: ["🪜"],
  bairro: ["🏘️"],
  esquadro: ["📐"],
  passe_de_trem: ["🚃"],
  bem_descansado: ["😌"],
  // Lote 37: relacionamentos, família, conquistas, raças e interface.
  melhores_amigos: ["🫶"],
  interesse: ["💓"],
  namoro: ["💑"],
  bebe: ["👶"],
  avos: ["👴"],
  pais: ["👪"],
  irmaos: ["🧒"],
  gestacao: ["🤰"],
  cracha: ["🪪"],
  generosidade: ["💖"],
  selfie: ["🤳"],
  trevo: ["🍀"],
  fogo: ["🔥"],
  lobo: ["🐺"],
  olho: ["👁️"],
  pena: ["🪶"],
  cisne: ["🦢"],
  sino_mudo: ["🔕"],
  conjuntos: ["🧥"],
  salvar: ["💾"],
  alfinete: ["📌"],
  // Lote 39: telas novas em imagem, lazer, combate, noivado e Nefilim.
  onsen: ["♨️"],
  mirante: ["🌌"],
  noite: ["🌙"],
  clube: ["🎶"],
  ingresso: ["🎟️"],
  hangar: ["🛫"],
  boia: ["🛟"],
  ataque: ["⚔️"],
  iniciativa: ["👟"],
  aberto: ["🔓"],
  noivado: ["💟"],
  nefilim: ["🪽"],
  // Lote 43: o Foco do combate (o 🔮 era a categoria Especiais da mochila, um baú), a janela da viagem e o mais/menos.
  foco: ["🕯️"],
  janela: ["🪟"],
  mais: ["➕"],
  menos: ["➖"],
  // Lote 45: táxi e ônibus (usavam a arte do trem, rp_transporte).
  taxi: ["🚕"],
  onibus: ["🚌"],
  // Lote 50 (27/11/2026): genéricos dos minigames sem arte nenhuma antes. As facas do sushi, o livro fechado, o morango
  // (🍓 e 🍑 são cargos de cor: ficam Unicode) e a coluna romana (🏛️ já é "estudo") entram só pelo NOME.
  chave_inglesa: ["🔧"],
  chave_de_fenda: ["🪛"],
  serrote: ["🪚"],
  extintor: ["🧯"],
  ima: ["🧲"],
  tesoura: ["✂️"],
  caixa_de_ferramentas: ["🧰"],
  parafuso: ["🔩"],
  caneta_vermelha: ["🖍️"],
  caixa_registradora: ["🏧"],
  imprensa: ["🖨️"],
  caravela: ["⛵"],
  bandeiras_meiji: ["🎌"],
  corrente_partida: ["⛓️"],
  capacete_antigo: ["🪖"],
  // Lote 53 (29/11/2026): o lazer-emprego (jogos de turno dos lugares de lazer e os opcionais da noite). Pelo NOME (só nas
  // cenas, ARTE_DA_CENA em src/ui/minigame-cenas.ts): binoculo, ficha_de_fliperama, gelo, fura_fila, fones_de_dj e racao_de_peixe.
  banheira: ["🛁"],
  yukata: ["👘"],
  teleferico: ["🚡"],
  bola_de_boliche: ["🎱"],
  pista_de_boliche: ["🛤️"],
  copo_de_uisque: ["🥃"],
  alto_falante: ["🔊"],
  poltrona_de_cinema: ["💺"],
  barrar: ["✋"],
  maos_pro_alto: ["🙌"],
  palmas: ["👏"],
  giro_de_danca: ["💃"],
  pisao: ["🦶"],
  pose: ["🕺"],
  paz: ["✌️"],
  lua_cheia: ["🌕"],
  baguete: ["🥖"],
  batata_frita: ["🍟"],
  bolinha: ["🎾"],
  ovo_marinado: ["🥚"],
  combustivel: ["⛽"],
  oleo: ["🛢️"],
  vento: ["🌬️"],
  salto_patinacao: ["⤴️"],
  // Lote 66 (01/12/2026, pedido do dono: "quais ícones faltam"): o que ainda saía genérico fora de Destinos e Dotes.
  // Loja premium e Destinos (o Broche de estrela saiu do 🌠 para o ✴️; o pacote de 10 era o 🔮 do baú, os bilhetes eram 🌟/💴).
  destino: ["🌠"],
  pacote_de_destinos: ["🎴"],
  slot_de_destino: ["🗄️"],
  dotes: ["🧩"],
  fragmento: ["🔹"],
  bilhete_xp: ["🆙"],
  bilhete_ganhos: ["💹"],
  boost: ["🚀"],
  ajuda: ["🆘"],
  // Navegação: rolagem do celular e cancelar (o ❌ do erro continua sendo a nuvem).
  topo: ["⏫"],
  subir: ["🔼"],
  descer: ["🔽"],
  fim: ["⏬"],
  cancelar: ["✖️"],
  votacao: ["🗳️"],
  // /mapa: não dá para ir, e a hora do lugar (a 🌙 já é a `noite`).
  bloqueado: ["🚧"],
  por_do_sol: ["🌇"],
  sol: ["☀️"],
  // Minigames: delegacia, livraria, estação, lavanderia (tecidos) e bubble tea.
  suspeito: ["🕵️"],
  depoimento: ["🗣️"],
  livro_vermelho: ["📕"],
  livro_verde: ["📗"],
  ponto_de_onibus: ["🚏"],
  jeans: ["👖"],
  la: ["🐑"],
  seda: ["🐛"],
  linho: ["🌾"],
  alfaiataria: ["🎩"],
  perolas: ["⚫"],
  // Lote 63 (01/12/2026): a carta de cada Destino. Cada um tem um Unicode só dele; os que já tinham arte de outro sentido
  // (🚀 boost, 💡 ideia, 👑 coroa, 🔮 Especiais...) trocaram em destinos.ts.
  destino_sorte_de_principiante: ["☘️"],
  destino_espirito_inabalavel: ["🗻"],
  destino_lider_nato: ["📯"],
  destino_mente_brilhante: ["🔦"],
  destino_estrela_ascendente: ["🔯"],
  destino_sangue_de_guerreiro: ["🗡️"],
  destino_alma_indomavel: ["🪔"],
  destino_instinto_agucado: ["🪬"],
  destino_abencoado_fortuna: ["🧧"],
  destino_persistencia: ["⛰️"],
  destino_destinado_a_grandeza: ["🔱"],
  destino_filho_da_fortuna: ["🎰"],
  destino_vontade_de_ferro: ["⚙️"],
  destino_predestinado: ["⚜️"],
  destino_herdeiro_de_uma_lenda: ["📃"],
  destino_alma_de_um_rei: ["🫅"],
  destino_o_improvavel: ["🃏"],
  destino_alem_dos_limites: ["🛸"],
  destino_protagonista: ["🎥"],
  destino_desafiante_do_destino: ["🌩️"],
  destino_anomalia_do_mundo: ["🪐"],
  destino_genio_entre_genios: ["🧑‍🎓"],
  destino_prodigio_inigualavel: ["🎋"],
  destino_legado_dos_deuses: ["🏺"],
  destino_abencoado_destino: ["🧵"],
  destino_herdeiro_celeste: ["☁️"],
  destino_escolhido_da_profecia: ["🌜"],
  destino_coroa_do_destino: ["🎇"],
  destino_livre_das_amarras: ["⛓️‍💥"],
  // Lote 64 (02/12/2026): o ícone de cada Dote, com um Unicode só dele (os que já tinham arte de outro sentido trocaram em
  // dotes.ts), e o Roll premium (a cápsula de gachapon). Nome encurtado onde rp_<nome> passava de 32 letras (limite do Discord).
  dote_pensamento_estrategico: ["♟️"],
  dote_mente_analitica: ["🧮"],
  dote_flexibilidade_natural: ["🤸"],
  dote_reflexos_rapidos: ["🏓"],
  dote_coordenacao_excepcional: ["🤹"],
  dote_resistencia_fisica: ["🫀"],
  dote_agilidade_natural: ["🐇"],
  dote_sentidos_agucados: ["👃"],
  dote_carismatico: ["😊"],
  dote_intimidador: ["😠"],
  dote_desenrolado: ["😎"],
  dote_bom_ouvinte: ["👂"],
  dote_maos_habilidosas: ["🖐️"],
  dote_instinto_de_combate: ["🥊"],
  dote_cacador_nato: ["🏹"],
  dote_furtivo: ["🥷"],
  dote_determinacao_inabalavel: ["🪨"],
  dote_azarado: ["🐈‍⬛"],
  dote_teimoso: ["🐐"],
  dote_madrugador: ["🌅"],
  dote_inquieto: ["🌪️"],
  dote_afinidade_magica: ["🪄"],
  dote_sobrenatural: ["👻"],
  dote_resistencia_mental: ["🧘"],
  dote_intuicao_extraordinaria: ["🔆"],
  dote_facilidade_de_adaptacao: ["🦎"],
  dote_intelectual: ["👨‍🎓"],
  dote_genio_natural: ["⚗️"],
  dote_memoria_fotografica: ["📽️"],
  dote_raciocinio_rapido: ["🗯️"],
  dote_aprendizado_acelerado: ["🔺"],
  dote_curioso_por_natureza: ["🤔"],
  dote_poliglota: ["🔤"],
  dote_enciclopedico: ["📙"],
  dote_atletico: ["🥾"],
  dote_forca_natural: ["🦾"],
  dote_equilibrio_perfeito: ["☯️"],
  dote_boa_constituicao: ["🩻"],
  dote_persuasivo: ["🫱"],
  dote_lider_nato: ["🔈"],
  dote_empatico: ["💕"],
  dote_diplomatico: ["🦩"],
  dote_observador: ["🧑‍🔬"],
  dote_espirito_competitivo: ["💯"],
  dote_talentoso: ["🖌️"],
  dote_artesao_nato: ["🪓"],
  dote_organizado: ["📁"],
  dote_meticuloso: ["🥼"],
  dote_criatividade_natural: ["〰️"],
  dote_bom_negociador: ["💱"],
  dote_planejador: ["📆"],
  dote_inventivo: ["🧑‍🔧"],
  dote_autodidata: ["📓"],
  dote_mira_precisa: ["🎑"],
  dote_maos_leves: ["🎈"],
  dote_sobrevivente: ["🚑"],
  dote_sangue_frio: ["🌨️"],
  dote_instinto_de_perigo: ["‼️"],
  dote_improvisador: ["🧷"],
  dote_sortudo: ["🎍"],
  dote_no_lugar_certo: ["📮"],
  dote_no_momento_certo: ["🕛"],
  dote_espirito_aventureiro: ["🌍"],
  dote_desastrado: ["🫨"],
  dote_noturno: ["🌛"],
  dote_instinto_arcano: ["☄️"],
  dote_tecnologia: ["🖥️"],
  dote_afinidade_elemental: ["🟠"],
  dote_percepcao_espiritual: ["👁️‍🗨️"],
  dote_talento_artistico: ["🎹"],
  roll_premium: ["✳️"],
};

const semVariacao = (e: string) => e.replace(/️/g, "");

// Unicode (sem FE0F) -> nome
const PELO_UNICODE = new Map<string, string>(
  Object.entries(EMOJIS).flatMap(([nome, lista]) => lista.map((u) => [semVariacao(u), nome] as const)),
);

/**
 * ÍCONE PELO NOME (`rp:<nome>`, ex.: "rp:cond_molhado"): para arte que não pode se ligar a um Unicode porque o mesmo Unicode
 * tem outro sentido em outra tela (o combate: ⚡ é Eletrizado, o elemento Raio, a forma Raio e a lata de energético). Vale onde
 * um emoji vale: nas imagens (`pngDoEmoji`), nos botões e menus (`emojiDoBot`) e no texto dos cartões (`emTexto`). Em rótulo
 * de botão/menu, que não mostra emoji próprio, sai (`semIcones`). O arquivo é `assets/emojis/rp_<nome>.png`.
 */
export const ICONE = /rp:([a-z0-9_]+)/g;
const ICONE_INTEIRO = /^rp:([a-z0-9_]+)$/;
/** `rp:<nome>` para usar no lugar de um emoji. */
export const icone = (nome: string) => `rp:${nome}`;
/** Tira os `rp:<nome>` de um texto que não mostra emoji próprio (rótulo de botão, opção de menu, autocompletar). */
export const semIcones = (t: string) => t.replace(ICONE, "").replace(/[ 	]{2,}/g, " ").trim();

/** Nome do emoji próprio que substitui este Unicode (ou o do `rp:<nome>`), ou null. */
export function nomeDoEmoji(unicode: string): string | null {
  const pelo = ICONE_INTEIRO.exec(unicode);
  if (pelo) return pelo[1]!;
  return PELO_UNICODE.get(semVariacao(unicode)) ?? null;
}

/** Caminho da arte própria (PNG) deste Unicode, se ela existir. */
export function arteDoEmoji(unicode: string): string | null {
  const nome = nomeDoEmoji(unicode);
  if (!nome) return null;
  const arquivo = path.join(PASTA_EMOJIS, `rp_${nome}.png`);
  return existsSync(arquivo) ? arquivo : null;
}

/**
 * Emoji enviado pelo NOME, para arte que não substitui nenhum Unicode (os golpes do fliperama em pixel art, lote 41: o ⬆️
 * e o 💥 continuam com o sentido deles nas outras telas). Ainda não enviado: a `reserva`.
 */
export function emojiPeloNome(nome: string, reserva: string): string {
  const id = carregarIds()[`rp_${nome}`]?.id;
  return id ? `<:rp_${nome}:${id}>` : reserva;
}

/** emojis-ids.json: `rp_nome` -> dados do emoji enviado ao aplicativo. */
export type IdsDeEmoji = Record<string, { id: string; [extra: string]: unknown }>;

let ids: IdsDeEmoji | null = null;
function carregarIds(): IdsDeEmoji {
  if (ids) return ids;
  try {
    ids = existsSync(ARQUIVO_IDS) ? JSON.parse(readFileSync(ARQUIVO_IDS, "utf8")) : {};
  } catch {
    ids = {};
  }
  return ids ?? {};
}

/** `<:rp_nome:id>` do emoji próprio deste Unicode, ou o próprio Unicode (um `rp:<nome>` ainda não enviado vira ✨). */
export function emojiDoBot(unicode: string): string {
  const nome = nomeDoEmoji(unicode);
  const id = nome ? carregarIds()[`rp_${nome}`]?.id : null;
  if (id) return `<:rp_${nome}:${id}>`;
  return ICONE_INTEIRO.test(unicode) ? "✨" : unicode;
}

/**
 * Troca, num texto, todo Unicode que tem emoji próprio enviado pelo `<:rp_nome:id>`.
 * Dentro de código (```bloco``` ou `trecho`) não troca: lá o Discord mostraria o
 * `<:rp_nome:id>` cru, como texto.
 */
export function emTexto(texto: string): string {
  return texto
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((parte, i) => (i % 2 ? parte : trocarEmojis(parte)))
    .join("");
}

/**
 * Todos os Unicode do mapa numa expressão só, do MAIS LONGO para o mais curto: emoji composto (👩‍🍳 = 👩 + ZWJ + 🍳)
 * casa inteiro antes do pedaço (🍳), senão "👩‍🍳" virava "👩‍" + o emoji da cozinha.
 */
const QUALQUER_EMOJI = new RegExp(
  [...PELO_UNICODE.keys()].sort((a, b) => b.length - a.length).map((u) => `${u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\ufe0f?`).join("|"),
  "gu",
);

function trocarEmojis(texto: string): string {
  // O que casou e ainda não foi enviado (sem id) fica como está, inteiro.
  return texto.replace(QUALQUER_EMOJI, (achado) => emojiDoBot(achado)).replace(ICONE, (achado) => emojiDoBot(achado));
}
