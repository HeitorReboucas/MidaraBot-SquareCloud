// MARCOS (conquistas de momento, pedido do dono 26/11/2026: "tenha um filho", "se case", "se torne CEO"...). A lista e os
// nomes ficam em missoes.ts (CONQUISTAS_LISTA, `marco`); aqui, a regra de cada um, lida do estado de cada sistema. Ligam
// quando a pessoa abre a tela 📅 Hoje (`conferirMarcos`) e ficam para sempre, mesmo que o estado mude depois (divórcio,
// venda da casa). Os de momento que passam (trocar de personagem, quitar o empréstimo) são dados na hora, por quem faz a ação.

import { empresaPorId, indiceDoCeo } from "../data/empresas.ts";
import { itemPorId } from "../data/itens.ts";
import { afinidadeEntre } from "./afinidade.ts";
import { equipados } from "./acessorios-dados.ts";
import { tierDe } from "./celular/dados.ts";
import { investimentoDe, saldoDaConta, saldoDe } from "./economia.ts";
import { empregoDe } from "./empregos.ts";
import { diplomasDe } from "./estudos-dados.ts";
import { VAGAS, filhosDe } from "./familia.ts";
import { CONQUISTAS_LISTA, conquistasDe, ganharConquistas, type Conquista } from "./missoes.ts";
import { amigosQueChegaram } from "./convites.ts";
import { moradiaDe } from "./moradia.ts";
import { MELHORES_AMIGOS, STATUS, TORCIDA, relacoesDe } from "./relacionamentos.ts";
import { veiculosDe } from "./viagem.ts";
import { tecnicasDe } from "./artes-marciais.ts";
import { degrausDe } from "./magia.ts";
import { DEGRAU_MAXIMO } from "../data/magia.ts";

/** A regra de cada marco (os de momento que passam não estão aqui: `m_troca` e `m_quitou`). */
export const REGRAS_DOS_MARCOS: Record<string, (u: string) => boolean> = {
  m_amizade: (u) => relacoesDe(u).length > 0,
  m_melhores: (u) => relacoesDe(u).some(([o]) => afinidadeEntre(u, o) >= MELHORES_AMIGOS),
  m_namoro: (u) => relacoesDe(u).some(([, r]) => STATUS[r.status].ordem >= STATUS.namoro.ordem),
  m_noivado: (u) => relacoesDe(u).some(([, r]) => STATUS[r.status].ordem >= STATUS.noivado.ordem),
  m_casamento: (u) => relacoesDe(u).some(([, r]) => r.status === "casamento"),
  m_coracoes: (u) => relacoesDe(u).some(([o]) => afinidadeEntre(u, o) >= 1_000),
  m_ship: (u) => TORCIDA.todos().some(([id, t]) => id.split(":").includes(u) && t.fas.length >= 5),
  m_filho: (u) => filhosDe(u).length > 0 || VAGAS.todos().some(([, v]) => v.pais.includes(u)),
  m_emprego: (u) => !!empregoDe(u) || !!empregoDe(u, "meio"),
  m_promocao: (u) => (empregoDe(u)?.cargo ?? 0) > 0 || (empregoDe(u, "meio")?.cargo ?? 0) > 0,
  m_ceo: (u) => {
    const e = empregoDe(u);
    const empresa = empresaPorId(e?.empresa);
    return !!e && !!empresa && e.cargo === indiceDoCeo(empresa);
  },
  m_dois: (u) => !!empregoDe(u) && !!empregoDe(u, "meio"),
  m_tecnico: (u) => diplomasDe(u).tecnico > 0,
  m_faculdade: (u) => diplomasDe(u).faculdades.length > 0,
  m_apartamento: (u) => !!moradiaDe(u, "apartamento"),
  m_casa: (u) => !!moradiaDe(u, "casa"),
  m_mansao: (u) => !!moradiaDe(u, "mansao"),
  m_veiculo: (u) => veiculosDe(u).length > 0,
  m_aeronave: (u) => veiculosDe(u).some((m) => m === "helicoptero" || m === "jato"),
  m_milhao: (u) => saldoDe(`carteira:${u}`) + saldoDaConta(u) + investimentoDe(u).saldo >= 1_000_000,
  m_ginga: (u) => tierDe(u) >= 4,
  m_investidor: (u) => investimentoDe(u).saldo > 0,
  m_luxo: (u) => equipados(u).some((id) => itemPorId(id)?.acessorio?.tier === 4),
  m_visual: (u) => equipados(u).length >= 3,
  m_faixa_preta: (u) => tecnicasDe(u).some((t) => t.grau >= 2),
  m_arquimago: (u) => Object.values(degrausDe(u)).some((d) => (d ?? 0) >= DEGRAU_MAXIMO),
  m_convite1: (u) => amigosQueChegaram(u) >= 1,
  m_convite5: (u) => amigosQueChegaram(u) >= 5,
  m_convite10: (u) => amigosQueChegaram(u) >= 10,
};

/**
 * O Começo / Início do fim / O Fim? contam TODAS as conquistas, as de convite e essas três incluídas (pedido do dono,
 * 02/12/2026). Cada uma olha as OUTRAS que a pessoa tem: O Fim? liga quando só falta ela.
 */
const TOTAL = CONQUISTAS_LISTA.length;
const outras = (u: string, id: string) => conquistasDe(u).filter((c) => c.id !== id).length;
const REGRAS_DA_COLECAO: Record<string, (u: string) => boolean> = {
  m_comeco: (u) => outras(u, "m_comeco") >= 1,
  m_metade: (u) => outras(u, "m_metade") >= Math.ceil(TOTAL / 2),
  m_fim: (u) => outras(u, "m_fim") >= TOTAL - 1,
};

/** Liga os marcos que a pessoa já cumpre. Devolve os NOVOS. */
export function conferirMarcos(u: string, agora = Date.now()): Conquista[] {
  const ids = (regras: Record<string, (u: string) => boolean>) => Object.entries(regras).filter(([, regra]) => regra(u)).map(([id]) => id);
  const novos = ganharConquistas(u, ids(REGRAS_DOS_MARCOS), agora);
  // Depois dos outros: o marco que acabou de ligar já conta para os de coleção.
  // Uma por vez, na ordem: a que acabou de ligar conta para a seguinte.
  for (const [id, regra] of Object.entries(REGRAS_DA_COLECAO)) if (regra(u)) novos.push(...ganharConquistas(u, [id], agora));
  return novos;
}
