// Mensagens fixas da COMUNIDADE (intensidade Padrão: título com ornamento,
// marcadores Amino e rodapé com kaomoji, sem banner).
import type { Fixa } from "./tipos.ts";
import { cartao, divisoria, rodape, secao, texto } from "../ui/container.ts";
import { tela } from "./tela.ts";
import { lista, type Humor, type Ornamento } from "../ui/enfeites.ts";

interface Painel {
  emoji: string;
  nome: string;
  sub: string;
  orn: Ornamento;
  corpo?: string;
  dicas?: string[];
  fim: string;
  humor?: Humor;
}

const painel = ({ emoji, nome, sub, orn, corpo, dicas, fim, humor = "feliz" }: Painel) =>
  tela("comunidade", [emoji, nome, sub, orn], [
    corpo ? texto(corpo) : null,
    dicas ? divisoria() : null,
    dicas ? secao("💡", "Combinados do canal", lista(dicas, "coracao")) : null,
    rodape(fim, humor, nome),
  ]);

export const COMUNIDADE: Record<string, Fixa> = {
  chat_geral: () => painel({
    emoji: "💬", nome: "Chat Geral", sub: "Conversa livre, fora do personagem", orn: "sakura",
    corpo: "O ponto de encontro de todo mundo: conte do seu dia, puxe assunto, dê oi para quem chegou.",
    dicas: ["Seja gentil com quem é novo por aqui", "Assunto longo ou sério? Leve para 🫖 conversas", "RP fica nas cidades ♡"],
    fim: "Senta aí, a casa é sua",
  }),
  apresentacoes: () => painel({
    emoji: "💐", nome: "Apresentações", sub: "Fale de você, a pessoa por trás do personagem", orn: "flor",
    corpo: "Use o modelo se quiser (é só copiar):\n```\nNome ou apelido:\nPronomes:\nDo que eu gosto:\nComo conheci o servidor:\nUm fato aleatório sobre mim:\n```",
    dicas: ["Não precisa contar nada que não queira", "Reaja às apresentações dos outros: faz diferença!"],
    fim: "Prazer em te conhecer", humor: "fofo",
  }),
  memes: () => painel({
    emoji: "😹", nome: "Memes", sub: "Risadas liberadas", orn: "brilho",
    dicas: ["Nada ofensivo, NSFW ou com gente real exposta", "Meme repetido ganha só um 👀"],
    fim: "Rir é o melhor remédio", humor: "animado",
  }),
  fotos: () => painel({
    emoji: "📸", nome: "Fotos", sub: "Pedacinhos do seu dia", orn: "estrela",
    corpo: "Comida bonita, pet dormindo, céu de fim de tarde, setup arrumado, cantinho de estudo.",
    dicas: ["Não poste foto de outra pessoa sem permissão", "Cuidado com dados pessoais no fundo da foto"],
    fim: "Que dia bonito", humor: "feliz",
  }),
  musica: () => painel({
    emoji: "🎵", nome: "Música", sub: "J-pop, city pop, lo-fi e tudo mais", orn: "lua",
    corpo: "Indique uma música, uma playlist, um artista novo — ou a trilha sonora perfeita para o seu personagem.",
    dicas: ["Diga **por que** gosta: ajuda os outros a descobrir", "Links de streaming são bem-vindos"],
    fim: "Fone no ouvido e coração aberto", humor: "fofo",
  }),
  conversas: () => painel({
    emoji: "🫖", nome: "Conversas", sub: "Papo calmo, com chá e paciência", orn: "nuvem",
    corpo: "Para conversas mais longas: filosofia de madrugada, desabafos leves, aquele assunto que merece tempo.",
    dicas: ["Escute antes de responder", "Assuntos muito pesados? Procure a equipe em 🎫 suporte"],
    fim: "Mais um chazinho?", humor: "comida",
  }),
  off_topic: () => painel({
    emoji: "🌀", nome: "Off-topic", sub: "O que não coube em outro canal", orn: "fita",
    dicas: ["Vale quase tudo, menos o que as regras proíbem"],
    fim: "Aqui o assunto é livre", humor: "animado",
  }),
  recomendacoes: () => painel({
    emoji: "⭐", nome: "Recomendações", sub: "Animes, mangás, doramas, livros e jogos", orn: "estrela",
    corpo: "Formato sugerido:\n```\n⭐ Nome — tipo (anime, livro, jogo...)\nPor que recomendo:\nPara quem gosta de:\n```",
    dicas: ["Sem spoilers! Use ||barras duplas|| para esconder", "Uma recomendação por mensagem"],
    fim: "Sua próxima obsessão começa aqui", humor: "amor",
  }),
};
