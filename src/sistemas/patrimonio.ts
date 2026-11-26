// Patrimônio do personagem (pedido do dono, 26/11/2026): uma parte do /perfil SEPARADA da mochila.
// A mochila é o que o personagem CARREGA; o patrimônio é o resto do que ele tem:
//   💴 Dinheiro     carteira, conta no MiBank e o investido (conta e investimento só o dono vê)
//   🏠 Imóveis      as moradias dele (e onde mora como morador / o quarto do hotel)
//   🚗 Veículos     os modelos que ele tem (o item fica guardado na mochila, mas não aparece nela)
//   🌟 Experiência  nível, XP acumulado, XP profissional e os empregos
// Só mostra: nada aqui muda dinheiro nem coisa nenhuma.
//
// ID do botão: perfil:patrimonio:<usuário dono da ficha> (tratado em perfil.ts)

import { AttachmentBuilder, ButtonStyle } from "discord.js";
import { botao, cabecalho, cartao, COR, divisoria, imagem, linha, progresso, rodape, texto, tituloComIcone, type Payload } from "../ui/container.ts";
import { desenharCapa } from "../ui/banner-estilos.ts";
import { anexos } from "../ui/icone.ts";
import { kaomoji } from "../ui/enfeites.ts";
import { itemPorId } from "../data/itens.ts";
import { MORADIAS, QUARTOS } from "../data/moradias.ts";
import { comodosDe, valorDe } from "./casa-efeitos.ts";
import { empresaPorId } from "../data/empresas.ts";
import type { Ficha } from "./ficha/regras.ts";
import { corDeDestaque } from "./cor-pessoal.ts";
import { investimentoDe, saldoDaConta } from "./economia.ts";
import { CARREIRAS, cargosDe, empregoDe, type Vaga } from "./empregos.ts";
import { cursoPorId } from "../data/estudos.ts";
import { textoDosDiplomas } from "./estudos.ts";
import { matriculaAtiva } from "./estudos-dados.ts";
import { EMOJI_DINHEIRO, dinheiroDe, ienes, mochilaDe, retratoDe } from "./mochila.ts";
import { cidadeDe, hospedagemDe, moradiasDe, nomeDaMoradia, ondeEMorador, semanalDe } from "./moradia.ts";
import { NIVEL_MAX, nivelDe, progressoDe, tituloDe } from "./progresso.ts";
import { MODELOS, parado, veiculosDe } from "./viagem.ts";
import { botaoDoVeiculo } from "./viagem-telas.ts";

export const EMOJI_PATRIMONIO = "💎";
const num = (n: number) => n.toLocaleString("pt-BR");
const quando = (ms: number) => `<t:${Math.floor(ms / 1000)}:R>`;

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

// ---------------- Blocos ----------------

function blocoDoDinheiro(u: string, p: Patrimonio, dono: boolean): string {
  if (!dono) return `${cabecalho(EMOJI_DINHEIRO, "Dinheiro")}\n👛 **Carteira:** ${ienes(p.carteira)}\n-# 🔒 Conta e investimentos só o dono vê.`;
  const inv = investimentoDe(u);
  return [
    cabecalho(EMOJI_DINHEIRO, "Dinheiro", "pelo /celular → 💳 MiBank"),
    `👛 **Carteira:** ${ienes(p.carteira)}`,
    `🏦 **Conta:** ${ienes(p.conta)}`,
    `📈 **Investido:** ${ienes(p.investido)}${inv.rendido ? ` ・ rendeu ${ienes(inv.rendido)}` : ""}`,
  ].join("\n");
}

function blocoDosImoveis(u: string, agora: number): string {
  const linhas = moradiasDe(u).map(([, m]) => {
    const taxa = semanalDe(m)
      ? m.atrasada ? ` ・ ⚠️ IPTU atrasado` : ` ・ IPTU ${ienes(semanalDe(m))}/semana, vence ${quando(m.vence)}`
      : "";
    return `${MORADIAS[m.tipo].emoji} **${MORADIAS[m.tipo].nome}** em ${cidadeDe(m)} ・ ${comodosDe(m).length} cômodos\n-# vale ${ienes(valorDe(m))} (compra + obras)${taxa}`;
  });
  const morador = ondeEMorador(u).filter(([, m]) => m.dono !== u).map(([, m]) => `🛏️ Mora em: ${nomeDaMoradia(m)} (${cidadeDe(m)})`);
  const h = hospedagemDe(u);
  const hotel = h && h.ate > agora ? [`${QUARTOS[h.tipo].emoji} Quarto ${QUARTOS[h.tipo].nome} no Hotel Lumière até ${quando(h.ate)}`] : [];
  const corpo = [...linhas, ...morador, ...hotel];
  return `${cabecalho("🏠", "Imóveis")}\n${corpo.length ? corpo.join("\n") : `-# Nenhum ainda ${kaomoji("timido", `imoveis-${u}`)} Compra pelo /celular → 🏠 MidaraHome.`}`;
}

function blocoDosVeiculos(u: string): string {
  const linhas = veiculosDe(u).map((v) => {
    const m = MODELOS[v]!;
    const lugares = m.passageiros ? `leva ${m.passageiros}` : "só você";
    const manut = m.manutencao ? ` ・ manutenção ${ienes(m.manutencao)}/semana` : "";
    const preco = itemPorId(v)?.preco;
    return `${m.emoji} **${m.nome}**${parado(u, v) ? " ・ ⛔ parado (manutenção em atraso)" : ""}\n-# ${[preco ? `vale ${ienes(preco)}` : null, lugares].filter(Boolean).join(" ・ ")}${manut}`;
  });
  return `${cabecalho("🚗", "Veículos")}\n${linhas.length ? linhas.join("\n") : `-# Nenhum ainda ${kaomoji("timido", `veiculos-${u}`)} Motos, carros e aeronaves nas lojas de veículos.`}`;
}

function linhaDoEmprego(u: string, vaga: Vaga): string | null {
  const emp = empregoDe(u, vaga);
  const e = emp && empresaPorId(emp.empresa);
  if (!emp || !e) return null;
  const cargo = cargosDe(e)[emp.cargo]?.nome ?? "?";
  return `${e.emoji} **${cargo}** em ${e.nome}${vaga === "meio" ? " ・ meio período" : ""} ・ ${num(emp.turnos)} turno(s)`;
}

function blocoDaExperiencia(u: string): string {
  const p = progressoDe(u);
  const { nivel, noNivel, precisa } = nivelDe(p.xp);
  const t = tituloDe(nivel);
  const empregos = (["principal", "meio"] as const).map((v) => linhaDoEmprego(u, v)).filter(Boolean);
  return [
    cabecalho("🌟", "Experiência"),
    `**Nível ${nivel}** ・ ${t.emoji} ${t.nome} ・ ${num(p.xp)} XP acumulado`,
    nivel === NIVEL_MAX ? "-# Nível máximo!" : `-# ${progresso(noNivel, precisa)} XP para o próximo`,
    `💼 **XP profissional:** ${num(CARREIRAS.pegar(u)?.xp ?? 0)}`,
    ...(empregos.length ? empregos : ["-# Sem emprego agora: vagas no /celular → 💼 MidaraJobs."]),
    `🎓 **Estudos:** ${textoDosDiplomas(u) ?? "nenhum diploma ainda"}${matriculaAtiva(u) ? ` ・ cursando ${cursoPorId(matriculaAtiva(u)!.curso)!.nome}` : ""}`,
  ].join("\n");
}

// ---------------- Banner (o mesmo scrapbook da mochila, na cor do cargo de cor) ----------------

const CAPAS = new Map<string, Buffer>();
const ARQUIVO_CAPA = "capa-patrimonio.webp";

async function capaDoPatrimonio(f: Ficha, cor: number): Promise<{ url: string; arquivo: AttachmentBuilder } | null> {
  const destaque = corDeDestaque(cor);
  const chave = `${f.nome}|${destaque}`;
  try {
    let png = CAPAS.get(chave);
    if (!png) {
      png = await desenharCapa({
        estilo: "scrapbook", rotulo: "Patrimônio", jp: "ざいさん", titulo: f.nome, cor: destaque, emoji: EMOJI_PATRIMONIO,
        resumo: "Dinheiro, imóveis, veículos e experiência.",
      });
      if (CAPAS.size >= 300) CAPAS.clear();
      CAPAS.set(chave, png);
    }
    return { url: `attachment://${ARQUIVO_CAPA}`, arquivo: new AttachmentBuilder(png, { name: ARQUIVO_CAPA }) };
  } catch {
    return null; // sem capa a tela continua inteira
  }
}

// ---------------- Tela ----------------

/** Tela do patrimônio (efêmera). `dono`: quem vê é o dono (aparecem conta, investimento e o total). */
export async function telaPatrimonio(f: Ficha, { dono = false, cor = COR.personagens, agora = Date.now() }: { dono?: boolean; cor?: number; agora?: number } = {}): Promise<Payload> {
  const u = f.usuario;
  const a = anexos();
  const capa = a.incluir(await capaDoPatrimonio(f, cor));
  const p = patrimonioDe(u);
  const resumo = dono ? `Total estimado: ${ienes(p.total)}` : "O que o personagem tem além da mochila";
  return cartao(cor, [
    capa ? imagem(capa, `Patrimônio de ${f.nome}`) : null,
    tituloComIcone(await retratoDe(a, u, EMOJI_PATRIMONIO), EMOJI_PATRIMONIO, "Patrimônio", resumo, "fita",
      dono ? `-# dinheiro ${ienes(p.carteira + p.conta + p.investido)} ・ imóveis ${ienes(p.imoveis)} ・ veículos ${ienes(p.veiculos)}` : null),
    divisoria(),
    texto(blocoDoDinheiro(u, p, dono)),
    divisoria(),
    texto(`${blocoDosImoveis(u, agora)}\n\n${blocoDosVeiculos(u)}`),
    divisoria(),
    texto(blocoDaExperiencia(u)),
    divisoria(),
    linha(
      botao({ id: `perfil:mochila:${u}`, rotulo: "Mochila", emoji: "🎒", estilo: ButtonStyle.Primary }),
      ...(dono && veiculosDe(u).length ? [botaoDoVeiculo()] : []),
    ),
    rodape(`Jogado por <@${u}> ・ imóvel e veículo valem o preço de compra`, "fofo", `patrimonio-${u}`),
  ], { anexos: a.lista, efemera: true, modulo: "patrimonio" });
}
