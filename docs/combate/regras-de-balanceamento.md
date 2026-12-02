# Midara — Regras de balanceamento (combate e tudo que encosta nele)

> **Este arquivo manda.** Toda mecânica nova de combate, magia, artes marciais, equipamento, efeito, mapa, Destino, Dote, raça,
> item ou recompensa que mexa em poder **tem que obedecer** às regras abaixo. Se uma ideia boa quebrar uma delas, a regra só
> muda com o ok do dono, e a mudança é registrada aqui (data + motivo) **antes** do código.
>
> Pedido do dono, 01/12/2026. O CLAUDE.md aponta para cá.

Como ler: **§A** são regras que já valem no Midara hoje (decididas antes). **§B** são os princípios propostos para o combate,
ainda **em entrevista** (não valem até o dono aprovar; aprovado, sobe para §C). **§C** é o registro das decisões aprovadas.
**§D** é o checklist que toda mecânica nova passa antes de ir para o código.

---

## §A. Regras que já valem (não mudam sem o dono)

1. **Quanto mais rara a raça, mais forte** (27/11/2026). Atributos iniciais somam 12 / 14 / 17 (comum / rara / raríssima),
   combate +2 / +3 / +5, vantagens crescem e desvantagens encolhem com a raridade. Nenhuma raça mais rara abaixo de uma mais
   comum (`tests/racas.test.ts`). Híbrido = média dos pais.
2. **Economia fechada**: Mi-Yen nunca nasce nem some; toda mudança é um lançamento no livro-razão (`mover`). Recompensa sai da
   reserva do MiBank; compra, taxa e conserto voltam para ela ou para o caixa de uma empresa. Combate **não cria dinheiro**.
3. **Todo item tem mecânica com código** (nada de item enfeite) e **ID fixo no catálogo**; a equipe só dá item do catálogo.
4. **Status de combate** já existem (`src/sistemas/combate.ts`): Ataque, Defesa, Precisão, Esquiva, Foco, Iniciativa = soma de
   dois atributos que valem (ficha + acessórios limpos) + raça + acessórios + Destino/Dotes − debuffs do corpo. O combate **lê
   daqui**; não se cria um segundo jeito de calcular força.
5. **Teto de bônus**: acessórios até +3 por atributo; Destino + Dotes têm teto próprio (`efeitoDe`). Bônus novo entra num teto,
   nunca solto.
6. **Corpo**: fome, sede, energia, higiene e vida já geram debuffs (`penalidade`); o combate usa os mesmos, não inventa outros
   para o mesmo estado.
7. **Personagem é sempre maior de idade**; o servidor é +18; nada de combate com menor.
8. **Atributos: inicial da raça até 3× (potencial)**; pontos a cada 3 níveis, nível máximo 50.
9. **Dificuldade sobe com o cargo/nível** onde houver minigame (`dificuldadeDoCargo`): quem está no topo é mais exigido.

## §B. Princípios propostos para o combate (EM ENTREVISTA, ainda não valem)

Cada um tem o porquê. O dono aprova, muda ou derruba na entrevista.

1. ~~Dinheiro real não compra vitória em PvP~~ **RECUSADO pelo dono (01/12/2026): o servidor é P2W de propósito** (ver §C).
2. ~~Teto de distância entre o mais forte e o novato~~ **RECUSADO pelo dono (01/12/2026): progressão é poder** (ver §C).
3. **Toda força tem custo ou contra-jogo.** Nenhuma magia, técnica, arma ou efeito sem limite (recurso, tempo, risco, abertura,
   contra-ataque). *Por quê:* pedido do dono ("evitar a magia que faz tudo").
4. **Magia e corpo a corpo são iguais em força média**, diferentes em forma (alcance × consistência, por exemplo). *Por quê:*
   pedido do dono ("o físico não pode ser alternativa inferior").
5. **Variedade > número.** Equipamento e técnica abrem escolhas (troca de vantagem), não só "+1". *Por quê:* pedido do dono.
6. **Poucos efeitos, bem interligados.** Um número pequeno de condições claras que se combinam (molhado + elétrico) em vez de
   dezenas soltas. *Por quê:* o bot precisa mostrar tudo numa tela do Discord.
7. **Um turno cabe numa tela e numa decisão.** Se a pessoa precisa de mais de ~3 cliques por turno, está lento. *Por quê:*
   Discord (botões, 3 s para responder, mensagens que editam).
8. **Sem soma infinita.** Todo bônus do mesmo tipo tem teto ou rende menos a cada pilha; efeito de mesma fonte não acumula.
9. **Nada é aleatório sem limite.** Dado pode decidir, mas com chance mínima e máxima (ex.: nunca 0% nem 100% de acerto) e o
   azar extremo amortecido.
10. **O mundo paga a conta.** Conserto, munição, consumível, aula e treino custam Mi-Yens que voltam à economia (sumidouro),
    para o combate não ficar de graça nem inflar.

## §C. Decisões aprovadas (registro)

| Data | Decisão | Por quê | Onde vale |
|---|---|---|---|
| 01/12/2026 | **Combate é atividade do dia a dia** (treino, torneio, arena), não só evento raro. | Rodada 1, P1 = B. | Duração de luta curta e repetível. |
| 01/12/2026 | **Perder = nocaute** na maioria dos casos; **morte só** em PvP com consentimento ou em eventos marcados. | Rodada 1, P2 = B. | Consequências da derrota. |
| 01/12/2026 | **Turnos ao vivo na arena e assíncronos** (prazo longo) em eventos e guerras. | Rodada 1, P3 = C. | Formato do turno. |
| 01/12/2026 | **O bot julga tudo** (acerto, dano, efeito); o RP escrito é cor, não número. | Rodada 1, P4 = A (confirmado). | Resolução das ações. |
| 01/12/2026 | **O servidor é P2W de propósito**: o que é pago (potencial, Destinos, rolls) vale no combate, inclusive PvP; o Premium continua vendendo potencial. | Dono: "deve ser P2W, é o propósito". | Tudo que é pago. |
| 01/12/2026 | **Progressão é poder**: o nível alto vence o baixo quase sempre (sem teto de diferença). | Rodada 1, P6 = A (confirmado). | PvP entre níveis. |
| 01/12/2026 | **Magia só para quem estuda ou tem dom**; o resto é físico e tecnologia. | Rodada 1, P7 = C. | Acesso à magia. |
| 01/12/2026 | **A faculdade é UM dos caminhos** da magia (também mestre, autodidata, organizações). | Rodada 1, P8 = B. | Aprendizado. |
| 01/12/2026 | **Armas de fogo existem com licença e no crime** (organizações, mercado ilegal). | Rodada 1, P9 = B. | Equipamentos. |
| 01/12/2026 | **Lutar gasta o corpo** (fome, sede, energia, higiene e vida), como o RP e o trabalho. | Dono. | Custo de lutar. |
| 01/12/2026 | **Profundidade: um pouco complexo, não extremamente.** | Dono. | Tamanho das regras. |
| 01/12/2026 | **Onde se luta: em qualquer lugar, mas o desafiado pode recusar; há zonas seguras** (escola, hospital, casa...). | Rodada 1, P10 = C. | Quando uma luta pode começar. |
| 01/12/2026 | **PvP livre**, sem área só de PvE para proteger quem não paga. | Dono: "o PvP fica livre mesmo". | PvP. |
| 01/12/2026 | **Feitiço por peças** (1 forma + 1 a 3 efeitos + modificadores, cada peça custa mana); o feitiço salvo é o "feitiço próprio". **Construir só FORA do combate**; na luta só se escolhe um feitiço salvo. | Rodada 2, P11 = A. | Magia. |
| 01/12/2026 | **Limites da magia: mana por luta + número de peças por feitiço limitado pelo domínio** (novato poucas, mestre mais). | Rodada 2, P12 = A e B. | Magia. |
| 01/12/2026 | **Elemento + escola**: elementos com afinidade (base das reações, ex. molhado + raio) e escolas por função. | Rodada 2, P13 = C. | Magia e efeitos. |
| 01/12/2026 | **Artes marciais: 1 estilo principal (com bônus) + técnicas de outros estilos (sem o bônus).** | Rodada 2, P14 = C. | Físico. |
| 01/12/2026 | **Aprende na academia (aula paga, treino) e domina usando na luta.** | Rodada 2, P15 = C. | Físico e magia. |
| 01/12/2026 | **Turno por pontos de ação** (cada coisa custa pontos). | Rodada 2, P16 = B. | Turno. |
| 01/12/2026 | **Acerto: d20 + status contra a defesa do alvo.** | Rodada 2, P17 = A. | Resolução. |
| 01/12/2026 | **Luta 1 contra 1 na arena: 5 a 10 minutos.** | Rodada 2, P18 = B. | Ritmo. |
| 01/12/2026 | **Equipamento pesa POUCO**: o personagem decide; a arma muda o jeito de lutar. | Rodada 3, P19 = A. | Equipamentos. |
| 01/12/2026 | **Raridade = os tiers dos acessórios** (☆ Comum, ✦ De marca, ❀ Grife, ♛ Luxo com estoque 1). | Rodada 3, P20 = A. | Equipamentos. |
| 01/12/2026 | **Durabilidade gasta com o uso e se conserta com Mi-Yens** (sumidouro). | Rodada 3, P21 = B. | Equipamentos e economia. |
| 01/12/2026 | **Equipamento só se compra** (sem fabricação por jogador). | Rodada 3, P22 = A. | Equipamentos. |
| 01/12/2026 | **Espaços: arma principal + secundária/escudo + armadura + os 3 acessórios** (sem catalisador obrigatório). | Rodada 3, P23 = A. | Equipamentos. |
| 01/12/2026 | **Mais condições que as 10 propostas** (quais: rodada 4). Combinações entre elas (molhado + raio...). | Rodada 3, P24 = C. | Efeitos. |
| 01/12/2026 | **Acúmulo: cada efeito com a sua regra.** **Resistência por atributo** (Corpo contra veneno/sangramento, Mental contra medo/confusão...). | Rodada 3, P25 = C + aprovado. | Efeitos. |
| 01/12/2026 | **Turno ao vivo de 90 s**; quem não age perde os pontos e fica em "defender". | Rodada 3, P26 = B. | Turno. |
| 01/12/2026 | **A luta usa o mapa do canal onde começou**: andar custa PA, cobertura tira acerto, terreno difícil custa o dobro, objetos quebram. Sem altura. | Rodada 3, P27 = A. | Mapa. |
| 01/12/2026 | **Grupo até 4 contra 4.** | Rodada 3, P28 = B. | Combate em grupo. |
| 01/12/2026 | **Condições baseadas em RPGs clássicos** e **reações elementais no estilo Genshin**, adaptadas ao Midara (lista proposta na rodada 4, a aprovar). | Dono. | Efeitos. |
| 01/12/2026 | **Turno assíncrono (eventos e guerras): 12 h.** | Dono. | Turno. |
| 01/12/2026 | **Nenhuma arma mágica à venda: a magia na arma vem só de feitiço** (durante a luta). | Dono resolveu 22A × magia pelo modo B. | Equipamentos e magia. |
| 01/12/2026 | **Marcos de nível liberam coisas novas** (2ª escola, 2º estilo, técnica própria...). | Rodada 4, P29 = C. | Progressão. |
| 01/12/2026 | **Domínio: o estudo libera o degrau e a prática completa.** | Rodada 4, P30 = C. | Progressão. |
| 01/12/2026 | **Faculdade de Magia = curso novo da Universidade Seiran** (períodos, aulas por RP, provas por minigame, diploma; estudante só com meio período). Os outros caminhos (mestre, autodidata, organizações) são **mais lentos e mais arriscados**. | Rodada 4, P31 = A. | Magia. |
| 01/12/2026 | **Dom para magia** sem estudar: em **algumas raças (Elfo e derivados...)** e em **alguns Destinos e Dotes que JÁ existem** (nada novo, só ligar o dom neles). **Humano sem dom só estudando.** | Rodada 4, P32. | Magia, raças, Destinos, Dotes. |
| 01/12/2026 | **Academias que já existem viram dojô** (aula paga, treino por minigame, libera técnica). | Rodada 4, P33 = A. | Físico. |
| 01/12/2026 | **Organizações fixas do mundo** (polícia, yakuza, ordem dos magos...); o jogador entra numa. | Rodada 4, P34 = C. | Mundo. |
| 01/12/2026 | **Morte: a critério do evento.** | Rodada 4, P35 = C. | Consequências. |
| 01/12/2026 | **Nocaute comum = Inconsciente** (o estado que já existe: não trabalha nem viaja até curar). | Rodada 4, P36 = A. | Consequências. |
| 01/12/2026 | **Aprovados: os 9 elementos e as 12 reações, as 26 condições e o dom** (detalhes em §E). | Rodada 5, P37. | Magia, efeitos, raças, Destinos, Dotes. |
| 01/12/2026 | **Risco dos caminhos fora da faculdade: a tentativa pode falhar** (perde o dinheiro e o tempo dela). | Rodada 5, P38 = A. | Magia. |
| 01/12/2026 | **Dojô: mestre NPC sempre + jogador instrutor (emprego)** que ensina mais barato ou mais rápido. | Rodada 5, P39 = C. | Físico e empregos. |
| 01/12/2026 | **PA crescem com o nível, com TETO pelo potencial** (o nível dá PA extra, mas o máximo depende do potencial do personagem). | Dono, sobre a arquitetura. | Turno. |
| 01/12/2026 | **Comando `/combate`** (de membro, exceção pedida pelo dono) para desafiar e abrir a ficha de luta. | Dono: "Crie o /combate". | Comandos. |
| 01/12/2026 | **Lutar do MESMO lado conta como interação de relacionamento** (afinidade, como RP juntos). | Dono. | Relacionamentos. |
| 01/12/2026 | **Organizações ficam para depois.** Já valem: **licença de arma de fogo** e um **mercado ilegal**, fora de organização. | Dono. | Equipamentos e mundo. |
| 01/12/2026 | **Números da V18** (simulação): mana 20 + 2 × Mental + nível ÷ 5 e +2 por turno; feitiço de dano simples 13 + Foco ÷ 3; físico = base da técnica + 3 + 1 a cada 4 níveis + Ataque ÷ 2; 🏃 Avançar (2 casas por 1 PA, 1× por turno); distância inicial 5; sem "20 sempre acerta". | Etapa 4: mesmo nível ≈ 50%, 5-10 min. | Fórmulas (`balanceamento.md` §3). |
| 01/12/2026 | **A magia escala com Foco ÷ 3; o físico com Ataque ÷ 2 + nível ÷ 4.** Feitiço maior multiplica a BASE, nunca muda o divisor. | Etapa 4. | Todo feitiço e técnica novos. |
| 01/12/2026 | **PA: 3; 4 no nível 20 se Destreza + Mental de potencial ≥ 12; 5 no nível 40 se ≥ 18.** | Etapa 4. | Turno. |
| 01/12/2026 | **Travas**: prática/prêmio/ranking só com até 15 níveis de diferença; prêmio 3 lutas/dia contra a mesma pessoa; reação em cadeia até 3 alvos; teto de 20 rodadas (vence a maior % de vida, empate < 5%); assíncrono fecha quando todos agem ou em 12 h (2 turnos perdidos = rendição); vida da luta = vida do corpo; conta de admin não luta PvP; morte só com o sim dos dois na tela do desafio ou em evento. | Etapa 4, abusos testados. | Anti-abuso. |
| 01/12/2026 | **O preço do mestre particular varia** e **jogadores ensinam jogadores**, na magia e nas artes marciais (detalhes propostos em `regras-do-combate.md` §4.5). | Dono. | Aprendizado, economia. |
| 02/12/2026 | **Aprovadas as regras do combate (etapa 5)**, com as regras de ensino (§4.5) e todas as propostas de `regras-do-combate.md`; começa a implementação. | Dono: "Aprovo, implemente". | Tudo do combate. |
| 02/12/2026 | **Preços do equipamento** (antes do +25%): faca 400, bastão 480, bō 800, bokken 960, katana 12.000, katana lendária 40.000, soco inglês 600, pistola 6.000, espingarda 9.600, escudo de choque 1.600, amuleto 2.400, jaqueta 1.200, colete 4.800, proteção de luta 1.600, munição 160 (caixa de 10). | Dono: "Aprovados". | Equipamento, economia. |
| 02/12/2026 | **Prêmio das lutas: só missões e conquistas** (nada de dinheiro, XP ou ranking; conquistas como "Por um fio": vencer com 1 de vida). | Dono. | Lutas e recompensas. |
| 02/12/2026 | **Times de até 4 cores ou todos contra todos, até 8 na luta** (substitui o "grupo até 4 contra 4"): em times, até 4 times de até 4; no todos contra todos, cada um é um lado. Quem desafiou escolhe o formato no cartão. Fim das rodadas: vence o lado com mais % de vida (empate se a diferença para o 2º for < 5%). "Trabalho em equipe" segue sendo o 4 contra 4 de dois times; afinidade de lutar junto só entre quem está no mesmo time. | Pedido na sessão de 02/12/2026: "ter times limitados nas lutas não é a melhor das ideias, tipo se quiserem fazer um todos vs todos". | Desafio, motor (`lado` é número), anti-farm (todo par de lados diferentes). |

## §E. Especificação aprovada (o que já está desenhado)

### Elementos e reações (estilo Genshin, versão Midara)
Elementos: 🔥 Fogo, 💧 Água, ⚡ Raio, ❄️ Gelo, 🌪️ Vento, 🪨 Terra, 🌿 Natureza, ✨ Luz, 🌑 Sombra. Um golpe deixa a MARCA do
elemento no alvo; o próximo elemento diferente REAGE.

| Reação | Combinação | Efeito |
|---|---|---|
| ♨️ Vaporizar | Fogo + Água | dano ×1,5, apaga as duas marcas |
| 🫠 Derreter | Fogo + Gelo | dano ×2 (gelo sobre fogo ×1,5) |
| 💥 Sobrecarga | Fogo + Raio | explosão em área, empurra 1 casa |
| ⚡ Eletrocarregado | Água + Raio | dano por turno que passa para molhados encostados e pela água do mapa |
| 🧊 Congelar | Água + Gelo | Congelado: perde os pontos de ação do próximo turno |
| 💎 Estilhaçar | Congelado + golpe físico pesado | quebra o gelo com dano extra (a reação do lutador) |
| 🥶 Supercondutor | Raio + Gelo | tira defesa física |
| 🌀 Dispersar | Vento + marca | espalha a marca para os vizinhos |
| 🛡️ Cristalizar | Terra + marca | escudo para quem fez |
| 🔥 Incendiar | Fogo + Natureza | pega nos objetos do mapa e se espalha |
| 🌸 Florescer | Água + Natureza | sementes que explodem no próximo golpe |
| 🌗 Eclipse | Luz + Sombra | rara: cega e silencia |

### Condições (molde D&D/Pathfinder)
- Elementais: Molhado, Queimando, Congelado, Eletrizado, Enraizado.
- Corpo a corpo: Agarrado, Derrubado, Desarmado, Sangrando.
- Gerais: Envenenado, Atordoado, Lento, Cego, Silenciado, Fraco, Amedrontado, Confuso, Encantado, Marcado, Exausto (liga com o corpo).
- Buffs: Fortalecido, Acelerado, Protegido, Regenerando, Focado, Oculto, Inspirado.
- Acúmulo: cada uma com a sua regra; resistência por atributo (Corpo contra veneno e sangramento, Mental contra medo e confusão...).

### Dom (só no que já existe)
- Raças com dom: Elfo, Feérico, Anjo (Luz), Demônio (Sombra). Sem dom: Demi-humano, Humano. Híbrido herda o dom se um dos pais tiver.
- Dotes com dom: Afinidade Mágica, Instinto Arcano, Afinidade Elemental (o elemento dele), Sensibilidade Sobrenatural.
- Destinos com dom: Herdeiro Celeste, O Legado dos Deuses, O Escolhido da Profecia, Herdeiro de uma Lenda, Prodígio Inigualável.
- O dom: aprende magia fora da faculdade sem o risco de falhar e começa com afinidade em 1 elemento. Sem dom e não Humano: só a
  faculdade ou os caminhos lentos e arriscados. Humano sem dom: só estudando.

## §D. Checklist antes de ir para o código

- [ ] Respeita §A inteiro (raça rara mais forte, economia fechada, status de combate como fonte única, tetos).
- [ ] Respeita cada princípio de §C aprovado.
- [ ] Tem custo ou contra-jogo (§B3) e não soma sem teto (§B8).
- [ ] Foi simulado: o melhor caso de abuso (o build mais forte possível com tudo pago e tudo no máximo) contra o novato e
      contra o build "médio", com os números escritos.
- [ ] Cabe numa tela do Discord e no limite de cliques do turno.
- [ ] Se dá dinheiro, item ou Onyra: de onde sai e para onde volta.
- [ ] Os números vivem em constantes no código (o guia lê de lá; nada digitado à mão).
