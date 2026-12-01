// 🗺️ PRIMEIROS PASSOS: UMA lista só (pedido do dono, 01/12/2026: estava escrita em 4 lugares, cada uma de um jeito; "é bom ser algo
// entendível como primeira mensagem do jogador no servidor"). Usada no 🌸 boas-vindas, no cartão de chegada do 🛬・chegadas e no
// 🗺️・guia-do-servidor. O guia /guia "Primeiros passos" é o passo a passo detalhado (com os números de quem lê) e continua lá.
// `c(chave)` = a menção do canal (cada lugar tem a sua função para isso).

/** Os passos de quem acabou de chegar, na ordem, em frases curtas. */
export const passosDoComeco = (c: (chave: string) => string): string[] => [
  `Leia as ${c("regras")}`,
  `Crie seu personagem pelos botões de ${c("fichas")}: a equipe analisa e responde no seu tópico`,
  "Ficha aprovada, a cidade dele se abre: o RP é nos canais de lá (cada canal é um lugar)",
  `Diga oi em ${c("apresentacoes")} e ache parceiros de cena em ${c("busca_rp")}`,
  "Ficou com dúvida? O comando /guia explica cada sistema",
];
