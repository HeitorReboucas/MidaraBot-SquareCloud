# Midara — Protótipos do combate (ETAPA 3)

> Exemplos de mesa para testar as ideias de `arquitetura.md` com as regras de `regras-de-balanceamento.md`. Os números são os
> PONTOS DE PARTIDA da arquitetura; a etapa 4 (balanceamento) os mede e ajusta. Os status saem da conta que já existe no bot
> (`statusDeCombate`: dois atributos + raça + acessórios − corpo). Nada aqui é código.

Fórmulas usadas (arquitetura §2 e §4):
- **Vida** = 80 + 5 × Corpo + 2 × (nível − 1) + traço da raça (a mesma vida do corpo).
- **Mana** = 10 + 2 × Mental + nível ÷ 5 (por luta).
- **PA** = 3, +1 no nível 20, +1 no nível 40, teto pelo potencial (até 5).
- **Acerto** = d20 + Precisão (arma, técnica) ou + Foco (feitiço) ≥ 10 + Esquiva do alvo (ou Defesa, se ele está em postura de bloqueio).
- **Dano** = base + Ataque ÷ 2 (físico) ou + Foco ÷ 2 (magia) − redução da armadura.

---

## 1. Três personagens de exemplo

| | 🥊 Akemi | ✨ Rin | 😈 Kurou |
|---|---|---|---|
| Raça, nível | Humana, 6 | Anja, 12 | Demônio, 45 |
| Atributos (Corpo/Destreza/Mental/Social) | 4 / 4 / 3 / 3 | 3 / 4 / 6 / 5 | 15 / 12 / 12 / 12 (+3 Corpo e +3 Mental de acessórios de luxo) |
| Caminho | Boxe (estilo principal), sem dom | Faculdade de Magia, 2º período, dom de Luz | Judô (principal) + técnicas de Muay Thai; potencial e raça de roll Premium |
| ⚔️ Ataque | 8 | 5 | 41 |
| 🛡️ Defesa | 8 | 10 | 29 |
| 🎯 Precisão | 8 | 8 | 24 |
| 💨 Esquiva | 7 | 10 | 27 |
| 🔮 Foco | 7 | 14 | 33 |
| ⚡ Iniciativa | 8 | 10 | 25 |
| ❤️ Vida | 105 | 117 | 283 |
| 💧 Mana | 17 | 24 | 49 |
| PA por turno | 3 | 3 | 5 |

Os três mostram a escala que vocês escolheram: **P2W e "progressão é poder"**. Contra o Kurou, a Akemi precisa de d20 + 8 ≥ 37:
**nunca acerta**. O Kurou acerta a Akemi com qualquer dado. A etapa 4 decide se isso fica assim (decisão §C) ou se o d20 ganha um
piso (ex.: 20 natural sempre acerta). ⚠️ **Primeiro ponto para o balanceamento.**

---

## 2. Feitiços de exemplo (construídos FORA da luta)

| Feitiço (de quem) | Peças | PA | Mana | O que faz |
|---|---|---|---|---|
| ✨ **Raio de Aurora** (Rin) | Projétil + Dano + Luz | 1 | 5 | 8 + Foco ÷ 2 de dano de Luz; deixa a marca ✨ |
| ⛓️ **Correntes Sagradas** (Rin) | Projétil + Condição Enraizado + Luz | 2 | 8 | o alvo resiste com Destreza (CD 13); preso 1 turno |
| 🛡️ **Véu da Aurora** (Rin) | Em si + Escudo + Duradouro | 2 | 9 | escudo de 15 por 2 turnos |
| 🌧️ **Garoa** (Rin, 2ª escola: Água) | Área + Marca Molhado + Água | 2 | 7 | quem está no círculo de 1 casa fica 💧 Molhado (prepara o Eletrocarregado e o Congelar do aliado) |
| 🔥 **Punho em Brasa** (mago de Fogo para a Akemi) | Na arma + Marca Fogo + Duradouro | 2 | 8 | por 3 turnos, os socos dela deixam a marca 🔥 (a magia na arma é só por feitiço) |

A Rin está no 2º período: **cabe até 3 peças** por feitiço (Aprendiz 2 → Mestre 5). O Véu da Aurora já está no limite dela.

## 3. Técnicas de exemplo

| Técnica (estilo) | PA | Efeito |
|---|---|---|
| 👊 **Jab** (Boxe) | 1 | 4 + Ataque ÷ 2. No Boxe principal, o 2º jab do turno custa 0 PA (o combo) |
| 🥊 **Gancho** (Boxe) | 2 | 9 + Ataque ÷ 2, golpe **pesado** (quebra o Congelado: 💎 Estilhaçar) |
| 🤼 **Agarrar** (Judô) | 1 | o alvo resiste com Corpo (CD 10 + domínio); se falha, 🤼 Agarrado |
| 🔻 **Osoto-gari** (Judô) | 2 | só em Agarrado: projeção, 🔻 Derrubado + 6 de dano; no Judô principal, sem teste |
| 🦵 **Joelhada no clinche** (Muay Thai) | 2 | em quem está Agarrado: 10 + Ataque ÷ 2 |
| 💪 **Chave de braço** (Jiu-jitsu) | 2 | em Derrubado: 🗡️ Desarmado (Corpo, CD 14) |

Técnica de outro estilo vale **sem o bônus**: o Kurou dá a Joelhada (Muay Thai) normal; o Osoto-gari (Judô, principal) sai sem teste.

## 4. Equipamento de exemplo

| Item (tier) | Espaço | O que muda |
|---|---|---|
| 🥊 Luvas de boxe (☆) | arma | +1 no Jab e no Gancho; não pode agarrar |
| 🏏 Bastão de beisebol (☆) | arma | 7 + Ataque ÷ 2, 2 PA, golpe pesado; durabilidade 40 |
| 🔪 Faca tática (✦) | arma | 5 + Ataque ÷ 2, 1 PA, 30% de 🩸 Sangrando |
| 🔫 Pistola (✦, licença) | arma | alcance 8 casas, 2 PA, 12 de dano fixo + munição; com licença da Delegacia de Namba |
| 🧥 Jaqueta reforçada (☆) | armadura | −2 de dano recebido |
| 🛡️ Escudo de choque (❀) | secundária | postura de bloqueio usa Defesa + 3 |

"Equipamento pesa pouco" (19A): nenhum item passa de +3 nem muda a conta do dano mais que a técnica. A pistola é forte de longe,
mas custa licença, munição e perde para quem chega perto (o agarrão).

---

## 5. Uma luta inteira: 🥊 Akemi × ✨ Rin, no 🌸 Parque das Cerejeiras (Tokyo)

O mapa já existe (20 × 12). O que importa nele: o **lago** (A3-E7, com a **ponte** na linha 5), os **arbustos** (I3, B8), o **banco**
(F4), a **mesa de piquenique** (I10) e a **máquina de bebidas** (E11, cobertura total).

**Desafio.** A Rin usa `/combate usuario:@Akemi` no canal do parque. O parque não é zona segura; a Akemi aceita. Ao vivo, 90 s por turno.

**Posições.** Akemi em **H10** (do lado da mesa); Rin em **G5** (na saída da ponte).
**Iniciativa.** Akemi d20 = 9 + 8 = **17**. Rin d20 = 12 + 10 = **22**. A Rin começa.

**Rodada 1**
- **Rin (3 PA):** 🌧️ Garoa centrada em H10 (2 PA, 7 mana). A Akemi fica 💧 Molhado. ✨ Raio de Aurora (1 PA, 5 mana): d20 = 11 + 14 =
  **25** ≥ 10 + 7 = 17, acerta. Dano 8 + 7 = **15** de Luz. Molhado + Luz não reage (não está na tabela). Akemi 105 → **90**.
  Postura de reação: **esquivar**. Mana 24 → 12.
- **Akemi (3 PA):** anda 3 casas até H7? Não chega (a Rin está a 5 casas). Anda H10 → H9 → H8 → H7 (3 PA). Postura: **bloquear**.
  *Primeira observação:* o mago começou na frente e a lutadora gastou o turno para chegar perto. **O mapa decide** (o lago protege a Rin).

**Rodada 2**
- **Rin:** ⛓️ Correntes Sagradas na Akemi (2 PA, 8 mana): d20 = 6 + 14 = 20 ≥ 17, acerta. A Akemi resiste com Destreza: d20 = 14 + 4 = 18
  ≥ CD 13: **resistiu**, não fica presa. A Rin recua para F5, na ponte (1 PA). Mana 12 → 4. Postura: esquivar.
- **Akemi:** anda H7 → G6 (1 PA, a lanterna F6 e o poste G6 bloqueiam: ela contorna por G6? não, G6 é poste) → anda H6 → G5 (2 PA,
  na diagonal). Fica ao lado da Rin. 👊 Jab? Sem PA. *Segunda observação:* 3 PA somem rápido com o terreno. Postura: bloquear.

**Rodada 3**
- **Rin (4 mana: só mais um Raio de Aurora):** Raio de Aurora: d20 = 3 + 14 = 17 ≥ 17, acerta por pouco. 15 de dano. Akemi 90 → **75**.
  Mana 4 → 0. Com 2 PA sobrando, recua para E5 (na ponte, 1 PA) e fica em postura de esquiva (1 PA de Defender: +2 Esquiva).
- **Akemi:** anda F5 (1 PA), 👊 Jab (1 PA) + 2º Jab grátis (combo do Boxe): d20 = 15 + 8 = 23 ≥ 10 + 10 + 2 = 22, acerta: 4 + 4 = **8**.
  2º jab: d20 = 7 + 8 = 15, erra. Rin 117 → **109**. 1 PA sobrando: postura bloquear.

**Rodada 4 em diante.** Sem mana, a Rin só tem o golpe desarmado (Ataque 5) e a Akemi tem 75 de vida contra 109. A partir daqui a
Akemi ganha uns 8 a 12 de dano por turno e a Rin uns 3: **a Akemi vence em ~9 rodadas**, uns 13 minutos ao vivo.

**O que o protótipo mostra**
1. ✅ Mago e lutadora parecidos em força: a magia bate forte cedo e acaba; o físico é constante. (§B4)
2. ⚠️ **A luta passou de 10 minutos** (decisão: 5 a 10). A mana acabou e sobrou uma troca lenta de soquinhos. Ajustes possíveis para a
   etapa 4: mais dano base no físico, menos vida no começo, ou **regenerar 2 de mana por turno**.
3. ✅ O mapa importou: a ponte segurou a lutadora, e o lago quase virou arma (ver a luta 2).
4. ⚠️ O 1º turno da lutadora foi só andar. Talvez **"Avançar" (andar 2 casas por 1 PA, uma vez por turno)** para o corpo a corpo.

**Depois da luta.** Ninguém chegou a 0: a Rin se rende no turno 9 (rendição = derrota sem nocaute). A Akemi gastou 3 PA × 9 turnos
= 27 de esforço → fome −2,7, sede −3,8, energia −3,2. As luvas perdem durabilidade. O Jab ganha prática (oponente diferente, dentro do
teto do dia). Lutaram em lados opostos: **sem afinidade** (só conta lutar do mesmo lado).

---

## 6. Luta 2: 2 × 2 com reação, no mesmo parque

Akemi (🔥 com Punho em Brasa de um amigo) + **Haru** (Elfo, mago de Água e Raio) contra dois NPCs de um evento.

- **Haru** lança uma Garoa no par de NPCs ao lado do lago: os dois ficam 💧 Molhados, e um deles está **em pé na água** (D6).
- **Haru** lança um Raio de Raio no outro: Molhado + Raio = ⚡ **Eletrocarregado**. A corrente passa para o NPC encostado **e pela água
  do lago** (casas `~` ligadas): os dois tomam dano por turno.
- **Akemi** com 🔥 no punho acerta um NPC Molhado: Fogo + Água = ♨️ **Vaporizar**, dano ×1,5, e apaga as marcas.
- **Akemi e Haru** lutaram do MESMO lado: **sobe a afinidade** dos dois (a fonte de "lutar junto", com teto do dia).

**O que mostra:** as reações têm o mapa no meio (a água conduz) e o físico participa (Punho em Brasa, Estilhaçar, Supercondutor).
⚠️ Para a etapa 4: o Eletrocarregado pelo lago pode pegar MUITA gente num evento grande. Proposta: no máximo 3 alvos por pulso.

## 7. Luta 3: o P2W na prática (Kurou × Akemi)

O Kurou desafia a Akemi; ela pode **recusar** (10C) e recusa. Se aceitar:
- Kurou: Iniciativa 25 contra 8: ele começa quase sempre.
- Agarrar (1 PA, CD 10 + domínio 4 = 14; a Akemi resiste com Corpo: d20 + 4 ≥ 14 → 50%) → Osoto-gari (2 PA, Judô principal, sem teste) →
  Joelhada (2 PA): 10 + 20 = 30 + 6 = **36 de dano num turno**. A Akemi cai em ~3 turnos e não acerta nenhum.

**Leitura:** é o que §C decidiu (P2W + progressão é poder + PvP livre). A recusa e as zonas seguras são o que protege o novato.
⚠️ **Para a etapa 4:** se "ganhar fácil" der prêmio (prática, conquista, ranking), o Kurou farma novatos. Proposta: **prática, prêmio e
ranking só valem contra quem está a até 15 níveis de diferença** (sem mexer na força: só no que se ganha).

## 8. Um evento assíncrono: 🏯 "Noite em Kyoto" (PvE, 4 × chefe, 12 h por turno)

- A equipe abre o evento no canal do templo; 4 jogadores se inscrevem. Turno de 12 h: cada um age quando puder dentro do prazo, e o
  bot resolve a rodada quando os 4 agirem (ou o prazo acabar: quem não agiu fica em Defender).
- O chefe (🦊 Kitsune de nove caudas) tem 900 de vida, imune a 😨 Amedrontado, e a cada 3 rodadas lança 🌀 Dispersar com Fogo: espalha
  🔥 Queimando em todo mundo que está encostado.
- **Morte**: o evento é marcado como "sem morte" (35C: o evento decide). Quem chega a 0 fica Inconsciente.
- Prêmio da reserva (Mi-Yens), conquista e notícia no MiNews.
**O que mostra:** o assíncrono funciona para grupo (ninguém precisa estar online junto), mas a luta dura dias (6 a 10 rodadas × 12 h).
⚠️ Para a etapa 4: talvez o turno do evento feche **assim que todos agirem**, sem esperar as 12 h.

---

## 9. O que vai para a etapa 4 (balanceamento)

1. Escala P2W × d20: o d20 decide entre parecidos; o novato nunca acerta o topo. Piso para o 20 natural?
2. Duração da luta 1 × 1 (passou de 10 min): dano do físico, mana regenerando por turno, vida no começo.
3. Movimento do corpo a corpo ("Avançar" 2 casas por 1 PA).
4. Eletrocarregado pelo mapa: teto de alvos por pulso.
5. Farm de novato: prática, prêmio e ranking só com diferença de até 15 níveis.
6. Evento assíncrono: a rodada fecha quando todos agem.
7. Os números da tabela de PA extra pelo potencial (arquitetura §2).
