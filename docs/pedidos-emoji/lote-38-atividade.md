# Lote 38: ícones da Activity da cozinha (27/11/2026; no ar em 27/11/2026)

Pedido do dono ("vai anotando os ícones genéricos que teremos que ir fazendo"), durante a tela inicial, a dupla e a
música da Activity (`web/cozinha/`). A página troca todo emoji do texto pela figurinha do bot (`pintar` em
`web/cozinha/main.ts`). Estes seis ou não têm arte própria, ou o Unicode já tem arte com OUTRO sentido no servidor
(🎵 = vida noturna, 📋 = conselho, 🧪 = estudo). Por isso a página pede cada um PELO NOME (`arte/rp/<nome>.webp`, lista
`RP_LIBERADOS` em `src/atividade/servidor.ts`) e, enquanto o arquivo não existe, mostra o Twemoji.

Ao entregar: só salvar `assets/emojis/rp_<nome>.png`. Não ligar ao Unicode em `src/data/emojis.ts` (trocaria o sentido
dos que já existem); a página já pede pelo nome.

| arquivo | emoji | onde |
|---|---|---|
| rp_musica | 🎵 | botão da música no topo e "Música ligada" (tela inicial, sala) |
| rp_som | 🔊 | botão dos efeitos sonoros no topo |
| rp_mudo | 🔇 | efeitos e música desligados |
| rp_provar | 😋 | botão "Provar" do tempero (carinha = a mascote) |
| rp_ficha_da_receita | 📋 | "a ficha à esquerda mostra o que falta" (tela inicial) |
| rp_teste_da_equipe | 🧪 | "Teste da equipe" (topo e tela inicial) |

Já resolvidos sem pedido: 🧺 🔪 🥄 🫕 🍳 🧂 usam a arte da própria cozinha (`assets/cozinha/` e `rp_ing_sal`).

Duas rodadas: A (os 5 objetos) e B (a mascote provando). Depois o dono achou "muito rosa coisas que não precisavam
ser rosa": os 5 objetos foram repintados com a cor de verdade (notas azul-anil, alto-falante grafite, prendedor de metal,
panela de inox, líquido verde-menta), mesmo desenho. A mascote ficou.
