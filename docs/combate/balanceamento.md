# Midara — Balanceamento do combate (ETAPA 4)

Etapa 4 de 6. Pega os 7 pontos que os protótipos (`prototipos.md` §9) deixaram em aberto, simula, testa os abusos e propõe os
números. **Nada aqui vale antes do ok do dono**; aprovado, vai para §C de `regras-de-balanceamento.md` e entra no código na etapa 6.

Como foi feito: simulação de Monte Carlo (`docs/combate/simulacao.mjs`, 20.000 lutas por par, `node docs/combate/simulacao.mjs`).
Modelo simples de propósito: 1 × 1, começam a 5 casas, a maga atira de longe enquanto tem mana, o lutador anda e bate (jab, jab
grátis do Boxe, golpe pesado), cada rodada ≈ 80 s (os dois agem). Serve para comparar variantes, não para prever cada luta.

---

## 1. Os pares testados

| Par | Quem | Por quê |
|---|---|---|
| Akemi × Maga 6 | Humana Boxe nv 6 × maga nv 6 | começo do jogo, mesmo nível |
| Lutador 12 × Rin | lutador nv 12 × Anja maga nv 12 | meio, mesmo nível |
| Lutador 25 × Maga 25 | os dois no 25, sem nada pago | fim do meio, mesmo nível |
| Akemi × Rin | nv 6 × nv 12 | diferença de 6 níveis |
| Akemi × Kurou | nv 6 × Demônio nv 45 cheio de pago | o P2W |

**Meta** (decisões do dono): mesmo nível ≈ 50% para qualquer lado (nem a magia nem o físico é "o certo"); luta 1 × 1 de **5 a 10
minutos**; nível e dinheiro pesam (P2W e progressão são poder, B1/B2 recusados), então o mais forte vence quase sempre.

## 2. As variantes (% de vitória do lutador, duração)

| Variante | Akemi × Maga 6 | Lut 12 × Rin | Lut 25 × Maga 25 |
|---|---|---|---|
| V0 protótipo (sem mudança) | 100% ・ 12,2 min | 100% ・ 13,5 min | 82% ・ 9,6 min |
| V1 mana +2 por turno | 89% | 85,5% ・ 12-13 min | 53% ・ 8,9 min |
| V2 dano físico +3 | 99,6% | 100% | 73% |
| V6 mana +2/turno + Avançar | 86,9% ・ 12,1 min | 85,3% ・ 13,2 min | 57% ・ 8,8 min |
| V8 V6 + mana +10 + dano +3 nos dois | 53% ・ 8,6 min | 33% ・ 8,5 min | 8% ・ 4,9 min |
| V12 V8 + físico +1 a cada 4 níveis | 58% ・ 8,4 min | 46% ・ 8,0 min | 21% ・ 4,7 min |
| V14 feitiço custa 2 PA | 89% | 83% | 52% |
| **V18 V12 + dano da magia por Foco ÷ 3** | **50% ・ 8,0 min** | **48% ・ 8,1 min** | **40% ・ 5,5 min** |
| V20 V18 + acerto da magia com ¾ do Foco | 64% | 67% | 79% |

O que a tabela ensinou:
- **O protótipo é do lutador**: a maga gasta a mana em 2-3 turnos e depois só sobra soquinho; a luta passa de 10 min.
- **Mana que volta por turno** resolve o "acabou a mana", mas sozinha não basta no começo (o lutador ainda vence 85-89%).
- **A magia escala rápido demais**: o Foco é Mental + Mental, dobra junto com o nível. Com dano de Foco ÷ 2 a maga do nível 25 vence
  80-90%. Dividir por 3 (e subir a base) segura o topo sem enfraquecer o começo.
- **Feitiço de 2 PA** (V14) inverte demais no começo (3 PA = 1 feitiço por turno).
- **"20 natural sempre acerta"** não mudou nada em nenhuma variante (< 0,5 ponto): **descartado**.
- O 25 fica em 40% e não em 50% porque a ficha da Maga 25 é melhor (Esquiva 18 contra Precisão 16): é a ficha, não a regra.

## 3. Números propostos (V18)

| O quê | Protótipo | **Proposta** |
|---|---|---|
| 💧 Mana | 10 + 2 × Mental + nível ÷ 5 | **20 + 2 × Mental + nível ÷ 5** |
| Mana por turno | 0 | **+2 no começo de cada turno** (até o máximo) |
| Feitiço de dano simples (Projétil/Raio, 2 peças) | 8 + Foco ÷ 2, 1 PA, 5 mana | **13 + Foco ÷ 3**, 1 PA, 5 mana |
| Golpes físicos | base da técnica + Ataque ÷ 2 | base da técnica **+ 3 + 1 a cada 4 níveis** + Ataque ÷ 2 |
| 🏃 Avançar | não existia | **andar 2 casas por 1 PA, uma vez por turno** (terreno difícil/água: 1 casa) |
| Distância inicial na arena | 5 | 5 (4 favorece demais o lutador: +5 a +10 pontos) |
| 20 natural | crítico ×1,5 se acertar | igual (sem "sempre acerta") |

Regra geral que sai daqui (para §A, se o dono aprovar): **a magia escala com Foco ÷ 3 e o físico com Ataque ÷ 2 + nível ÷ 4**.
Feitiço mais caro (3-5 peças) multiplica a base, não o divisor.

## 4. PA extra pelo potencial (arquitetura §2)

O potencial vai do inicial a 3× o inicial (`racas.ts`). Destreza + Mental de potencial: Humano 6-18 (média 12), Elfo 9-27 (18),
Feérico 8-24, Demi 7-21, Anja 9-27, Demônio 8-24.

| Nível | PA |
|---|---|
| 1-19 | 3 |
| 20-39 | 4, **se** Destreza + Mental de potencial ≥ 12 |
| 40+ | 5, **se** Destreza + Mental de potencial ≥ 18 |

Assim: metade dos humanos chega a 4 PA e só o humano de potencial perfeito chega a 5; as raras chegam a 5 com a sorte média
(raça rara = mais forte, §A); o 🎲/🎯 Roll de potencial do Premium sobe o teto (P2W de propósito). O teto não muda sem reroll.

## 5. Cenários de abuso

| # | Abuso | O que acontece hoje no desenho | Proposta |
|---|---|---|---|
| 1 | **Farm de novato** (Kurou × Akemi: 0% em 1-2 rodadas) | o forte ganha prática, prêmio e ranking à vontade | **prática, prêmio e ranking só valem com até 15 níveis de diferença**; a força não muda (P2W continua). Desafio a quem está 15+ abaixo continua podendo ser recusado (todo desafio pode) |
| 2 | **Mesmo par lutando sem parar** (dois amigos trocando vitórias) | farm de prática e afinidade | prática e prêmio **3 lutas por dia contra a mesma pessoa**; a afinidade de "lutar junto" já tem teto do dia |
| 3 | **Eletrocarregado pelo lago** (água ligada no mapa inteiro) | o pulso pegaria todo mundo na água | **até 3 alvos por pulso**, os mais perto de onde caiu o raio |
| 4 | **Enrolar** (fugir e esquivar para nunca acabar) | luta infinita | **teto de 20 rodadas**: acabou, vence quem tem mais % de vida; empate se a diferença for < 5% |
| 5 | **Sumir no assíncrono** (não jogar o turno de 12 h) | a rodada trava | a rodada **fecha quando todos agiram ou em 12 h**; quem não agiu fica em 🛡️ Defender; 2 turnos perdidos = rendição |
| 6 | **Lutar curado de graça** | começar toda luta com vida cheia | vida de luta = **vida do corpo** (já decidido): perdeu vida, ela fica; cura por item, descanso ou casa, como hoje |
| 7 | **Mana infinita com regeneração** | ficar de longe para sempre | +2 por turno paga **um feitiço a cada 2-3 turnos**; o teto de rodadas fecha o resto |
| 8 | **Conta de admin lutando** | corpo cheio e sem limites | conta de admin **não luta PvP** (só testa em luta de teste, sem prêmio) |
| 9 | **Morte por engano** | nocaute confundido com morte | morte só em PvP com o sim dos dois **na tela do desafio** ou em evento; o padrão é nocaute (já decidido) |

## 6. O que fica para a etapa 5 (documentação)

- Recalcular a luta Akemi × Rin dos protótipos com os números novos (deve fechar em ~8 min).
- Tabela completa de feitiços por peças (base × peças) e de técnicas por estilo com os números de cima.
- Ajustar §2 da arquitetura (mana, PA) e passar tudo aprovado para §C das regras.

**Para o dono decidir:** aprovar a V18 (§3), a tabela de PA (§4) e as 9 travas (§5)?
