// GUIA DAS CIDADES (documento "Sistemas Fundamentais": "informações sobre regiões, estabelecimentos, serviços e
// pontos turísticos"; 26/11/2026). Fica dentro do 🗺️ MiMap: cada cidade e escola tem o seu 📖 Guia, com a
// região, como chegar e os lugares separados em SEÇÕES. Aqui só a seção de cada lugar; o resto (lojas, empresas,
// bilheteria, hotel, +20) o guia tira dos próprios sistemas, para nunca ficar desatualizado.
//
// Lugar novo em cidades.ts precisa de seção aqui (o teste do celular confere).

export type SecaoDoGuia = "turismo" | "comida" | "compras" | "lazer" | "servicos" | "bairro" | "estudo";

export const SECOES: Record<SecaoDoGuia, { emoji: string; nome: string; resumo: string }> = {
  turismo: { emoji: "📸", nome: "Pontos turísticos", resumo: "O que conhecer, passear e fotografar." },
  comida: { emoji: "🍜", nome: "Comer e beber", resumo: "Cafés, doces, restaurantes e bares de comida." },
  compras: { emoji: "🛍️", nome: "Compras", resumo: "Lojas, mercados e concessionárias." },
  lazer: { emoji: "🎉", nome: "Lazer e diversão", resumo: "Para se divertir de dia e de noite." },
  servicos: { emoji: "🧭", nome: "Serviços", resumo: "Transporte, saúde, banco, governo e hospedagem." },
  bairro: { emoji: "🏘️", nome: "Bairros e moradia", resumo: "Onde a cidade mora." },
  estudo: { emoji: "🎓", nome: "Aulas e estudo", resumo: "Salas, bibliotecas e laboratórios." },
};
/** A ordem das seções no guia. */
export const ORDEM_DAS_SECOES: SecaoDoGuia[] = ["turismo", "comida", "compras", "lazer", "servicos", "bairro", "estudo"];

/** A seção de cada lugar: chave do canal (`<cidade>_<slug>`) → seção. */
export const SECAO_DO_LUGAR: Record<string, SecaoDoGuia> = {
  // Tokyo
  "tokyo_estação-de-shibuya": "servicos", "tokyo_cruzamento-de-shibuya": "turismo", "tokyo_metrô-de-tóquio": "servicos",
  "tokyo_shopping-hoshizora": "compras", "tokyo_boutique-harajuku": "compras", "tokyo_cosméticos-miyu": "compras",
  "tokyo_salão-bijou": "servicos", "tokyo_games-de-akihabara": "compras", "tokyo_cafeteria-sakura": "comida",
  "tokyo_bubble-tea-momo": "comida", "tokyo_hangar-haneda": "compras", "tokyo_redação-midara-shimbun": "servicos",
  "tokyo_karaokê-utahime": "lazer", "tokyo_cinema-starlight": "lazer", "tokyo_ruas-de-shinjuku": "turismo",
  "tokyo_bar-midnight-rose": "lazer", "tokyo_clube-neon-heart": "lazer",
  // Kyoto
  "kyoto_terminal-de-ônibus": "servicos", "kyoto_ruas-de-gion": "turismo", "kyoto_santuário-inari": "turismo",
  "kyoto_jardim-de-sakura": "turismo", "kyoto_bosque-de-bambu": "turismo", "kyoto_casa-de-chá-uji": "comida",
  "kyoto_doceria-tsukimi": "comida", "kyoto_mercado-nishiki": "compras", "kyoto_livraria-kotonoha": "compras",
  "kyoto_ciclovia-do-rio-kamo": "lazer", "kyoto_casas-machiya": "bairro",
  // Osaka
  "osaka_estação-de-umeda": "servicos", "osaka_avenida-midosuji": "turismo", "osaka_rua-de-dotonbori": "turismo",
  "osaka_ramen-kuidaore": "comida", "osaka_lanchonete-yume": "comida", "osaka_restaurante-familiar-okan": "comida",
  "osaka_fliperama-game-center": "lazer", "osaka_boliche-strike": "lazer", "osaka_parque-yumeland": "lazer",
  "osaka_brinquedos-kuma": "compras", "osaka_distrito-shinsekai": "turismo", "osaka_moto-kaze": "compras",
  "osaka_izakaya-tanuki": "comida", "osaka_beco-hōzenji": "turismo", "osaka_delegacia-de-namba": "servicos",
  "osaka_ponto-de-táxi": "servicos",
  // Yokohama
  "yokohama_ponte-da-baía": "turismo", "yokohama_estação-minato-mirai": "servicos", "yokohama_minato-motors": "compras",
  "yokohama_orla-minato-mirai": "turismo", "yokohama_rua-motomachi": "turismo", "yokohama_hotel-lumière": "servicos",
  "yokohama_recepção-lumière": "servicos", "yokohama_quartos-lumière": "servicos", "yokohama_aquário-umi-no-hoshi": "turismo",
  "yokohama_padaria-croissant-de-lune": "comida", "yokohama_confeitaria-ribbon": "comida",
  "yokohama_floricultura-hanakotoba": "compras", "yokohama_banco-mitsuboshi": "servicos", "yokohama_hospital-minato": "servicos",
  // Sapporo
  "sapporo_estação-de-sapporo": "servicos", "sapporo_parque-odori": "turismo", "sapporo_pista-de-patinação": "lazer",
  "sapporo_onsen-jōzankei": "turismo", "sapporo_sushi-bar-otaru": "comida", "sapporo_chocolateria-shirayuki": "comida",
  "sapporo_pet-shop-nekomimi": "compras", "sapporo_zoológico-maruyama": "turismo", "sapporo_lago-shikotsu": "turismo",
  "sapporo_academia-polaris": "lazer", "sapporo_mirante-moiwa": "turismo",
  // Hanazono
  "hanazono_parque-das-cerejeiras": "turismo", "hanazono_ruas-residenciais": "bairro", "hanazono_apartamentos-hanazono": "bairro",
  "hanazono_casas-de-hanazono": "bairro", "hanazono_konbini-24h": "compras", "hanazono_lavanderia-bolhas": "servicos",
  "hanazono_estação-de-hanazono": "servicos", "hanazono_farmácia-hanazono": "servicos", "hanazono_prefeitura-de-hanazono": "servicos",
  "hanazono_praia-de-hanazono": "turismo",
  // Escola Técnica Hanazono
  "colegio_portão-da-escola": "turismo", "colegio_sala-de-aula": "estudo", "colegio_corredores": "lazer",
  "colegio_pátio-escolar": "lazer", "colegio_terraço-da-escola": "lazer", "colegio_biblioteca-escolar": "estudo",
  "colegio_laboratório-de-ciências": "estudo", "colegio_sala-de-artes": "estudo", "colegio_sala-de-música": "estudo",
  "colegio_quadra-coberta": "lazer", "colegio_campo-esportivo": "lazer", "colegio_clube-de-kendo": "lazer", "colegio_refeitório": "comida",
  "colegio_enfermaria": "servicos", "colegio_conselho-estudantil": "servicos", "colegio_piscina-da-escola": "lazer",
  // Universidade Seiran
  "universidade_campus-central": "turismo", "universidade_auditório": "estudo", "universidade_salas-de-aula": "estudo",
  "universidade_biblioteca-central": "estudo", "universidade_laboratórios": "estudo", "universidade_bandejão": "comida",
  "universidade_café-do-campus": "comida", "universidade_sala-dos-clubes": "lazer", "universidade_ginásio-poliesportivo": "lazer",
  "universidade_gramado-central": "lazer", "universidade_dormitório-estudantil": "bairro",
};

/**
 * COMPLEXOS: um lugar com 3 ou mais canais ganha divisória própria dentro da seção dele (pedido do dono, 26/11/2026:
 * "o Hotel são três chats"). Chave do canal → nome do complexo. Lugar novo de um complexo entra aqui.
 */
export const COMPLEXO_DO_LUGAR: Record<string, string> = {
  "yokohama_hotel-lumière": "Hotel Lumière", "yokohama_recepção-lumière": "Hotel Lumière", "yokohama_quartos-lumière": "Hotel Lumière",
};

/** Nome das regiões do Japão (a de cada cidade fica em viagem.ts). */
export const NOME_DA_REGIAO = { kanto: "Kanto", kansai: "Kansai", hokkaido: "Hokkaido" } as const;
