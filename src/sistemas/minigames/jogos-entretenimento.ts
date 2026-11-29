// Minigames de TRABALHO nos lugares de LAZER (pedido do dono, 29/11/2026: "os lugares de lazer viram empresas, com imagens
// igual os antigos"). A chave de cada jogo é o id da empresa (src/data/empresas.ts); o jogo de QUEM VISITA continua em
// jogos-lazer.ts, com a chave do lugar. São de dois tipos:
//   - O pedido do jeito do cliente (`pedidoDoJeitoDele`, o molde de jogos-atendimento.ts): onsen, mirante, aquário,
//     zoológico, karaokê, boliche, fliperama, patinação, Yumeland, bar e cinema. O cliente (ou a veterinária, no aquário e no
//     zoológico) fala do jeito dele e a NOTA de cada opção resolve; a dificuldade do cargo põe mais partes indiretas.
//   - 🪩 A porta do clube: o documento, a roupa e a lista VIP; decidir entre entrar, área VIP ou barrar. No cargo acima o
//     documento traz a data de nascimento (é preciso fazer a conta) e no topo a lista é maior e tem nomes parecidos.
// Todos desenham o BALCÃO ilustrado (src/ui/minigame-cenas.ts) em cima do cenário do lugar (assets/minigames/cenarios/); sem a
// arte, o balcão desenhado em código.

import { ButtonStyle } from "discord.js";
import { botao, linha, texto } from "../../ui/container.ts";
import { embaralhar, escolher, registrarJogos, type Jogo } from "./motor.ts";
import { comCena, outroNome, retratoDoNome, umaDe } from "./jogos.ts";
import { pedidoDoJeitoDele, type CampoDoPedido } from "./jogos-atendimento.ts";
import { desenharBalcao } from "../../ui/minigame-cenas.ts";
import { desenharDrinque } from "../../ui/drinque-imagem.ts";
import { emojiPeloNome } from "../../data/emojis.ts";

const negrito = (n: string) => `**${n.toLowerCase()}**`;
const primeiroNome = (nome: string) => nome.split(" ")[1] ?? nome;

// ---------------- ♨️ Onsen Jōzankei: o banho certo ----------------

const onsen = pedidoDoJeitoDele({
  nome: "O banho certo", instrucao: "Indique o banho, o yukata e o extra certos para o hóspede. Ele nem sempre diz o nome: leia as notas.",
  abre: "Boa noite! Vim relaxar.", servir: ["Entregar a chave", "🔑"], cena: { emoji: "🛁", quadro: "Banhos da casa", cor: "#8FBFB0", cenario: "onsen" },
  campos: [
    { chave: "banho", espera: "🛁 Banho", principal: true, diz: (n) => `o ${negrito(n)}`, opcoes: [
      { nome: "Rotenburo", nota: "Ao ar livre, com vista da neve", frases: ["Quero ver a neve caindo enquanto estou na água quente.", "Quero tomar banho olhando o céu."] },
      { nome: "Banho privativo", nota: "Só seu: tatuagem pode", frases: ["Tenho uma tatuagem grande nas costas.", "Queria um banho só para mim e o meu namorado."] },
      { nome: "Água de enxofre", nota: "Para dor nos músculos", frases: ["Minhas costas estão me matando depois da academia."] },
      { nome: "Banheira de pedra" },
    ] },
    { chave: "yukata", espera: "👘 Yukata", diz: (n) => `yukata ${negrito(n)}`, opcoes: [
      { nome: "P", nota: "Até 1,60 m", frases: ["Eu tenho 1,55 m.", "Sou baixinho(a): 1,58 m."] },
      { nome: "M", nota: "De 1,60 a 1,75 m", frases: ["Tenho 1,70 m.", "Meço 1,65 m."] },
      { nome: "G", nota: "Acima de 1,75 m", frases: ["Tenho 1,85 m: nada nunca me serve.", "Meço 1,80 m."] },
    ] },
    { chave: "extra", espera: "🍶 Depois do banho", diz: (n) => (n === "Nada" ? "**nada depois do banho**" : `${negrito(n)} depois`), opcoes: [
      { nome: "Leite gelado", nota: "Tradição depois do onsen", frases: ["Depois quero algo gelado, do jeito tradicional."] },
      { nome: "Massagem", nota: "Ombros e pescoço", frases: ["Estou com os ombros duros de tanto trabalhar."] },
      { nome: "Sala de descanso", nota: "Tatame para cochilar", frases: ["Depois quero deitar e cochilar um pouco."] },
      { nome: "Nada" },
    ] },
  ],
});

// ---------------- 🌄 Mirante Moiwa: o passeio ----------------

const mirante = pedidoDoJeitoDele({
  nome: "O passeio no mirante", instrucao: "Venda o bilhete, indique o ponto da vista e o aluguel certos para o visitante (veja as notas).",
  abre: "Oi! Quero subir o Moiwa.", servir: ["Entregar o bilhete", "🎫"], cena: { emoji: "🌌", quadro: "Teleférico e mirante", cor: "#8AA9D6", cenario: "mirante" },
  campos: [
    { chave: "bilhete", espera: "🚡 Bilhete", diz: (n) => `bilhete ${negrito(n)}`, opcoes: [
      { nome: "Ida e volta" },
      { nome: "Só subida", nota: "Para quem desce a pé", frases: ["Vou descer pela trilha a pé."] },
      { nome: "Passe noturno", nota: "Depois das 18h, a cidade acesa", frases: ["Quero ver as luzes da cidade à noite."] },
    ] },
    { chave: "ponto", espera: "📍 Ponto da vista", principal: true, diz: (n) => `ir ao ${negrito(n)}`, opcoes: [
      { nome: "Terraço oeste", nota: "O pôr do sol", frases: ["Quero ver o sol se pondo atrás das montanhas."] },
      { nome: "Sino dos namorados", nota: "Sino e cadeado do casal", frases: ["Vou com a minha namorada pendurar um cadeado.", "Quero tocar o sino com quem eu amo."] },
      { nome: "Deck leste", nota: "Vista do porto e do mar", frases: ["Quero ver o mar e o porto lá de cima."] },
      { nome: "Café do topo", nota: "Abrigado do vento", frases: ["Quero ver a vista sem passar frio no vento."] },
    ] },
    { chave: "aluguel", espera: "🔭 Aluguel", diz: (n) => (n === "Nada" ? "**sem aluguel**" : `alugar ${negrito(n)}`), opcoes: [
      { nome: "Binóculo", nota: "Para ver de longe", frases: ["Queria ver a minha casa lá de cima!"] },
      { nome: "Cobertor", nota: "Para o frio lá de cima", frases: ["Eu sou friorento(a) demais."] },
      { nome: "Nada" },
    ] },
  ],
});

// ---------------- 🐠 Aquário Umi no Hoshi: a hora da ração ----------------

const aquario = pedidoDoJeitoDele({
  nome: "A hora da ração", instrucao: "A veterinária passa a tarefa do jeito dela: ache o animal, a ração e a hora pelas notas do quadro.",
  abre: "Oi! Tarefa da vez.", servir: ["Dar a ração", emojiPeloNome("racao_de_peixe", "🐟")], verbo: "Anote:", cena: { emoji: "🐠", quadro: "Quadro dos tratadores", cor: "#6FB7D9", cenario: "aquario" },
  campos: [
    { chave: "animal", espera: "🐠 Animal", principal: true, diz: (n) => `a vez dos ${negrito(n)}`, opcoes: [
      { nome: "Pinguins", nota: "Andam de fraque", frases: ["Comece pelos que andam de fraque.", "Primeiro os que não voam mas nadam rápido."] },
      { nome: "Lontras", nota: "Dormem de mãos dadas", frases: ["Agora os que dormem de mãos dadas."] },
      { nome: "Águas-vivas", nota: "Brilham e não têm cérebro", frases: ["Os que brilham no escuro e nem cérebro têm."] },
      { nome: "Tubarão-baleia", nota: "O maior peixe do mundo", frases: ["O maior peixe do mundo está com fome."] },
      { nome: "Golfinhos", nota: "Fazem o show das 15h", frases: ["Os artistas do show das três da tarde."] },
    ] },
    { chave: "racao", espera: "🍤 Ração", diz: (n) => `com ${negrito(n)}`, opcoes: [
      { nome: "Peixe inteiro", nota: "Para quem engole sem mastigar", frases: ["Eles engolem tudo inteiro, sem mastigar."] },
      { nome: "Mariscos", nota: "Para quem quebra a concha com pedra", frases: ["Eles gostam de quebrar a concha com uma pedra."] },
      { nome: "Plâncton", nota: "Comida microscópica", frases: ["É uma comida tão pequena que nem dá para ver."] },
      { nome: "Krill", nota: "Camarãozinho rosa" },
    ] },
    { chave: "hora", espera: "⏰ Quando", diz: (n) => (n === "Agora" ? "**já**" : negrito(n)), opcoes: [
      { nome: "Agora" },
      { nome: "Depois do show", nota: "Com a plateia vendo", frases: ["Deixe para quando a plateia estiver olhando."] },
      { nome: "Com o aquário fechado", nota: "Sem visitantes", frases: ["Só quando não tiver nenhum visitante."] },
    ] },
  ],
});

// ---------------- 🦁 Zoológico Maruyama: o recinto ----------------

const zoologico = pedidoDoJeitoDele({
  nome: "O recinto do dia", instrucao: "A veterinária passa a tarefa: o animal, a comida e o brinquedo certos (veja as notas).",
  abre: "Oi! Tarefa do recinto.", servir: ["Abrir o recinto", "🗝️"], verbo: "Anote:", cena: { emoji: "🦒", quadro: "Quadro dos tratadores", cor: "#A8C98A", cenario: "zoologico" },
  campos: [
    { chave: "animal", espera: "🦒 Animal", principal: true, diz: (n) => `o recinto do ${negrito(n)}`, opcoes: [
      { nome: "Urso-polar", nota: "O branco que nada no gelo", frases: ["Cuide do branco que adora nadar no gelo."] },
      { nome: "Panda-vermelho", nota: "Rabo listrado, nas árvores", frases: ["O de rabo listrado que mora nas árvores."] },
      { nome: "Leão", nota: "Rei da savana, dorme o dia todo", frases: ["O rei que dorme o dia inteiro."] },
      { nome: "Girafa", nota: "O pescoço mais alto", frases: ["A de pescoço mais alto do zoológico."] },
      { nome: "Elefante" },
    ] },
    { chave: "comida", espera: "🥕 Comida", diz: (n) => `com ${negrito(n)}`, opcoes: [
      { nome: "Peixe", nota: "Do mar gelado", frases: ["A comida vem do mar gelado."] },
      { nome: "Bambu", nota: "Folhas e brotos", frases: ["Hoje é dia de folhas e brotos verdes."] },
      { nome: "Carne", nota: "Para os carnívoros", frases: ["Carnívoro: nada de folhas."] },
      { nome: "Folhas de acácia", nota: "Dos galhos mais altos", frases: ["A comida que fica nos galhos lá no alto."] },
      { nome: "Frutas e feno" },
    ] },
    { chave: "brinquedo", espera: "🧸 Enriquecimento", diz: (n) => `${/^(Bola|Rede)/.test(n) ? "a" : "o"} ${negrito(n)}`, opcoes: [
      { nome: "Bloco de gelo", nota: "Refresca no calor", frases: ["Está quente: precisa de algo para refrescar."] },
      { nome: "Comedouro alto", nota: "Para esticar o pescoço", frases: ["Ponha a comida bem no alto, para esticar."] },
      { nome: "Bola de pneu", nota: "Para rolar e morder" },
      { nome: "Rede de corda", nota: "Para escalar", frases: ["Algo para escalar e se pendurar."] },
    ] },
  ],
});

// ---------------- 🎤 Karaokê Utahime: a sala certa ----------------

const karaoke = pedidoDoJeitoDele({
  nome: "A sala certa", instrucao: "Reserve a sala, o tempo e o extra certos para o grupo (veja as notas).",
  abre: "Oi! Queremos uma sala.", servir: ["Entregar o microfone", "🎤"], cena: { emoji: "🎤", quadro: "Salas e pacotes", cor: "#B391D9", cenario: "karaoke" },
  campos: [
    { chave: "sala", espera: "🚪 Sala", principal: true, diz: (n) => `a sala ${negrito(n)}`, opcoes: [
      { nome: "Pequena", nota: "Até 3 pessoas", frases: ["Somos só eu e a minha amiga.", "Vamos em três."] },
      { nome: "Média", nota: "Até 6 pessoas", frases: ["Somos cinco do trabalho.", "Vamos em seis."] },
      { nome: "Festa", nota: "Até 12 pessoas", frases: ["A turma toda: dez pessoas!", "Somos doze do clube."] },
    ] },
    { chave: "tempo", espera: "⏱️ Tempo", diz: (n) => negrito(n), opcoes: [
      { nome: "1 hora", nota: "O mais curto", frases: ["Só uma passada rápida antes do jantar."] },
      { nome: "2 horas" },
      { nome: "Noite livre", nota: "Até o primeiro trem", frases: ["Perdi o último trem: vamos até o primeiro da manhã!"] },
    ] },
    { chave: "extra", espera: "🎉 Extra", diz: (n) => (n === "Nada" ? "**sem extra**" : `com ${negrito(n)}`), opcoes: [
      { nome: "Pandeiro", nota: "Para acompanhar", frases: ["Queria algo para fazer barulho no ritmo!"] },
      { nome: "Fantasias", nota: "Para festa à fantasia", frases: ["É uma festa à fantasia!"] },
      { nome: "Bebida à vontade", nota: "Refil a noite toda", frases: ["Cantar dá sede: quero beber o quanto quiser."] },
      { nome: "Nada" },
    ] },
  ],
});

// ---------------- 🎳 Boliche Strike: o balcão do boliche ----------------

const boliche = pedidoDoJeitoDele({
  nome: "O balcão do boliche", instrucao: "Entregue o sapato, a bola e a pista certos. Os sapatos são em centímetros: veja as notas.",
  abre: "Oi! Uma partida, por favor.", servir: ["Liberar a pista", "🎳"], cena: { emoji: "🎳", quadro: "Sapatos, bolas e pistas", cor: "#E0A86A", cenario: "boliche" },
  campos: [
    { chave: "sapato", espera: "👟 Sapato", diz: (n) => `sapato ${negrito(n)}`, opcoes: [
      { nome: "23 cm", nota: "Calça 35-36", frases: ["Calço 35.", "Meu número é 36."] },
      { nome: "25 cm", nota: "Calça 38-39", frases: ["Calço 38.", "Uso 39."] },
      { nome: "27 cm", nota: "Calça 41-42", frases: ["Calço 42.", "Meu número é 41."] },
      { nome: "29 cm", nota: "Calça 44-45", frases: ["Calço 44: pé grande!"] },
    ] },
    { chave: "bola", espera: "🎱 Bola", diz: (n) => `bola de ${negrito(n)}`, opcoes: [
      { nome: "6 libras", nota: "A mais leve", frases: ["Machuquei o pulso: a mais leve que tiver."] },
      { nome: "10 libras" },
      { nome: "14 libras", nota: "A mais pesada", frases: ["Quero a mais pesada da casa, sou forte!"] },
    ] },
    { chave: "pista", espera: "🛤️ Pista", principal: true, diz: (n) => `pista ${negrito(n)}`, opcoes: [
      { nome: "Com proteção", nota: "Canaletas fechadas: a bola não cai", frases: ["É a minha primeira vez: não quero jogar a bola na canaleta."] },
      { nome: "Normal" },
      { nome: "De torneio", nota: "Valendo pontos oficiais", frases: ["Vou treinar para o campeonato: quero a pista oficial."] },
      { nome: "Cósmica", nota: "Luz negra e música", frases: ["Queria jogar no escuro, com as luzes piscando!"] },
    ] },
  ],
});

// ---------------- 🕹️ Fliperama Game Center: a troca de fichas ----------------

const fliperama = pedidoDoJeitoDele({
  nome: "Troca de fichas", instrucao: "Venda o pacote de fichas e indique a máquina e o cartão certos (veja os preços e as notas).",
  abre: "Oi! Quero fichas.", servir: ["Entregar as fichas", "🪙"], cena: { emoji: "🕹️", quadro: "Fichas e máquinas", cor: "#7CC7E0", cenario: "fliperama" },
  campos: [
    { chave: "pacote", espera: "🪙 Pacote", diz: (n) => `o pacote de ${negrito(n)}`, opcoes: [
      { nome: "10 fichas", nota: "M¥ 100", frases: ["Só tenho M¥ 100."] },
      { nome: "60 fichas", nota: "M¥ 500", frases: ["Tenho M¥ 500: o máximo de fichas que der."] },
      { nome: "130 fichas", nota: "M¥ 1.000", frases: ["Tenho uma nota de M¥ 1.000: tudo em fichas!"] },
    ] },
    { chave: "maquina", espera: "🎮 Máquina", principal: true, diz: (n) => `jogar ${negrito(n)}`, opcoes: [
      { nome: "Pegador de pelúcia", nota: "Ganhar um bicho de pelúcia", frases: ["Prometi um ursinho para a minha namorada!"] },
      { nome: "Jogo de ritmo", nota: "Dançar nas setas", frases: ["Quero dançar pisando nas setas."] },
      { nome: "Corrida", nota: "Volante e pedal", frases: ["Quero sentar e pisar fundo no acelerador."] },
      { nome: "Luta", nota: "Combos contra o chefão", frases: ["Quero derrotar o chefão na base do combo."] },
      { nome: "Tiro", nota: "Pistola de luz" },
    ] },
    { chave: "cartao", espera: "💳 Cartão", diz: (n) => negrito(n), opcoes: [
      { nome: "Sem cartão" },
      { nome: "Cartão de pontos", nota: "Guarda os recordes", frases: ["Quero que o meu recorde fique guardado."] },
      { nome: "Cartão de sócio", nota: "Para quem vem toda semana", frases: ["Venho aqui toda semana."] },
    ] },
  ],
});

// ---------------- ⛸️ Pista de Patinação: o aluguel de patins ----------------

const patinacao = pedidoDoJeitoDele({
  nome: "Aluguel de patins", instrucao: "Entregue os patins, o tipo e a proteção certos. Os patins são em centímetros: veja as notas.",
  abre: "Oi! Quero patinar.", servir: ["Entregar os patins", "⛸️"], cena: { emoji: "⛸️", quadro: "Aluguel da pista", cor: "#9CC8E8", cenario: "pista_de_gelo" },
  campos: [
    { chave: "tamanho", espera: "📏 Tamanho", diz: (n) => `patins ${negrito(n)}`, opcoes: [
      { nome: "23 cm", nota: "Calça 35-36", frases: ["Calço 36.", "Meu número é 35."] },
      { nome: "25 cm", nota: "Calça 38-39", frases: ["Calço 39.", "Uso 38."] },
      { nome: "27 cm", nota: "Calça 41-42", frases: ["Calço 41.", "Meu número é 42."] },
    ] },
    { chave: "tipo", espera: "⛸️ Tipo", principal: true, diz: (n) => `de ${negrito(n)}`, opcoes: [
      { nome: "Hóquei", nota: "Para velocidade", frases: ["Quero correr bem rápido na pista."] },
      { nome: "Artístico", nota: "Para giros e saltos", frases: ["Quero treinar giros e saltos."] },
      { nome: "Com andador", nota: "Apoio para quem nunca patinou", frases: ["Nunca patinei na vida..."] },
    ] },
    { chave: "protecao", espera: "🪖 Proteção", diz: (n) => (n === "Nada" ? "**sem proteção**" : `com ${negrito(n)}`), opcoes: [
      { nome: "Capacete e joelheira", nota: "Para quem tem medo de cair", frases: ["Morro de medo de cair."] },
      { nome: "Luvas", nota: "Mãos quentes", frases: ["Minhas mãos congelam aqui dentro."] },
      { nome: "Nada" },
    ] },
  ],
});

// ---------------- 🎡 Parque Yumeland: a bilheteria ----------------

const yumeland = pedidoDoJeitoDele({
  nome: "Bilheteria do parque", instrucao: "Venda o passe, indique a atração e o acesso certos para o visitante (veja as notas).",
  abre: "Oi! Um ingresso, por favor.", servir: ["Entregar a pulseira", "🎟️"], cena: { emoji: "🎡", quadro: "Passes e atrações", cor: "#F0B37E", cenario: "yumeland" },
  campos: [
    { chave: "passe", espera: "🎟️ Passe", diz: (n) => `o passe ${negrito(n)}`, opcoes: [
      { nome: "Dia inteiro" },
      { nome: "Fim de tarde", nota: "A partir das 17h", frases: ["Só consigo chegar depois do trabalho, às cinco."] },
      { nome: "Anual", nota: "Para quem vem todo mês", frases: ["Eu venho aqui todo mês!"] },
    ] },
    { chave: "atracao", espera: "🎢 Atração", principal: true, diz: (n) => `ir na ${negrito(n)}`, opcoes: [
      { nome: "Montanha-russa", nota: "A mais radical", frases: ["Quero gritar de medo!"] },
      { nome: "Roda-gigante", nota: "Vista lá do alto, romântica", frases: ["Quero ver a cidade lá do alto com o meu namorado."] },
      { nome: "Xícaras", nota: "Girar sem altura", frases: ["Tenho medo de altura, mas adoro girar."] },
      { nome: "Casa assombrada", nota: "Sustos no escuro", frases: ["Quero levar um susto daqueles."] },
    ] },
    { chave: "acesso", espera: "⚡ Acesso", diz: (n) => (n === "Normal" ? "**acesso normal**" : `com ${negrito(n)}`), opcoes: [
      { nome: "Normal" },
      { nome: "Fura-fila", nota: "Passa na frente", frases: ["Eu odeio esperar na fila."] },
      { nome: "Acesso preferencial", nota: "Cadeira de rodas e gestantes", frases: ["Estou de cadeira de rodas."] },
    ] },
  ],
});

// ---------------- 🍸 Bar Midnight Rose: o drinque do cliente ----------------

/** O copo no balcão, montado com o que já foi escolhido (src/ui/drinque-imagem.ts): serve ao trabalho e ao drinque de quem visita. */
export const drinqueNoBalcao = (e: Readonly<Record<string, string>>) =>
  desenharDrinque({ ...(e.base ? { base: e.base } : {}), ...(e.mistura ? { mistura: e.mistura } : {}), ...(e.servico ? { servico: e.servico } : {}) });

/** A base, a mistura e o serviço do bar: os mesmos no trabalho e no drinque de quem visita (jogos-lazer.ts). */
export const CAMPOS_DO_BAR: readonly CampoDoPedido[] = [
  { chave: "base", espera: "🥃 Base", principal: true, diz: (n) => (n === "Sem álcool" ? "**sem álcool**" : `de ${negrito(n)}`), opcoes: [
    { nome: "Gim", nota: "Ervas e zimbro", frases: ["Quero uma base com gosto de ervas."] },
    { nome: "Uísque japonês", nota: "Amadeirado", frases: ["Quero algo amadeirado, envelhecido em barril."] },
    { nome: "Saquê", nota: "De arroz", frases: ["Quero o destilado feito de arroz, bem japonês."] },
    { nome: "Shochu", nota: "De batata-doce" },
    { nome: "Sem álcool", nota: "Para quem vai dirigir", frases: ["Hoje eu vim de carro.", "Estou tomando remédio: nada de álcool."] },
  ] },
  { chave: "mistura", espera: "🍋 Mistura", diz: (n) => `com ${negrito(n)}`, opcoes: [
    { nome: "Tônica", nota: "Amarguinha", frases: ["Gosto de um final amarguinho."] },
    { nome: "Soda de yuzu", nota: "Cítrica", frases: ["Quero algo bem cítrico."] },
    { nome: "Xarope de pêssego", nota: "Doce", frases: ["Quero docinho."] },
    { nome: "Chá verde", nota: "Herbal, sem açúcar", frases: ["Nada doce: algo herbal."] },
  ] },
  { chave: "servico", espera: "🧊 Serviço", diz: (n) => (n === "Taça gelada" ? `numa ${negrito(n)}` : n === "Sem gelo" ? negrito(n) : `com ${negrito(n)}`), opcoes: [
    { nome: "Pedra grande", nota: "Derrete devagar, não aguá", frases: ["Vou beber bem devagar, não quero que fique aguado."] },
    { nome: "Gelo picado", nota: "O mais gelado", frases: ["Está um calor: o mais gelado possível!"] },
    { nome: "Sem gelo" },
    { nome: "Taça gelada", nota: "Servido em taça, sem gelo dentro", frases: ["Quero numa taça bonita, sem pedra nenhuma dentro."] },
  ] },
];

const bar = pedidoDoJeitoDele({
  nome: "O drinque do cliente", instrucao: "Prepare o drinque do jeito que o cliente pediu. Ele nem sempre diz o nome: leia as notas da carta.",
  abre: "Boa noite. Me vê um drinque?", servir: ["Servir o drinque", "🍸"], verbo: "Pode ser", cena: { emoji: "🍸", quadro: "Carta do bar", cor: "#C28FB8", cenario: "bar" },
  campos: CAMPOS_DO_BAR, objeto: drinqueNoBalcao,
});

// ---------------- 🎬 Cinema Starlight: a sessão ----------------

const cinema = pedidoDoJeitoDele({
  nome: "A sessão certa", instrucao: "Venda o filme, a sessão e o assento certos para o cliente (veja as notas).",
  abre: "Oi! Um ingresso, por favor.", servir: ["Imprimir o ingresso", "🎟️"], cena: { emoji: "🎬", quadro: "Em cartaz hoje", cor: "#9C8FD6", cenario: "cinema" },
  campos: [
    { chave: "filme", espera: "🎞️ Filme", principal: true, diz: (n) => `o filme ${negrito(n)}`, opcoes: [
      { nome: "Romance", nota: "Para chorar abraçado", frases: ["Quero um filme para chorar abraçado(a)."] },
      { nome: "Terror", nota: "Para não dormir", frases: ["Quero passar a noite sem dormir de medo."] },
      { nome: "Animação", nota: "Desenho com música", frases: ["Quero um desenho, daqueles com música."] },
      { nome: "Ação", nota: "Explosões e perseguição", frases: ["Quero perseguição de carro e muita explosão."] },
    ] },
    { chave: "sessao", espera: "🔊 Sessão", diz: (n) => negrito(n), opcoes: [
      { nome: "Legendado", nota: "Vozes originais", frases: ["Quero ouvir as vozes originais."] },
      { nome: "Dublado", nota: "Sem ler legenda", frases: ["Esqueci os óculos: não vou conseguir ler nada."] },
      { nome: "3D", nota: "Com óculos especiais", frases: ["Quero que as coisas saiam da tela!"] },
    ] },
    { chave: "assento", espera: "💺 Assento", diz: (n) => `na ${negrito(n)}`, opcoes: [
      { nome: "Fileira central", nota: "O melhor som" },
      { nome: "Namoradeira", nota: "Dois lugares sem braço no meio", frases: ["Vou com o meu namorado e quero ficar coladinho(a)."] },
      { nome: "Ponta do corredor", nota: "Sair sem incomodar", frases: ["Vou ao banheiro toda hora, desculpa."] },
      { nome: "Espaço para cadeira", nota: "Acessível", frases: ["Estou de cadeira de rodas."] },
    ] },
  ],
});

// ---------------- 🪩 Clube Neon Heart: a porta ----------------

export const IDADE_DA_PORTA = 20;
export const ROUPAS_OK = ["camisa social e sapato", "vestido e salto", "jaqueta e tênis", "terno sem gravata", "blusa de paetê e calça"] as const;
export const ROUPAS_PROIBIDAS = ["regata e bermuda", "chinelo e short", "camiseta e chinelo", "regata de academia"] as const;
/** O que o segurança decide: entrar, área VIP ou barrar. */
export type Porta = "entrar" | "vip" | "barrar";
interface NaPorta { cliente: string; idade: number; nascimento?: string; roupa: string; lista: string[]; naLista: boolean; diz: string; certo: Porta }

/** A data de nascimento de quem tem `idade` anos hoje (pode cair perto do aniversário: é preciso fazer a conta). */
function nascimentoPara(idade: number, sorte: () => number, hoje = new Date()): string {
  const dia = 1 + Math.floor(sorte() * 28), mes = Math.floor(sorte() * 12);
  const jaFez = mes < hoje.getMonth() || (mes === hoje.getMonth() && dia <= hoje.getDate());
  const ano = hoje.getFullYear() - idade - (jaFez ? 0 : 1);
  return `${String(dia).padStart(2, "0")}/${String(mes + 1).padStart(2, "0")}/${ano}`;
}
/** Os nomes parecidos da lista do topo (troca uma letra do nome). */
const parecido = (nome: string) => nome.replace(/a(?!.*a)/, "o").replace(/i(?!.*i)/, "e");

const FALAS_DA_PORTA = ["Oi! Vim com a turma do escritório.", "Boa noite! Hoje eu quero dançar até de manhã.", "E aí! Meu amigo já está lá dentro.", "Oi, tudo bem? Primeira vez aqui!"];

const porta: Jogo<NaPorta> = {
  nome: "A porta do clube",
  segundosExtra: 15,
  instrucao: `Confira quem chega: **${IDADE_DA_PORTA}+** anos, roupa dentro das regras e o nome na lista VIP. Decida: entrar, área VIP ou barrar.`,
  sortear(sorte, antes, dificuldade = 0) {
    const cliente = outroNome(sorte, antes?.cliente);
    const outros: string[] = embaralhar(["Sato Yui", "Ito Aiko", "Mori Kana", "Abe Riku", "Ono Mika", "Kudo Shin", "Hara Emi", "Ueda Rina"].filter((n) => n !== cliente), sorte);
    const caso = sorte();
    const motivo: "idade" | "roupa" | "vip" | "ok" = caso < 0.3 ? "idade" : caso < 0.5 ? "roupa" : caso < 0.75 ? "vip" : "ok";
    const idade = motivo === "idade" ? 18 + Math.floor(sorte() * 2) : 20 + Math.floor(sorte() * 15);
    const roupa = motivo === "roupa" ? escolher(ROUPAS_PROIBIDAS, sorte) : escolher(ROUPAS_OK, sorte);
    const tamanho = 3 + dificuldade;
    // No topo, a lista tem um nome PARECIDO com o de quem chegou (não é ele).
    let lista: string[] = outros.slice(0, tamanho - 1);
    if (motivo === "vip") lista = embaralhar([...lista, cliente], sorte);
    else if (dificuldade >= 2) lista = embaralhar([...lista, parecido(cliente) === cliente ? `${cliente}o` : parecido(cliente)], sorte);
    else lista = embaralhar([...lista, outros[tamanho - 1]!], sorte);
    const naLista = motivo === "vip";
    const certo: Porta = motivo === "idade" || motivo === "roupa" ? "barrar" : naLista ? "vip" : "entrar";
    // Barrado pela idade ou pela roupa, às vezes ele também diz que está na lista (a regra da casa vem antes).
    const diz = naLista || (certo === "barrar" && sorte() < 0.4) ? "Oi! Estou na lista VIP." : escolher(FALAS_DA_PORTA, sorte);
    return { cliente, idade, ...(dificuldade >= 1 ? { nascimento: nascimentoPara(idade, sorte) } : {}), roupa, lista, naLista, diz, certo };
  },
  corpo(d) {
    const quem = primeiroNome(d.cliente);
    const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const doc = d.nascimento ? `Nascimento: ${d.nascimento} (hoje: ${hoje})` : `Idade: ${d.idade} anos`;
    const notas = [
      { titulo: "Regras da porta", emoji: "📜", itens: [
        { nome: "Idade", nota: `${IDADE_DA_PORTA} anos ou mais` },
        { nome: "Roupa", nota: "Nada de regata nem chinelo" },
        { nome: "Área VIP", nota: "Só quem está na lista" },
      ] },
      { titulo: "Lista VIP", emoji: "⭐", itens: d.lista.map((n) => ({ nome: n, nota: "" })) },
      { titulo: `Documento de ${d.cliente}`, emoji: "🪪", itens: [
        ...(d.nascimento ? [{ nome: "Nascimento", nota: d.nascimento }, { nome: "Hoje", nota: hoje }] : [{ nome: "Idade", nota: `${d.idade} anos` }]),
        { nome: "Roupa", nota: d.roupa },
      ] },
    ];
    return comCena(
      () => desenharBalcao({ lugar: { emoji: "🎶", quadro: "Porta do Neon Heart", cor: "#8E7CD6", cenario: "clube" }, cliente: quem, pessoa: retratoDoNome(d.cliente), fala: d.diz, notas }),
      `${quem} na porta: "${d.diz}" ・ ${doc} ・ roupa: ${d.roupa} ・ lista VIP: ${d.lista.join(", ")}`,
      [
        texto(`💬 **${quem}:** "${d.diz}"`),
        texto(`🪪 **${d.cliente}** ・ ${doc} ・ roupa: ${d.roupa}\n⭐ **Lista VIP:** ${d.lista.join(", ")}\n-# Regras: ${IDADE_DA_PORTA}+ anos, nada de regata nem chinelo, VIP só quem está na lista.`),
      ],
      [linha(
        botao({ id: "mg:b:entrar", rotulo: "Pode entrar", emoji: "✅", estilo: ButtonStyle.Success }),
        botao({ id: "mg:b:vip", rotulo: "Área VIP", emoji: "⭐", estilo: ButtonStyle.Primary }),
        botao({ id: "mg:b:barrar", rotulo: "Barrar", emoji: "✋", estilo: ButtonStyle.Danger }),
      )],
      `porta:${JSON.stringify(d)}`,
    );
  },
  julgar(d, r) {
    const v = umaDe(r, "b") as Porta;
    if (v === d.certo) return { fim: true, certo: true };
    const porque = d.idade < IDADE_DA_PORTA ? `${primeiroNome(d.cliente)} tem ${d.idade} anos: só ${IDADE_DA_PORTA}+`
      : (ROUPAS_PROIBIDAS as readonly string[]).includes(d.roupa) ? `${d.roupa}: fora das regras da roupa`
        : d.naLista ? "O nome estava na lista VIP" : "O nome não estava na lista VIP: era só entrar";
    return { fim: true, certo: false, motivo: porque };
  },
};

export const JOGOS_DE_ENTRETENIMENTO: Record<string, Jogo> = {
  onsen, mirante, aquario, zoologico, karaoke, boliche, fliperama, patinacao, yumeland, bar, clube: porta, cinema,
};
registrarJogos(JOGOS_DE_ENTRETENIMENTO);
