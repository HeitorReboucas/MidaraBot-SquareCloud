// Minigames do LAZER de diversão (src/sistemas/lazer.ts): um por lugar, nos moldes de jogos.ts. O id do jogo é a chave do
// lugar ("osaka_boliche-strike"); o `dono` diz o nome, o emoji e o atributo que ajuda (como os jogos dos estudos).

import { registrarJogos, type Jogo } from "./motor.ts";
import { naOrdem, noPonto, pedidoDoCliente, reporPrateleira } from "./jogos.ts";

const comDono = <D>(j: Jogo<D>, nome: string, emoji: string, atributo: "corpo" | "destreza" | "mental" | "social"): Jogo => ({ ...(j as Jogo), dono: { nome, emoji, atributo } });

export const JOGOS_DE_LAZER: Record<string, Jogo> = {
  "tokyo_karaokê-utahime": comDono(naOrdem({
    nome: "Hora do karaokê", instrucao: "Cante a música **na ordem certa**: da introdução ao refrão final.", titulo: "🎤 **A música:**",
    passos: [["🎹", "Introdução"], ["📝", "Primeiro verso"], ["⬆️", "Pré-refrão"], ["🎶", "Refrão"], ["🌉", "Ponte"], ["🌟", "Refrão final"]],
  }), "Karaokê Utahime", "🎤", "social"),
  "osaka_boliche-strike": comDono(noPonto({
    nome: "Strike!", instrucao: "Solte a bola **no ponto**: quando a mira chegar ao centro da pista.", itens: ["🎳"], onde: "a pista",
    botao: ["Soltar a bola", "🎳"],
  }), "Boliche Strike", "🎳", "corpo"),
  "osaka_fliperama-game-center": comDono(reporPrateleira(
    [["🕹️", "Joystick"], ["🔴", "Botão A"], ["🔵", "Botão B"], ["⬆️", "Cima"], ["⬇️", "Baixo"], ["⬅️", "Esquerda"], ["➡️", "Direita"], ["⭐", "Especial"], ["💥", "Combo"], ["🛡️", "Defesa"]],
    "Combo da máquina",
  ), "Fliperama Game Center", "🕹️", "destreza"),
  "sapporo_pista-de-patinação": comDono(naOrdem({
    nome: "Coreografia no gelo", instrucao: "Faça a coreografia **na ordem**: do impulso ao giro final.", titulo: "⛸️ **A coreografia:**",
    passos: [["➡️", "Impulso"], ["〰️", "Deslizar"], ["🔄", "Meia-volta"], ["🦢", "Espiral"], ["⤴️", "Salto"], ["🌀", "Giro final"]],
  }), "Pista de Patinação", "⛸️", "destreza"),
  "osaka_parque-yumeland": comDono(pedidoDoCliente({
    instrucao: "Monte o roteiro do dia que a pessoa pediu.",
    escolhas: [
      { chave: "brinquedo", espera: "🎢 Brinquedo", opcoes: ["Montanha-russa", "Roda-gigante", "Carrossel", "Casa assombrada", "Xícaras"] },
      { chave: "lanche", espera: "🍭 Lanche", opcoes: ["Algodão-doce", "Pipoca", "Churros", "Sorvete", "Maçã do amor"] },
      { chave: "foto", espera: "📸 Foto", opcoes: ["Com o mascote", "No castelo", "Na saída", "Na fila"] },
    ],
    fala: (p) => `Quero ir no(a) **${p.brinquedo!.toLowerCase()}**, comer **${p.lanche!.toLowerCase()}** e tirar foto **${p.foto!.toLowerCase()}**!`,
    servir: ["Partiu, Yumeland!", "🎡"],
  }), "Parque Yumeland", "🎡", "social"),
};
registrarJogos(JOGOS_DE_LAZER);
