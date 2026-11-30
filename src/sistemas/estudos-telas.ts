// Telas dos 🎓 ESTUDOS, no /celular → 💼 MiJobs → 🎓 Estudos (estudante é uma profissão: fica no app dos empregos).
// As regras ficam em src/sistemas/estudos.ts.
//
//   - Sem matrícula: a LISTA de cursos (imagem) e um menu; cada curso abre a página dele (o que pede, duração,
//     mensalidade, o que o emprego vira) com Matricular (carteira ou conta) ou, na faculdade, o Vestibular.
//   - Com matrícula: a CARTEIRINHA (imagem, src/ui/trabalho-imagem.ts) e os botões da aula, da prova, do pagamento
//     do período e de trancar. Trancada: Voltar a estudar ou Desistir.
//
// IDs: est:<abrir|aula|encerrar|prova|trancar|trancar-sim|voltar|desistir|desistir-sim> | est:lista:<início>
//      est:ver:<curso> | est:vestibular:<curso> | est:matricular:<curso>:<carteira|banco> | est:pagar:<carteira|banco>
//      est:curso (menu). O vestibular e a prova são minigames (mg:*, tratados em trabalho.ts, que chama `fimDoEstudo`).

import { AttachmentBuilder, ButtonStyle, type ButtonInteraction, type Guild, type Interaction, type MessageComponentInteraction, type ModalSubmitInteraction } from "discord.js";
import { lerEstado } from "../data/estado.ts";
import { EMPRESAS, empresaPorId } from "../data/empresas.ts";
import { AULAS_POR_DIA, CURSOS, cursoPorId, type Curso, type IdDoCurso } from "../data/estudos.ts";
import { racaPorChave } from "../data/racas.ts";
import { aviso, botao, cartao, divisoria, edicao, imagem, linha, menu, texto, type Filho, type Payload, type TipoAviso } from "../ui/container.ts";
import { desenharLista, linhasDaLista } from "../ui/apps-imagem.ts";
import { desenharCarteirinha } from "../ui/trabalho-imagem.ts";
import { horaDeBrasilia, inicioValido, navegacao, rolagem } from "./celular/nav.ts";
import { corDoUsuario } from "./cor-pessoal.ts";
import { empregoDe } from "./empregos.ts";
import {
  aprovacaoDe, abrirAula, aulasHoje, aulasPorPeriodoDe, cidadeDaEscola, cursoDa, desistir, efeitoNoEmprego, encerrarAula, escolaDo, fezProvaHoje, iniciarProva,
  iniciarVestibular, limiteDeAulas, matricular, minimoDaAula, nivelDoCurso, nivelDoPersonagem, pagarPeriodo, podeAbrirAula, podeFazerProva, podeFazerVestibular,
  temAulaFora, tentativasDeEstudo,
  podeMatricular, requisitosDoCurso, resultadoDaProva, resultadoDoVestibular, textoDosDiplomas, trancar, valorDaMensalidade, voltarAEstudar,
  DIAS_PARA_TRANCAR, type Pagamento,
} from "./estudos.ts";
import { MATRICULAS, concluiu, diplomasDe, matriculaAtiva, type Matricula } from "./estudos-dados.ts";
import { caminhoDaImagem, FICHAS } from "./ficha/dados.ts";
import { RESULTADOS, type Andamento } from "./minigames/motor.ts";
import { telaDoMinigame, vantagemDoAtributo } from "./minigames/tela.ts";
import { segundosDoEscritorio } from "./casa-efeitos.ts";
import { ienes } from "./mochila.ts";
import { ehEstudante } from "./moradia.ts";
import { sincronizarMatricula } from "./moradia-canais.ts";
import { enxergaCanal, nomeDaCidade } from "./viagem.ts";
import { atributoDe } from "./acessorios-dados.ts";

type Recado = { tipo: TipoAviso; frase: string };
const png = (b: Buffer, nome = "app.png") => [new AttachmentBuilder(b, { name: nome })];
const dataBR = (ms: number) => new Date(ms).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const ordinal = (n: number) => `${n}º`;
const PAGAMENTOS: Pagamento[] = ["carteira", "banco"];
const ehPagamento = (x: string): x is Pagamento => x === "carteira" || x === "banco";
/** O texto do requisito sem o emoji da frente (a imagem desenha o ✅/❌ no lugar dele). */
const semIcone = (t: string) => t.replace(/^\S+\s/, "");
/** Aulas do curso inteiro para essa pessoa (o Gênio entre Gênios pede menos por período). */
const aulasDoCursoDe = (u: string, c: Curso) => c.periodos * aulasPorPeriodoDe(u, c);

/** Quantos cargos (de todas as empresas) pedem este curso. */
function cargosQuePedem(c: Curso): string[] {
  return EMPRESAS.flatMap((e) => e.cargos.filter((x) => x.estudo && (c.tipo === "tecnico"
    ? x.estudo.tipo === "tecnico" && `tecnico${x.estudo.nivel}` === c.id
    : x.estudo.tipo === "faculdade" && x.estudo.area === c.id)).map((x) => x.nome));
}

/** O canal da sala de aula da escola (para marcar #canal), se a pessoa enxerga. */
function salaDeAula(u: string, c: Curso): string {
  const esc = escolaDo(c);
  const chave = Object.keys(lerEstado().canais).find((k) => k.startsWith(`${esc.chave}_sala`));
  return chave && enxergaCanal(u, chave) ? `<#${lerEstado().canais[chave]}>` : `**${esc.nome}**`;
}

// ---------------- A porta: a tela dos estudos de quem abre ----------------

export async function telaDosEstudos(u: string, cor: number, recado?: Recado): Promise<Payload> {
  const m = MATRICULAS.pegar(u);
  return m ? telaEstudante(u, m, cor, recado) : telaCursos(u, cor, 0, recado);
}

// ---------------- Sem matrícula: os cursos ----------------

function situacao(u: string, c: Curso): { pode: boolean; direita: string } {
  if (concluiu(u, c.id)) return { pode: false, direita: "Diploma ✓" };
  const pode = (c.vestibular ? podeFazerVestibular(u, c) : podeMatricular(u, c)).ok || podeMatricular(u, c).ok;
  if (pode) return { pode: true, direita: c.vestibular && !aprovacaoDe(u, c.id as "exatas") ? "Vestibular" : "Matricular" };
  return { pode: false, direita: nivelDoPersonagem(u) < nivelDoCurso(u, c) ? `Nível ${c.nivelMinimo}` : c.pede && !concluiu(u, c.pede) ? `Pede o ${c.pede.slice(-1)}` : "" };
}

async function telaCursos(u: string, cor: number, inicio = 0, recado?: Recado): Promise<Payload> {
  const janela = linhasDaLista({ resumo: true, rotulo: true, frase: true });
  const i = inicioValido(inicio, CURSOS.length, janela);
  const d = diplomasDe(u);
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MiJobs", emoji: "🎓" }, "Estudos", {
    resumo: [{ rotulo: "Diplomas", valor: String((d.tecnico ? 1 : 0) + d.faculdades.length) }, { rotulo: "Seu nível", valor: String(nivelDoPersonagem(u)) }],
    frase: "Estudante é a sua profissão principal: enquanto estuda, só o emprego de meio período.",
    rotulo: `Cursos ・ ${i + 1}-${Math.min(CURSOS.length, i + janela)} de ${CURSOS.length}`,
    linhas: CURSOS.slice(i, i + janela).map((c) => {
      const s = situacao(u, c);
      return {
        // Na lista, o nome curto (a imagem corta nomes longos): "Saúde" com "Faculdade" embaixo.
        emoji: c.emoji, titulo: c.nome.replace("Faculdade de ", "").replace("Faculdade ", ""), destaque: s.pode, apagada: concluiu(u, c.id),
        sub: `${c.tipo === "faculdade" ? "Faculdade" : "Escola Técnica"} ・ ${aulasDoCursoDe(u, c)} aulas ・ ${ienes(c.mensalidade)}`,
        direita: s.direita, corDireita: s.pode ? "#3F8F5A" : undefined,
      };
    }),
    posicao: { inicio: i, total: CURSOS.length },
  });
  return cartao(cor, [
    imagem("attachment://app.png", "Estudos no MiJobs"),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto([
      "🛠️ **Técnico Geral 1 → 2 → 3** na Escola Técnica, um depois do outro ・ 🎓 **Faculdade** na Universidade, pelo **vestibular** (Excelente dá bolsa de 50%).",
      `-# 📖 Aula = abrir a aula e fazer RP na escola (${minimoDaAula(u)} caracteres) ・ até ${AULAS_POR_DIA.soEstuda} por dia (${AULAS_POR_DIA.comMeioPeriodo} com o meio período) ・ prova no fim de cada período ・ os cargos 🛠️/🎓 pedem o diploma`,
    ].join("\n")),
    menu("est:curso", "🎓 Ver um curso", CURSOS.map((c) => ({
      valor: c.id, rotulo: c.nome, emoji: c.emoji,
      descricao: `${concluiu(u, c.id) ? "✅ Diploma ・ " : ""}${c.resumo}`.slice(0, 100),
    }))),
    rolagem("est:lista", i, CURSOS.length, janela, Math.max(1, janela - 2)),
    navegacao({ id: "trab:jobs", rotulo: "Voltar" }),
  ], { anexos: png(img), efemera: true, modulo: "sistema" });
}

export async function telaCurso(u: string, c: Curso, cor: number, recado?: Recado): Promise<Payload> {
  const reqs = requisitosDoCurso(u, c);
  const cargos = cargosQuePedem(c);
  const aprovado = c.vestibular ? aprovacaoDe(u, c.id as "exatas") : null;
  const valor = valorDaMensalidade(c, aprovado?.bolsa);
  const img = await desenharLista(cor, horaDeBrasilia(), { nome: "MiJobs", emoji: c.emoji }, c.nome, {
    resumo: [
      { rotulo: c.periodos > 1 ? `${c.periodos} períodos` : "Duração", valor: `${aulasDoCursoDe(u, c)} aulas` },
      { rotulo: c.periodos > 1 ? "Por período" : "Mensalidade", valor: ienes(valor) },
    ],
    frase: `${c.resumo} Na ${escolaDo(c).nome}, em ${nomeDaCidade(cidadeDaEscola(c))}.`,
    rotulo: "O que o curso pede",
    linhas: [
      ...reqs.map((r) => ({ emoji: r.ok ? "✅" : "❌", titulo: semIcone(r.texto), sub: r.ok ? "Cumprido" : "Falta" })),
      { emoji: "💼", titulo: `${cargos.length} cargo(s) pedem este curso`, sub: [...new Set(cargos)].slice(0, 4).join(", ") },
    ],
  });
  const emprego = efeitoNoEmprego(u);
  const pode = podeMatricular(u, c);
  const vest = c.vestibular && !aprovado ? podeFazerVestibular(u, c) : null;
  const erro = vest ? (vest.ok ? null : vest.erro) : pode.ok ? null : pode.erro;
  const atributo = atributoDe(u, c.atributo);
  const corpo: Filho[] = [
    imagem("attachment://app.png", c.nome),
    recado ? aviso(recado.tipo, recado.frase) : null,
    texto([
      c.periodos > 1
        ? `📚 **${c.periodos} períodos de ${aulasPorPeriodoDe(u, c)} aulas**, com uma **prova** no fim de cada um (Bom ou mais para passar). A mensalidade se paga ao começar cada período.`
        : `📚 **${aulasPorPeriodoDe(u, c)} aulas** e uma **prova** no fim (Bom ou mais para passar).`,
      c.vestibular
        ? aprovado ? `✅ **Aprovado(a) no vestibular**${aprovado.bolsa ? ` com **bolsa de ${Math.round(aprovado.bolsa * 100)}%**` : ""}: falta a matrícula.` : `📝 Entra-se pelo **vestibular** (3 rodadas; Bom ou mais aprova, **Excelente dá bolsa de 50%**; ${tentativasDeEstudo(u) > 1 ? `${tentativasDeEstudo(u)} tentativas` : "1 tentativa"} por dia).`
        : null,
      `-# ${vantagemDoAtributo(c.jogo, atributo, segundosDoEscritorio(u))} na prova${c.vestibular ? " e no vestibular" : ""}.`,
    ].filter(Boolean).join("\n")),
    emprego.tipo === "vira-meio" ? aviso("aviso", `Estudante é a profissão principal: seu emprego na **${empresaPorId(emprego.empresa)?.nome}** vira **meio período** (metade do salário) enquanto você estuda.`) : null,
    erro && !concluiu(u, c.id) ? texto(`-# ${erro}`) : null,
    divisoria(),
  ];
  if (concluiu(u, c.id)) corpo.push(texto(`🎓 **Você já tem este diploma** (desde ${dataBR(diplomasDe(u).datas[c.id] ?? Date.now())}).`));
  else if (vest) corpo.push(linha(botao({ id: `est:vestibular:${c.id}`, rotulo: "Fazer o vestibular", emoji: "📝", estilo: ButtonStyle.Success, desativado: !vest.ok })));
  else corpo.push(linha(...PAGAMENTOS.map((p) => botao({
    id: `est:matricular:${c.id}:${p}`, rotulo: `Matricular (${p === "carteira" ? "carteira" : "conta"})`, emoji: p === "carteira" ? "💴" : "🏦",
    estilo: ButtonStyle.Success, desativado: !pode.ok,
  }))));
  corpo.push(navegacao({ id: "est:abrir", rotulo: "Cursos" }));
  return cartao(cor, corpo, { anexos: png(img), efemera: true, modulo: "sistema" });
}

// ---------------- Com matrícula: a carteirinha ----------------

function hojeNaEscola(u: string, m: Matricula): string {
  const c = cursoDa(m);
  if (m.trancada) return `Trancada em ${dataBR(m.trancada)}`;
  if (m.aula) return `Aula aberta: ${m.aula.caracteres} de ${minimoDaAula(u)} caracteres`;
  if (!m.pago) return `${ordinal(m.periodo + 1)} período: falta pagar`;
  if (m.aulas >= aulasPorPeriodoDe(u, c)) return fezProvaHoje(m, Date.now(), u) ? "Prova de hoje feita: volte amanhã" : "Prova liberada!";
  return `Aulas hoje: ${aulasHoje(m)} de ${limiteDeAulas(u)}`;
}

export async function imagemDaCarteirinha(u: string, m: Matricula, cor: number): Promise<Buffer | null> {
  const f = FICHAS.pegar(u);
  if (!f) return null;
  const c = cursoDa(m);
  return desenharCarteirinha({
    nome: f.nome, foto: caminhoDaImagem(f.aparencia), emojiSemFoto: racaPorChave(f.raca)?.emoji ?? "🌸",
    escola: escolaDo(c).nome, emojiDoCurso: c.emoji, curso: c.nome,
    linha1: `Desde ${dataBR(m.desde)}${c.periodos > 1 ? ` ・ ${ordinal(m.periodo + 1)} de ${c.periodos} períodos` : ""}`,
    linha2: m.bolsa ? `Bolsa de ${Math.round(m.bolsa * 100)}% ・ ${ienes(valorDaMensalidade(c, m.bolsa))} por período` : `Mensalidade ${ienes(c.mensalidade)}${c.periodos > 1 ? " por período" : ""}`,
    hoje: hojeNaEscola(u, m), aulas: m.aulas, totalDeAulas: aulasPorPeriodoDe(u, c),
    rodape: textoDosDiplomas(u) ? `Diplomas: ${textoDosDiplomas(u)!.replace(/\p{Extended_Pictographic}️?\s?/gu, "")}` : "Ainda sem diploma: o primeiro vem na última prova",
    trancada: !!m.trancada, cor,
  });
}

async function telaEstudante(u: string, m: Matricula, cor: number, recado?: Recado): Promise<Payload> {
  const c = cursoDa(m);
  const img = await imagemDaCarteirinha(u, m, cor);
  if (!img) return telaCursos(u, cor, 0, recado);
  const corpo: Filho[] = [
    texto(`## ${c.emoji} ${c.nome}\n-# ${escolaDo(c).nome}, em ${nomeDaCidade(cidadeDaEscola(c))} ・ as aulas acontecem em qualquer lugar da escola`),
    imagem("attachment://carteirinha.png", `Carteirinha de ${FICHAS.pegar(u)?.nome ?? ""}`),
    recado ? aviso(recado.tipo, recado.frase) : null,
    divisoria(),
  ];
  if (m.trancada) {
    corpo.push(
      texto(`🔒 **Matrícula trancada.** O progresso ficou guardado (${ordinal(m.periodo + 1)} período, ${m.aulas} aula(s)); volte de onde parou${m.pago ? ", sem pagar de novo o período" : ""}.\n-# Desistir apaga o progresso deste curso (os diplomas que você já tem continuam).`),
      linha(
        botao({ id: "est:voltar", rotulo: "Voltar a estudar", emoji: "📖", estilo: ButtonStyle.Success }),
        botao({ id: "est:desistir", rotulo: "Desistir do curso", emoji: "🚪", estilo: ButtonStyle.Danger }),
      ),
      navegacao({ id: "trab:jobs", rotulo: "Voltar" }),
    );
    return cartao(cor, corpo, { anexos: png(img, "carteirinha.png"), efemera: true });
  }
  const sala = salaDeAula(u, c);
  const prova = m.pago && m.aulas >= aulasPorPeriodoDe(u, c);
  // Autodidata: 1 vez por semana, a aula vale em qualquer canal de RP da cidade onde a pessoa está.
  const fora = temAulaFora(u) ? "\n-# 📝 Autodidata: nesta semana, uma aula vale em qualquer canal de RP da cidade onde você está." : "";
  corpo.push(texto(m.aula
    ? `📖 **Aula aberta.** Escreva RP em ${sala} (ou outro lugar da escola); com **${minimoDaAula(u)}** caracteres, encerre para contar.\n-# Fecha sozinha em 3 h.${fora}`
    : !m.pago ? `💳 **${ordinal(m.periodo + 1)} período liberado!** Pague a mensalidade (${ienes(valorDaMensalidade(c, m.bolsa))}) para voltar às aulas.`
    : prova ? (fezProvaHoje(m, Date.now(), u) ? "📝 Você já fez a prova hoje. Estude e volte amanhã!" : `📝 **Prova liberada.** 3 rodadas do minigame do curso; **Bom** ou mais e você passa${m.periodo + 1 < c.periodos ? " para o próximo período" : " e ganha o diploma"}.`)
    : `📖 Abra a aula e faça RP em ${sala}. ${empregoDe(u, "meio") ? "Com o meio período, é 1 aula por dia." : `Só estudando, são até ${AULAS_POR_DIA.soEstuda} aulas por dia.`}${fora}`));
  corpo.push(texto(`-# ${DIAS_PARA_TRANCAR} dias sem aula e a matrícula tranca (o progresso fica) ・ emprego de meio período pelo ➕ do MiJobs`));
  corpo.push(divisoria());
  const botoes = [
    m.aula
      ? botao({ id: "est:encerrar", rotulo: "Encerrar aula", emoji: "🏁", estilo: ButtonStyle.Success })
      : botao({ id: "est:aula", rotulo: "Assistir aula", emoji: "📖", estilo: ButtonStyle.Primary, desativado: !podeAbrirAula(u).ok }),
    ...(prova ? [botao({ id: "est:prova", rotulo: "Fazer a prova", emoji: "📝", estilo: ButtonStyle.Success, desativado: !podeFazerProva(u).ok })] : []),
    ...(!m.pago ? PAGAMENTOS.map((p) => botao({ id: `est:pagar:${p}`, rotulo: p === "carteira" ? "Pagar (carteira)" : "Pagar (conta)", emoji: p === "carteira" ? "💴" : "🏦", estilo: ButtonStyle.Success })) : []),
    botao({ id: "est:trancar", rotulo: "Trancar", emoji: "🔒", estilo: ButtonStyle.Danger }),
  ];
  corpo.push(linha(...botoes), navegacao({ id: "trab:jobs", rotulo: "Voltar" }));
  return cartao(cor, corpo, { anexos: png(img, "carteirinha.png"), efemera: true });
}

async function telaConfirmar(u: string, cor: number, acao: "trancar" | "desistir"): Promise<Payload> {
  const m = MATRICULAS.pegar(u);
  const c = m && cursoDa(m);
  if (!m || !c) return telaCursos(u, cor);
  const img = await imagemDaCarteirinha(u, m, cor);
  return cartao(cor, [
    texto(`## ${acao === "trancar" ? "🔒 Trancar" : "🚪 Desistir de"} ${c.nome}?`),
    img ? imagem("attachment://carteirinha.png", "Carteirinha") : null,
    aviso("aviso", acao === "trancar"
      ? "Você deixa de ser estudante (o dormitório também), e o meio período volta a ser o emprego principal. O progresso fica guardado para quando voltar."
      : "O progresso deste curso some e a mensalidade paga não volta. Os diplomas que você já tem continuam."),
    linha(botao({ id: `est:${acao}-sim`, rotulo: acao === "trancar" ? "Trancar a matrícula" : "Desistir", emoji: acao === "trancar" ? "🔒" : "🚪", estilo: ButtonStyle.Danger })),
    navegacao({ id: "est:abrir", rotulo: "Cancelar" }),
  ], { anexos: img ? png(img, "carteirinha.png") : [], efemera: true });
}

// ---------------- Cliques ----------------

/** O cargo 🎓 Matriculado(a) acompanha a matrícula (o dormitório). */
const sincronizar = (guild: Guild | null, u: string) => (guild ? sincronizarMatricula(guild, u, ehEstudante(u)).catch(() => {}) : Promise.resolve());

/** Trata `est:*`. Sempre nos estudos de QUEM CLICOU. Devolve true se era nosso. */
export async function tratarEstudos(i: Interaction): Promise<boolean> {
  const id = "customId" in i ? i.customId : "";
  if (!id.startsWith("est:") || !(i.isButton() || i.isStringSelectMenu())) return false;
  const u = i.user.id;
  if (!FICHAS.pegar(u)) {
    await i.reply(cartao("aviso", [aviso("info", "Você ainda não tem ficha aprovada.")], { efemera: true, modulo: "sistema" }));
    return true;
  }
  await i.deferUpdate();
  const cor = await corDoUsuario(i.guild, u);
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  if (i.isStringSelectMenu()) {
    const c = cursoPorId(i.values[0]);
    await mostrar(c ? await telaCurso(u, c, cor) : await telaCursos(u, cor));
    return true;
  }
  await clique(i as ButtonInteraction, u, cor, mostrar);
  return true;
}

async function clique(i: ButtonInteraction, u: string, cor: number, mostrar: (p: Payload) => Promise<void>): Promise<void> {
  const [, acao = "", arg = "", extra = ""] = i.customId.split(":");
  const inicio = async (recado?: Recado) => mostrar(await telaDosEstudos(u, cor, recado));
  const curso = cursoPorId(arg);
  switch (acao) {
    case "abrir": return inicio();
    case "lista": return mostrar(await telaCursos(u, cor, Number(arg) || 0));
    case "ver": return mostrar(curso ? await telaCurso(u, curso, cor) : await telaCursos(u, cor));
    case "vestibular": {
      if (!curso) return inicio();
      const pode = podeFazerVestibular(u, curso);
      if (!pode.ok) return mostrar(await telaCurso(u, curso, cor, { tipo: "erro", frase: pode.erro }));
      const p = iniciarVestibular(u, curso);
      return p ? mostrar(await telaDoMinigame(p, cor)) : mostrar(await telaCurso(u, curso, cor, { tipo: "erro", frase: "Não deu para começar o vestibular." }));
    }
    case "matricular": {
      if (!curso || !ehPagamento(extra)) return inicio();
      const r = matricular(u, curso.id as IdDoCurso, extra);
      if (!r.ok) return mostrar(await telaCurso(u, curso, cor, { tipo: "erro", frase: r.erro }));
      await sincronizar(i.guild, u);
      return inicio({ tipo: "sucesso", frase: `Matrícula feita em **${curso.nome}**${r.bolsa ? ` com bolsa de ${Math.round(r.bolsa * 100)}%` : ""}: ${ienes(r.valor)} para a ${escolaDo(curso).nome}.${r.viraMeio ? " Seu emprego virou meio período." : ""} Bem-vindo(a)! 🎓` });
    }
    case "pagar": {
      if (!ehPagamento(arg)) return inicio();
      const r = pagarPeriodo(u, arg);
      return inicio(r.ok ? { tipo: "sucesso", frase: `Período pago (${ienes(r.valor)}). Bons estudos!` } : { tipo: "erro", frase: r.erro });
    }
    case "aula": {
      const r = abrirAula(u);
      if (!r.ok) return inicio({ tipo: "erro", frase: r.erro });
      const m = matriculaAtiva(u)!;
      return inicio({ tipo: "sucesso", frase: `Aula aberta! Faça RP em ${salaDeAula(u, cursoDa(m))}${temAulaFora(u) ? " (ou, nesta semana, em qualquer canal de RP da cidade onde você está)" : ""} e encerre com ${minimoDaAula(u)} caracteres.` });
    }
    case "encerrar": {
      const r = encerrarAula(u);
      if (!r.ok) return inicio({ tipo: "erro", frase: r.erro });
      if (!r.valido) return inicio({ tipo: "aviso", frase: `A aula não valeu: ${r.caracteres} de ${minimoDaAula(u)} caracteres de RP na escola. Ela não gastou a sua vez: abra de novo.` });
      return inicio({ tipo: "sucesso", frase: `Aula feita! ${r.aulas}/${r.total} no período.${r.prova ? " 📝 A prova está liberada." : ""}` });
    }
    case "prova": {
      const pode = podeFazerProva(u);
      if (!pode.ok) return inicio({ tipo: "erro", frase: pode.erro });
      const p = iniciarProva(u);
      return p ? mostrar(await telaDoMinigame(p, cor)) : inicio({ tipo: "erro", frase: "Não deu para começar a prova." });
    }
    case "trancar": case "desistir": return mostrar(await telaConfirmar(u, cor, acao));
    case "trancar-sim": {
      const r = trancar(u);
      await sincronizar(i.guild, u);
      return inicio(r.ok ? { tipo: "info", frase: "Matrícula trancada. O progresso ficou guardado." } : { tipo: "erro", frase: r.erro });
    }
    case "desistir-sim": {
      const m = desistir(u);
      await sincronizar(i.guild, u);
      return inicio(m ? { tipo: "info", frase: `Você desistiu de ${cursoDa(m).nome}.` } : undefined);
    }
    case "voltar": {
      const r = voltarAEstudar(u);
      if (r.ok) await sincronizar(i.guild, u);
      return inicio(r.ok ? { tipo: "sucesso", frase: "De volta aos estudos! Seu progresso estava guardado." } : { tipo: "erro", frase: r.erro });
    }
  }
}

// ---------------- Fim do vestibular e da prova (o minigame; chamado por trabalho.ts) ----------------

export async function fimDoEstudo(i: MessageComponentInteraction | ModalSubmitInteraction, a: Extract<Andamento, { estado: "fim" }>, cor: number): Promise<void> {
  const u = i.user.id;
  const mostrar = async (p: Payload) => void (await i.editReply(edicao(p)));
  const res = RESULTADOS[a.nivel];
  const placar = `${res.emoji} **${res.nome}** (${a.acertos}/3)`;
  if (a.modo === "vestibular") {
    const c = cursoPorId(a.empresa.replace(/^curso:/, ""));
    if (!c) return mostrar(await telaCursos(u, cor));
    const r = resultadoDoVestibular(u, c, a.nivel);
    return mostrar(await telaCurso(u, c, cor, r.passou
      ? { tipo: "sucesso", frase: `${placar} no vestibular: **aprovado(a)**${r.bolsa ? ` com **bolsa de ${Math.round(r.bolsa * 100)}%**` : ""}! Faça a matrícula (a aprovação vale 7 dias).` }
      : { tipo: "aviso", frase: `${placar} no vestibular: não foi dessa vez. Precisa de **Bom** ou mais; tente de novo amanhã.` }));
  }
  const r = resultadoDaProva(u, a.nivel);
  if (!r) return mostrar(await telaDosEstudos(u, cor, { tipo: "info", frase: `${placar}, mas você não está mais matriculado(a).` }));
  if (!r.passou) return mostrar(await telaDosEstudos(u, cor, { tipo: "aviso", frase: `${placar} na prova: não passou. Precisa de **Bom** ou mais; tente de novo amanhã.` }));
  if ("concluiu" in r) {
    await sincronizar(i.guild, u);
    return mostrar(await telaCursos(u, cor, 0, { tipo: "sucesso", frase: `${placar} na prova: 🎓 **diploma de ${r.concluiu.nome}**! Os cargos que pedem este curso já te aceitam.` }));
  }
  return mostrar(await telaDosEstudos(u, cor, { tipo: "sucesso", frase: `${placar} na prova: passou para o **${ordinal(r.proximoPeriodo)} período**! Pague a mensalidade (${ienes(r.valor)}) para começar.` }));
}

/** Aviso curto para o crachá/MiJobs: como estão os estudos hoje (ou null). */
export function linhaDosEstudos(u: string): string | null {
  const m = matriculaAtiva(u);
  return m ? `${cursoDa(m).emoji} ${cursoDa(m).nome} ・ ${hojeNaEscola(u, m)}` : null;
}
