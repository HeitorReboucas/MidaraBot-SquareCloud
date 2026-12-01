// Patrimônio do personagem (pedido do dono, 26/11/2026): uma parte do /perfil SEPARADA da mochila.
// A mochila é o que o personagem CARREGA; o patrimônio é o resto do que ele tem:
//   💴 Dinheiro     carteira, conta no MiBank e o investido (conta e investimento só o dono vê)
//   🏠 Imóveis      as moradias dele (e onde mora como morador / o quarto do hotel)
//   🚗 Garagem      os modelos que ele tem (o item fica guardado na mochila, mas não aparece nela)
//   🌟 Experiência  nível, XP acumulado, XP profissional, os empregos e os estudos
// A tela é uma IMAGEM de VITRINE (pedido do dono, 26/11/2026, src/ui/patrimonio-imagem.ts), com o fundo da
// melhor moradia onde ele vive. Só mostra: nada aqui muda dinheiro nem coisa nenhuma.
//
// ID do botão: perfil:patrimonio:<usuário dono da ficha> (tratado em perfil.ts)

import { botaoDoPerfil } from "./perfil-botao.ts";
import { AttachmentBuilder, ButtonStyle } from "discord.js";
import { botao, cartao, COR, imagem, linha, rodape, type Payload } from "../ui/container.ts";
import { COR_PESSOAL_PADRAO } from "../ui/banner.ts";
import { desenharVitrine, type FundoDoPatrimonio, type ImovelNaVitrine, type Vitrine } from "../ui/patrimonio-imagem.ts";
import { itemPorId } from "../data/itens.ts";
import { COMODOS } from "../data/comodos.ts";
import { MORADIAS, QUARTOS } from "../data/moradias.ts";
import { comodosDe, valorDe } from "./casa-efeitos.ts";
import { empresaPorId } from "../data/empresas.ts";
import type { Ficha } from "./ficha/regras.ts";
import { investimentoDe, saldoDaConta } from "./economia.ts";
import { CARREIRAS, cargosDe, empregoDe, type Vaga } from "./empregos.ts";
import { cursoPorId } from "../data/estudos.ts";
import { textoDosDiplomas } from "./estudos.ts";
import { matriculaAtiva } from "./estudos-dados.ts";
import { dinheiroDe, ienes, mochilaDe } from "./mochila.ts";
import { cidadeDe, hospedagemDe, moradiasDe, nomeDaMoradia, ondeEMorador, semanalDe, type Moradia } from "./moradia.ts";
import { NIVEL_MAX, nivelDe, progressoDe, tituloDe } from "./progresso.ts";
import { MODELOS, parado, veiculosDe } from "./viagem.ts";
import { botaoDoVeiculo } from "./viagem-telas.ts";

export const EMOJI_PATRIMONIO = "♦️";
const num = (n: number) => n.toLocaleString("pt-BR");
const dataHora = (ms: number) =>
  new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");

// ---------------- Os números ----------------

export interface Patrimonio {
  carteira: number;
  conta: number;
  investido: number;
  imoveis: number;
  veiculos: number;
  /** Tudo somado: dinheiro + o valor dos imóveis (compra + obras) e o de compra dos veículos. */
  total: number;
}

/** O que o personagem tem, em Mi-Yens. Imóvel e veículo valem o preço de compra (estimativa). */
export function patrimonioDe(u: string): Patrimonio {
  const carteira = dinheiroDe(mochilaDe(u));
  const conta = saldoDaConta(u);
  const investido = investimentoDe(u).saldo;
  const imoveis = moradiasDe(u).reduce((s, [, m]) => s + valorDe(m), 0);
  const veiculos = veiculosDe(u).reduce((s, v) => s + (itemPorId(v)?.preco ?? 0), 0);
  return { carteira, conta, investido, imoveis, veiculos, total: carteira + conta + investido + imoveis + veiculos };
}

// ---------------- O que vai na vitrine ----------------

const ORDEM_DO_FUNDO: readonly FundoDoPatrimonio[] = ["rua", "apartamento", "casa", "mansao"];

/** O fundo da vitrine: a melhor moradia onde a pessoa vive (dona ou moradora); sem nenhuma, a rua. */
export function fundoDoPatrimonio(u: string): FundoDoPatrimonio {
  const tipos = [...moradiasDe(u), ...ondeEMorador(u)].map(([, m]) => m.tipo as FundoDoPatrimonio);
  return tipos.reduce<FundoDoPatrimonio>((melhor, t) => (ORDEM_DO_FUNDO.indexOf(t) > ORDEM_DO_FUNDO.indexOf(melhor) ? t : melhor), "rua");
}

const iconesDosComodos = (m: Moradia) => comodosDe(m).map((c) => COMODOS[c.tipo].emoji);

function imoveisDe(u: string, agora: number): ImovelNaVitrine[] {
  const meus = moradiasDe(u).map(([, m]): ImovelNaVitrine => {
    const semana = semanalDe(m);
    return {
      emoji: MORADIAS[m.tipo].emoji,
      titulo: `${MORADIAS[m.tipo].nome} em ${cidadeDe(m)}`,
      linha: [`${comodosDe(m).length} cômodos`, m.obra ? "obra em andamento" : null, semana ? `${ienes(semana)}/semana` : null].filter(Boolean).join(" ・ "),
      comodos: iconesDosComodos(m),
      rodape: `vale ${ienes(valorDe(m))}`,
      selo: m.atrasada ? { texto: "IPTU atrasado", tipo: "alerta" } : m.devendo ? { texto: "Sem luz", tipo: "alerta" } : { texto: "Dono", tipo: "dono" },
    };
  });
  const morador = ondeEMorador(u).filter(([, m]) => m.dono !== u).map(([, m]): ImovelNaVitrine => ({
    emoji: MORADIAS[m.tipo].emoji,
    titulo: nomeDaMoradia(m),
    linha: cidadeDe(m),
    comodos: iconesDosComodos(m),
    rodape: "você mora aqui",
    selo: { texto: m.responsaveis?.includes(u) ? "Responsável" : "Morador", tipo: "morador" },
  }));
  const h = hospedagemDe(u);
  const hotel: ImovelNaVitrine[] = h && h.ate > agora
    ? [{ emoji: QUARTOS[h.tipo].emoji, titulo: "Hotel Lumière", linha: `Quarto ${QUARTOS[h.tipo].nome}`, comodos: [], rodape: `até ${dataHora(h.ate)}`, selo: { texto: "Hóspede", tipo: "hospede" } }]
    : [];
  return [...meus, ...morador, ...hotel];
}

function empregoEmTexto(u: string, vaga: Vaga): { emoji: string; texto: string } | null {
  const emp = empregoDe(u, vaga);
  const e = emp && empresaPorId(emp.empresa);
  if (!emp || !e) return null;
  const cargo = cargosDe(e)[emp.cargo]?.nome ?? "?";
  return { emoji: e.emoji, texto: `${cargo} em ${e.nome}${vaga === "meio" ? " ・ meio período" : ""} ・ experiência: ${num(emp.turnos)} turno(s)` };
}

function experienciaDe(u: string): Vitrine["experiencia"] {
  const p = progressoDe(u);
  const { nivel, noNivel, precisa } = nivelDe(p.xp);
  const t = tituloDe(nivel);
  const empregos = (["principal", "meio"] as const).map((v) => empregoEmTexto(u, v)).filter((x) => x !== null);
  const cursando = matriculaAtiva(u);
  return {
    nivel, titulo: t.nome, emojiDoTitulo: t.emoji, xp: `${num(p.xp)} XP acumulado`, noNivel, precisa, maximo: nivel === NIVEL_MAX,
    xpProfissional: num(CARREIRAS.pegar(u)?.xp ?? 0),
    empregos: empregos.length ? empregos : [{ emoji: "💼", texto: "Sem emprego agora: vagas no MiJobs" }],
    estudos: [textoDosDiplomas(u) ?? "Nenhum diploma ainda", cursando ? `cursando ${cursoPorId(cursando.curso)!.nome}` : null].filter(Boolean).join(" ・ "),
  };
}

/** Os dados da vitrine. `dono`: quem vê é o dono (aparecem conta, investimento e o total). */
export function vitrineDe(f: Ficha, dono: boolean, agora = Date.now()): Vitrine {
  const u = f.usuario;
  const p = patrimonioDe(u);
  return {
    titulo: `Patrimônio de ${f.nome}`,
    fundo: fundoDoPatrimonio(u),
    total: dono ? ienes(p.total) : null,
    dinheiro: dono
      ? [{ emoji: "👛", rotulo: "Carteira", valor: ienes(p.carteira) }, { emoji: "🏦", rotulo: "Conta", valor: ienes(p.conta) }, { emoji: "📈", rotulo: "Investido", valor: ienes(p.investido) }]
      : [{ emoji: "👛", rotulo: "Carteira", valor: ienes(p.carteira) }],
    trancado: dono ? null : "Conta e investimentos: só o dono vê",
    imoveis: imoveisDe(u, agora),
    veiculos: veiculosDe(u).map((v) => {
      const m = MODELOS[v]!;
      const preco = itemPorId(v)?.preco;
      return {
        emoji: itemPorId(v)?.emoji ?? m.emoji,
        nome: m.nome,
        valor: preco ? ienes(preco) : null,
        detalhe: [m.passageiros ? `leva ${m.passageiros}` : "só você", m.manutencao ? `manutenção ${ienes(m.manutencao)}/sem` : null].filter(Boolean).join(" ・ "),
        parado: parado(u, v),
      };
    }),
    experiencia: experienciaDe(u),
  };
}

/** A vitrine em texto (descrição da imagem: leitor de tela e quem não carrega a imagem). */
function vitrineEmTexto(v: Vitrine): string {
  const e = v.experiencia;
  return [
    `${v.titulo}.`,
    v.total ? `Total estimado: ${v.total}.` : null,
    v.dinheiro.map((d) => `${d.rotulo}: ${d.valor}`).join(", ") + ".",
    `Imóveis: ${v.imoveis.length ? v.imoveis.map((i) => `${i.titulo} (${i.selo.texto})`).join(", ") : "nenhum"}.`,
    `Garagem: ${v.veiculos.length ? v.veiculos.map((x) => `${x.nome}${x.parado ? " (parado)" : ""}`).join(", ") : "nenhum"}.`,
    `Nível ${e.nivel} (${e.titulo}), ${e.xp}, XP profissional ${e.xpProfissional}.`,
  ].filter(Boolean).join(" ").slice(0, 1000);
}

// ---------------- Tela ----------------

const ARQUIVO_VITRINE = "patrimonio.webp";

/** Tela do patrimônio (efêmera). `dono`: quem vê é o dono (aparecem conta, investimento e o total). */
export async function telaPatrimonio(f: Ficha, { dono = false, cor = COR_PESSOAL_PADRAO, agora = Date.now() }: { dono?: boolean; cor?: number; agora?: number } = {}): Promise<Payload> {
  const u = f.usuario;
  const v = vitrineDe(f, dono, agora);
  const png = await desenharVitrine(cor, v);
  return cartao(cor, [
    imagem(`attachment://${ARQUIVO_VITRINE}`, vitrineEmTexto(v)),
    linha(
      botao({ id: `perfil:mochila:${u}`, rotulo: "Mochila", emoji: "🎒", estilo: ButtonStyle.Primary }),
      ...(dono && veiculosDe(u).length ? [botaoDoVeiculo()] : []),
      botaoDoPerfil(u),
    ),
    rodape(`Jogado por <@${u}> ・ imóvel e veículo valem o preço de compra`, "fofo", `patrimonio-${u}`),
  ], { anexos: [new AttachmentBuilder(png, { name: ARQUIVO_VITRINE })], efemera: true, modulo: "patrimonio" });
}
