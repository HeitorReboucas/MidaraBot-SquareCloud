# Midara — Arquitetura do combate (ETAPA 2)

> **Os números finais estão em `regras-do-combate.md` (etapa 5)**; onde este arquivo divergir, vale aquele.
> Feita sobre as decisões de `regras-de-balanceamento.md` (§C e §E). Nada aqui é código ainda: é o mapa do que vai existir, onde
> e como as peças conversam. Números são **pontos de partida** para a etapa 4 (balanceamento), que os ajusta com simulação.
> Propostas recomendadas aceitas pelo dono em 01/12/2026: licença de arma na 🚓 Delegacia de Namba; mercado ilegal escondido.

---

## 1. Visão geral: uma luta, do desafio ao nocaute

```
desafio: /combate (ou o botão no /perfil de alguém)   zona segura? → recusado na hora
   ↓ o desafiado aceita ou recusa (10C)
LUTA criada no canal (mapa do canal, 27A)
   ↓ iniciativa: d20 + Iniciativa (status que já existe)
turno de cada um: 3 PA (16B), 90 s ao vivo / 12 h assíncrono (26B)
   ↓ andar, atacar, técnica, feitiço salvo, item, defender, levantar...
   ↓ acerto d20 + status × defesa do alvo (17A); elemento → marca → reação (§E); condições
fim: vida 0 = nocaute = Inconsciente (36A); morte só se o evento/PvP consentido disser (2B, 35C)
   ↓ o corpo pagou (fome, sede, energia), a arma gastou, a técnica/feitiço ganhou prática (30C)
```

**Uma luta por pessoa por vez.** Não se luta em viagem. A luta acontece **no canal onde começou**, com o mapa dele.

## 2. O personagem na luta (de onde vem cada número)

Tudo sai do que já existe; o combate só **lê** (regra §A4).

| Na luta | Vem de | Observação |
|---|---|---|
| Vida | `vidaDe`/`vidaMaximaDe` (necessidades.ts) | **A mesma vida do corpo**: o dano fica depois da luta. Vida 0 = Inconsciente. |
| Ataque, Defesa, Precisão, Esquiva, Foco, Iniciativa | `statusDeCombate(u)` | Já soma raça, acessórios, Destino, Dotes e debuffs do corpo. |
| Mana | `20 + 2 × Mental + nível ÷ 5` (etapa 4) | **Por luta** (12A): enche no começo e volta +2 por turno. |
| PA | 3 por turno + PA extra por nível, **com teto pelo potencial** (decisão do dono) | Etapa 4: 4 no nível 20 se Destreza + Mental de potencial ≥ 12; 5 no nível 40 se ≥ 18. |
| Gasto do corpo | `gastarAgora(u, esforço)` | Esforço = PA gastos × fator (a calibrar), como RP e turno. |
| Bônus de Destino/Dote | os campos `futuro` e `especiais` que já existem | O combate "liga" o que estava escrito como futuro. |
| Dom | raça / Dote / Destino (§E) | Função `temDom(u)` lê os três. |

## 3. O turno (pontos de ação)

| Ação | PA | Nota |
|---|---|---|
| Andar 1 casa | 1 (terreno difícil 2, água 2) | 8 direções, como o `/mapa`. Agarrado não anda. |
| Ataque com arma / desarmado | 2 | Corpo a corpo = casa vizinha; arma de fogo e arremesso pelo alcance. |
| Técnica | 1 a 3 (da técnica) | Do estilo; aplica condições do corpo a corpo. |
| Feitiço salvo | 1 a 3 (pelo nº de peças) + mana | Escolhido do grimório; **nunca montado na luta** (11A). |
| Item (consumível) | 1 | Curativo, poção, granada... |
| Defender | 1 | +Defesa e +Esquiva até a próxima vez; também é o que acontece com quem perde o prazo (26B). |
| Levantar (Derrubado) / Soltar-se (Agarrado) | 1 / teste | |
| Trocar de arma | 1 | |

**Reação fora da vez sem esperar ninguém**: cada um escolhe uma **postura de reação** no seu turno (esquivar, bloquear, contra-atacar),
e o bot aplica sozinha quando for atacado. Assim o turno do outro não trava esperando resposta (Discord: ninguém fica online
o tempo todo).

## 4. Fórmulas (pontos de partida)

- **Acertar** (17A): `d20 + Precisão` (arma/técnica) ou `d20 + Foco` (feitiço) ≥ `10 + Esquiva do alvo` (ou Defesa, se ele está
  em postura de bloqueio). Cobertura meia: −2 no ataque; total: sem linha de visão. 20 natural = crítico (dano ×1,5); 1 natural = erra.
- **Dano** (etapa 4): `base + 3 + nível ÷ 4 + Ataque ÷ 2` (físico) ou `base + Foco ÷ 3` (magia) − redução da armadura. Reação elemental
  multiplica (§E).
- **Resistir a uma condição**: `d20 + atributo de resistência` ≥ `CD do efeito` (CD = 10 + força da peça/técnica). Corpo contra
  veneno, sangramento, agarrão; Destreza contra derrubar e lento; Mental contra medo, confusão, encanto; Social contra encanto.
- **Escala P2W assumida** (decisão §C): status vão de ~6 (novato) a ~30 (topo pago); o d20 decide entre parecidos, e o forte
  vence quase sempre. A etapa 4 mede isso com números.

## 5. Magia

### Peças (11A, 12A+B, 13C)
- **Forma** (1): Toque, Projétil, Raio (linha), Área (círculo), Em si, Na arma (a magia na arma, decisão do dono).
- **Efeito** (1 a 3): Dano, Empurrar, Puxar, Curar, Escudo, Condição (Lento, Cego, Silenciado, Encantado...), Marca elemental.
- **Modificador** (0+): Mais forte, Mais longe, Área maior, Mais rápido (−1 PA), Duradouro.
- **Elemento** (1 dos 9) e **Escola** (Ataque, Proteção, Cura, Controle, Ilusão): a escola dá o domínio, o elemento dá a reação.
- **Custo**: cada peça tem mana; o total também diz os PA (1-2 peças: 1 PA; 3-4: 2 PA; 5+: 3 PA).
- **Domínio por escola** (30C): libera quantas peças cabem num feitiço (Aprendiz 2 → Mestre 5) e quais peças existem para a pessoa.
  O degrau sobe estudando (faculdade/caminhos) e completa com prática (usar feitiços daquela escola em lutas).
- **Grimório**: os feitiços salvos (limite pelo nível: marcos 29C). Construtor = tela com menus **fora da luta**.

### Faculdade de Magia (31A) e os outros caminhos (38A)
- Curso novo `magia` na **Universidade Seiran**, igual às faculdades de hoje (períodos, aulas por RP, provas por minigame,
  mensalidade para o caixa da escola, diploma). Estudante continua só com meio período.
- Cada período aprovado sobe o domínio de 1 escola e libera peças. Diploma = Graduado(a) em Magia (requisito de cargos `@f`).
- **Fora da faculdade** (mestre particular, autodidata): mais lentos (menos domínio por semana) e **a tentativa pode falhar**
  (38A: perde o dinheiro e o tempo dela). **Quem tem dom** (§E) não falha e começa com afinidade em 1 elemento.
- **Humano sem dom: só a faculdade** (P32).

## 6. Físico: estilos e técnicas (14C, 15C, 33A, 39C)

- **Estilos**: Boxe, Muay Thai, Kickboxing, Karatê, Taekwondo, Judô, Jiu-jitsu, Wrestling, Sambo, MMA (o MMA é o "misto":
  bônus menor e aceita técnica de todos sem penalidade).
- **1 estilo principal** com bônus (ex.: Boxe +Precisão nos socos e combo barato; Judô projeção derruba mais fácil; Jiu-jitsu
  agarrão mais forte). Técnicas de outros estilos valem **sem o bônus**.
- **Técnicas** = cartas com PA, dano, condição (Agarrado, Derrubado, Desarmado, Sangrando) e requisito de domínio. O lutador
  entra nas reações pelo 💎 Estilhaçar e aproveita o 🥶 Supercondutor (§E): o físico não fica atrás da magia.
- **Dojô** = as academias que já existem: aula paga (caixa da empresa), treino por minigame, libera técnica. **Mestre NPC** sempre;
  **jogador Instrutor** (cargo de emprego) ensina mais barato ou mais rápido.
- **Domínio da técnica** sobe usando em luta (30C). Marco de nível libera 2º estilo e **técnica própria** (29C).

## 7. Equipamento (19A-23A + armas de fogo)

- **Espaços**: arma principal, secundária ou escudo, armadura, e os 3 acessórios de hoje.
- **Peso pequeno** (19A): a arma muda o jeito (alcance, PA, tipo de dano, condição que causa), não multiplica força.
- **Tiers dos acessórios** (☆ ✦ ❀ ♛), **durabilidade** que gasta com a luta e **conserto com Mi-Yens** (para o caixa da loja ou a
  reserva). Sem fabricação (22A); **sem arma mágica à venda**: a magia na arma é o feitiço com forma "Na arma".
- **Armas de fogo** (9B): só com **licença da 🚓 Delegacia de Namba** (prova + taxa + ficha limpa; expira). No **mercado ilegal**
  (uma loja escondida num bairro, sem cartão fixado público; preço alto, estoque pequeno) compra-se sem licença, com risco
  (usar arma sem licença pode render apreensão). Munição é consumível (sumidouro).
- Tudo no catálogo `itens.ts` com ID fixo e mecânica (regra §A3).

## 8. Efeitos e reações (§E)

- Cada condição é um dado (`condicoes.ts`): duração em turnos, regra de acúmulo própria (25C), atributo de resistência, o que
  remove (ação, item, feitiço, outra condição).
- **Marca elemental** no alvo dura 2 turnos; elemento diferente reage (tabela §E). O mapa entra: água (terreno "agua") conduz o
  Eletrocarregado; arbustos e bancos pegam o Incendiar; objetos quebram com dano (vida dos objetos que já existe).

## 9. Onde se luta e quem pode (10C, 2B)

- Desafio pelo **`/combate`** (decisão do dono), pelo botão ⚔️ Desafiar no `/perfil` de alguém, ou numa **arena** (canal de arena / torneio).
- **Zonas seguras**: escolas, hospital, moradias, hotel e os canais marcados como seguros no mapa: o desafio é recusado sozinho.
- O desafiado **pode recusar** sempre (consentimento). **Morte** só se o desafio disser "até a morte" e os dois aceitarem, ou num
  evento marcado (35C: o evento decide).
- **Assíncrono (12 h)**: eventos e guerras; ao vivo (90 s): arena e desafios.

## 10. Persistência (coleções novas)

| Coleção | Guarda | Protegida no reset? |
|---|---|---|
| `lutas` | a luta aberta: canal, lados, posições, vida/mana/PA, condições, marcas, turno, prazo, log curto | não (some no fim) |
| `grimorios` | feitiços salvos da pessoa | não (é do personagem) |
| `dominios` | domínio por escola e por técnica, prática | não |
| `tecnicas` | técnicas aprendidas, estilo principal | não |
| `equipamento` | o que está nos espaços e a durabilidade de cada peça equipada | não |
| `licencas` | licença de arma (validade) | não |
| `historico-de-lutas` | resultado de cada luta (para torneio, conquista, anti-farm) | sim |

Tudo pelo `colecao<T>()`; ações da luta numa `transacao` (dois cliques não agem duas vezes).

## 11. Telas no Discord

- **Mensagem pública da arena** (no canal): a **imagem do mapa** (o `mapa-imagem.ts` que já existe) com os tokens, barras de vida e
  mana, condições em ícones e de quem é a vez; editada a cada ação (o desenho sai depois de responder ao clique: 3 s).
- **Painel de quem joga** (efêmero): botões das ações com o custo de PA, menu de alvo, menu de feitiço salvo e de técnica. Cabe numa
  tela; no máximo ~3 cliques por ação (§B7).
- **Construtor de feitiço** e **ficha de luta** (estilo, técnicas, grimório, equipamento): no `/perfil` → ⚔️ Combate (a tela de hoje ganha abas).
- **Comandos**: **`/combate`** (de membro, exceção aprovada pelo dono): sem opção abre a sua ficha de luta (status, estilo, técnicas,
  grimório, equipamento) e a luta em andamento; com `usuario`, desafia essa pessoa no canal. Equipe:
  `/admin-mundo combate ver|encerrar|curar|licenca|dar-tecnica|dar-peca` (com motivo e 📋 logs).

## 12. Integração com o resto do Midara

- **Corpo**: luta gasta e machuca (decisão do dono); comer, curar e descansar voltam a valer antes de lutar.
- **Economia**: aula, conserto, munição, licença e mercado ilegal são sumidouros; prêmio de torneio sai da reserva.
- **Missões e conquistas**: `registrarAcao(u, "luta")`, conquistas de vitória/técnica/feitiço (com Onyra pela tabela).
- **Destinos e Dotes**: os efeitos `futuro` passam a valer; Desafiante do Destino (contra a maré) já soma.
- **Emprego**: Instrutor de dojô; Delegacia ganha a tarefa da licença.
- **MiNews**: torneios e resultados viram notícia.
- **Relacionamentos**: **lutar do mesmo lado conta como interação** (decisão do dono): afinidade pela fonte "rp" ou uma fonte nova "luta", com o teto do dia.

## 13. Anti-abuso

- Prática só conta contra oponentes **diferentes** e com teto por dia (sem farm entre dois amigos).
- Desafio com espera entre o mesmo par; recusa sempre livre; zonas seguras.
- Uma luta por pessoa; não sai do canal nem viaja no meio; largar a luta = derrota.
- Toda ação confere a vez e o PA no servidor (a tela não decide nada).

## 14. Ordem de implementação (etapa 6, depois da aprovação)

1. **Motor puro** (luta, turno, PA, d20, dano, nocaute) + 1 contra 1 desarmado no mapa do canal, ao vivo. Testável sem Discord.
2. **Condições e reações elementais**.
3. **Magia**: peças, grimório, construtor, domínio, Faculdade de Magia e caminhos com falha, dom.
4. **Estilos e técnicas**: dojô, mestre NPC, Instrutor.
5. **Equipamento**: armas, armadura, durabilidade, conserto, licença, mercado ilegal.
6. **Grupo até 4 contra 4** e **assíncrono de 12 h** (eventos).

Cada fase passa pelo checklist §D das regras de balanceamento.
