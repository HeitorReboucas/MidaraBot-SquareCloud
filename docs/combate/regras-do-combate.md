# Midara — Regras do combate (ETAPA 5: a documentação para o código)

> O documento que a etapa 6 implementa. Junta a arquitetura (`arquitetura.md`, o ONDE e o COMO) com os números aprovados na etapa 4
> (`balanceamento.md`) e completa o que faltava: catálogo de peças, técnicas, equipamento, condições, reações, progressão,
> preços e as constantes do código. Regras de `regras-de-balanceamento.md` mandam sobre este arquivo; o que estiver marcado
> **(proposta)** ainda não foi aprovado pelo dono e entra só depois do ok. Todo número aqui vira **constante** no código
> (`src/data/combate.ts`), e guias e telas leem de lá (§A: nada digitado à mão).

---

## 1. Os números do personagem

| Na luta | Fórmula | Constante |
|---|---|---|
| ❤️ Vida | a vida do corpo (`vidaDe`/`vidaMaximaDe`); o dano fica depois da luta | — |
| Status | `statusDeCombate(u)`: Ataque, Defesa, Precisão, Esquiva, Foco, Iniciativa | — |
| 💧 Mana | `20 + 2 × Mental + ⌊nível ÷ 5⌋`, cheia no começo da luta | `MANA_BASE = 20` |
| Mana por turno | +2 no começo de cada turno seu, até o máximo | `MANA_POR_TURNO = 2` |
| PA | 3; 4 a partir do nível 20 se Destreza + Mental de **potencial** ≥ 12; 5 a partir do 40 se ≥ 18 | `PA_POR_NIVEL` |
| Gasto do corpo | esforço = 5 por PA gasto (`gastarAgora`); uma luta de ~8 rodadas ≈ um turno de trabalho | `ESFORCO_POR_PA = 5` |

Mental e Destreza são os que VALEM (`atributoDe`: ficha + acessórios); o PA lê o **potencial** da ficha (o Premium que sobe o
potencial sobe o teto, P2W de propósito).

## 2. O turno

**Ordem**: d20 + Iniciativa (empate: maior Iniciativa, depois sorteio). **Ao vivo 90 s**, **assíncrono 12 h** (`PRAZO_AO_VIVO_MS`,
`PRAZO_ASSINCRONO_MS`). Quem perde o prazo fica em 🛡️ Defender com o PA perdido; 2 turnos perdidos seguidos = **rendição**.
No assíncrono a rodada fecha assim que todos agiram.

| Ação | PA | Detalhe |
|---|---|---|
| Andar 1 casa | 1 (difícil/água 2) | 8 direções; na diagonal não passa espremido entre duas paredes (a regra do `/mapa`) |
| 🏃 Avançar | 1 | 2 casas em linha, 1× por turno; terreno difícil/água no caminho = só 1 casa |
| Ataque básico | 2 | desarmado ou com a arma (o dano da arma) |
| Técnica | 1-3 | a da carta (§5) |
| Feitiço salvo | 1-3 | pelas peças (§4) + mana |
| Item | 1 | consumível da mochila (curativo, poção, granada...) |
| 🛡️ Defender | 1 | +2 Defesa e +2 Esquiva até a sua próxima vez |
| Levantar / Soltar-se | 1 / teste | Derrubado / Agarrado |
| Trocar de arma | 1 | |
| Render-se | 0 | derrota sem nocaute (a vida fica onde está) |

**Postura de reação** (escolhida no fim do turno, aplicada sozinha): **esquivar** (usa Esquiva), **bloquear** (usa Defesa, −2 do dano
de quem acerta), **contra-atacar** (se o ataque corpo a corpo errar, um ataque básico de graça com −2 no acerto; 1× por rodada).

**Fim**: vida 0 = nocaute = **Inconsciente** (o estado que já existe). Morte só em PvP "até a morte" aceito pelos dois **na tela do
desafio** ou em evento que diga. **Teto de 20 rodadas** (`RODADAS_MAXIMAS`): vence a maior % de vida; diferença < 5% = empate.

## 3. Acerto, dano e resistência

- **Acerto**: `d20 + Precisão` (arma/técnica) ou `d20 + Foco` (feitiço) ≥ `10 + Esquiva` do alvo (ou `10 + Defesa` se está em
  bloqueio). Cobertura meia −2; total = sem linha de visão. **20 natural** = crítico (dano × 1,5) se acertar; **1 natural** erra.
- **Dano físico**: `base + 3 + ⌊nível ÷ 4⌋ + Ataque ÷ 2 − redução da armadura` (mínimo 1). `BONUS_FISICO = 3`, `NIVEIS_POR_DANO = 4`.
- **Dano de magia**: `base do feitiço + Foco ÷ 3 − redução contra magia` (mínimo 1). `DIVISOR_DO_FOCO = 3`.
- Arredondamento: sempre para baixo, no fim da conta.
- **Resistir a condição**: `d20 + atributo` ≥ `CD`; CD de feitiço = 10 + nº de peças de efeito + ⌊Foco ÷ 5⌋; CD de técnica = 10 +
  domínio da técnica (0-2) + ⌊Ataque ÷ 5⌋. Corpo: veneno, sangramento, agarrão, enraizado. Destreza: derrubar, lento, congelar.
  Mental: medo, confusão, silêncio, cego (de magia). Social: encanto.

**Regra que todo número novo segue** (aprovada): a magia escala com **Foco ÷ 3** e o físico com **Ataque ÷ 2 + nível ÷ 4**. Coisa
maior multiplica a BASE, nunca mexe no divisor.

## 4. Magia

### 4.1 Peças

Feitiço = **1 forma + 1 a 3 efeitos + 0 ou mais modificadores + 1 elemento**, construído só FORA da luta (no ⚔️ Combate do
`/perfil` ou no `/combate`). Peças contam no limite do domínio (§4.3); o elemento não conta.

| Forma | Mana | Alcance | Multiplica a base |
|---|---|---|---|
| 👆 Toque | 1 | vizinho | × 1,2 |
| 🔮 Projétil | 2 | 6 casas, 1 alvo | × 1 |
| ⚡ Raio | 3 | linha de 5 casas, todos na linha | × 0,8 |
| 🌀 Área | 4 | círculo de raio 1 a até 5 casas | × 0,6 |
| 🧍 Em si | 1 | você | × 1 |
| 🗡️ Na arma | 2 | a sua arma, 2 turnos: os golpes levam o elemento e + metade do efeito | × 0,5 |

| Efeito | Mana | Base | Escola |
|---|---|---|---|
| Dano | 3 | 13 | Ataque |
| Curar | 4 | 10 (cura, não passa do máximo) | Cura |
| Escudo | 3 | absorve 10 por 2 turnos | Proteção |
| Empurrar / Puxar | 2 | 2 casas (bater em parede/objeto: +4 de dano) | Controle |
| Condição | 3 | aplica 1 condição da lista da escola, com teste | Controle / Ilusão |
| Marca elemental | 1 | só a marca (prepara a reação) | qualquer |

| Modificador | Mana | O que faz |
|---|---|---|
| 💪 Mais forte | 3 | base × 1,4 |
| 🎯 Mais longe | 1 | +3 casas |
| ⭕ Área maior | 3 | raio +1 (só Área) |
| ⏩ Mais rápido | 3 | −1 PA (mínimo 1) |
| ⏳ Duradouro | 2 | +1 turno na condição/escudo/arma |

- **PA do feitiço**: 1-2 peças = 1 PA; 3-4 = 2 PA; 5 = 3 PA.
- **Condições por escola**: Controle = Lento, Enraizado, Derrubado, Silenciado; Ilusão = Cego, Confuso, Amedrontado, Encantado, Oculto
  (em si); Proteção = Protegido, Focado; Cura = Regenerando, tirar 1 condição; Ataque = a do elemento (Queimando, Molhado...).
- Exemplo (o da simulação): ✨ Raio de Aurora = Projétil + Dano, Luz, 1 PA, 5 mana, 13 + Foco ÷ 3.

### 4.2 Elementos e reações (aprovados em §E; os números)

A marca dura 2 turnos do alvo. Elemento diferente sobre a marca reage e gasta a marca.

| Reação | Números |
|---|---|
| ♨️ Vaporizar (Fogo + Água) | dano do golpe × 1,5 |
| 🫠 Derreter (Fogo sobre Gelo ×2; Gelo sobre Fogo ×1,5) | multiplica o dano do golpe |
| 💥 Sobrecarga (Fogo + Raio) | 6 + Foco ÷ 3 em raio 1, empurra 1 casa |
| ⚡ Eletrocarregado (Água + Raio) | 4 por turno por 2 turnos; passa a molhados encostados e pela água do mapa: **até 3 alvos**, os mais perto |
| 🧊 Congelar (Água + Gelo) | Congelado 1 turno (perde o PA) |
| 💎 Estilhaçar (Congelado + golpe físico de 2+ PA) | +8 de dano e tira o Congelado |
| 🥶 Supercondutor (Raio + Gelo) | −3 de Defesa por 2 turnos |
| 🌀 Dispersar (Vento + marca) | a marca passa para até 3 vizinhos |
| 🛡️ Cristalizar (Terra + marca) | escudo de 6 + Foco ÷ 3 para quem fez, 2 turnos |
| 🔥 Incendiar (Fogo + Natureza) | Queimando; objetos que queimam no mapa pegam fogo (3 por turno a quem pisa/encosta, 3 turnos) |
| 🌸 Florescer (Água + Natureza) | semente: o próximo golpe nele explode +6 + Foco ÷ 3 |
| 🌗 Eclipse (Luz + Sombra) | Cego e Silenciado 1 turno |

Reação em cadeia: **no máximo 3 alvos** por reação (`ALVOS_DA_REACAO = 3`).

### 4.3 Domínio, grimório e marcos

| Degrau (por escola) | Peças por feitiço | Prática para completar |
|---|---|---|
| 0 — sem a escola | — | — |
| 1 — Aprendiz | 2 | 20 |
| 2 — Iniciado | 3 | 40 |
| 3 — Adepto | 4 | 70 |
| 4 — Mestre | 5 | — |

- **O estudo libera o degrau, a prática completa** (30C): o degrau seguinte só abre com o estudo **e** a prática do atual cheia.
- **Prática**: +1 por feitiço daquela escola que acertou (ou curou/protegeu) numa luta válida; teto de **10 por dia** (`PRATICA_POR_DIA`).
- **Grimório**: `3 + ⌊nível ÷ 10⌋` feitiços salvos (máximo 8). Trocar um feitiço salvo: grátis, fora da luta.
- **Marcos de nível** (29C, proposta dos números): nv 10 = 2ª escola; nv 20 = 3ª escola; nv 30 = feitiço próprio com nome e
  descrição (as mesmas peças, só o nome é dele); nv 40 = 4ª escola.

### 4.4 Como se aprende

| Caminho | Quem | Como | Números (proposta) |
|---|---|---|---|
| 🎓 **Faculdade de Magia** (Universidade Seiran) | todos (Humano sem dom: SÓ ela) | como as faculdades de hoje: vestibular, 4 períodos × 8 aulas, prova, diploma | M¥ 5.000 por período (o das faculdades), nível 10; cada período aprovado = 1 degrau numa escola à escolha; diploma = "Graduado(a) em Magia" (`@f` da área nova `magia`) |
| 🧙 Mestre particular (NPC) | com dom; ou sem dom e não Humano | NPC no Templo e em bairros de várias cidades: paga uma tentativa, espera 3 dias reais | **preço varia** (§4.5); **sem dom falha 40%** (perde o dinheiro e os dias); com dom não falha |
| 🧑‍🏫 **Outro jogador** | com dom; ou sem dom e não Humano | aula por RP com quem já tem o degrau (§4.5) | preço que o professor escolhe; sem dom falha **menos** quanto mais alto o professor |
| 📚 Autodidata | com dom; ou sem dom e não Humano | livros da Livraria (item com mecânica: "Grimório de estudo") e 7 dias reais | M¥ 1.500 o livro; sem dom falha 50% |

O **dom** (raça, Dote, Destino, §E) também dá afinidade em 1 elemento: os feitiços dele custam −1 de mana (mínimo 1).

### 4.5 Ensinar: mestres NPC e jogadores (pedido do dono, 01/12/2026)

**O preço do mestre NPC varia** por dois motivos:
- **o degrau ensinado**: Aprendiz M¥ 1.500, Iniciado 3.000, Adepto 6.000, Mestre 12.000 (`PRECO_DO_DEGRAU`);
- **o mestre**: cada mestre (um por cidade, com nome e escola) cobra de 85% a 130% da tabela, sorteado pela semente do id, como o
  preço das lojas. Quem procura acha mais barato, quem tem pressa paga mais. O MiMap e o guia mostram o preço de cada um.

**Jogador ensina jogador** (magia e artes marciais, a mesma regra):
- **Quem ensina**: quem tem o degrau da escola **completo** (prática cheia) ensina até esse degrau; a técnica, quem a tem
  **Dominada**. O degrau Mestre só é ensinado por quem é Mestre há 30 dias.
- **Preço**: o professor escolhe, entre **50% e 200%** do preço do NPC (`FAIXA_DO_PROFESSOR`). O aluno paga pela conta; **90% vai para o
  professor e 10% para a reserva** (taxa, sumidouro; o dinheiro só muda de mão pelo `mover`, economia fechada).
- **A aula é RP**: no `/combate` (ou no `/perfil` do aluno) → 🧑‍🏫 Ensinar; o aluno aceita (e paga ao aceitar); os dois no mesmo
  lugar, **3 trocas de RP em até 10 min cada** (A, B, A, B, como o encontro: `TROCAS_DO_ENCONTRO`). Completou: o aluno aprende; largou
  no meio (2 h sem fechar): o dinheiro volta ao aluno.
- **Falha sem dom** (magia; não Humano): 40% com NPC; com jogador **35% se o professor é Iniciado, 25% Adepto, 15% Mestre**. Falhou:
  o professor fica com o pagamento (deu a aula), o aluno pode tentar de novo em 3 dias. Humano sem dom continua **só na faculdade**
  (regra aprovada): nem NPC nem jogador ensinam magia a ele.
- **Limites**: o professor dá até 3 aulas por dia; o aluno recebe 1 aula de magia e 2 de técnica por dia. Ensinar não dá domínio ao
  professor (sem farm de prática). Conta de admin não ensina nem aprende por aula paga.
- **Ganhos do professor**: o dinheiro, a missão `ensinar` e conquistas (Onyra pela tabela). **Aula entre dois jogadores conta como
  interação** (afinidade +10, fonte `aula`, teto do dia).
- **Instrutor(a) de dojô** (emprego) é outra coisa: dá aula pelo dojô, com o preço da academia, e ganha o salário (§5.3).

## 5. Físico

### 5.1 Estilos (1 principal com o bônus; técnicas de outros sem o bônus)

| Estilo | Bônus do principal |
|---|---|
| 🥊 Boxe | o 2º soco do turno custa 0 PA (combo) |
| 🦵 Muay Thai | joelhada e cotovelada +2 de dano |
| 🥋 Kickboxing | chutes têm alcance 2 |
| 🥋 Karatê | +1 no acerto de técnicas de 1 PA |
| 🦶 Taekwondo | 1× por turno, chute depois de Andar/Avançar sem custo extra de PA (−1 PA, mínimo 1) |
| 🥋 Judô | projeções: CD +2 para o Derrubado |
| 🤼 Jiu-jitsu | agarrão: CD +2; no chão (os dois Derrubados) +2 de dano |
| 🤼 Wrestling | Agarrar custa 0 PA 1× por turno |
| 🤼 Sambo | ao Derrubar, o alvo também fica Desarmado se falhar por 5+ |
| 🥋 MMA | sem bônus próprio; técnicas de qualquer estilo valem como do estilo (metade do bônus delas) |

### 5.2 Técnicas (cartas)

Base de dano = a coluna "Base" (entra na fórmula do §3). Domínio da técnica: **Aprendida → Treinada (20 usos, +1 acerto) →
Dominada (50 usos, +1 acerto e CD +1)**; usos contam em lutas válidas, teto de 10 por dia.

| Técnica | Estilo | PA | Base | Efeito |
|---|---|---|---|---|
| Jab | Boxe | 1 | 4 | — |
| Direto | Boxe | 2 | 9 | — |
| Gancho | Boxe | 2 | 10 | crítico com 19-20 |
| Joelhada | Muay Thai | 2 | 10 | só em Agarrado/agarrando |
| Cotovelada | Muay Thai | 1 | 6 | Sangrando (CD) |
| Chute baixo | Kickboxing | 1 | 5 | Lento 1 turno (CD) |
| Chute alto | Kickboxing | 2 | 11 | — |
| Soco reto (Seiken) | Karatê | 1 | 5 | — |
| Kiai | Karatê | 1 | — | Focado em si 1 turno |
| Chute giratório | Taekwondo | 3 | 14 | — |
| Osoto-gari (projeção) | Judô | 2 | 6 | Derrubado (CD) |
| Agarrar | todos | 1 | — | Agarrado (CD Corpo) |
| Chave de braço | Jiu-jitsu | 2 | 7 | no agarrado; Desarmado (CD) |
| Estrangulamento | Jiu-jitsu | 3 | 12 | no agarrado, Derrubado; Fraco 2 turnos (CD) |
| Suplex | Wrestling | 3 | 12 | solta o agarrão e Derruba (sem teste) |
| Leg lock | Sambo | 2 | 8 | Lento 2 turnos (CD) |
| Ground and pound | MMA | 2 | 9 | só no Derrubado |

Ataque básico desarmado: base 3. Técnica própria (nível 30): nome e descrição dele com o molde de uma técnica que já tem.

### 5.3 Dojô

- A **🏋️ Academia Polaris** (Sapporo) é o 1º dojô; academias novas entram com a mesma regra. **Mestre NPC** sempre: aula de técnica
  com **preço que varia** pela técnica (1 PA M¥ 300, 2 PA 500, 3 PA 800) e pelo dojô (85% a 130%, semente do id), para o caixa da
  academia, 1 aula = aprende 1 técnica, até 2 aulas por dia. Treino (minigame da academia, Corpo): +3
  usos na técnica treinada, 1× por dia.
- **Instrutor(a)** (cargo que já existe na academia, emprego): aula com ele custa 25% menos e ensina 2 técnicas.
- **Jogador ensina técnica** fora do dojô pela regra de §4.5 (quem tem a técnica Dominada; preço 50-200% do dojô; aula por RP;
  90% para ele, 10% à reserva). Técnica não falha: aprendeu, tem. O treino por minigame continua só no dojô.
- Estilo principal: escolhe na 1ª aula (de dojô ou de jogador); trocar custa M¥ 2.000 e zera o domínio das técnicas do estilo antigo para "Aprendida".

## 6. Equipamento

Espaços: **arma principal, secundária ou escudo, armadura** + os 3 acessórios. Tier (☆ Comum, ✦ De marca, ❀ Grife, ♛ Luxo
estoque 1): **durabilidade 30 / 45 / 60 / 80** e **+0 / +0 / +1 / +2** na base. Cada luta gasta 1 de durabilidade por golpe dado
(arma) ou recebido (armadura); 0 = quebrada (não vale até consertar). **Conserto** M¥ = 1% do preço por ponto (para o caixa da loja,
o resto à reserva como a venda). Sem arma mágica à venda (a magia na arma é a forma 🗡️ Na arma).

| Arma | PA | Base | Alcance | Detalhe | Onde |
|---|---|---|---|---|---|
| 🔪 Faca tática | 1 | 5 | vizinho | Sangrando 30% (CD) | Shopping |
| 🏏 Bastão de beisebol | 2 | 9 | vizinho | +2 contra objetos | Shopping |
| 🥢 Bō (bastão longo) | 2 | 8 | 2 | — | Academia |
| 🗡️ Bokken | 2 | 9 | vizinho | +1 acerto no Karatê/Kendō futuro | Academia |
| ⚔️ Katana | 2 | 12 | vizinho | só ❀/♛ (Galeria Midōsuji) | Galeria |
| 🥊 Soco inglês | 1 | +2 nos socos | — | soma à técnica, não substitui | mercado ilegal |
| 🔫 Pistola | 2 | 12 (fixo, sem Ataque) | 8 | licença; 1 munição por tiro | Delegacia/ilegal |
| 🔫 Espingarda | 2 | 18 (fixo) | 3 | licença; −1 de base por casa além de 1 | ilegal |

| Secundária / armadura | Efeito | Penalidade |
|---|---|---|
| 🛡️ Escudo de choque | bloquear dá +2 Defesa a mais | ataque com a arma principal custa +1 PA |
| 🧥 Jaqueta reforçada (leve) | redução 1 (físico) | — |
| 🦺 Colete balístico (médio) | redução 2 (físico), 4 contra tiro | −1 Esquiva |
| 🥋 Proteção de luta (médio) | redução 2 (físico) | −1 Esquiva |
| 🧿 Amuleto do templo (secundária) | redução 2 contra magia | — |

**Munição**: caixa de 10 (consumível, sumidouro). **🪪 Licença de arma** (🚓 Delegacia de Namba): prova (minigame da delegacia) +
M¥ 3.000, vale 30 dias, ficha limpa (sem apreensão nos últimos 30 dias). **Mercado ilegal**: loja escondida num bairro (sem cartão
fixado público; aparece no MiMap só para quem a achou pelo RP), preço × 1,8, estoque 1-2; arma de fogo sem licença usada numa luta
fora de evento: 30% de **apreensão** (a arma vai para a reserva, a pessoa fica sem licença por 30 dias). (Proposta.)

## 7. Condições

Acúmulo: **R** = renova a duração, **S** = soma (até o teto), **—** = não acumula. Remoção: ação, item ou feitiço de Cura (tirar 1).

| Condição | Efeito | Duração | Acúmulo | Resiste |
|---|---|---|---|---|
| 💧 Molhado | marca de Água; Eletrocarregado pega | 2 | R | — |
| 🔥 Queimando | 3 por turno | 2 | S até 3 (9/turno) | Corpo; Molhado apaga |
| 🧊 Congelado | perde o PA do turno | 1 | — | Destreza (do Congelar) |
| ⚡ Eletrizado | −1 PA | 1 | — | Corpo |
| 🌿 Enraizado | não anda | 2 | R | Corpo |
| 🤼 Agarrado | não anda; −2 acerto contra quem agarra | até soltar | — | Corpo (Soltar-se) |
| ⬇️ Derrubado | −2 Esquiva; corpo a corpo contra ele +2 | até levantar | — | Destreza |
| ✋ Desarmado | arma cai na casa (1 PA pegar) | até pegar | — | Destreza |
| 🩸 Sangrando | 2 por turno | 3 | S até 3 | Corpo; Curativo para |
| 🤢 Envenenado | 3 por turno e cura pela metade | 3 | S até 2 | Corpo; Remédio para |
| 💫 Atordoado | −2 PA | 1 | — | Corpo |
| 🐢 Lento | andar custa +1 PA | 2 | R | Destreza |
| 🙈 Cego | −5 acerto; feitiço só em si | 1 | R | Mental |
| 🤐 Silenciado | sem feitiço | 1 | R | Mental |
| 😩 Fraco | dano −3 | 2 | R | Corpo |
| 😨 Amedrontado | não chega perto de quem assustou; −2 acerto nele | 2 | R | Mental |
| 😵 Confuso | 30% da ação ir num alvo ao acaso | 1 | R | Mental |
| 💘 Encantado | não ataca quem encantou | 1 | — (1 vez por luta por alvo) | Social |
| 🎯 Marcado | +2 acerto de todos contra ele | 2 | R | — |
| 😮‍💨 Exausto | −1 PA; vem do corpo (energia 0 ou Exaustão) | a luta | — | — |
| 💪 Fortalecido | dano +3 | 2 | R | — |
| ⏩ Acelerado | +1 PA | 1 | — | — |
| 🛡️ Protegido | +2 Defesa e +2 Esquiva | 2 | R | — |
| 💚 Regenerando | cura 4 por turno | 3 | R | — |
| 🧘 Focado | +2 acerto | 1 | R | — |
| 🫥 Oculto | não pode ser alvo de longe até agir | até agir | — | — |
| ✨ Inspirado | +1 nas resistências; aliados vizinhos +1 acerto | 2 | R | — |

Os debuffs do corpo (Fome, Cansaço, Ferido...) já entram pelo `statusDeCombate` (`penalidade`); o combate não repete.

## 8. Antes, durante e depois

- **Desafio**: `/combate usuario` ou ⚔️ Desafiar no `/perfil`; o desafio escolhe **ao vivo/assíncrono** e **"até a morte"** (só PvP,
  os dois marcam). Zona segura (escolas, hospital, moradias, hotel, canais marcados `seguro` em `mapas.ts`) recusa sozinha. Desafiado
  tem 10 min para aceitar. Entre o mesmo par: 1 desafio pendente por vez. Ninguém luta inconsciente, em viagem, em turno/aula/minigame
  ou já em outra luta. **Conta de admin não luta PvP** (só a luta de teste, `/admin-mundo combate testar`, sem nada valer).
- **Prêmio de uma luta válida** (vencedor e perdedor praticam; só vale com **até 15 níveis de diferença** e **até 3 lutas por dia contra
  a mesma pessoa**): prática de domínio (§4.3, §5.2), missão `luta` e conquistas. **Luta não dá XP** (só o RP dá XP: regra do
  progresso). Torneio (evento): prêmio da reserva, com motivo e 📋 logs.
- **Lutar do mesmo lado**: afinidade pela fonte nova `luta` (+15 por luta, teto do dia 30) para cada par do mesmo lado.
- **Ranking de lutas** (proposta): vitórias válidas do mês, fora contas de admin.

## 9. Telas

- **Arena** (mensagem pública no canal): mapa (`desenharMapa`) com tokens, barras de vida/mana, ícones das condições e marcas, de
  quem é a vez e o prazo `<t:R>`; uma linha do que aconteceu ("Rin lançou ✨ Raio de Aurora: 11 + 14 = 25, acertou, 17 de dano").
  Redesenha depois de responder o clique.
- **Painel de quem joga** (efêmero, troca no lugar): botões Andar/Avançar (as 8 setas como no `/mapa`), Atacar, Técnica (menu),
  Feitiço (menu do grimório com PA e mana), Item (menu), Defender, Fim do turno (com a postura). No máximo 3 cliques por ação.
- **⚔️ Combate** do `/perfil` (a tela que já existe) e o `/combate` sem opção abrem a **ficha de luta**: hexágono + recursos,
  estilo e técnicas, grimório, construtor de feitiço, equipamento; termina com ↩️ Perfil.
- **Construtor**: menus Forma → Efeitos → Modificadores → Elemento → nome; a imagem mostra PA, mana, base, alcance e a conta antes
  de salvar. Peça bloqueada pelo domínio aparece com 🔒 e o motivo.

## 10. Equipe

`/admin-mundo combate ver|encerrar|curar|licenca|dar-tecnica|dar-peca|dominio|testar` (todos com `motivo` e 📋 logs; `testar` só
mostra a luta, nada muda). Coleções no `arquitetura.md` §10; `historico-de-lutas` em `PROTEGIDAS`.

## 11. Ordem da etapa 6

A do `arquitetura.md` §14 (motor 1 × 1 ao vivo → condições e reações → magia → físico → equipamento → grupo e assíncrono). Cada
fase com teste do motor puro (as fórmulas daqui) e passa pelo checklist §D.

**Para aprovar nesta etapa:** os números marcados (proposta) — marcos de nível da magia, preços e falha dos caminhos, ensinar (§4.5: faixas, taxa, falha por professor, limites), dojô,
equipamento e mercado ilegal, afinidade de lutar junto, ranking.
