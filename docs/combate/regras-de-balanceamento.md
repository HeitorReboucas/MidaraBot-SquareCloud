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

1. **Dinheiro real não compra vitória em PvP.** Onyra pode comprar aparência, conveniência, sorte em rolls com teto, mas o que
   decide uma luta entre jogadores deve vir de escolha e jogo. *Por quê:* o Premium já sorteia potencial e Destinos; somado a
   combate PvP, quem paga ganha luta, e o servidor perde quem não paga.
2. **Teto de distância entre o mais forte e o novato** (ex.: o nível 50 não vence o nível 10 só por números; no máximo X% de
   vantagem nos totais). *Por quê:* sem isso o PvP morre para os novos e ninguém novo fica.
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
| — | (nenhuma ainda: a entrevista começou em 01/12/2026) | | |

## §D. Checklist antes de ir para o código

- [ ] Respeita §A inteiro (raça rara mais forte, economia fechada, status de combate como fonte única, tetos).
- [ ] Respeita cada princípio de §C aprovado.
- [ ] Tem custo ou contra-jogo (§B3) e não soma sem teto (§B8).
- [ ] Foi simulado: o melhor caso de abuso (o build mais forte possível com tudo pago e tudo no máximo) contra o novato e
      contra o build "médio", com os números escritos.
- [ ] Cabe numa tela do Discord e no limite de cliques do turno.
- [ ] Se dá dinheiro, item ou Onyra: de onde sai e para onde volta.
- [ ] Os números vivem em constantes no código (o guia lê de lá; nada digitado à mão).
