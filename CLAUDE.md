# Servidor de RP — Japão moderno (Slice of Life)

Bot Discord (**TypeScript** + discord.js v14, ESM) que monta e decora um servidor de Roleplay ambientado
no Japão moderno: categorias são cidades/regiões, canais são lugares físicos, identidade visual
rosa com estética Amino (ASCII, Unicode, kaomojis, divisórias ornamentais).

## TypeScript

- O Node (22.18+) roda os `.ts` direto, sem compilar: `node src/index.ts`. Por isso o código usa só
  sintaxe que dá para apagar (`erasableSyntaxOnly`): **nada de `enum`, `namespace` nem parâmetro
  `private`/`public` no construtor**. Para lista fechada, use união de textos (`"aberto" | "encerrado"`).
- Imports entre arquivos do projeto levam a extensão `.ts` (`from "./cargos.ts"`), e import só de tipo
  usa `import type` / `type X` (`verbatimModuleSyntax`).
- `npm run checar` (tsc, modo `strict`) tem que passar sem erro antes de commit, junto com `npm test`.
- Os tipos de dados ficam junto dos dados: `Lugar`/`Cidade`/`Escola` em `cidades.ts`, `Canal`/`Categoria`
  em `estrutura.ts`, `Cargo` em `cargos.ts`, `Estado` (dados/estado.json) em `estado.ts`, `Ctx`/`Fixa`
  das mensagens em `mensagens/tipos.ts`, `Payload`/`Filho`/`Cor` em `ui/container.ts`, `Raca` em
  `data/racas.ts`, `Ficha`/`Rascunho` em `sistemas/ficha/regras.ts`, `Comando`/`Grupo` em `comandos/tipos.ts`.
- Banco: SQLite do próprio Node (`node:sqlite`) em `dados/midara.db`, pelo `colecao<T>()` de
  `src/data/banco.ts`. Nada de pacote de banco externo.
- Projeto convertido de JavaScript em 24/11/2026, a pedido do dono.

## Regras do projeto

### 1. Toda mensagem do bot vai em container (Components V2) — SEM EXCEÇÃO

Sempre que o bot mandar qualquer coisa num chat (canal, resposta de comando, resposta de botão,
efêmera, DM, aviso de erro, log), a mensagem é **um container** (`MessageFlags.IsComponentsV2`),
montado com o kit `src/ui/container.ts` e no padrão da skill `container-discord`.

- Nunca `content` solto, nunca `embeds`: com a flag V2 o Discord recusa os dois, e sem ela a
  mensagem sai fora da identidade visual.
- Erro e aviso curto também: `cartao("aviso", [aviso("erro", "…")])`.
- Pedido do dono do servidor (24/11/2026). Vale para qualquer código novo e para script avulso
  que poste mensagem.

### 2. Sistemas: primeiro descrever, depois desenvolver

Cada canal de sistema ainda não desenvolvido recebe uma mensagem (em container) explicando
**como o sistema vai funcionar**. Só implementar um sistema quando o dono pedir.

Já funcionam (24/11/2026):
- **Tickets** (`src/sistemas/tickets.ts`, molde do Umamusume): painel no 🎫・suporte com Denúncia, Ficha,
  Parceria e Dúvida (o dono preferiu a denúncia ali, sem canal próprio); cada caso é um tópico privado,
  aviso no 🚨・denúncias da staff, um caso aberto por pessoa. Precisa do bot ligado (`npm start`).
- **Sugestões em fórum**, com tags de status e post-tutorial fixado e trancado.
- **Cargos e cores**: pela Integração nativa (`npm run comunidade`), sem bot. A pergunta "Como vai ser a vida do
  seu personagem?" (estudante, trabalhador, morador...) **saiu** (pedido do dono, 26/11/2026: isso vem dos sistemas);
  a seção VIDA NO RP não é mais autoatribuível. A **ficha aprovada** dá 🧳 Visitante, Membro e as divisórias
  (`BASE_DO_PERSONAGEM` em `comunidade.ts`, por `devolverCargos`), já que o personagem começa sem nada.
- **Localização e viagem** (`src/sistemas/viagem.ts` regras, `viagem-telas.ts` telas, 25/11/2026, decidido com o dono):
  cada personagem está numa cidade (sem registro = a cidade escolhida na ficha, pedido do dono; sem ficha, Hanazono) e **só vê a categoria dela** (o bot troca o cargo `loc_`;
  a escola segue a cidade: Hanazono → Escola Técnica, Tokyo → Universidade). Distância: perto (mesma região), longe
  (Kanto ↔ Kansai), muito longe (↔ Sapporo). Tabela aprovada: trem 10/20/35 min M¥ 50/380/750 (Passe de trem vale
  qualquer trecho; M¥ 430, comprado no botão 🎟️ Passe de trem de toda bilheteria: a loja da Estação, que só vendia
  ele, saiu a pedido do dono em 26/11/2026), ônibus 15/35/60 M¥ 30/230/440, táxi 8/25 M¥ 500/5.000 (não vai a Sapporo), bicicleta 25 min grátis
  (só perto), moto e carro 8/22/45 com combustível 40/110/230 e 65/190/380. **Públicos só na bilheteria** (cartão fixado
  dos canais de transporte; a passagem vai para o caixa da Estação); **veículo próprio** pelo /perfil ou /celular →
  MiMap (combustível → reserva). Moto leva 1, carro 4, táxi 3: convite no canal com "✅ Embarcar". A viagem demora
  minutos reais (em trânsito, nenhuma cidade aparece; a rotina de 30 s faz chegar). Estações novas em Hanazono e
  Yokohama. **Modelos** (pedido do dono, `MODELOS` em `viagem.ts`): cada um muda velocidade (× tempo), consumo (×
  combustível) e lugares. 🏍️ **Moto Kaze** (Osaka): scooter 5.250 (não vai a Sapporo), moto urbana 13 mil, esportiva 30,5
  mil. 🚗 **Minato Motors** (Yokohama): compacto 35 mil (3 lugares), sedã 61,5 mil (4), minivan 79 mil (6), esportivo de luxo
  220 mil (2, o mais rápido). 🛫 **Hangar Haneda** (Tokyo): helicóptero 700 mil (3) e jato 1,75 milhão (8), que **chegam na
  hora** e pagam **manutenção semanal** da conta (3.750 / 10 mil; sem saldo, ficam parados até pagar). As três são empresas
  com minigame (Diagnóstico de carro e de moto; Inspeção antes do voo). Banner por categoria: motos, carros, luxo. A bicicleta
  é no Shopping. Veículo não ocupa a mochila. Arte dos 9 modelos no ar (lote 16). `/admin viagem ver|levar|cancelar`.
  **Telas em imagem** (`src/ui/viagem-imagem.ts`, pedido do dono, 27/11/2026): o destino (bilheteria e veículo) é o mapa do MiMap
  com o pino "você" e linhas até as cidades, ao lado da tabela tempo/custo por transporte (até 3 colunas; veículos: os que chegam
  a mais cidades), passes e saldo; confirmar a viagem mostra um **bilhete** (origem → destino, tempo, custo, lugares, distância).
  **🪟 Janela do passageiro** (`src/ui/janela-imagem.ts`, pedido do dono, 27/11/2026: a "tela de loading" da viagem, SEMPRE de lado,
  "olhando pela janela do passageiro"): GIF em loop ao partir, no 🪟 Olhar pela janela (`via:j`, também no `/perfil` em viagem) e no
  lugar do "já está viajando". A paisagem passa em camadas e segue o progresso (cidade de saída com o marco dela, caminho pela
  distância: bairro / arrozais e Fuji / mar, túnel do trem e neve de Sapporo, cidade de chegada), o céu pela hora de Brasília; a
  moldura é a de cada transporte (trem, ônibus, táxi com taxímetro, 4 carros, bicicleta, moto/viseira, helicóptero, jato). A arte
  do interior vem do lote 42 (`assets/janela/<nome>.png`, vidro transparente; o horizonte sai da janela da arte); sem ela, a
  moldura desenhada por código. **Céu e o que passa perto** (lote 47, pedido do dono, 29/11/2026: "faltam assets, sol, postes, estrada"):
  sol, pôr do sol, lua e 3 nuvens em `assets/janela/ceu/`; poste de rua, mastro do trem, mureta e o chão da frente (trilho, rua,
  estrada no caminho, beira-mar, neve) em `assets/janela/perto/`, tingidos pela hora como as paisagens; postes a cada 500 px; os fios
  continuam por código. Sem a arte, o desenho de código.
  **Ciclo do dia** (mesmo pedido): à noite ~55% das janelas da arte acendem (18% no pôr do sol; `acenderJanelas`: vidro azul fechado
  pelo contorno, sorteado pela posição) e o interior escurece de leve (`TINTA_DE_DENTRO`). **Inverno** (dezembro a fevereiro no Japão,
  `estacaoDa`; `VistaDaJanela.estacao` para o futuro chat do clima mandar): usa `fundo_/meio_<cena>_inverno` e o chão de neve quando
  a arte existe, senão a de sempre. As de inverno de hoje saem das artes do lote 44 por script (`npm run inverno` =
  `scripts/gerar-inverno.ts`: cerejeira e verde viram neve, neve nos topos; não sobrescreve sem `--refazer`); o pedido ao Codex
  (lote 48) está pronto para trocar por arte própria.
  **🚆 Chat da viagem** (`src/sistemas/viagem-chat.ts`, pedido do dono, 27/11/2026: "um chat temporário para vocês durante a viagem"):
  ao partir (menos aeronave), o bot abre um **tópico privado** no 🚆・vagões (categoria 🚆 EM VIAGEM, perfil "viagem": só quem tem o
  cargo **🚆 Em viagem** vê; o bot dá e tira junto com os `loc_`, `cargosDeLocal`) com quem viaja junto; a janela vai PÚBLICA para
  todos do tópico (pedido do dono, 27/11/2026): uma NOVA quando muda o trecho (rotina de 30 s; a anterior é apagada) e a cada 🪟 Olhar
  pela janela de quem viaja (no tópico ou no /perfil; `janelaNoVagao`); o RP lá **vale XP** (`canaisDeRP` inclui o perfil "viagem"); na chegada, a janela
  de chegada e o tópico tranca. **👥 Em grupo** no trem e no ônibus (`partirEmGrupo`, `GRUPO_MAXIMO` 8): o convite no canal tem
  "Entrar: carteira / conta / Passe", **cada um paga a sua** na partida, quem não pode fica; o táxi segue como carona (quem chama paga).
- **Ficha** (`src/sistemas/ficha/`, 25/11/2026, molde do Umamusume): painel só de botões no
  📝・criação-de-fichas → tópico privado por capítulos (identidade, **sexo** (Masculino/Feminino/Intersexo) e **gênero** (Homem/Mulher/Não binário/Gênero fluido/Agênero) num capítulo só, com cis/trans CALCULADO pelas duas respostas (pedido do dono, 26/11/2026; o "gênero" antigo migra ao ligar), origem OC/outra obra, aparência,
  personalidade e história, cidade, 🎲 raça, idade pela raça, 🎲 atributos), staff analisa no
  📥・análise-de-fichas (aprovar, pedir ajustes por parte com motivo, recusar), edição de ficha
  aprovada, 🎭・aparências-em-uso com inatividade de 14 dias. Tópico parado há 2 h some e "Criar" retoma
  de onde parou; quem sai do servidor e volta recebe de volta o tópico (criação) ou os cargos (ficha
  aprovada: ela nunca é apagada por sair). Raças, chances e faixas em
  `src/data/racas.ts` (decididas com o dono; não mexer sem pedir). Dom/poderes ficam para o sistema
  de poderes.
  **Traços e lore das raças** (pedido do dono, 26/11/2026): cada raça tem **2 vantagens e 1 desvantagem** com efeito (`vantagens`,
  `desvantagem`, `Efeito` em racas.ts; `efeitoDe(u)` em `src/sistemas/tracos.ts`), lidas por XP de RP (progresso), preço nas lojas
  (`conta(..., u)`), vida máxima, afinidade ganha (dos dois do par), tempo de viagem (`cotarPara`), segundos de minigame (motor) e
  o gasto do corpo (`gastar(..., fator)`). **QUANTO MAIS RARA, MAIS FORTE** (regra do dono, 27/11/2026, vale para todo ajuste
  futuro; o teste `tests/racas.test.ts` confere): comum (Humano, 75%) atributos somam 12 e combate +2; raras (Elfo, Feérico, Demi, **Slime**, 5%) 14
  e +3; raríssimas (Anjo, Demônio, 2,5%) 17 e +5; vantagens crescem e desvantagens encolhem com a raridade. Humano +10% XP, −5% nas
  lojas / −5 vida ・ Elfo +4 s Mental, +3 s Destreza / −5 vida ・ Feérico +25% afinidade, viagem 25% mais rápida / energia 1,15× ・
  Demi-humano +4 s Corpo, +15 vida / fome 1,15× ・ 🫧 Slime (pedido do dono, 02/12/2026; sem dom) +15 vida, +3 mochila / sede 1,15× ・ Anjo +5 s Social, higiene 0,4× / +5% nas lojas ・ Demônio +25 vida, energia 0,7× /
  −10% afinidade. As fichas antigas foram levadas aos iniciais novos uma vez (`migrarRacasPorRaridade`: atributos + a diferença,
  potencial no mesmo lugar da faixa). **Lore** (`lore`: origem, no Japão de hoje,
  aparência, 3 ganchos de RP) no guia 🧬 Raças (grupo Começo). **Híbridos** herdam a 1ª vantagem de cada pai e uma das duas
  desvantagens (fixa por par). Linhagens (sub-raças): o dono não quis.
  **Cartas das raças** (`src/ui/racas-imagem.ts` + `src/sistemas/carta-da-raca.ts`, 27/11/2026): a etapa 🎲 da ficha mostra a
  **vitrine** das 6 e a revelação ("Você é Elfo!") é a **carta** (moldura pela raridade como a do Premium, lore, traços, atributos
  até o teto, combate, ideias de RP; híbridos também). Tudo lido de racas.ts.

- **Aniversários** (`src/sistemas/aniversarios.ts`, 25/11/2026): canal só de botões (marcar dia e mês,
  próximos, tirar), parabéns à meia-noite de Brasília com o cargo 🎂 Aniversariante por 24 h, lista do
  mês no dia 1º, uma comemoração por pessoa por ano.

- **Perfil e mochila** (`src/sistemas/perfil.ts`, `src/sistemas/mochila.ts`, 25/11/2026; tela que troca o perfil no lugar (Hoje,
  Acessórios, Relações) termina com **↩️ Perfil**, `botaoDoPerfil()` = `perfil:voltar[:<dono>]`, pedido do dono 27/11/2026; essas
  telas são imagens DEITADAS de 1200 de largura como a do perfil, `src/ui/painel-kit.ts`: imagem alta o Discord encolhe): `/perfil`
  mostra (só para quem usou) a ficha aprovada em **imagem**, estilo **diário scrapbook** (`src/ui/ficha-imagem.ts`, pedido do dono
  26/11/2026: caderno quadriculado na cor pessoal, aparência em polaroid com fita washi, adesivo do nível, título e a barra de XP,
  post-it dos atributos em bolinhas cheias = atual / vazadas = potencial, post-it "como estou" com o corpo e os efeitos, e
  etiquetas de onde está, emprego e estudos; o texto do container só traz o que a imagem não mostra) com o
  botões 🎒 Mochila e 💎 **Patrimônio** (`src/sistemas/patrimonio.ts`, pedido do dono 26/11/2026: a mochila é o que o
  personagem CARREGA; o patrimônio é o resto: 💴 carteira, conta e investido (conta e investido só o dono vê, e o total
  estimado), 🏠 imóveis (moradias, onde é morador, quarto do hotel), 🚗 veículos (guardados como item, mas **fora das telas
  da mochila**) e 🌟 experiência (XP acumulado, XP profissional, empregos e estudos; o nível fica no /perfil). A tela é uma **imagem de vitrine**
  (`src/ui/patrimonio-imagem.ts`, pedido do dono 26/11/2026): caixinhas do dinheiro, cartões dos imóveis (ícones dos
  cômodos, selo Dono/Morador/Hóspede/Sem luz), cartões da garagem com a arte do modelo e a faixa de experiência; o **fundo
  é a melhor moradia onde vive** (`fundoDoPatrimonio`: rua ao anoitecer, apartamento, jardim da casa, salão da mansão); imóvel e veículo valem o preço de
  compra). Itens entram pela equipe (`/admin mochila dar`); o jogador **descarta** pelo
  botão da mochila e passa a outro jogador com **`/dar`** (presente com vários itens, Mi-Yens e bilhete:
  `montagem.ts` + `trocas.ts`; o outro aceita) e **`/trocar`** (**mesa de troca** ao vivo no canal, `mesa.ts`:
  os dois montam, ✅ Pronto que qualquer mudança desmarca, revisão final com Mi-Yens por extenso, troca
  numa transação). Tudo vira transação; o que é comum aos dois fica em `oferecer.ts`. **Dinheiro (Mi-Yens, M¥) é campo próprio, não item: é
  IMPOSSÍVEL criar ou sumir com ele** (pedido do dono). Só muda de mão por `transferir`/`trocar`; nenhum item
  pode ter nome de dinheiro; não se descarta. Todos começam com M¥ 0: a origem fica para a economia.
- **Catálogo de itens** (`src/data/itens.ts`, 25/11/2026). Regra do dono: **todo item tem uma função que é
  mecânica com código** (nada de item enfeite). Categorias: comida, bebidas, saúde, celulares, presentes,
  especiais. Vestuário (Social), veículos (patrimônio) e móveis (casa) ficam para os sistemas deles. Todo item
  tem **ID fixo**; a equipe **só dá item do catálogo** (`/admin mochila dar usuario item`, o item pelo autocompletar do
  catálogo): **ninguém cria item pelo comando**. A mochila mostra uma categoria por vez (menu +
  páginas), cada uma com emoji próprio; item antigo sem ID cai em "Outros". Efeito de sistema que ainda não
  existe fica descrito e liga quando o sistema chegar.
- **Afinidade e efeitos de comida** (`src/sistemas/afinidade.ts`, `buff` em `src/data/itens.ts`, 26/11/2026, pedido do dono): a
  **afinidade** é do PAR (0 a 1.000 = 10 corações) e sobe quando um dá ao outro, pelo **/dar**, um item com `afinidade`; **2
  presentes por semana** de quem dá para quem recebe (os mais valiosos contam; semana de domingo, Brasília); no **aniversário** de
  quem recebe vale o dobro e fora do teto; não cai com o tempo; aparece no `/perfil` de quem você olha e na conversa do MiChat.
  **Buff** de comida/bebida: `xp` (+% de XP de RP) ou `minigame` (+segundos por rodada em todo minigame), com prazo em horas;
  um de cada tipo por vez, vale o mais forte (`buffXp`/`buffMinigame` nas necessidades). Leva de itens (26/11): 24 comidas, 22
  bebidas e 17 presentes novos, nas lojas que combinam; os buffs só nos caros (pêssego, melão premium, caranguejo, unajū, katsu
  sando, matcha e sakura latte, café coado). Arte no ar (lote 34, 27/11/2026).
- **🎟️ Lazer** (`src/sistemas/lazer.ts`, jogos em `minigames/jogos-lazer.ts`; pedido do dono, 27/11/2026: os lugares que eram só cenário
  ganham mecânica). O cartão fixado de 12 lugares vende a ENTRADA (carteira, senão a conta). **Os 12 são EMPRESAS** (pedido do dono,
  29/11/2026; `empresaDoCanal`): emprego pelo MiJobs, a entrada vai **70% para o caixa** e 30% para a reserva (como as lojas), e cada
  um tem o seu minigame de TURNO com cena no balcão (`minigames/jogos-entretenimento.ts`, chave = id da empresa: onsen o banho certo,
  mirante o passeio, aquário a hora da ração, zoológico o recinto, karaokê a sala, boliche o balcão, fliperama a troca de fichas,
  patinação o aluguel, Yumeland a bilheteria, bar o drinque do cliente, cinema a sessão, todos `pedidoDoJeitoDele`; 🪩 clube = **a
  porta**: idade 20+, roupa e lista VIP, nascimento a calcular no cargo do meio e nome parecido na lista no topo). Cenários do
  lote 52 no ar. **Opcional da noite** (mesmo pedido): no bar 🍸 "O seu drinque" (o barman dita pelo gosto) e no clube 🪩 "Siga a batida"
  (decorar os passos do DJ, a tela do fliperama com `tema`). **O drinque se monta na tela** (pedido do dono, 29/11/2026: "tipo
  Picrew"): no bar (trabalho e opcional), o copo no balcão muda a cada escolha (`src/ui/drinque-imagem.ts`: o serviço troca o copo e o
  gelo, base e mistura pintam o líquido, a mistura põe a guarnição de `assets/minigames/sprites/guarnicao_*.png`); a cena sem o copo
  fica guardada por rodada e só o copo é colado (`objeto`/`chaveDaBase` no balcão). **Montar vendo no trabalho também** (pedido do dono, 29/11/2026:
  "da pra colocar isso no trabalho"; `src/ui/montagem-imagem.ts`, `objeto` no molde): 🧋 bubble tea (chá e sabor pintam o copo,
  pérolas no fundo, completo = selado com canudo), ☕ cafeteria (o tamanho troca xícara/caneca/copo de vidro, a bebida a cor, o leite a
  espuma, a calda por cima), 🍰 confeitaria (andares pelo tamanho, massa com recheio em faixas, cobertura que escorre, frutas no topo),
  🍜 ramen (caldo, massa pela grossura, cobertura) e 💐 floricultura (a flor e o embrulho). Peças com forma própria (7 flores, 4
  coberturas do ramen, 2 frutas do bolo) em `assets/minigames/sprites/` (lote 56); o teste confere que cada opção muda a peça.
  Os outros do molde (lanchonete, restaurante, izakaya, galeria, boutique...) o dono pode pedir depois. O opcional tem o **Bartender Yoru**
  (`clientes/barman.png`) e um drinque da casa com nome por rodada, chave `<lugar>:drinque|batida` (`OPCIONAIS_DA_NOITE`); quem entrou hoje
  joga UMA vez (`comecarOpcional`) e o placar soma `BONUS_DO_OPCIONAL` (5/3/1/0 pontos) ao +% de XP da entrada; não jogar não tira
  nada. Botão no ingresso e no cartão fixado. Pelo tipo:
  🧖 **Relaxar** (onsen, mirante, aquário, zoológico) recupera energia e higiene; 🎮 **Diversão** (karaokê, boliche, fliperama,
  patinação, Yumeland) abre um minigame no modo "lazer" do motor e o placar dá XP (Excelente 80 ... Mal 0); 🌙 **Noite** (bar,
  clube, cinema) dá +% de XP de RP por horas (vale o mais forte). **Em dupla** (com alguém na mesma cidade): paga as duas entradas,
  é um CONVITE no canal que a outra pessoa ACEITA (quem convidou paga as duas), o efeito dobra para os dois e marca um encontro ali (conta só com a troca de RP, abaixo). Aceito, o convite vira o ingresso PÚBLICO dos dois e, na diversão, o jogo é **coop no canal** (pedido do dono, 27/11/2026: antes só quem aceitou via e jogava): mensagem pública, quem convidou joga as rodadas 1 e 3 e quem aceitou a 2 (`vezDe`, ids `lazj:mg:<quem convidou>:…`, a partida no nome de quem convidou), melhor tempo e margem dos dois, XP dobrado aos dois. **Jogos da diversão refeitos** (mesmo dia, "têm que fazer sentido"; `jogos-lazer.ts`, cada rodada uma situação nova, só botões e menus): 🎤 Siga a letra (trechos na ordem, um é de outra música), 🎳 O spare (sobram pinos, a mira que derruba mais; a bola leva a coluna e as vizinhas), 🕹️ Combo do chefão (decorar, cresce 4/5/6), ⛸️ O programa (salto + giro + passos com o total e a pista da técnica, uma solução só), 🎡 Tiro ao alvo (3 alvos no meio dos parecidos). Uma entrada por pessoa por lugar por dia; precisa estar na cidade; bar e clube
  20+. Missão diária "Divirta-se num lugar de lazer". `/admin-mundo lazer liberar`. Guia 🎟️ no grupo Mundo. **Pets: depois**
  (decisão do dono; a Ração do Pet Shop espera por eles).
- **💞 Relacionamentos** (`src/sistemas/relacionamentos.ts` regras, `relacionamentos-telas.ts` telas `rel:*`; decidido com o dono em
  26/11/2026; fase 2 = família, árvore, filhos, troca de personagem e híbridos). A barra é a **afinidade** do par; além dos presentes
  sobe com ✍️ **RP juntos** (mesmo canal em até 10 min, `rpNoCanal` no `registrarRP`), 🌸 **encontros** e 💬 **MiChat**, cada fonte com
  teto por dia (`somarAfinidade`, `TETO_POR_DIA` em afinidade.ts). **Status** do par, um passo por vez e cada um é um PEDIDO aceito:
  🤝 Amizade → 💓 Interesse (200) → 💑 Namoro (400) → 💍 Noivado (700 + gasta a 💍 Aliança de quem pede) → 💒 Casamento (900 + 3 dias de
  noivado; notícia no MiNews). **Poliamor permitido com consentimento**: Namoro+ com outra pessoa precisa do sim dos parceiros Namoro+
  que os dois já têm. Terminar: romance volta para Amizade e a afinidade cai 200. Amizade 600+ = 🫶 Melhores amigos. **Encontro**:
  convite para um lugar da cidade de quem convida (os dois precisam estar nessa cidade e parados); aceito, vale 2 h; **confirmação e interação dos dois** (pedido do dono, 27/11/2026): no lugar, um RESPONDE ao outro em até 10 min, `TROCAS_DO_ENCONTRO` = 3 vezes (A, B, A, B) = +60 de afinidade e +10% de XP por 3 h
  para os dois. **Ships**: casal (Interesse+) tem nome de ship (gerado, os dois mudam); **torcida**: qualquer um shippa qualquer par
  (menu de usuário no 💞 Relação) e há ranking. Avisos pelo MiChat (mensagem do sistema). **Momentos em imagem** (`src/sistemas/momentos.ts`
  + `src/ui/momento-imagem.ts`, 27/11/2026): pedido enviado, o último sim (status novo; casamento com o arco de flores), convite e
  encontro marcado (corações das respostas) aparecem como cartão com os dois retratos; o casamento e o nascimento viram a FOTO da
  notícia automática do MiNews (`momento` na notícia, desenhada pela rotina antes de postar). Telas: `/perfil` → 💞 Relações (as suas,
  pedidos, convites) e o `/perfil` de alguém → 💞 Relação. `/admin-mundo relacao ver|status|afinidade`. Guia 💞 no grupo Social.
  As duas telas são **imagens** (`src/ui/relacoes-imagem.ts`, 27/11/2026): 💞 Relações em cartões (retrato, status, 10 corações,
  ship; 9 na tela em 3 colunas, o resto no menu; pedidos e convites na caixa "Esperando a sua resposta" em cima) e 💞 Relação = os dois
  retratos, o coração com a afinidade, a **escada** do status, as notas e, para noivos/casados ou quem tem filho junto, **A família de
  vocês** (sobrenome, filhos, filho esperando e a gestação com a barra dos 7 dias; `familiaNaImagem`).
  **Fase 2, família** (`src/sistemas/familia.ts`; decidido com o dono): a família é só a **árvore** (coleção "arvore": nó = usuário,
  ou "npc:<id>" para personagem antigo; guarda os pais; filhos, irmãos, avós, netos e o lado do cônjuge (sogros, cunhados, enteados: `parentesDe`) saem deles; tela 🌳 em imagem) e o **sobrenome**
  (o casal casado escolhe; o filho nasce com ele). 👶 **Filho**: noivos ou casados, **com alguém de sexo masculino e alguém de sexo
  feminino, ou com alguém intersexo** (decisão do dono); um pede e o outro aceita, 7 dias reais
  (`nascimentos`, rotina de 10 min), nasce uma **vaga de filho** com a raça de `racaDoFilho` (mesma raça, ou **híbrido**: Meio-X,
  anjo + demônio = Nefilim, outros "X-y"; atributos na média dos pais para cima; chave "hibrido:a+b", resolvida em `racaPorChave`; pai ou mãe híbrido passa um dos dois lados, sorteado).
  🔄 **Troca de personagem** (o ÚNICO jeito de mudar de personagem/raça): nível 10+ assume a vaga (`criarFichaDeFilho` em
  ficha/fluxo.ts, raça fixa, só o potencial é sorteado, `Rascunho.filho`). **A mãe** (`maeDoCasal`: sexo feminino; senão quem é
  intersexo; os dois intersexo, quem aceitou) fica na gestação e na vaga: se o casal se **separar**, a gestação CONTINUA, mas só a mãe
  assume o filho (`soAMae`). A ficha passa pela **análise normal** e, NA APROVAÇÃO (depois de publicar o cartão da ficha nova),
  `trocarDePersonagem` faz o antigo virar NPC na árvore, cobra 10% de imposto sobre carteira + conta (para a reserva) e limpa o
  resto pelo reset (`resetarDados` com `manter`: dinheiro, imóveis, árvore; da mochila só os veículos). Antes do imposto, os
  **investimentos viram dinheiro** e a **dívida do empréstimo é paga pelo espólio** (só o que sobrar passa); a cidade do antigo não passa
  (o filho começa na cidade da ficha).
  Itens, nível, emprego, estudos e relações não passam; o filho não recebe o inicial. Os posts do MiGram do antigo passam para o NPC com o nome dele (`nomeDoAutor`).
  **O sim dos pais** (pedido do dono, 27/11/2026: "para ser algo divertido para os pais"): para assumir, quem quer pede (💌 Pedir aos
  pais) e os pais que ainda jogam aceitam ou recusam pela caixa de 💞 Relações (`quemAprova`, `pedirParaAssumir`, `responderAssumir`);
  separados, só a mãe; aceito, a vaga fica `liberadaPara` a pessoa e a ficha do filho abre (`criarFichaDeFilho` confere).
  🌳 Árvore, 👶 Filhos esperando, 👶 **Assumir um filho** e 🏆 Ships são **imagens deitadas** (`src/ui/familia-imagem.ts`, 27/11/2026):
  gerações em faixas ligadas POR PAPEL (`ligacoes`: os pais ligam a você e aos irmãos, os sogros ao cônjuge; 💞 entre o casal), cartões
  das vagas (até 6), a confirmação com o filho (raça, atributos de começo → máximo, traços) e a **herança em números** (dinheiro,
  empréstimo pago pelo espólio, imposto, o que o filho recebe, imóveis/veículos; botão travado se não pode) e o pódio dos ships.
- **Acessórios** (`src/sistemas/acessorios-dados.ts` dados e contas, `acessorios.ts` equipar/tirar/limpar e a tela 🎀; pedido do
  dono, 26/11/2026: "só acessórios, 3 espaços", sem roupa). Cada um tem **estilo** (👔 Formal = Social, 🏃 Esportivo = Corpo, 👓
  Intelectual = Mental, 🛠️ Trabalho = Destreza) e **tier** (`TIERS_DE_ACESSORIO` em itens.ts: ☆ Comum +1, suja 1,5× ・ ✦ De marca +1, 1× ・
  ❀ Grife +2, 0,7× ・ ♛ Luxo +3, 0,4×, lendário = 1 no estoque), com uma **marca** por estilo e tier (`MARCAS`). 28 itens, de M¥ 230 a
  81,5 mil. O bônus **conta em TUDO** e **passa do potencial** (pedido do dono): `atributoDe(u, atributo)` = ficha + acessórios limpos,
  até +3 por atributo; usado nos requisitos de vaga, minigames, entrevista/vestibular, cozinha, vida máxima e espaço da mochila (subir
  ponto continua pela ficha). **Sujeira** 0-100 sobe com o esforço do corpo × o tier (`sujarAcessorios` em `gastarAgora`); 70+ = sem
  bônus. **Limpar**: 🧺 **Lavanderia Bolhas** (Hanazono, empresa nova com emprego e minigame "A etiqueta"), M¥ 75 por peça,
  para o caixa dela, pelo botão do cartão fixado; ou grátis em casa (mora lá, na cidade, 🚿 Banheiro 2+, com luz). **Lojas**: comuns
  no Shopping, Boutique, Academia, Livraria e Games; de marca e grife na 👗 **Boutique Harajuku** (Tokyo, social), 🎮 **Games de
  Akihabara** (Tokyo, destreza), Academia Polaris e Livraria Kotonoha; o luxo só na 💎 **Galeria Midōsuji** (Osaka, na Avenida
  Midōsuji). As 3 lojas novas são empresas com minigame. Equipar pelo botão 🎀 do item na mochila ou `/perfil` → 🎀 Acessórios; o
  perfil mostra o bônus. `/admin mochila limpar-acessorios`. Guia 🎀 Acessórios. Arte no ar (lote 35, 27/11/2026).
  O menu de lojas do MiMarket segue a rolagem (passaram de 25).
  **Bônus pequenos** (pedido do dono, 27/11/2026; `EFEITO_DO_ACESSORIO` em itens.ts, `efeitoDosAcessorios`): além do atributo, cada
  acessório LIMPO dá, pelo estilo e crescendo com o tier (pontos 1/1/2/3, % 1/2/3/5): 👔 Iniciativa + afinidade, 🏃 Ataque (+Esquiva
  do ✦ em diante) + corpo gasta menos, 👓 Foco + XP de RP, 🛠️ Precisão + segundos em todo minigame. Entram pelo `efeitoDe` (raça +
  acessórios), então todo sistema que lia o traço da raça já soma.
- **⚔️ Status de combate** (`src/sistemas/combate.ts`, `STATUS_DE_COMBATE` em racas.ts; pedido do dono, 27/11/2026: a BASE do
  combate, ainda sem lutas): Ataque (Corpo+Corpo), Defesa (Corpo+Destreza), Precisão (Destreza+Destreza), Esquiva (Destreza+Mental),
  Foco (Mental+Mental, base dos poderes) e Iniciativa (Destreza+Social), pelos atributos que VALEM; somam os pontos da raça
  (`combate` em cada raça, pela raridade: Humano +2, raras +3, raríssimas +5 no total; híbrido = média) e dos acessórios; os debuffs do corpo tiram (`penalidade`).
  No `/perfil` só o botão (a linha com os números saiu, pedido do dono 30/11/2026), guia ⚔️ Combate (grupo Personagem). As lutas e os poderes vêm depois e leem daqui.
  Botão **⚔️ Combate** no `/perfil` (`perfil:combate:<dono>`, `src/sistemas/combate-tela.ts` + `src/ui/combate-imagem.ts`, 27/11/2026):
  o **hexágono** (tracejado = base, cheio = agora) e a conta base + raça + acessórios − corpo = total, o mesmo de `statusDeCombate`.
  A tela 🎀 é uma **imagem** (`src/ui/acessorios-imagem.ts`, pedido do dono 27/11/2026): os 3 espaços como vitrine (faixa do tier,
  arte, marca, bônus do estilo, barra de sujeira; sujo = carimbo SUJO e bônus riscado) e o bônus de agora nos 4 atributos.
- **📅 Hoje, missões e conquistas** (`src/sistemas/hoje.ts` tela, `missoes.ts` regras; pedido do dono, 26/11/2026, da revisão dos
  sistemas): a tela **Hoje** (`/perfil` e a tela inicial do `/celular`) junta agenda (turnos, aulas, parcela, contas, obras, fome/sede,
  com o que está vencido em destaque), **missões** (3 do dia e 2 da semana, sorteadas por pessoa só entre as possíveis; cada sistema
  chama `registrarAcao` quando a coisa acontece: rp, turno, turno_bom, aula, presente, cozinhar, capricho, compra, viagem, post;
  🎁 Resgatar dá XP e Mi-Yens da reserva, numa transação), **55 conquistas** (pedido do dono: 50+; escada por ação e por nível,
  `cq`/`nv` em missoes.ts; o TOPO de cada escada leva ~1 ano de jogo ativo, pedido do dono: RP 7.000, turnos 300, compras 700,
  cozinha 300, viagens/presentes/capricho 150, posts 100; os 15 ids antigos não mudam; a tela agrupa por `GRUPOS_DE_CONQUISTA` com os selos e a próxima, porque a
  lista inteira passa dos 4000 caracteres; o `/perfil` NÃO mostra conquistas (pedido do dono, 27/11/2026: não lotar); mais **26 marcos** de momento (e, desde 02/12/2026, 📨 **convites**: "Convidando amigos" 1 / "Formando grupos!" 5 / "Influencer" 10 amigos que chegaram ao nível 3, `src/sistemas/convites.ts` lê os usos dos convites do servidor na entrada, só a 1ª entrada conta, coleção "convites" protegida, o bot precisa de Gerenciar servidor; o 10 dá o 🌟 **Dote especial Influencer** (`DOTES_ESPECIAIS`: vale sempre, fora dos espaços, +15% afinidade e +2 s em Social); e 🏆 **O Começo / Início do fim / O Fim?** = 1, 50% e 100% de TODAS as conquistas (as de convite e as três incluídas; `REGRAS_DA_COLECAO` em marcos.ts); Onyra 100/300/600 e 20/400/1.000),
  pedido do dono: amizade, namoro, noivado, casar, ter filho, trocar de personagem, emprego, promoção, CEO, dois empregos, diplomas,
  apartamento/casa/mansão, veículo, aeronave, primeiro milhão, Ginga, investir, quitar empréstimo, acessório de luxo, 3 acessórios:
  lista em missoes.ts (`marco`), regras em `src/sistemas/marcos.ts` (`REGRAS_DOS_MARCOS`, ligam ao abrir a tela Hoje e ficam para
  sempre); `m_troca` e `m_quitou` são dados na hora por familia.ts e emprestimos.ts),
  a tela Hoje é uma **imagem** deitada (`src/ui/hoje-imagem.ts`, 27/11/2026: agenda com o vencido em vermelho e missões com barra e
  recompensa; SEM corpo/atributos, que já estão no /perfil; o id leva a origem, `hoje:ver:c` do celular, para o Voltar certo), as
  🏅 **Conquistas** em imagem (visão geral por grupo + menu "Ver um grupo": cada conquista com como ganhar, Onyra e progresso),
  🍙 **Consumo rápido** e o **resumo do dia por DM** (DESLIGADO por padrão; quem liga recebe uma DM por dia a partir das 10h, só com
  pendência: a regra "notificação só no celular" continua para quem não ligou). **Conforto** (mesma revisão): 🧥 **conjuntos de
  acessórios** (3, salvar e trocar com um clique), 🔁 **Comprar de novo** no balcão e no MiMarket (a última compra de cada loja) e o
  MiBank e os investimentos respondem ao clique ANTES de desenhar a imagem (3 s do Discord). **Bicos** para o novato: o dono quer
  como está por enquanto.
- **Espaço da mochila** (pedido do dono, 25/11/2026): cada UNIDADE ocupa 1; espaço = **10 + 2 por Corpo** + a maior bolsa
  (👜 Bolsa +4, Mochila escolar +8, 🧳 Mala de viagem +12; só a maior conta e bolsa não ocupa; vendidas no Shopping).
  Encher além do espaço é bloqueado (comprar, /dar, /trocar, equipe dar item); quem já passou pode tirar coisas.
  `semEspaco()` em `mochila.ts`. Arte das 3 bolsas no ar (lote 15).
- **Corpo do personagem** (`src/sistemas/necessidades.ts`, 25-26/11/2026, decidido com o dono): ❤️ **vida**, 🍙 fome, 💧 sede,
  ⚡ energia e 🧼 **higiene**. Fome, sede, energia e higiene vão de 0 a 100 e **caem só com ATIVIDADE** (pedido do dono, 26/11/2026;
  a queda com o tempo segue no código, `QUEDA_LIGADA = false`): RP que dá XP (esforço = o XP ganho, `registrarRP`), turno que
  valeu (120; meio período 60, `encerrarTurno`) e estudo (100, quando os estudos chegarem); por esforço fome −0,10, sede
  −0,14, energia −0,12, higiene −0,08 (`GASTO_POR_ESFORCO`). **Vida máxima = 80 + 5 por Corpo + 2 por nível acima do 1**
  (guarda-se o `dano`, então subir de nível/Corpo aumenta a vida junto); cai com atividade em fome/sede 0 (o que faltava
  sai da vida) e doente (0,05 por esforço); volta com Curativo +15, Kit de primeiros socorros +50 e descanso (30% do máximo,
  uma vez a cada 8 h). **Descansar** (casa, hotel, dormitório) enche energia e dá banho (higiene 100). Itens de higiene
  (Lenço umedecido +20, Desodorante +35, Kit de higiene +60; Farmácia e Mercado; arte pedida no lote 28). Debuffs: abaixo
  de 25 Fome/Sede/Cansaço (−1) e **Mal cheiroso** (−1 em Social); em 0 Inanição/Desidratação/Exaustão (−3) e **Imundo(a)**
  (−3 em Social, **não trabalha**: nem ponto nem entrevista); vida abaixo de 25% **Ferido(a)** (−2), em 0 **Inconsciente**
  (não trabalha nem viaja; dá para ser levado de passageiro); 24 h com fome, sede ou higiene em 0: Doença (só Remédio
  cura). Comer, beber, se limpar e curar pelo **🍽️ Consumir** da mochila (transação). Barras na mochila, no `/perfil` e na
  tela inicial do Celular Ginga. `penalidade(n, vidaMax, atributo)` diz quanto tiram das rolagens, para quando
  rolagens/combate existirem.
- **Cor pessoal** (`src/sistemas/cor-pessoal.ts`, pedido do dono 25/11/2026): tela que fala do SEU personagem
  (`/perfil`, mochila, ficha do item, consumir, descartar, a mochila no painel da equipe) sai com a barra na
  **cor do cargo de cor** do dono da ficha; a imagem do `/perfil` também. O banner da mochila (scrapbook,
  desenhado na hora com o nome do personagem) usa essa cor. **Sem cargo de cor**, ou com uma que não dá para desenhar
  (White, Black; no banner, também o cinza), a cor é o **azul-acinzentado** `COR_PESSOAL_PADRAO` (`src/ui/banner.ts`; pedido do
  dono, 28/11/2026: antes era rosa e as telas pessoais saíam todas rosa).
- **Telas da mochila** (molde: o inventário do One Piece, melhorado): 🏠 visão geral (banner, retrato, Mi-Yens,
  fome/sede, bolsos com a contagem, mais raros), 🗂️ um bolso por vez e a ficha do item (ícone grande, raridade,
  mecânica em números, Consumir, Descartar, Voltar). **O bolso é uma IMAGEM de inventário de jogo** (pedido do dono,
  26/11/2026, `src/ui/mochila-imagem.ts`): abas em cima (Todos e categorias, a escolhida levantada), grade **5 × 4**
  de quadradinhos (arte do item, selo ×quantidade, nome embaixo, borda na cor da raridade, casa vazia tracejada),
  Mi-Yens e espaço no topo. As abas são **botões** embaixo (Geral, Todos, categorias, Outros; a escolhida em azul; **sem aba Celulares**: eles moram no 🔮 Especiais, `BOLSO_DE` em mochila.ts, pedido do dono 01/12/2026; a Geral não tem mais "Mais raros");
  menu 🔎 Ver um item. **O fundo é a maior bolsa carregada** (`fundoDaMochila`): sem bolsa = bolsos de tecido na cor
  do cargo (sem flores, pedido do dono); 👜 couro bege matelassê; 👝 lona azul-marinho com tampa creme e fivelas;
  🧳 casco verde-menta com adesivos. Cada bolsa na cor da ARTE dela, para ficarem bem diferentes.

- **Níveis e XP** (`src/sistemas/progresso.ts`, `pontos.ts`, 25/11/2026): só **RP** dá XP (canais de RP das cidades
  e escolas); OFF entre `(( ))`, `[[ ]]` ou depois de `//` não conta, nem link/menção/emoji; mínimo 50 caracteres;
  XP = 1,4 × √caracteres (teto 60); **tempo de escrita** a 250 car/min (texto colado vale só a parte); **teto de 25 mensagens de RP com XP por dia** (pedido do dono, 27/11/2026: `TETO_DE_RP_POR_DIA` em missoes.ts; depois o RP vale para turno, aula, RP juntos e encontros, sem XP; chegar ao teto é a **missão diária FIXA** para todos, `MISSAO_DO_TETO`, que paga 💎 30 Onyra). Nível n pede 100 × n XP, até o 50; **1 ponto de atributo a cada 3 níveis** (16 até o 50; era a cada 5, subiu a pedido do
  dono em 26/11/2026; quem já tinha nível ganhou os pontos na hora), distribuído pelo `/perfil` (nunca acima do potencial; os
  acessórios passam dele). Títulos no guia Níveis e XP (o canal 🌟・níveis foi APAGADO a pedido do dono, 27/11/2026: não
  recriar); Novato até o 4, Veterano do 20. **Aviso de "subiu de nível"
  que só a pessoa vê** (`src/sistemas/aviso-de-nivel.ts`, pedido do dono 27/11/2026): o RP é mensagem de canal (não dá
  efêmera ali), então o aviso sai na PRÓXIMA interação dela (qualquer comando ou botão, pelo `finally` do index.ts) como
  efêmera a mais: a medalha, "Nível X → Y", pontos ganhos, título novo, vida e o XP que falta (`desenharSubiuDeNivel` em
  pontos-imagem.ts) e o botão ✨ Distribuir pontos; uma vez por subida (`Progresso.nivelVisto`; quem não tinha o campo começa
  no nível de agora, sem aviso atrasado). Edição de ficha aprovada não desfaz pontos.

- **Entrada e saída** (`src/sistemas/entradas.ts`, pedido do dono, 27/11/2026): quem entra no servidor ganha um cartão de
  boas-vindas no 🛬・chegadas (avatar, marca a pessoa, nº do morador, primeiros passos); quem sai, um cartão de despedida
  no 🛫・partidas (sem marcar). Os dois na categoria 🛎️ **RECEPÇÃO** (logo depois de INFORMAÇÕES, só leitura, pedido do dono:
  "2 chats numa categoria de recepção"). Bots não. Usa a intent **GuildMembers** (ligada no Developer Portal) e o partial GuildMember.
  **Versão 2** (pedido do dono, 27/11/2026: "melhor que a do Umamusume"): os cartões são **imagens** (`src/ui/recepcao-imagem.ts`):
  a chegada é a plataforma da estação (trem ao fundo, polaroide com fita washi, a **placa da estação** com ようこそ, o nome e a
  linha Regras ← você está aqui → Personagem, pílulas de morador nº e data); a saída é o **bilhete** carimbado PARTIU ao pôr do sol
  (polaroide desbotada, quanto tempo ficou, "a ficha de X fica guardada"). A coleção **"recepcao"** (`VISITAS`, em `PROTEGIDAS`)
  lembra entradas e saídas: quem volta ganha o おかえり com a volta nº e o tempo fora; quem volta **com personagem recebe os cargos,
  a cidade e o 📱 Celular na hora** (`devolverCargos` + `sincronizarCelulares`) e a polaroide mostra o retrato dele com o avatar
  num selinho. Morador nº redondo (10, 25, 50, cada 100 até 1.000, depois cada 250) ganha o selo de **MARCO**. Botões: 📖 Abrir os
  guias, 📜 Regras e 📝 Criar personagem (links). Desenho que falha volta ao cartão de texto.

- **Ferramentas da equipe + registro** (`src/sistemas/registro.ts`, 25/11/2026, pedido do dono): **todo sistema tem o
  seu `/admin <sistema>` com edição completa**, e **toda ação de admin pede MOTIVO** e vira um cartão no 📋・logs
  (quem, de quem, antes → depois, motivo; guardado na coleção "registros"). **Comando de admin é DIRETO** (pedido do
  dono, 25/11/2026: "não precisa ser em painel; rápido e prático"): tudo nas opções (item, empresa, loja, notícia
  pelo autocompletar), a ação acontece na hora e a resposta é um cartão curto com antes → depois; `ver` só mostra.
  Kit em `src/comandos/admin/comum.ts` (`comUsuario`, `comMotivo`, `responder`, `feito`, `sugerir`). Hoje:
  `/admin ficha editar usuario campo` (abre direto o formulário do campo; tudo menos raça e potencial), `/admin progresso
  ver|xp|definir-xp|nivel|desfazer-pontos|zerar`, `/admin mochila ver|dar|tirar|dinheiro|corpo|curar|encher|cancelar-trocas`,
  `/admin aniversario definir|remover`, e os antigos de ficha/aparência também registram.
  **Reset total** (pedido do dono, 26/11/2026): `/admin ficha resetar usuario confirmar motivo` (`confirmar` = RESETAR; não tem
  volta), em `src/sistemas/reset.ts`: o dinheiro volta à reserva pelo livro-razão, desliga dos empregos, apaga moradias, tópico do
  hotel, posts do MiGram e o cartão da ficha, encerra o MiFans, tira os cargos do personagem e varre TODAS as coleções (menos as
  `PROTEGIDAS`: livro-razão, logs, caixas...): documento com o id da pessoa sai; nas coleções de coisas dela com id aleatório
  (`APAGA_SE_CITA`: ofertas, anúncios, posts...) o que a cita num campo de cima sai; nos demais ela só sai das listas (moradores,
  contatos, seguidores) e o documento fica (a ficha que ela aprovou como equipe continua). Coleção nova de algo do servidor (não
  de uma pessoa) que cite usuários: ponha em `PROTEGIDAS`. O teste de comandos confere que
  nenhum subcomando de admin se chama "painel", que toda ação tem `motivo` obrigatório e que o /admin cabe nos 8000
  caracteres do Discord.

- **Economia fechada, etapa 1: banco** (`src/sistemas/economia.ts`, `banco.ts`, 25/11/2026, plano do dono). Todo Mi-Yen
  está em um lugar (carteira = `dinheiro` da mochila, conta no MiBank, reserva do MiBank; caixas de empresa na
  etapa 2) e toda mudança é um **lançamento** no livro-razão (coleção "lancamentos"); a única função que move
  dinheiro é `mover` (o /dar e a mesa lançam por `lancar`). **Emissão só em dois momentos:** 100.000.000 M¥ na reserva (reajuste do dono, 25/11/2026; era 10 milhões; quem ligou antes recebe a diferença uma vez)
  ao ligar a economia (uma vez) e +21.000 por personagem novo (um salário mínimo, 1.000, na carteira e 20.000 na reserva; era 2.000 + 3.000 por um tempo; quem recebeu os valores antigos
  ganha a diferença uma vez, `versaoInicial`). Ficha apagada devolve carteira e conta à reserva. Banco pelo **/celular → 💳 MiBank** (saiu do
  /perfil, pedido do dono): depositar, sacar, transferir pela **chave** (escolhida pelo jogador, 3-20, **não troca nunca**;
  confirmação mostra o personagem e o valor por extenso; ordem de uso único), extrato de 10 em 10. Tudo grátis.
  Salário e empréstimo caem na conta; compra escolhe carteira ou conta; /dar e mesa usam a carteira.
  `/admin banco auditoria|ver` (a equipe só VÊ: decisão do dono).
- **Economia, etapa 2: empregos** (`src/data/empresas.ts`, `src/sistemas/empregos.ts`, `trabalho.ts`, 25/11/2026). 31
  empresas (6 públicas, 25 comércios, contando as 14 lojas da etapa 3 e o jornal; 25 é o teto de um menu do Discord), cada uma num lugar de RP, com **caixa** no livro-razão (`empresa:<id>`; ao abrir,
  3 turnos de até 3 vagas de cada cargo saem da reserva) e 3 cargos (inicial/efetivo/chefe) **sorteados por empresa** (semente do
  id, pedido do dono): salário numa faixa por cargo (público paga mais), vagas 10-20 / 5-15 / 1-5, e **requisitos derivados do
  salário** (paga mais, pede mais; o atributo do chefe vai até 11 e o do CEO até 12, acima do potencial de algumas raças, de propósito; atributos ×1,2 em 26/11/2026 para acompanhar o potencial 3×). Faixas em
  `NIVEIS_DE_CARGO`. Contratar: **requisitos obrigatórios** (atributo-chave e nível), vaga, orçamento e
  **celular** na mochila (MiJobs é um app). **Turno** = bater ponto + RP no canal da empresa (a contagem de turnos aparece para o jogador como **"Tempo de experiência"**, pedido do dono
  26/11/2026; só o nome) (300 caracteres úteis,
  regras do XP), fecha sozinho em 3 h, 1 por dia; paga na conta; caixa vazio deixa **pendente**. Promoção automática
  (turnos + requisitos + vaga); XP profissional (10/turno). 14 dias sem turno: desligado (DM no 12º). Dia 1: repasse
  do MiBank = o que cada empresa pagou no mês anterior. Telas pelo **/celular → 💼 MiJobs** (saiu do /perfil), com **imagens** (crachá e
  cartaz da vaga, `src/ui/trabalho-imagem.ts`). **MiJobs sem emprego** é uma tela só (as vagas): primeiro as que você já pode, depois as mais PERTO dos seus requisitos, cada uma com o que falta (`faltaParaEntrar` em empregos.ts: "+2 níveis ・ Corpo +1"; pedido do dono, 01/12/2026). `/admin empresas ver|pessoa|contratar|cargo|desligar|liberar|ponto|editar-cargo|caixa|testar`: tudo (cargos, caixa, contratar,
  promover, desligar). **`testar jogo`** (pedido do dono, 26/11/2026): a equipe joga qualquer minigame (entrevista/ponto de uma
  empresa, vestibular/prova de um curso; modo "teste" do motor) só para ver como é; no fim, só o placar, nada muda.
- **Carreira e CEO** (`src/data/empresas.ts`, `src/sistemas/ceo.ts`, 25/11/2026, decidido com o dono): cada empresa tem de **4 a 6
  cargos** (varia por empresa; `nivelDoCargo` reparte as faixas) e o último é o **CEO, vaga única**, que chega por promoção
  automática e **volta um cargo após 7 dias sem turno**. Pelo MiJobs → 👑 Administrar, o CEO vê caixa, folha e pendências,
  **promove** (até antes do CEO), **rebaixa** e **demite** (com motivo, 📋 logs e aviso no MiChat), e na loja muda **preço**
  (70% a 150% do padrão; item tabelado não) e **repõe** pelo caixa. Cargos com **🛠️ curso técnico / 🎓 faculdade** (`@t`/`@f`
  no nome) **pedem o diploma** desde os estudos (abaixo); quem já estava no cargo continua. Quem era chefe (3 cargos) foi
  para o cargo antes do CEO (`migrarCargosAntigos`, uma vez).
- **Dois empregos no máximo** (pedido do dono, 25/11/2026): o segundo é de **meio período** (`MEIO_PERIODO`, coleção
  "empregos-meio"): em OUTRA empresa e só depois do principal, com entrevista; paga **metade** do salário, o turno pede **150**
  caracteres e não passa do **2º cargo**; um turno aberto por vez; 1 turno por dia em cada; inatividade separada. Saiu do
  principal: o meio período vira o principal. MiJobs mostra um crachá para cada (🔁 troca).
- **Minigames do trabalho** (`src/sistemas/minigames/`, 25/11/2026, pedido do dono): um jogo por empresa (30, cada um com
  um recurso do Discord: imagem gerada, menu, spoiler, formulário com texto/caixas/escolha única, sequência de botões,
  vários menus, contagem `<t:R>`). 3 rodadas com tempo; o **atributo-chave ajuda**: 15 s + 2 s por ponto e margem de erro
  (6+ perdoa 1, 9+ perdoa 2). Placar: 3 acertos Excelente (+30%), 2 Bom (+10%), 1 Raspando (0%), 0 Mal (−20%).
  **Bater ponto** abre o turno como Mal e o minigame define o bônus do salário (o bônus sai do caixa); largar o jogo = Mal.
  **Entrar é DIFÍCIL** (pedido do dono): inicial pede atributo 5-7 e nível 8-15, efetivo 6-10/16-26/tempo de experiência de 20-45 turnos, chefe 7-11/28-40/60-100 (CEO 8-12), e
  ainda a **entrevista** = o minigame da empresa, precisa de Bom+, 1 tentativa por empresa por dia. Quem já trabalhava
  continua. `/admin empresas liberar` (entrevistas; cancela o jogo) e `/admin empresas ponto` (o ponto do turno).
  **Dificuldade pelo cargo** (pedido do dono, 27/11/2026: "o CEO não joga o mesmo que o estagiário"): `dificuldadeDoCargo` em
  motor.ts = 0 no primeiro cargo (e na entrevista), 1 nos do meio, 2 nos dois do topo; cada nível tira 2 s da rodada e o jogo
  recebe `sortear(sorte, antes, dificuldade)` / `ctx.dificuldade` para ficar mais exigente; a tela mostra 🔥. `testar` tem a opção
  `dificuldade`. **Lote 1 dos jogos que "fazem sentido"** (mesmo dia, `minigames/jogos-atendimento.ts`): Cafeteria, Bubble tea,
  Confeitaria, Floricultura (linguagem das flores), Boutique e Galeria viram o molde `pedidoDoJeitoDele` (o cliente pede do jeito
  dele, "sou intolerante a lactose", e a NOTA de cada opção no menu resolve; 1 + dificuldade partes indiretas, a `principal`
  primeiro: nunca é só copiar); 🍵 Casa de chá = temperatura e tempo pela tabela da casa (acima o cliente descreve o chá, no topo
  "mais forte" +30 s); 🛫 Hangar = inspeção antes do voo (achar a leitura fora do limite ou liberar; 4/5/6 itens; no topo o peso
  a bordo, que é preciso somar); 🧺 Lavanderia = a etiqueta (tecido → lavagem, secagem, ferro; acima a etiqueta foi cortada e o
  cliente descreve o tecido). Os próximos lotes seguem a mesma ideia. **Cenas em imagem** (pedido do dono, mesmo dia: "sem imagem ou painel não combina"; `src/ui/minigame-cenas.ts`, deitadas, 1200 de largura): o BALCÃO (pessoa em silhueta lisa, balão da fala e o quadro com as notas/tabela; serve ao molde, ao chá, à lavanderia e à patinação com chão de gelo), a prancheta do hangar, a pista do boliche (setas A–E no chão), a TV do karaokê, a tela do fliperama e a barraca do tiro ao alvo; os menus e botões ficam embaixo. `comCena` em jogos.ts: se o desenho falhar, volta à tela de texto. Emoji com arte própria de outro sentido sai em Twemoji na cena (`SO_TWEMOJI`; lote 40 pede a arte) e não vai em botão/menu.
  **Estado em 27/11/2026 (fim do dia): TODO minigame de emprego, estudo e lazer tem arte** do Codex em `assets/minigames/`
  (`cenarios/<nome>.webp` 1600×900, `clientes/<retrato>.png`, `sprites/`; as artes brutas ficam em `_bruto/`, fora do Git).
  Três cenas em `minigame-cenas.ts`, todas por `fecharNoCenario` (sem o arquivo, o fundo desenhado): o **balcão ilustrado**
  (cliente CHIBI COM ROSTO, exceção pedida pelo dono à regra da silhueta; um rosto por nome, `RETRATO_DO_NOME`/`retratoDoNome`
  em jogos.ts, 18 nomes; `outroNome` não repete o cliente na rodada seguinte; `idadeDoRosto`), o **cartão central** (`desenharCartaz`,
  jogos sem cliente: prova, jornal, banca, livraria, sushi, forno, suspeitos e os 5 dos estudos) e `desenharNoCenario` (o
  requerimento da prefeitura e a foto do salão). Os 7 de "decore e reponha"/"copie o ticket" viraram `pedidoDoJeitoDele` (pet
  shop, brinquedos, games, ramen, lanchonete, izakaya, restaurante) e o konbini virou **a validade** (marcar os vencidos). A
  dificuldade do cargo vale em todos (universidade e salão: só o tempo). Tempo extra por jogo (`segundosExtra`), placar do lazer
  em imagem no cenário desfocado, karaokê de memória, barraca que gira, chá/lavanderia mais difíceis. Cenário ou cliente novo: o
  teste de arte (`tests/jogos-atendimento.test.ts`) lista os arquivos. Previews vão ao canal de teste da staff.
- **Economia, etapa 3: lojas** (`src/data/lojas.ts`, `src/sistemas/lojas.ts` regras, `compras.ts` telas, 25/11/2026, proposta
  aprovada pelo dono). 22 lojas (21 desde 26/11/2026: a da Estação saiu, o Passe de trem foi para a bilheteria): 8 empresas que já existiam passam a vender e 14 lugares de RP viraram empresas (Farmácia,
  Shopping, Mercado, Estação, Floricultura, Chocolateria, Doceria, Confeitaria, Bubble tea, Lanchonete, Izakaya, Restaurante,
  Pet shop, Brinquedos), com emprego e minigame (as 4 grandes com jogo próprio; as pequenas reusam os MOLDES de jogos.ts com o
  conteúdo delas). **Balcão**: o cartão fixado no canal da loja só tem o botão **🛒 Abrir loja** (a lista de produtos abre só para quem clicou; pedido do dono, 26/11/2026: lista no fixado "dá agonia"), paga com carteira ou conta.
  **App MiMarket** (/celular → 🛒): só celular tier II+, só conta, +10% de entrega (para a reserva). Preço: 70% caixa
  da loja, 30% reserva; cada loja cobra 85-130% do preço base do item (sorteado com semente; Celular Hoshi FIXO em 560 para
  caber nos 1.000 iniciais). **Estoque limitado**: +20% por dia sozinho, +50% por turno de funcionário; repor custa ao caixa
  40% do preço (fornecedor = reserva). Álcool só 20+. Compra é tudo ou nada (transação). `/admin lojas ver|item|repor|atualizar-cartao`: preço,
  estoque, máximo, repor e painel do canal, com motivo e registro. 7 itens novos estão com emoji Unicode aguardando arte
  (pedido pronto em `docs/pedidos-emoji/lote-14-lojas.md`).
- **Investimentos** (`src/sistemas/investimentos.ts` regras, `investir-telas.ts` telas `inv:*`; pedido do dono, 25/11/2026: renda
  passiva MUITO baixa; 26/11/2026: "diferentes investimentos, simplifique a vida real"): botão 📈 no MiBank. Quatro produtos:
  🐷 **Poupança** 0,03%/dia, saque livre, Celular Tsuki (II) ・ 📜 **CDB** 7/30/90 dias a 0,10/0,13/0,16% ao dia, mínimo M¥ 500, até 5,
  vencido volta sozinho à conta, antes perde o rendimento + 2% de multa ・ 📊 **Ações das EMPRESAS DO SERVIDOR** (os comércios;
  decisão do dono): preço uma vez por dia = VENDAS das últimas 24 h × média da semana (só "compra" para o caixa; NÃO contam as de quem tem a ação ou trabalha lá, nem salário e reposição: anti-bombeamento, pedido do dono 27/11/2026, teste em investimentos.test.ts) (peso pequeno, até ±1,5%, para não
  virar lucro certo: a tela só mostra a média), sorteio e volta ao preço base (um décimo do 1º salário), teto ±8%/dia; taxa 0,5% na
  compra e na venda; dividendo 0,3% do valor no domingo, na conta ・ 🪙 **MiCoin** cripto, ±25%/dia, taxa 1%, compra por valor
  (fração). CDB, ações e MiCoin no Taiyo (III). **Fundo imobiliário: o dono não quis.** Livro-razão: `investimento:<u>` guarda tudo
  pelo CUSTO; na venda o lucro sai da reserva e o prejuízo volta a ela; rendimentos e dividendos saem da reserva, taxas e multas
  voltam. Cotações na coleção "cotacoes" (30 fechamentos). **Teto na soma** (pelo custo): Tsuki 10 mil, Taiyo 60 mil, Ginga 150 mil.
  O investimento antigo vira um CDB de 7 dias (`carteiraDe`). Ficha apagada devolve tudo à reserva e zera a carteira.
- **Gráfico das cotações** (27/11/2026): a página de uma ação e do MiCoin no MiBank mostra o gráfico de linha dos fechamentos
  (`grafico` em `desenharLista`, `src/ui/apps-imagem.ts`).
- **Ranking do MiBank** (pedido do dono, 25/11/2026): botão 🏆 no banco: top 10 personagens por carteira + conta (com valor)
  e o dinheiro do servidor (jogadores, caixas das empresas, reserva).
- **Celular e os apps do MiHub** (`src/sistemas/celular/`, imagem em `src/ui/celular-imagem.ts`, 25/11/2026, decidido com
  o dono). **`/celular`** abre a tela inicial em imagem (papel de parede na cor pessoal, relógio, ícones com contador de
  notificação, cadeado no que o tier não libera) e um menu de apps. **4 tiers** (pedido do dono, 25/11/2026: o ☎️ Popular, M¥ 2.250, entrou entre o básico e o intermediário): I = Chat, Pay, Jobs, Map ・
  II = + News, Gram, Match, **Fans** ・ III = + Market ・ IV = + Home (moradia). Os celulares se chamam (pedido do dono, 26/11/2026)
  **Hoshi** (I), **Tsuki** (II), **Taiyo** (III) e **Ginga** (IV); os apps têm "Mi" no nome (MiGram, MiChat, MiNews, MiMap, MiBank,
  MiJobs, MiHome, MiMarket, MiMatch, MiFans), os canais são 📸・migram, 📰・minews, 🛍️・mimarket e 🔞・mifans (as CHAVES continuam
  midaragram/midaranews/midaramarket) e a categoria é 📱 MIHUB. Dentro dos apps (`POR_TIER` em `celular/dados.ts`): contatos
  5/15/25/50, mensagens guardadas 20/50/100/200 (o melhor celular dos dois), legenda do Gram 200/350/500, foto na matéria do jornal
  no III, classificados 1 (III) / 3 (IV), entrega do Market 10% (5% no IV), MiBank: transferir no II, investir no III (teto
  60 mil / 150 mil), ranking no IV. Notificação só no celular (NADA de DM). **MiGram**: foto + legenda pelo formulário (upload),
  o post vai para o canal 📸・migram (curtir/comentar pelos botões, avisa o autor; o **autor apaga** pelo 🗑️ do post ou pelo menu do app, `apagarPostDoGram`). **Seguir** (26/11/2026, coleção
  "gram-seguindo", `alternarSeguir`): perfil de cada personagem no app (👤 Perfil na postagem e no post do canal, `telaPerfilGram`:
  fotos dele, seguidores/seguindo, ➕ Seguir), aba 👥 **Seguindo** no feed (só os posts de quem você segue), menu com quem
  segue e quem é seguido; seguir avisa no contador do Gram. **MiChat**: conversa entre
  personagens (últimas 100 guardadas), bloqueio, anti-spam de 2 s; cada personagem tem um **número** (090-XXXX-XXXX) e uma
  agenda de até 25 **contatos**: a PRIMEIRA mensagem só vai para quem está nos seus contatos (pedido do dono; match e "Tenho
  interesse" salvam sozinhos; quem recebeu responde sem salvar). **MiMatch**: perfil com bio, curtir/passar, match só
  quando os dois curtem (abre conversa no Chat). **MiNews**: equipe publica (`/admin celular noticia`) e o bot publica
  sozinho (promoções e aniversários). **MiMap**: cidades e lugares com 🛒 lojas e 🏢 empresas. `/admin celular noticia|apagar-noticia|apagar-post|encerrar-anuncio|tirar-match`:
  publicar/apagar notícia, apagar post do Gram, tirar do Match (com motivo e registro); a equipe NÃO lê o Chat.
  **Categoria 📱 MIHUB** (pedido do dono, 25/11/2026; só quem TEM CELULAR vê: o bot dá e tira o cargo 📱 Celular
  sozinho, `src/sistemas/celular/cargo.ts`, perfil de canal "celular"): 📸・migram, 📰・minews (toda notícia vira post; a rotina
  posta as automáticas; **jornalista é EMPREGO**, pedido do dono: quem trabalha no **📰 Midara Shimbun** (empresa da
  📢・redação-midara-shimbun, em Tokyo, minigame Revisão) escreve pelo app, com **imagem opcional** na matéria (`dados/news/`); a equipe também) e 🛍️・mimarket (**classificados
  com COMPRA DIRETA**, pedido do dono 26/11/2026, `celular/classificados.ts` regras e `market.ts` telas: anuncia-se um **item
  da mochila** (catálogo), a quantidade e o preço do lote; quem compra paga pela **conta** e o dinheiro vai para a **conta**
  de quem anunciou, item e dinheiro numa transação; o item fica na mochila até vender e, se sumir, a compra falha e o
  anúncio fecha; tier III para anunciar e comprar; vendedor avisado no MiChat; "💬 Tenho interesse" continua).
  **Telas do celular em IMAGEM** (pedido do dono, 26/11/2026; antes era "visual misto"): toda tela de app tem imagem de
  celular **em pé** (desenhado em 600 × 1200 e **cortado sem a margem em volta**: sai 528 × 1168, pedido do dono "tela meio
  pequena"; letras da lista maiores, `ALTURA_DA_LINHA`; kit `src/ui/celular-kit.ts`: moldura, `lista()` padrão, `resumo()`,
  `vazio()`, `recortarCelular`/`recortarDeitado`), e a **conversa do Chat é deitada** (`src/ui/chat-imagem.ts`, bolhas, 1168 × 648).
  O que a imagem mostra **não se repete em texto** no chat. **Navegação padrão** (`celular/nav.ts`): a última linha é sempre
  [↩️ Voltar] [🏠 Início], em todos os apps (Jobs, CEO, MiBank, Home e lojas incluídos); lista que não cabe tem a linha de
  **rolagem** ⏫ 🔼 🔽 ⏬ (Chat sobe e desce a conversa). Só o **minigame** não tem Início (sair no meio conta como Mal). Gram:
  abrir uma **postagem** no app (foto grande em `dados/gram/<post>-g.jpg`, curtir, comentar, comentários com rolagem). Map:
  **mapa ilustrado** do Japão (`assets/celular/mapa.webp`, lote 22) e, ao escolher uma cidade/escola, o **mapa dela de cima
  (satélite)**, deitado, com um pino por lugar (verde loja, azul empresa) e a legenda (`src/ui/mapa-cidade.ts`, arte
  `assets/celular/cidades/<chave>.webp` do lote 23, posições em `PINOS_DA_CIDADE`; lugar novo precisa de pino, o teste confere).
  **📖 Guia das cidades** (botão Guia no mapa de cada cidade/escola, `celular/guia.ts`, 26/11/2026, item "Guias de cidades"
  do documento): região, distância e trem a partir de onde você está, bilheterias, e os lugares em **seções** (📸 pontos
  turísticos, 🍜 comer e beber, 🛍️ compras, 🎉 lazer, 🧭 serviços, 🏘️ bairros, 🎓 estudo; a seção de cada lugar em
  `src/data/guia.ts`, lugar novo precisa de seção, o teste confere). A página do lugar (`desenharLugar`) mostra descrição,
  ambiente, **o que tem lá tirado dos sistemas** (loja, emprego, bilheteria, hotel, 20+) e ideias de cena, com 🚪 Ir até lá.
  **Chat ao vivo** (pedido do dono, 26/11/2026): ✓ enviada / ✓✓ azul **visualizada** (pelo `lida` da conversa, `vistaPor`) e
  "Visualizada" embaixo da sua última; a conversa aberta **se atualiza sozinha** (mensagem nova, visto, bloqueio:
  `aoMudarConversa` em dados.ts, "vigias" em telas.ts) por até 14 min (limite do Discord para editar a resposta); depois
  aparece 🔄 Continuar. **Posts dos canais em imagem** (`src/ui/redes-imagem.ts`): o do 📸 MiGram é como um post do
  Instagram (curtir/comentar redesenha; a foto original fica anexada sem aparecer), a matéria do 📰 MiNews é a página de
  um portal de notícias e o anúncio do 🛍️ MiMarket é o de um app de classificados (carimbo VENDIDO). Os antigos são
  redesenhados uma vez ao ligar (`redesenharCanaisDoHub`, marca `img`). O app do banco se chama **MiBank** (era MiPay).
  **Papel de parede** (pedido do dono, 26/11/2026; `celular/papel.ts`): botão 🖼️ na tela inicial, todos GRÁTIS: a cor pessoal
  (padrão), 10 do catálogo (Codex, lote 27, `assets/celular/papeis/`) ou uma foto que a PRÓPRIA pessoa postou no Gram (o dono
  liberou: já passou pelo canal público; post apagado volta à cor). Só a tela inicial usa (véu escuro e texto branco; no
  básico sai pixelado); dentro dos apps o fundo continua liso.
- **💋 MiFans** (`src/sistemas/celular/fans.ts`, pedido do dono, 26/11/2026: um "OnlyFans" dos personagens; app do tier II). O
  conteúdo **nunca** aparece no app (as telas do celular são efêmeras e aparecem em qualquer canal, inclusive para menores): fica no
  canal **🔞・mifans** (MIHUB, criado restrito por idade), num **tópico privado por criador**; quem assina lê e reage. **Ninguém escreve à mão nos tópicos, nem o criador** (pedido do dono,
  01/12/2026: tudo em spoiler; a permissão que o bot dava ao criador saiu e a rotina tira de quem ainda tem): o conteúdo entra só pelo 📸 Postar. **📸 Postar pelo bot** (pedido do dono, 01/12/2026: "como o MiGram/MiNews" e "todas marcadas com spoiler"): no app, o criador manda foto e/ou texto (`fansform:post`) e o bot publica no tópico dele o PRINT do post em imagem (`desenharPostDoFans` em ui/redes-imagem.ts, como o do MiGram: faixa da marca com o ícone `rp_mifans`, criador, foto, texto e curtidas) INTEIRO em spoiler (`SPOILER_`, `imagem(..., spoiler)`; a foto fica em `dados/fans/` para redesenhar), ❤️ Curtir e 🗑️ Apagar (só o autor); coleção "fans-posts" (em `APAGA_SE_CITA`). Perfil: preço M¥ 100-20.000/semana e bio. Assinatura de **7 dias** (era 30; pedido do dono, 27/11/2026)
  pela CONTA: **80% para o criador, 20% para a reserva** (taxa da plataforma, um sumidouro); renova sozinha (se o criador SOBE o preço, a renovação de quem já assina desliga e ele é avisado no MiChat); sem saldo, acaba e a
  pessoa sai do tópico (rotina de 10 min); cancelar só desliga a renovação; encerrar o perfil tranca o tópico, sem reembolso.
  `/admin-mundo celular encerrar-fans`. **MiGram sem sensualidade**: regra no fixado e no guia, e **🚩 Denunciar** no post (canal e
  app) manda um cartão para o 🚨・denúncias (uma denúncia por pessoa por post, coleção "gram-denuncias"); a equipe apaga com
  `/admin-mundo celular apagar-post`.
- **Moradia** (`src/data/moradias.ts`, `src/sistemas/moradia.ts` regras, `moradia-canais.ts` Discord, `moradia-telas.ts` telas,
  25/11/2026, decidido com o dono): uma categoria por tipo: **🏢 APARTAMENTOS** (chave "moradias"), **🏡 CASAS** e **🏰 MANSÕES** (cheia com 50 canais, o bot abre "CASAS 2"). **TODA moradia é +18** e **só aparece para quem está na cidade dela** (cargo `loc_`; dono/moradores/convidados longe perdem a
  vista, o bot refaz ao viajar; descansar e baú pedem estar lá); **apartamento é sempre em Tokyo**
  (decisão do dono). 🏢 **Apartamento** = tópico no 🏢・apartamentos (canal restrito por idade; mudar a privacidade recria o tópico e
  tranca o antigo); 🏡 **Casa** = canal; 🏰 **Mansão** = fórum (só compra, IPTU semanal); casa e mansão nascem restritas. O "+18" é dito **uma vez**, no fixado do 🏢・apartamentos (pedido do dono, 26/11/2026: nada de repetir no cartão, na descrição e no app de cada casa). O bot só
  define o +18 NA CRIAÇÃO do canal; depois nem marca nem desmarca (erro 50307, testado). A qualidade (simples/confortável/luxo)
  virou **cômodos** (abaixo). **Só compra** (o dono tirou o aluguel: alugar é só no hotel); **uma de cada tipo**; tudo pelo
  **/celular → 🏠 MiHome**, da conta para a reserva; IPTU da mansão com 3 dias de atraso = perde (canal apagado, baú volta à mochila);
  vender devolve 50%. Começa **privada**; o dono
  convida, escolhe moradores (descansam e usam o **baú**) e abre a visitas. **Hotel Lumière**: quarto por noite (1-7) no cartão dos
  🛏️ Quartos do Lumière, tópico privado que tranca ao vencer e reabre ao pagar de novo; dinheiro para o caixa do hotel. **Dormitório**:
  só quem tem 🎓 Matriculado(a): **automático** para matrícula ativa numa **faculdade** (pedido do dono, 27/11/2026; o técnico é em Hanazono e não dá; `ehEstudante` em moradia.ts), que o bot dá/tira na matrícula, conclusão e trancamento, confere em todos ao ligar e devolve na volta ao servidor; a marca da equipe (`/admin-mundo moradia estudante`) fica para casos especiais. **Energia** (`necessidades.ts`):
  descansar enche; queda desligada como fome/sede.
- **Cômodos e obras** (`src/data/comodos.ts` catálogo e números, `src/sistemas/casa.ts` regras, `casa-efeitos.ts` efeitos para os
  outros sistemas, `casa-telas.ts` telas, `src/ui/planta-imagem.ts` a planta; 26/11/2026, plano aprovado pelo dono): toda moradia é
  uma **planta**: vem com Quarto, Banheiro, Cozinha, Sala e Armazém no nível 1 e tem espaços livres (apartamento 1, casa 3, mansão 7);
  nível máximo 3 / 4 / 5. Cada nível tem função: 🛏️ Quarto (dormir: energia, vida 30-50%, 2-8 h sem Cansaço, moradores), 🚿 Banheiro
  (banho: higiene; ofurô dá energia 1×/8 h; **em casa o descanso não dá banho**, no hotel e no dormitório continua dando), 🍳 Cozinha
  (Ingredientes viram refeição caseira, 4 receitas por nível, itens `refeicao_caseira`... sem preço; cada receita sai ⚡ **rápido** ou
  👩‍🍳 **com capricho** (desde 27/11/2026, pedido do dono "só o normal e o capricho com atividade": o capricho abre **só na Activity**,
  com gestos, ver "Activity do Discord" abaixo; o que segue é o motor e a mesa em imagem, que o motor ainda usa): minigame da **mesa de preparo em imagem** (GIF onde há movimento: mexer, fogo, frigideira e o prato) redesenhada
  a cada clique, 26/11/2026, `minigames/jogos-cozinha.ts` + `ui/cozinha-imagem.ts`: 3 etapas sorteadas entre as da receita (🧺 cesta,
  🔪 cortar, 🥄 panela e mexer, 🧂 temperar, 🔥 fogo, 🍳 frigideira); os GIFs do relógio seguem o tempo (brilham no ponto); no fim a
  **mascote** prova e reage pela nota; panelas de **inox** (o dono não quer rosa nelas); Destreza; Excelente +1 porção, Mal queima uma;
  os Ingredientes saem ao começar e a panela largada conta Mal. Erro diz o motivo ("O morango não vai nessa receita", "Passou do
  ponto"), a mascote tem 4 falas por nota, a ficha tem a **faixa das 3 etapas** (✓/✗), a página da receita e o prato (3 **estrelas**)
  são imagens. **Prática na cozinha** (`PRATICA`, `NIVEIS_DE_COZINHEIRO` em comodos.ts): Excelente 3, Bom 2, Raspando 1 ponto;
  Aprendiz → Ajudante (15) → Cozinheiro(a) (40) → Chef da casa (90) → Mestre-cuca (160), cada nível +1 s por etapa. Arte: ingredientes
  e temperos em `assets/emojis/rp_ing_<id>.png` (lote 31), mascote `rp_mascote_encantada`/`_decepcionada` (31b), **utensílios e o
  tampo da mesa** em `assets/cozinha/<nome>.png` (31c: tábua, faca, colher, cesta, pratinho, panela de cima/de lado, tampa, fogão,
  boca, frigideira, tigela, prato); sem a arte, o desenho de código entra. GIF pede sharp 0.34+. As animações (vapor, chamas, bolhas, brilhos, colher, prato) são contínuas no tempo: o padrão é o GIF leve do Discord, e `desenharMesa`/`desenharPrato` aceitam `{ fps, soltos }` (o trailer pede 30 quadros por segundo, soltos). O 👩‍🍳/🧑‍🍳 (Com capricho e nível de cozinheiro) é o `rp_cozinheiro`, chapéu de chef (lote 33). **10 receitas** (lote 32, pedido do
  dono): nível 1 Refeição, 🥞 Tamagoyaki, 🥣 Missoshiro (a sopa mata a sede) ・ 2 Marmita, 🍖 Gyudon, 🥗 Legumes salteados ・ 3 Curry,
  🥟 Gyoza ・ 4 Nabe, 🍤 Tempurá; as fritas dão um pouco de vida. **👫 Cozinhar junto** (pedido do dono; desde 27/11/2026 só dentro
  do capricho na Activity: o botão da receita e o convite pelo Discord, `cozinha-junto.ts`, saíram): na tela inicial, quem cozinha chama
  alguém da sala que usa a cozinha daqui e está na cidade (`chamarAjuda` em casa.ts); quem chamou faz as etapas 1 e 3, quem ajuda a 2;
  vale o melhor tempo e margem dos dois, sai +1 porção dividida (`divisaoJunto`), os dois praticam; quem chamou paga os Ingredientes), 🛋️ Sala (**RP dentro da moradia dá
  20-100% do XP**, `progresso.ts`), 📦 Armazém (o baú), 💻 Escritório (+1-5 s nos minigames), 🅿️ Garagem (combustível −10-50% saindo da
  cidade da casa, `cotarPara`), 🌱 Horta (regar 1×/dia: Ingredientes e rosas), e só na mansão 🧖 Spa (convidados usam), 🏋️ Academia
  (treino 1×/dia: XP, gasta o corpo), 🍷 Adega (baú só de bebidas), 🛬 Heliponto (manutenção das aeronaves −25-75%). **Obra**: só o
  dono, uma por vez, da conta para a reserva, tempo real (6 h a 4 dias), o cômodo funciona no nível antigo até ficar pronta; a rotina
  conclui e avisa no MiHome. Vender devolve 50% de compra + obras; o patrimônio conta as obras. **IPTU da mansão** segue os
  cômodos (calibrado para quem já tinha pagar igual). Na mansão, **um post do fórum por cômodo**. **Móveis como item: NÃO** (decisão
  do dono: seria só dinheiro com um passo a mais). As moradias antigas migraram uma vez (`migrarParaComodos`: simples 1, confortável
  2, luxo 3, sem perder baú, moradores nem valor). `/admin-mundo moradia comodo|obra|contas|responsavel`. Obra: o dono ou
  um responsável (do PRÓPRIO bolso); quem pagou (ou o dono) **cancela** e recebe a parte do tempo que falta. Arte dos pratos e de 7 cômodos pedida (`docs/pedidos-emoji/lote-30-casa.md`).
- **Convivência** (`src/sistemas/convivencia.ts` regras, `convivencia-telas.ts` a tela 👥, 26/11/2026, pedido do dono): 👑 Dono (tudo;
  só ele vende, nomeia responsáveis e muda permissões), 🔑 Responsável (morador promovido), 🫂 Morador, 💌 Convidado. Permissões:
  cômodos, guardar no baú, pegar do baú, convidar (e responder pedidos), moradores, privacidade, obras; o dono liga e desliga as do
  Responsável e do Morador. Convidado **pede** para usar Quarto, Banheiro, Cozinha, Horta ou Academia; o dono (ou quem convida)
  libera por 24 h ou recusa, e corta quando quiser; o Spa é dele sem pedir; baú, adega, garagem etc. nunca. Ninguém tira o dono;
  responsável não tira responsável; o dono tira qualquer um a qualquer hora; todo mundo sai sozinho.
- **Contas da casa** (pedido do dono, 26/11/2026): **toda moradia** paga por semana luz, água e gás (`CONTAS` em `data/moradias.ts`:
  peso dos cômodos × 65/100/190 por tipo + M¥ 50 por morador; apartamento novo M¥ 325, casa 500, mansão 950 + o IPTU). Não passou:
  vira dívida (`devendo`) e a casa fica **sem luz e água** (cômodos e bônus param; baú continua); a rotina quita sozinha quando entra
  saldo, e **qualquer morador** paga pelo painel. Só a mansão é perdida (3 dias). As antigas começam a pagar uma semana depois.
- **Reajuste da economia** (pedido do dono, 25/11/2026: "caro demais, empregos pagam pouco"): salários ×8 (primeiro cargo
  M¥ 960-1.760 por turno, CEO até 5.600), reserva de 100 milhões, inicial de um salário mínimo (M¥ 1.000); comida, bebida, saúde,
  presentes, hotel e passagens IGUAIS; celulares II/III, veículos e moradias 30% mais baratos (apartamento 21 mil, casa 84 mil,
  mansão 1,05 milhão; hoje, com o +25% de 26/11: 26,5 mil, 105 mil e 1,315 milhão). **Continua havendo desigualdade e esforço** (pedido do dono): faixas largas por empresa e cargo, e bem
  grande pede semanas de turno. Os caixas das empresas completaram uma vez para a folha nova (`reajustarCaixas`).
- **Preços +25%** (pedido do dono, 26/11/2026: "todos os preços aumentam em 25%, arredondados para um número não muito
  quebrado"; `src/data/reajuste.ts`): as tabelas guardam o valor de ANTES e passam por `reajustado` (× `REAJUSTE` e `redondo`: passo
  1/5/10/50/500/5.000 pelo tamanho). Vale para itens (no `item()` do catálogo), preço fixo de loja, cômodos e obras, moradias, IPTU,
  contas da casa, hotel, passagens, combustível, manutenção das aeronaves, passe, mensalidades e lavanderia. **Só preços**: salários,
  investimentos, reserva e dinheiro inicial ficaram. O preço que a equipe/CEO fixou numa loja subiu junto uma vez
  (`reajustarPrecosDasLojas`, marca "precos-25"). Os preços escritos neste arquivo já são os de DEPOIS do reajuste (atualizados em 26/11/2026). Teste lê o preço
  da tabela, nunca o número. Reajuste novo: mude só o `REAJUSTE`.
- **Estudos** (`src/data/estudos.ts` catálogo, `src/sistemas/estudos.ts` regras, `estudos-dados.ts` dados, `estudos-telas.ts` telas,
  minigames em `minigames/jogos-estudo.ts`; 26/11/2026, decidido com o dono, a escada do técnico foi ideia de um amigo dele).
  **Estudante é a profissão PRINCIPAL**: quem estuda só tem o emprego de **meio período** (ao matricular, o principal vira meio
  período se o cargo for até o 2º; dois empregos ou cargo acima impedem; ao concluir/trancar/desistir, o meio volta a principal,
  `trocarDeVaga`). Cursos: 🛠️ **Técnico Geral 1 → 2 → 3** (8/10/10 aulas, M¥ 1.900 cada, Escola Técnica Hanazono, nível 5) e 🎓
  **Faculdade** de **Exatas, Humanas, Saúde e Geral** (4 períodos × 8 aulas, M¥ 5.000 por período, Universidade Seiran, nível 10,
  pelo **vestibular** = minigame da área, Bom+ aprova, **Excelente = bolsa de 50%**, 1 por dia, aprovação vale 7 dias). Mensalidade da
  carteira ou conta para o **caixa da escola**. **Aula** = abrir + RP em qualquer canal da escola (300 caracteres, regras do XP), na
  cidade dela, fecha em 3 h; **2 aulas por dia, 1 com o meio período** (pedido do dono); esforço 100. **Prova** no fim de cada período
  (minigame do curso, Bom+, 1 por dia) → próximo período (paga) ou **diploma** (+ notícia "Formatura" no MiNews). 14 dias sem aula:
  **tranca** (DM no 12º; o progresso fica, "Voltar a estudar"). Exigência dos cargos: `@t` pede o degrau pela altura do cargo
  (`nivelTecnico`: 1º técnico = 1, "mestres" perto do topo = 3); `@f` pede a faculdade da área da empresa (`AREA_DA_EMPRESA`; empresa
  nova com `@f` precisa estar lá). Minigames: Bancada (técnico, Destreza), Cálculo (Exatas, Mental), Linha do tempo (Humanas, Social),
  Caso clínico (Saúde, Mental), Balanço do mês (Geral, Social). Telas no **MiJobs → 🎓 Estudos** (lista de cursos, página do curso,
  **carteirinha** em imagem). Matrícula ativa numa FACULDADE dá 🎓 Matriculado(a) (dormitório) sozinha (o técnico não); **🍛 Bandejão** (`src/sistemas/bandejao.ts`, pedido do dono 27/11/2026): quem estuda (técnico ou faculdade), em Tokyo, come pelo botão do fixado do 🍛・bandejão por M¥ 150 (`PRECO_DO_BANDEJAO`), fome +60 e sede +25 na hora, até 2 por dia; o dinheiro vai para o caixa da universidade; `/admin-mundo moradia estudante` continua
  como marca manual. `/admin-economia estudos ver|matricular|aulas|periodo|diploma|trancar|cancelar|liberar`. **Pós-graduação: fica
  para depois** (decisão do dono).
- **Guias** (`/guia`, `src/guias/`, pedido do dono 26/11/2026, molde do /guias do Umamusume): menu efêmero com os guias por
  grupo (Começo, Personagem, Economia, Mundo, Social), cada grupo com o seu banner (`guia_<grupo>`), páginas automáticas com
  setas e "Ir para…", ícone grande à direita no título e em cada seção. **Todo número sai dos dados dos sistemas na hora**
  (constantes, catálogos, preço atual das lojas, `cargosDe`): número que existe no código NUNCA é digitado no guia.
  **Guia do leitor**: com ficha, cada guia mostra também os números DELE na seção 📌 (checklist do começo, atributos, nível,
  corpo, mochila, dinheiro, empregos e o que falta para a promoção, matrícula, cidade, moradias, celular) e marca ✅/🔒 o que
  ele já pode (cada empresa da cidade, cada curso). Empregos e lojas têm o menu **"Ver de…"** por cidade (começa na cidade
  onde o personagem está). **Atalho "❓ Como funciona"** (`guias/atalho.ts`) na entrada de cada app do celular, na mochila
  e na bilheteria: abre o guia na mesma tela e o "↩️ Voltar" reabre a tela de origem (o customId de volta vai no fim do id
  do guia). O fixado do 🗺️・guia-do-servidor tem o botão "📖 Abrir os guias" (clique em mensagem pública abre resposta
  efêmera). Mudou regra ou sistema novo: ajuste o texto do guia dele (ou crie um em `src/guias/` + uma linha em `index.ts`);
  o teste confere que toda página cabe no container, com leitor e em todo filtro. Comando escrito entre crases
  (`` `/perfil` ``) vira menção clicável (ids guardados ao registrar, `comandos/mencoes.ts`).
- **Empréstimos** (`src/sistemas/emprestimos.ts` regras, tela no `banco.ts`; decidido com o dono em 26/11/2026): MiBank → 💸. O
  dinheiro sai da RESERVA e os juros voltam para ela; um por vez, mínimo M¥ 500. **Limite pelo salário** (como o consignado): até 10
  salários do cargo (principal + meio período, que paga metade); sem emprego, sem empréstimo. **Prazos fixos** 2/4/8 semanas com
  juros TOTAIS de 5/12/25%, parcela semanal igual, debitada sozinha da conta (`cobrar`, na rotina dos empregos e logo depois de
  cada salário). **Atraso**: multa de 2% sobre o vencido, juros de 1% ao dia, o salário que cai vai direto para a dívida e **nome
  sujo** (sem empréstimo nem investimento novo) até pagar o vencido. **Quitar** paga o resto (sem desconto). Ficha apagada ou reset:
  a dívida some (o dinheiro já está no livro-razão). `/admin-economia banco ver` mostra o empréstimo; `perdoar-emprestimo` apaga a
  dívida (com motivo e registro).
- **Activity do Discord: a 🍳 cozinha** (`src/atividade/` servidor e API, `web/cozinha/` a página; 26/11/2026, pedido do dono: PILOTO,
  depois vêm trabalhos, vestibular e provas). O mesmo processo do bot serve um site (`servidor.ts`, porta `PORT` ou 80; na Square
  Cloud o `SUBDOMAIN` do `squarecloud.app`). A página só DESENHA (canvas ao vivo: chamas, vapor, faca, colher girada com o dedo,
  virar no ar, sons da Web Audio) e manda os cliques; **quem julga é o motor dos minigames** (`responder`, os mesmos valores dos
  botões: p3, cortar, o1, mexer, t2, provar, tirar, virar, sair; "tempo" quando o relógio acaba), então a partida é a mesma do
  Discord e não dá para trapacear. Login: o SDK pede o código, o bot troca com o `DISCORD_CLIENT_SECRET` e abre uma sessão
  (memória, 6 h). **Tela inicial** (pedido do dono, 27/11/2026): a partida aberta na Activity fica `esperando` e a página mostra a
  receita, as 3 etapas e como jogar; o relógio só corre no Começar (`comecarNaCozinha` → `armarRelogio`; a rotina espera 15 min,
  `ESPERA_DA_TELA_INICIAL_MS`). **👫 Em dupla** (mesmo pedido): a "sala" é a instância da Activity (`sdk.instanceId`; a página pergunta
  o estado a cada segundo e isso marca quem está nela); quem cozinha chama alguém da sala na tela inicial, e vale a regra do cozinhar
  junto (`vezDe`: quem chamou faz as etapas 1 e 3, quem ajuda a 2; o bot recusa o clique de quem não é da vez; os dois veem o fim).
  No teste a dupla fica em "atividade-duplas"; na cozinha de casa, `chamarAjuda` (casa.ts) grava o `COZINHANDO.junto`. **🎵 Música** de fundo (Apple Cider, CC0, `assets/atividade/musica.mp3`) com botão próprio, separado
  dos efeitos 🔊. **Gestos estilo Cooking Mama** (pedido do dono, 27/11/2026: SÓ gestos; o modo de botões e os atalhos de
  teclado saíram a pedido dele): arrastar à cesta, riscar a faca nas linhas pontilhadas (risco deitado empurra os pedaços =
  "pronto"), arrastar à panela na ordem, girar para mexer, levar a tampa, sacudir o pote sobre a tigela (só conta a sacudida que
  começa em cima dela), levar a colher para provar, puxar a panela do fogo, puxão para virar e levar ao prato. Cada gesto vira o
  MESMO valor do botão (`apertar`/`arrastar`/`largar` em `cena.ts`), então o bot julga igual. Todo emoji da página sai pela figurinha do bot (`pintar`; os utensílios da cozinha no lugar de 🧺🔪🥄🫕; ícones
  sem arte no lote 38). Abre pelo 👩‍🍳 **Com capricho** da receita (`comecarNaAtividade` em casa.ts; `abrirAtividade`/`atividadesLigadas` em
  `src/atividade/abrir.ts`: a 1ª resposta do botão É abrir a Activity, e se o Discord recusar `desfazer` devolve os Ingredientes) e
  pelo `/admin-economia empresas testar jogo:<receita>` (receita sempre na Activity). Quem entra pelo Entrar do canal é a dupla. **Mudou web/cozinha/: `npm run atividade`** (esbuild monta `web/publico/cozinha.js`, que VAI para o
  Git; o teste confere que está em dia). `npm run atividade:demo` abre a cozinha num navegador comum (banco em memória,
  `?etapa=fogo` começa numa etapa, outra aba com `?quem=ana` é a dupla). Hospedagem: o app-site da Square Cloud
  (`midara-atividades.squareweb.app`). Portal: Activities ligadas, URL Mapping "/" → o site, OAuth2 redirect `https://127.0.0.1`.

- **💎 Premium** (`src/sistemas/premium.ts`, `/premium`, pedido do dono 27/11/2026): microtransações. A pessoa paga por fora e a
  equipe credita **Onyra** 💎 (a moeda premium, nome do dono; `/admin premium dar|tirar|ver`, motivo + 📋 logs). Onyra NÃO é Mi-Yens (fora do livro-razão, não compra
  nada do jogo) e sobrevivem ao reset/troca (coleção "premium" em `PROTEGIDAS`). Rolls (`PRODUTOS`): 🧬 raça 350 e 🌟 **Roll premium** 500 (Humano 50%, `HUMANO_NO_PREMIUM`; as outras dividem os outros 50% na proporção do comum, regra de 3 em `chancesDoPremium`: 10 ×4 / 5 ×2; as chances aparecem na tela e no guia antes de pagar) (os dois só até o nível 10,
  `NIVEL_MAX_DA_RACA`; raça nova + potencial novo, devolve todos os pontos, idade entra na faixa), 🎲 potencial dos 4 atributos 300, 🎯
  potencial de um atributo 400 (MAIS caro que o geral: a pessoa escolhe qual; pedido do dono, 30/11/2026). O texto de cada roll e item diz
  exatamente o que faz (com a duração). O resultado fica **pendente** e a pessoa escolhe (decisão do dono): novo ou atual; atributo acima do potencial
  novo desce e os pontos que sobram voltam livres. Guia 💎 no grupo Personagem.
  **Navegação do /premium** (pedido do dono, 30/11/2026: "muito botão", "girar de novo", "tudo gacha com animação"): uma **central** em
  imagem que é a MESMA do painel da loja (`desenharOQueAOnyraCompra` com `itensDaOnyra(u)` em premium.ts: as 10 coisas que a Onyra compra, o que cada uma faz e, no lugar do preço, o que vale para a pessoa: vale, comprado, fechado; personagem, vales e saldo no cabeçalho; pedido do dono, 01/12/2026: uma versão só) com 2 fileiras de botões; cada
  seção (`telaSecao`: raça com as cartinhas, potencial com hoje/potencial/faixa, bilhetes com o que tem e ⏫ Ativar) tem só os botões
  dela e o ↩️ Premium; depois de escolher o resultado (ou comprar), volta para a seção com o **🔁 Girar de novo** na frente. Toda roleta
  tem **revelação em GIF** (`animarRevelacao`): raça (cor pela raridade), potencial (cor pela sorte), Caixa de Dotes (cor pelo custo) e o
  **pacote de 10 Destinos** (`animarPacote`: as 10 viram uma a uma, a melhor por último). **Primeiro o GIF SOZINHO, depois o resultado** (pedido do dono, 30/11/2026: "nunca os 2 juntos"; `src/sistemas/revelacao.ts`): o clique vira na hora um cartão ✧ GIRANDO ✧ sem botões, o GIF entra sozinho e o resultado é desenhado enquanto ele toca e só aparece quando ele acaba; GIF com 128 cores (~1,5 s e <1 MB). Destinos e Dotes têm o botão 💎 Premium.
  **Conquistas dão Onyra** (pedido do dono, 27/11/2026; `ONYRA_DAS_CONQUISTAS` em missoes.ts, carteira em `src/sistemas/onyra.ts`): pela
  dificuldade (dias até ela; topo de escada 200, nível 50 = 250) e pelos gastos (CEO, mansão, milhão 300); tudo ≈ 7.840. Paga **uma vez
  por pessoa, para sempre** (`pagas`, na coleção protegida: reset e troca não pagam de novo); as já ganhas foram pagas ao ligar
  (`pagarConquistasAntigas`). Conquista nova precisa de valor na tabela (o teste confere). **Bilhetes 2×** (pedido do dono, 27/11/2026; `ITENS_DA_LOJA` em premium.ts, 💎 250 cada, `src/sistemas/impulsos.ts`): 🌟 Bilhete 2× XP e 💴 Bilhete 2× Ganhos (o nome não pode ter "Mi-Yens": regra do dinheiro) vão para a MOCHILA e a pessoa ATIVA quando quiser (⏫ Ativar na ficha do item): **6 h** (`HORAS_DO_BILHETE` em itens.ts; era 24 h, pedido do dono 30/11/2026), outro igual soma +6 h. 2× XP dobra o XP de RP (o teto de 25 mensagens continua) e o das missões; 2× Ganhos dobra o salário do turno e os Mi-Yens das missões, o extra saindo da RESERVA (sem reserva, só o normal). **Missões** também dão Onyra, valor BAIXO (pedido do dono): 10 na do dia e 50 na da semana (`ONYRA_DA_MISSAO`; era 2/10), no 🎁 Resgatar.
  **💳 Comprar Onyra por Pix na hora** (pedido do dono, 30/11/2026; `src/sistemas/pagamentos.ts` + `mercadopago.ts`): 5 pacotes (R$ 5,90 a
  89,90, 1ª compra com 50% a mais, `BONUS_DA_PRIMEIRA` 1,5 (era em dobro até 30/11/2026, pedido do dono)); cada pedido gera um Pix NOVO no **Mercado Pago** (valor exato, vence em 30 min) num tópico privado do
  💎・loja-premium, e a Onyra cai SOZINHA: o Mercado Pago avisa no site do bot (`POST /mercadopago` em atividade/servidor.ts) e a rotina
  de 1 min confere os abertos; o bot SEMPRE consulta a API antes de creditar (`decidir`: aprovado + valor certo; vencido/cancelado fecha;
  estorno depois de pago só avisa a equipe no 💳・pagamentos). 🔄 "Já paguei" confere na hora. SEM Pix fixo nem comprovante (pedido do dono, 30/11/2026:
  "automatizar tudo"): se o Mercado Pago não gerar o Pix, o pedido não abre e o erro vai para o 💳・pagamentos. Chave de CONTA DE TESTE
  (`test_user`) dá 401 "Unauthorized use of live credentials": precisa das credenciais de produção da conta real. `.env`: `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_PUBLIC_KEY`, `MERCADOPAGO_WEBHOOK_URL`
  e (opcional) `MERCADOPAGO_WEBHOOK_SECRET`. **🎁 Pacote Inicial** (pedido do dono, 30/11/2026; `PACOTE_INICIAL` em pagamentos.ts): compra ÚNICA por pessoa, R$ 14,99, com 1 Roll premium, 2 Rolls de potencial, 1 Bilhete 2× XP e 1 Bilhete 2× Ganhos (💎 1.600 pelos preços da loja, `valorDoInicialEmOnyra`); entra como **VALES** no /premium (`vales` na carteira, onyra.ts; o botão verde usa o vale no lugar da Onyra; roll que não se aplica devolve o vale); não ganha nem gasta o bônus da primeira compra de Onyra. **🚀 Recompensas de booster** (mesmo pedido; `boosts.ts`): por boost ativo, 💎 10 por dia resgatados no 🎁・recompensas-booster (botão, uma vez por dia de Brasília, dia perdido não acumula) e 5% de desconto nos pacotes, que entra no VALOR do Pix (`Pagamento.valor`; o `decidir` confere o aprovado com ele); acumula até 2 boosts (💎 20 e 10%). Conta quem tem boost agora (`premiumSince`), de 1 até 2 pela contagem do bot. O "tem boost agora" é perguntado ao Discord na hora (`estaImpulsionando`, busca forçada). **Boost com o bot desligado** (pedido do dono, 01/12/2026): ao ligar, `recuperarBoostsPerdidos` relê os últimos 100 avisos do canal de sistema e conta, com cartão, os que ele não viu (`vistoAte` no Booster; só de quem ainda impulsiona, só da sequência de agora); depois o `contarBoostersAtuais`. O painel é imagem (`desenharRecompensasDeBoost`). **Ícone da Onyra**: `rp_onyra` (o copinho rosa, lote 63) é o 💎; o diamante de Galeria, Luxo, Patrimônio e nível 35 virou ♦️. **Uma versão de cada tela** (pedido do dono, 01/12/2026: "nada de manter mais versões da mesma coisa"): o painel do 💎・loja-premium (a vitrine de comprar Onyra e o catálogo "O que a Onyra compra") só tem 💳 Comprar Onyra e 💎 Abrir o /premium; os "🔎 detalhes" da loja SAÍRAM: raça, potencial e bilhetes são as seções do /premium (com os números da pessoa), Destinos é a tela 🌠 Destinos (a carta de cada um dos 29 pelo 📚 Arquivo, `dest:carta`, `MENUS_DAS_CARTAS`) e Dotes a tela 🧩 Dotes (cada categoria com os 10 cartões). 💳 Comprar Onyra de dentro do /premium troca a tela no lugar (botão 💎 Premium para voltar). A vitrine antiga dos 4 rolls (`desenharLojaPremium`) saiu. Tela nova do premium: antes de criar, veja se a coisa já tem tela e melhore a que existe. **Em imagem** (`src/ui/loja-paga-imagem.ts`, pedido do dono 30/11/2026): o painel do 💎・loja-premium e a escolha do pacote são a VITRINE (5 pacotes, +% de Onyra por real, faixa da 1ª compra, 3 passos e o que a Onyra compra com o efeito por extenso); a abertura do tópico é o RECIBO com o QR dentro e, fechado, o carimbo PAGO/VENCIDO/RECUSADO (o copia e cola segue em texto). Categoria **💎 LOJA** (depois da CENTRAL): 💎・loja-premium (painel fixado + tópicos),
  🚀・boosts (cartão de cada boost, `src/sistemas/boosts.ts`: o canal de sistema do servidor aponta para cá só com os avisos de boost, o
  bot troca a mensagem do Discord pelo cartão e CONTA os boosts de cada pessoa na coleção protegida "boosters"; o Discord não avisa
  quando alguém tira só um de vários boosts) e 🎁・recompensas-booster (ainda descrito: recompensas por 1, 2 e 3+ boosts, proposta com o dono).

- **Mais telas em imagem** (pedido do dono, 27/11/2026: "faça todos"; todas deitadas, 1200 de largura, kit `painel-kit.ts`; o
  arquivo de `src/ui/` recebe os dados prontos e não lê sistema; desenho que falha volta à tela de texto onde é mensagem de canal):
  - 🎁 **Presente** (`ui/presente-imagem.ts`, `imagemDoPresente` em trocas.ts): a CAIXA aberta vista de cima (grade com arte,
    ×quantidade, borda da raridade, 💗 +N de quem sobe a afinidade), envelope dos Mi-Yens e bilhete; no canal, tampa com laço e
    etiqueta De/Para; aceito, carimbo ENTREGUE e a afinidade ganha (`concluirOferta` devolve o `ganho`).
  - 🤝 **Mesa de troca** (`ui/mesa-imagem.ts`, lista por `coisasNaImagem` em oferecer.ts): mesa de madeira, um lado por pessoa
    (retrato, estado, grade, Mi-Yens; na revisão, por extenso), carimbo PRONTO/CONFIRMADO/TROCADO, faixa do aviso; sem 💗 (troca
    não dá afinidade). A mensagem da mesa menciona os dois (`<@a> ⇄ <@b>`).
  - 💎 **Premium** (`ui/premium-imagem.ts`): vitrine dos 4 rolls (preço, trava, chances comum → premium, o personagem de hoje) e o
    resultado como CARTA de gacha (moldura pela raridade, `raridadeDaRaca`; no potencial, `sorteDoPotencial`) com ATUAL × NOVO.
  - 🌟 **Distribuir pontos** (`ui/pontos-imagem.ts`, na cor pessoal): a medalha do nível ("SUBIU DE NÍVEL!" quando há ponto livre:
    é o "aviso de nível", que não existe à parte) e os atributos em bolinhas; a confirmação mostra "5 → 6" e o que muda
    (`consequenciasDoPonto`: vida, mochila, combate, tempo/erros dos minigames, pelas funções dos sistemas).
  - 🛒 **Balcão** (`ui/loja-imagem.ts`; só o balcão, o MiMarket continua): a VITRINE (placa com saldos, toldo, prateleiras com a
    arte, etiqueta de preço, estoque, ESGOTADO, 20+) e o item ao lado do CUPOM (quantidade × preço, traço da raça, total por
    extenso, carteira/conta com o que sobra ou falta).
  - 🍙 **Consumir** (`ui/consumir-imagem.ts`): as 5 barras ANTES → DEPOIS com o item no meio e os efeitos (buff com prazo, debuff que
    saiu ou ficou), pelo `antes`/`depois` de `consumirUm`; entra no lugar do recado (opção `consumo` da mochila).
  - 🎂 **Aniversários** (`ui/aniversario-imagem.ts`): Próximos = calendário de 5 semanas com retratos e "Mais adiante"; dia 1º =
    calendário do mês; meia-noite = cartão de parabéns (retrato do personagem, ou o avatar baixado; bolo, varal, confete).
  - 🎟️ **Ingresso do lazer** (`ui/lazer-imagem.ts`, primo do bilhete da viagem: lugar, efeito em números, dupla, data, preço,
    canhoto); na diversão o jogo abre numa efêmera logo abaixo. ♨️/🌌/🌙 saem em Twemoji (`SO_TWEMOJI`) até ter arte (lote 39).
  - 🎁 **Resgatar missão** (`ui/recompensa-imagem.ts`): o BAÚ abrindo em cima do Hoje com XP, Mi-Yens e Onyra (e "Subiu para o nível N!").
  - 📥 **Análise de ficha** (`ui/analise-imagem.ts`): formulário com a aparência inteira (clipe), nome/"Filho(a) de", sexo, gênero
    (cis/trans), idade com a faixa da raça, raça, cidade, origem e atributos em bolinhas (atual → potencial → teto 3×); edição marca
    "MUDOU"; decisão vira carimbo. Personalidade e história continuam em texto embaixo; a aparência só na imagem (a cópia "no
    tamanho original" saiu, repetida, pedido do dono 27/11/2026). A **ficha aprovada** no ✅・aprovação-de-fichas usa a MESMA folha
    (tipo "arquivo", carimbo APROVADA, atributos de agora) + personalidade e história em texto; os cartões antigos dos dois canais
    foram refeitos uma vez ao ligar (`redesenharFichasNaImagem`, marca "fichas-img" em "migracoes").
  - 🎫 **Ticket** (`ui/ticket-imagem.ts`, 1200×290): tipo, nº do caso, quem abriu e quando, ABERTO/ENCERRADO, no topo do tópico e
    do alerta no 🚨; ao encerrar, as duas mensagens são editadas (`Caso.abertura`) e o botão fica desativado.

- **🛡️ Conta de admin** (`src/sistemas/conta-admin.ts`, `/admin conta-admin ligar|desligar|ver`, pedido do dono, 28/11/2026): conta da
  equipe MARCADA por comando (coleção "contas-admin", em `PROTEGIDAS`). Conta como **presente em qualquer cidade** (`estaNaCidade`
  em viagem.ts; a bilheteria que ela abre vira o ponto de partida); VER as cidades já vem do cargo da equipe (o bot não dá todos os `loc_`). **Dinheiro infinito
  SEM quebrar a economia fechada** (`mover` em economia.ts): saldo lido = `SALDO_DE_ADMIN`, nada se grava nela; pagar a um sistema
  (loja, passagem, obra...) é de graça e nada se move; pagar a um JOGADOR sai da reserva; o que um jogador paga a ela vai para a reserva.
  Na loja não baixa estoque nem conta nas vendas (ações). Ligar devolve o dinheiro que tinha à reserva; desligar dá o inicial de
  personagem novo. **Fora dos rankings** (MiBank, ships), não ocupa vaga e não é promovida sozinha (não toma cargo/CEO de ninguém),
  **sem limites por dia** (turno, entrevista, aulas, vestibular, prova, lazer, bandejão, horta, treino, teto de RP, anti-spam do Chat),
  **sem requisitos** (nível, atributo, idade 20+, celular = tier IV, diploma, orçamento, espaço da mochila) e **corpo sempre cheio**
  (`necessidadesDe`, `gastarAgora`, `impedimento`). A ficha **sai do ✅・aprovação-de-fichas** e a aparência de outra obra **fica livre**
  (sai do 🎭・aparências-em-uso); ao desligar, volta (a aparência só se ninguém pegou): `ajustarFichaDaContaAdmin` em ficha/analise.ts.
  Afinidade (presentes/semana, teto do dia) continua com limite: mexe com o jogador do outro lado.

- **🌠 Destinos e 🧩 Dotes** (plano no Claude Doc "Midara — Destinos e Dotes", decisões do dono em 30/11/2026; **feito**, com a
  arte dos lotes 63 e 64 desde 02/12/2026: cada Destino e Dote tem um Unicode só dele em destinos.ts/dotes.ts, ligado em `destino_`/`dote_` de EMOJIS). **Nomes dos Destinos e Dotes não mudam** (pedido). Dados e regras puras em
  `src/data/destinos.ts` (29 Destinos em 5 raridades, chances, pity em escada `chancesDoRoll`/`avancarPity`: Raro 10, Épico 30/45,
  Lendário 60/85, Mítico 220/280; nascimento sem Mítico; Estelar = Épico+) e `src/data/dotes.ts` (70 Dotes, custo −1 a 3, `PD`,
  `pontosDeDote`, `espacosDeDote`, `problemaDoConjunto`: 6 no máximo, 3 por categoria, 1 de perdão, 2 peculiaridades, pares que não
  combinam). **Destino** (`src/sistemas/destino.ts` regras, `destino-telas.ts` telas `dest:*`, `src/ui/destino-imagem.ts`): coleção
  "destinos" do personagem (ativo, potencial que ele pôs na ficha, joia da Coroa, recarga do ativável, sequência, profecias) e
  "destino-conta" da CONTA, em `PROTEGIDAS` (pity, Fragmentos, grátis, Estelares, Arquivo, `pagos`, o PENDENTE: a pessoa escolhe novo
  ou atual em até 24 h; o que sobra vira Fragmentos). Roll 💎 160, 10 por 1.440; grátis nos níveis 10-50, marcos (casamento, CEO, mansão,
  milhão) e a cada 4 semanas de missões semanais, uma vez por conta (`concederGratis`); 50 Fragmentos = 1 roll; Recordar do Arquivo
  (Incomum a Épico). **Revelação em GIF** (`animarRevelacao`, Raro+; pedido do dono: "animação daora tipo pegar carta foda no
  umamusume"): constelação, carta de tarô tremendo, clarão, a carta virando e a festa, maior a cada raridade (quadros em paralelo, ~3 s).
  **Dotes** (`src/sistemas/dotes.ts`, `dotes-telas.ts` telas `dote:*`, `src/ui/dotes-imagem.ts`): coleção "dotes" do personagem e
  "dotes-conta" da CONTA (Essência, caixas da semana); sintonia de 1 h, trava em turno/aula/minigame/viagem (`atividadeEmCurso`),
  Escolhas por nível (5 em 5) e por marco (temática; as atrasadas também, `sincronizarEscolhas`), Caixa só em Onyra (💎 120, 3/semana),
  5 Essências = Escolha livre, 3 conjuntos, feitos (`FEITOS`, `registrarFeito`). **Ficha**: capítulos 🌠 destino e 🧩 dotes depois dos
  atributos (`ficha/nascimento.ts`: roll em ROLAGENS, o filho pode HERDAR o Destino de quem troca, opções de Dote pelo potencial + 1 Dote
  de cada pai, aprovação grava com `nascerPersonagem`); quem tinha ficha revela pelo `/perfil` (aviso no perfil). **Efeito**: o
  `efeitoDe` (`tracos.ts`) soma raça (a desvantagem some ou cai pela metade com o especial) + acessórios + `limitarDestinoEDotes`
  (`TETOS_DE_DESTINO_E_DOTES`, teto SÓ do sistema novo); campos novos salario, xpProfissional, precoGrande, mochila, `segundosEm`/
  `perdao` por `AlvoDeMinigame` (`extraDoMinigame`). As mecânicas próprias (`ESPECIAIS_DE_DESTINO`/`ESPECIAIS_DE_DOTE`) são lidas onde
  valem por `temEspecial` (`src/sistemas/especiais.ts`, com `usarHoje`/`usarNaSemana`, `quebrarRegra`, `tetoDeRpDe`); `futuro` = só
  com combate/poderes. `/perfil` → 🌠 Destino (quem visita vê a carta) e 🧩 Dotes; `/premium` → 🌠 Destinos. `/admin destino
  ver|definir|dar-roll|fragmentos|zerar-pity|dar-dote|tirar-dote|dar-escolha|slot`. **🗄️ Slot de Destino** (pedido do dono, 30/11/2026;
  `PRECO_DO_SLOT` 💎 800, compra única da CONTA): guarda um 2º Destino SEM efeito (`guardado`); no roll, "guardar o novo" (g) ou "novo +
  guardar o atual" (s); 🔁 troca com o ativo 1 vez por dia, só pelo botão da tela 🌠 Destinos (no lugar do comprar; o 📜 Meu Destino só aponta para lá) (`TROCA_DO_SLOT_MS`, não no meio de turno/aula/minigame/viagem), levando
  recarga, profecias e joia. Os 🔹 Fragmentos aparecem em texto na vitrine (quanto tem, quanto falta, de onde vêm). Botões com preço em
  Onyra usam o ÍCONE da Onyra (o 💎 vira `rp_onyra`; rótulo de botão não mostra emoji próprio, então o número vai sem 💎). Guias 🌠 e 🧩 no grupo Personagem (o menu do `/guia`
  virou dois quando passou de 25 guias).

- **🗳️ Votações** (`src/sistemas/votacao.ts` regras e Discord, `src/ui/votacao-imagem.ts` a tela; pedido do dono, 30/11/2026:
  "comando para admin criar votação com tela, e quem é boost conta como 2× voto"): `/admin-mundo votacao criar pergunta opcoes motivo
  [horas] [canal] [marcar]` (2 a 10 opções separadas por `;`, padrão 24 h), `encerrar` e `ver` (a tela + quem votou em quê). A
  mensagem é a imagem (pergunta, uma barra pastel por opção com % e votos, 🚀 por opção, selo ABERTA/ENCERRADA, coroa na vencedora)
  e um botão por opção (`vot:v:<id>:<n>`): outra opção troca o voto, a mesma tira. **Quem impulsiona o servidor NA HORA DO VOTO vale
  `PESO_DO_BOOSTER` (2)**, pelo `premiumSince` do membro. A imagem se redesenha 2,5 s depois do clique (cliques juntos = um desenho);
  a rotina de 1 min encerra as vencidas. Coleção "votacoes" em `PROTEGIDAS`.

- **🗺️ Mapas dos canais e `/mapa`** (`src/data/mapas.ts` plantas, `src/ui/mapa-imagem.ts` desenho, `src/sistemas/mapa.ts` tela; pedido do
  dono, 29-30/11/2026): cada lugar de RP tem um mapa PINTADO (`assets/mapas/<canal>/chao.webp` e `chao_quebrado.webp`, 20 × 12 casas)
  e a planta da luta (livre, bloqueia, água, difícil, objetos que quebram). Feitos os 106 (todas as cidades e as duas escolas; lote 65 com as regras de perspectiva no pedido). Moradia de jogador não tem mapa. **`/mapa`** (sem opção; o lugar é o
  canal, efêmero): o mapa na hora de Brasília (de noite, interior só escurece o lado de fora: os contornos em pixels de `assets/mapas/<canal>/fora.json`, pedido do dono 01/12/2026; a grade `fora` antiga só vale sem eles), com tokens de quem escreveu RP ali nos
  últimos 30 min (`quemEscreveuNoCanal`) e de quem abriu, ⚔️ Visão da luta / 🗺️ Ver o lugar, 🚶 quadrado 3 × 3 de setas (as 8 direções; na diagonal não passa espremido entre duas paredes; o meio é 🔄 Atualizar) que andam o SEU token uma casa (só em casa pisável e livre; posição guardada em "mapa-posicoes", uma por pessoa, e quem andou ali há 30 min aparece para os outros; pedido do dono, 01/12/2026), e os MESMOS botões do cartão fixado
  (`botoesDoLugar` em mensagens/lugares.ts: loja, bilheteria, hotel, lazer, lavanderia, bandejão). Canal sem mapa diz que não tem.
  Arte que já está pronta NÃO se corrige com o Codex sem o dono pedir (lote 62: ele preferiu o antes em 10 mapas).

Ainda descritos, não desenvolvidos: voz temporária, logs de moderação.

### Especificação do Midara (PDF "Sistemas Fundamentais", 25/11/2026)

O dono mandou implementar o documento **por fases, perguntando cada decisão**. Já decidido com ele:
- Escala de atributos: a ATUAL (inicial da raça + potencial até **3×**; era 2,5×, subiu a pedido do dono em 26/11/2026: o potencial
  já sorteado foi reescalado uma vez mantendo a sorte, `reescalarPotencial` em racas.ts e `migrarPotencial3x` em pontos.ts, nas
  fichas, fichas em criação e rolagens guardadas), não a 1–10 do documento.
- Economia: **reserva do MiBank** (quantia fixa criada uma vez; salários/recompensas saem dela, compras e contas
  voltam): Mi-Yens nunca nascem nem somem. Carteira × banco ainda não feitos.
- **Um personagem por conta.**
- Feito: progressão (acima). **Depois, em fases próprias:** talentos (só quando houver mecânica para eles), teste
  d20 (junto do combate), economia, empregos/atividades, moradia, celulares/MiHub, poderes/combate.
Lugares de RP (hotel, ruas, casas de bairro) continuam canais de texto; as moradias dos jogadores seguem a regra própria (apartamento tópico, casa canal, mansão fórum).

### 2a. Balanceamento (pedido do dono, 01/12/2026)

**`docs/combate/regras-de-balanceamento.md` manda** em tudo que mexe em poder (combate, magia, artes marciais, equipamento,
efeitos, mapas, Destinos, Dotes, raças, itens e recompensas): as regras de §A e as decisões aprovadas de §C sempre valem, e toda
mecânica nova passa pelo checklist de §D antes do código. Regra nova só com o ok do dono, registrada lá antes. O sistema de
combate terminou a entrevista e está na **implementação** (etapa 6 de 6, aprovada em 02/12/2026: `docs/combate/regras-do-combate.md` é o que o código implementa, na ordem do §11; `arquitetura.md`, `prototipos.md`, `balanceamento.md` e a simulação `simulacao.mjs`). **Fase 1 feita** (02/12/2026): números em `src/data/combate.ts`, motor puro `src/sistemas/luta.ts` (teste `tests/luta.test.ts`), Discord em `src/sistemas/luta-discord.ts`: `/combate usuario` desafia no canal (lugar com mapa, fora das zonas seguras escolas/hotel; aceitar/recusar em 10 min), a mensagem vira a ARENA (mapa tático com os tokens, vida, mana, postura, log, aviso da vez marcando quem joga), 🎮 abre o painel efêmero (setas 3 × 3, 🏃 Avançar, 👊 ataque básico, 🛡️ Defender, ⏭️ passar, menu da postura de reação, 🏳️ render-se), rotina de 15 s (prazo de 90 s, desafio que expira), no fim o dano vai para o corpo (`ferirAgora`), o esforço (`ESFORCO_POR_PA`) e o histórico ("historico-de-lutas", protegida, `valeOPremio`). `/admin-mundo combate ver|encerrar`. **Fase 2 feita** (02/12/2026): as 26 condições + os 2 estados das reações e os 9 elementos com as 12 reações em `src/data/condicoes.ts`, aplicados por `src/sistemas/luta-efeitos.ts` (`aplicarCondicao` com resistência e acúmulo, `aplicarElemento` com marca/reação, `causarDano` pelo 🔰 escudo, dano por turno e durações no começo da vez, fogo no chão do Incendiar, Congelado pula a vez, Exausto pela energia 0 do corpo); ⬆️ Levantar e 🤼 Soltar-se no painel; ícones na arena. Ninguém aplica ainda (não há técnica nem feitiço): as fases 3 e 4 chamam essas funções. **Fase 3 feita** (02/12/2026, magia): números em `src/data/magia.ts` (formas, efeitos, modificadores, escolas, degraus, mestres, dom, e as contas puras do feitiço: `manaDo`, `paDo`, `problemaDoFeitico`, `nomeAutomatico`); regras em `src/sistemas/magia.ts` (coleções "dominios" e "grimorios": o ESTUDO libera o próximo degrau e a PRÁTICA completa o atual, `praticar` com teto de 10/dia no fim de luta que vale; `temDom`/`elementoDoDom` pela raça, Dote ou Destino; mestre na cidade dele, 3 dias, e livro da Livraria, 7 dias, com a falha SORTEADA ao começar e resolvida ao ler `dominioDe`; humano sem dom só na faculdade); o feitiço na luta em `src/sistemas/luta-magia.ts` (`lancar`: alvo automático, ajuda só 🧍 Em si até o grupo, Raio/Área, empurrar/puxar com batida, 🗡️ Na arma = `naArma` lido no `golpe`); telas em `src/sistemas/magia-telas.ts` (`mag:*`: 📖 Grimório, construtor com menus, 🔮 Aprender magia), abertas da ficha do `/combate` (`telaFichaDeLuta`); no painel da luta, o menu ✨ Lançar feitiço (`cmb:fe`). 🎓 **Faculdade de Magia** (área "magia" em estudos, minigame Reação elemental `curso:magia`): cada período aprovado dá 1 estudo (`darEstudoDeMagia` em `resultadoDaProva`). **Fase 4 feita** (02/12/2026, artes marciais e ensino): números em `src/data/artes-marciais.ts` (10 estilos, 17 técnicas, graus Aprendida/Treinada 20/Dominada 50 usos, dojôs com preço pela semente, as regras do professor); regras em `src/sistemas/artes-marciais.ts` (coleção "artes-marciais": estilo principal, técnicas e usos com teto de 10/dia em luta que vale, `aulaNoDojo` na cidade do dojô para o caixa da academia, até 2 por dia, `trocarEstilo` M¥ 2.000 volta o antigo a Aprendida; Agarrar todo mundo sabe); a técnica na luta em `src/sistemas/luta-tecnica.ts` (`usarTecnica`: o bônus só nas técnicas do estilo PRINCIPAL, MMA leva os de número pela metade; o `golpe` ganhou `critMin`, `danoExtra` e `aoAcertar`); 🧑‍🏫 **jogador ensina jogador** em `src/sistemas/aulas.ts` (magia e técnica: convite no canal com preço 50-200% do NPC, o aluno paga pela conta e o dinheiro fica na RESERVA até a aula fechar por 3 trocas de RP, `rpNaAula` chamado do RP no index.ts; fechou = 90% ao professor, o aluno aprende, magia sem dom falha pelo degrau do professor e espera 3 dias; 2 h sem fechar devolve; afinidade fonte "aula"); telas em `src/sistemas/artes-marciais-telas.ts` (`art:*`, `aul:*`), na ficha do `/combate`; no painel, o menu 🥋 Usar técnica (`cmb:tc`). **Extras feitos** (02/12/2026): 🏋️ treino no dojô (menu `art:tr`, minigame da academia no modo "treino", 1× por dia, +3/+3/+1/0 usos pelo placar, `TREINO_DO_DOJO`); **Instrutor(a)** = quem trabalha num dojô do 2º cargo para cima (`ehInstrutor` em aulas.ts): na aula de técnica entre jogadores a base fica 25% menor (`DESCONTO_DO_INSTRUTOR`) e o aluno leva uma 2ª técnica Dominada dele (`alvo2`); ✨ técnica própria no nível 30 (`art:pm` + `artform:pr`, `definirPropria`: nome e descrição sobre o molde de uma técnica que sabe; na luta aparece com o nome dele). **Fase 5 feita** (02/12/2026, equipamento; preços das 15 peças aprovados pelo dono no mesmo dia): números em `src/data/equipamento.ts` (`EQUIPAMENTOS` por id do item do catálogo, categoria Especiais; tiers com durabilidade 30/45/60/80, licença, apreensão, mercado ilegal); regras em `src/sistemas/equipamento.ts` (coleção "equipamentos": o equipado só APONTA para a mochila, desgaste por item e balas soltas; o desgaste é de quem usou: item gasto não passa adiante sem conserto (/dar, mesa, MiMarket, baú: `gastoQueNaoPassa`) e o descartado leva o desgaste junto (`esquecerDesgaste`); 🔧 `consertar` 1% do preço por ponto, 70% à loja que vende; 🪪 licença = minigame da delegacia no modo "licenca" do motor, Bom+ paga M¥ 3.000 e vale 30 dias, coleção "licencas"; 🚓 `comprarNaDelegacia` só com licença, em Osaka; 🕶️ mercado ilegal achado pelo RP no Distrito de Shinsekai (`rpNoShinsekai` no index.ts), carteira, × 1,8 à reserva, 1-2 por dia; `depoisDaLuta`: desgaste, balas, 30% de apreensão de quem atirou sem licença); no motor (`luta.ts`): ação "arma" (alcance, 🔫 tiro com dano fixo e bala, espingarda perde por casa, faca Sangrando, bokken + Karatê) e "pegar" (tira o ✋ Desarmado), `reducaoDe` (físico/tiro no `golpe`, magia no luta-magia), `choqueDe` (+Defesa ao bloquear, +1 PA na arma), `socoDe` (soco inglês nos socos e nas técnicas de soco); a Esquiva da armadura entra na `fichaDeLuta`; peça quebrada não entra. Tela `src/sistemas/equipamento-telas.ts` (`eqp:*`) pelo botão 🗡️ Equipamento da ficha de luta; no painel, 🗡️ a arma (`cmb:w`) e 🤲 Pegar (`cmb:pg`). **Fase 6 feita** (02/12/2026, grupo e assíncrono): o desafio do `/combate usuario` vira um cartão onde quem está na cidade ENTRA num dos lados (🔴/🔵, até `MAXIMO_POR_LADO` 4, `cmb:entrar|sair`) e quem desafiou escolhe ⚡ ao vivo ou 🐢 assíncrona (`cmb:modo`); `comecarLuta` recebe os lados como listas e `posicoesDoGrupo` espalha cada lado em volta da sua âncora. No motor, `rendeu` (🏳️ rendição ou ⌛ 2 prazos) tira SÓ aquela pessoa (`ativo`), e a luta acaba quando um lado inteiro está fora; no **assíncrono** (`PRAZO_ASSINCRONO_MS` 12 h) todos agem na mesma rodada em qualquer ordem (`podeAgir`, `agiram`, `faltamAgir`), que fecha quando todos agiram ou no prazo (quem não jogou fica em 🛡️ Defender). Feitiço de ajuda chega aos aliados (Raio: os do alcance; Área: os em volta; as outras formas: o aliado com menos vida). Lutar do mesmo lado numa luta que vale dá afinidade (fonte "luta", +15, teto 30 por dia); o anti-farm conta cada par de lados opostos e os prêmios (prática, missão, conquistas). **Prêmios das lutas = SÓ missões e conquistas** (pedido do dono, 02/12/2026; nada de dinheiro nem XP): ações `luta` e `vitoria` em missoes.ts (diária "Lute uma luta" e semanal "Vença 3 lutas", só para quem já lutou, `Pode.luta`), escadas de conquista (lutas 1/10/50/150, vitórias 1/10/50/100) e os momentos do grupo ⚔️ Lutas dados no fim (`conquistasDaLuta` em luta-discord.ts: Por um fio = vencer com 1 de vida, Intocável, Virada épica abaixo de 20% (`vidaMin`), Exército de um(a) só, Trabalho em equipe 4 × 4, Xadrez lento, Nocaute relâmpago, Arsenal completo, Bandeira branca) e Faixa preta / Arquimago(a) pelo marcos.ts; só em luta que vale (`valeOPremio`). 💚 A cura de feitiço tira 1 condição ruim (não tira posição nem o Exausto). ☠️ **Até a morte**: quem desafiou liga no cartão e TODOS dão o sim lá (`simMorte`; o Aceitar vale como o sim do desafiado); quem cai (vida 0, não rendição) morre no fim: vira NPC na árvore (`virarNpc` em familia.ts, a mesma da troca) e sai pelo `resetarPessoa` (o pago com Onyra fica). `/admin-mundo combate licenca|tecnica|dominio` (com motivo e 📋 logs). **Times e todos contra todos** (02/12/2026, decisão em regras-de-balanceamento §C): o cartão do desafio tem times de 4 cores (até `MAXIMO_DE_TIMES` 4 de 4) ou todos contra todos (cada um é um lado, `formato` na luta); até `MAXIMO_NA_LUTA` 8; `lado` é número e `posicoesDoGrupo` espalha 3+ lados. **Ícones do combate** (lotes 67-71, `docs/pedidos-emoji/lote-6*-combate-*`): vão **por nome** (`rp:<nome>`, `icone()`/`semIcones()` em emojis.ts: o mesmo Unicode tinha outro sentido, ⚡ = lata de energético), direto nos dados (`emoji` das condições, elementos, escolas, formas, efeitos, modificadores, estilos, técnicas e equipamento); `pngDoEmoji`, `emojiDoBot` e `emTexto` entendem o `rp:` e rótulo de botão/menu tira ele. Retratos dos 6 mestres em `assets/combate/mestres/`. A ARENA é o mapa com os tokens (selos das condições, aro dourado em quem joga) e um cartão por lutador embaixo (`src/ui/luta-imagem.ts`, `embaixo`/`titulo` do `desenharMapa`); o fim é a tela 🏁 do resultado (pódio, vida final, conquistas da luta, faixa de luto); 🔮 Aprender magia tem a imagem dos mestres (`src/ui/mestres-imagem.ts`) e a aula entre jogadores é um cartão em imagem que muda de estado (`src/ui/aula-imagem.ts`, `cartaoDaAula`). **Telas do combate em imagem** (pedido do dono, 02/12/2026: "interfaces e botões bem abaixo do esperado"): a **ficha de luta** (`telaFichaDeLuta`, assíncrona) é o hexágono de `desenharCombate` + os cartões de equipamento, artes marciais, grimório e lutas (`arsenal`); é a MESMA do ⚔️ Combate do próprio `/perfil` (de outra pessoa, só o hexágono) e termina com ↩️ Perfil. O **painel da luta** traz o mapa (o mesmo desenho vai à arena, `desenharArena`) e os botões são um CONTROLE: 3 fileiras com as setas à esquerda e as ações à direita (👊 Socar fulano · PA, 🛡️, 🏃, ⏭️, 🗡️ arma, 🏳️); 🎮 e 🏳️ de dentro do painel trocam no lugar. Tokens da luta com barrinha de vida (`vida` em `TokenNoMapa`) e, em grupo, o aro na cor do lado. O **desafio** é um cartaz VS (`src/ui/desafio-imagem.ts`) com os botões por papel (responder, entrar num lado, ajustes de quem desafiou). 🗡️ Equipamento, 📖 Grimório (e a prévia do ➕ feitiço), 🔮 escolas de magia e 🥋 Artes marciais usam a grade de cartas `src/ui/cartas-imagem.ts` (`desenharCartas`). O **`/combate`** (de membro) já foi aprovado pelo dono como comando do combate.

### 2b. Divisórias entre os canais (pedido do dono, 26/11/2026)

Toda categoria fixa tem **divisórias**: canais de TEXTO trancados (`div()` em `estrutura.ts`, `divisoria: true`; o montar herda
quem vê da categoria e tira escrever, reagir, tópico e conectar). Texto e não voz porque o Discord SEMPRE põe os de voz abaixo
dos de texto; o nome vai em caixa-alta pequena com espaço braille (`୨୧・ᴄᴏᴍᴇʀ⠀ᴇ⠀ʙᴇʙᴇʀ・୨୧`) porque o Discord deixa canal de
texto em minúsculas e troca espaço por hífen. Na categoria de voz, a divisória é de voz (`━━ ୨୧ SALAS ୨୧ ━━`). **Cidades e
escolas** se organizam sozinhas pelas seções do guia (`SECAO_DO_LUGAR`): cidade = Chegada e serviços (transporte primeiro;
o primeiro lugar leva a capa da cidade), Pontos turísticos, Comer e beber, Compras, Lazer, Bairros; escola = Entrada, Aulas,
Comer, Lazer, Serviços, Moradia. Lugar de **3+ canais** (o Hotel Lumière) ganha divisória própria no fim da seção
(`COMPLEXO_DO_LUGAR` em `guia.ts`). Casas e Mansões (canais que o bot cria) não têm divisória.

### 3. Mensagem do bot em canal onde membros escrevem fica fixada

Canais de RP e comunidade: a conversa empurra a mensagem do bot para cima, então ela vai
**fixada** e a descrição do canal avisa "📌 … nos fixados". Pedido do dono (24/11/2026).

### 4. Escolas têm categoria própria

Escola Técnica Hanazono (18+, em Hanazono) e Universidade Seiran (18+, em Tokyo) são categorias
separadas das cidades (`ESCOLAS` em `src/data/cidades.ts`). Pedido do dono (24/11/2026).

### 5. Comandos: poucos, e tudo é subcomando

Membro comum usa **botões, menus e formulários**, não comando. Comando de barra é para a equipe (ou
quando o dono pedir), e o servidor não pode encher de comandos soltos (pedido do dono, 25/11/2026):

- **Comando recebe só as entradas NECESSÁRIAS e abre um container** (pedido do dono, 25/11/2026): em
  geral só a pessoa (`usuario`). O resto (item, quantidade, escolhas, confirmação) é por menus, botões e
  formulários no container, de forma intuitiva. Modelo: `/perfil [usuario]`, `/dar usuario`,
  `/trocar usuario` (`src/sistemas/montagem.ts`). O teste de comandos confere que os de membro só pedem `usuario`.
- **Comando de ADMIN é o contrário: direto, sem painel** (pedido do dono, 25/11/2026). Tudo vem nas opções
  (`/admin mochila dar usuario item motivo [quantidade]`), com autocompletar para item/empresa/loja, e a ação
  acontece na hora. `motivo` é opção obrigatória (depois das outras obrigatórias). Só olhar é `ver`.

- Poucos comandos raiz (hoje `/admin`, `/admin-economia`, `/admin-mundo`, `/perfil`, `/dar`, `/trocar`, `/celular`, `/guia`, `/premium`, `/mapa`, `/combate` e `/ping`).
  **A equipe tem 3 raízes por ÁREA** (pedido do dono, 26/11/2026: o Discord recusa um comando raiz acima de 8000 caracteres
  e o /admin estava no limite): `/admin` (ficha, aparencia, progresso, mochila, aniversario, premium, destino), `/admin-economia` (banco,
  empresas, lojas, estudos) e `/admin-mundo` (moradia, viagem, celular, combate). Sistema novo entra na área dele; área nova só com pedido. **Exceções** pedidas pelo dono
  (25-26/11/2026; `/mapa` em 30/11/2026; `/combate` em 01/12/2026): `/perfil`, `/dar`, `/trocar`, `/celular`, `/guia`, `/premium`, `/mapa`, `/combate` e `/ping` são de membro e sem grupo (`ComandoSimples` em `comandos/tipos.ts`); não abrir outra sem pedido. **Sistema novo = grupo novo** dentro do raiz que já existe:
  `/admin <sistema> <ação>` (`/admin ficha ver`, `/admin aparencia liberar`; ou `/admin-economia`, `/admin-mundo`). Nunca
  comando raiz novo para um sistema.
- Cada grupo num arquivo: `src/comandos/admin/<sistema>.ts` exporta um `Grupo` (`comandos/tipos.ts`),
  e entra na área dele em `src/comandos/admin/index.ts` (o teste confere o limite de cada raiz). O tipo `Comando` só aceita grupos.
- `/admin` só aparece para quem tem "Gerenciar mensagens" e confere o cargo da equipe ao usar.
- Mudou comando, grupo ou opção: o bot registra sozinho ao ligar (deploy); `npm run comandos` faz na hora. O teste
  `tests/comandos.test.ts` confere o formato.

### 6. Servidor +18; personagem é sempre maior de idade

**Membros**: servidor **+18** (pedido do dono, 27/11/2026; foi 16+ de 25 a 27/11, não volte a ele). NSFW só em canal
específico restrito por idade. Isso aparece na Triagem (`src/data/comunidade.ts`), na descrição
do servidor, no tópico do 📜・regras, nas boas-vindas e nas regras (`src/mensagens/info.ts`).

**Personagens**: em qualquer raça: corpo, aparência e jeito de adulto, idade mínima 18 e máxima pela raça
(`src/data/racas.ts`). Texto de regra fala em **maioridade**, não em "18 anos" (a idade depende da
raça). Pedido do dono (25/11/2026).

### 7. Identidade visual: ୨୧ MIDARA ୨୧ (documento do dono, 25/11/2026)

Estética **kawaii, delicada e ornamentada**, inspirada em comunidades antigas do Amino, fóruns japoneses e
interfaces de RPG: molduras, divisórias, flores, corações, estrelas, laços e símbolos decorativos, com **bastante
ASCII/Unicode**, organizada, elegante e reconhecível. Paleta: rosa, branco, pastel e tons suaves. Deve passar a
sensação de uma interface de RPG social japonês (fantasia moderna + kawaii + comunidades clássicas da internet):
delicado, romântico e levemente misterioso. Consistente entre sistemas, mas cada módulo pode ter os seus símbolos
e títulos.

**Telas novas: pastéis variados e unissex** (pedido do dono, 27/11/2026: "mais unissex, mantendo o tom pastel, mas sem ser
tudo rosa"). Toda tela, cena ou arte NOVA usa pastéis variados (menta, azul-bebê, lilás, pêssego, amarelo-manteiga,
verde-sálvia, creme), escolhidos pelo assunto ou lugar; o rosa vira um dos tons ou detalhe, não o fundo e a moldura de
tudo. O traço, os enfeites e a suavidade continuam. As telas antigas só mudam se o dono pedir. **Banners e barras dos containers** (29/11/2026, pedido do dono): o rosa
é a MARCA, na porta de entrada (`info`), em Hanazono e no carinho (`comunidade`); cada sistema tem a sua cor em `COR`
(`src/ui/container.ts`): central menta, personagens lilás, banco verde-água, economia sálvia, veículos pêssego, staff
azul-acinzentado, Tokyo neon lilás, Kyoto vermelho do torii. A cartela de cores tem fundo neutro.

**Como isso vira código** (o kit aplica sozinho; não reinvente por tela):
- `src/ui/enfeites.ts` guarda os enfeites (molduras, divisórias, cabeçalhos por módulo, kaomojis, rodapés).
- `cartao()` (`src/ui/container.ts`) põe a **moldura** (topo depois do banner, base antes dos botões) e o
  **cabeçalho do módulo** (`{ modulo: "banco" }` → `✧ FINANCIAL RECORD ✧`, alinhado à esquerda: recuo não centraliza
  porque a fonte do Discord não é monoespaçada; mensagem que já abre com moldura própria só ganha o cabeçalho); `divisoria()` vira **divisória
  ornamental** de texto; `aviso()` sai como mensagem de estado (♡ SUCESSO ♡, ✧ ERRO ✧, ୨୧ ATENÇÃO ୨୧...).
- Limites que continuam valendo (tests/enfeites.test.ts): nada de caractere de markdown solto; nada que o Discord
  troque por emoji colorido (o coração de enfeite é sempre o vazado ♡, **nunca ♥**); divisória e moldura com no
  máximo 26 caracteres (no celular quebra perto de 30).

Referência do dono:

1. Molduras
```
╭────────────────────────────╮        ╭・୨୧・────────────・୨୧・╮
│                            │        │                            │
╰────────────────────────────╯        ╰・୨୧・────────────・୨୧・╯

╔═══════ ೋღ♡ღೋ ═══════╗                ╭─────── ୨୧ ───────╮
║                            ║        │                  │
╚═══════ ೋღ♡ღೋ ═══════╝                ╰─────── ୨୧ ───────╯

꒰ঌ ─────────────── ໒꒱                  ୨୧ ───────────────── ୨୧
```

2. Cabeçalhos
```
✧ M I D A R A ✧        ୨୧ CHARACTER ARCHIVE ୨୧     ♡ PERSONAL PROFILE ♡
✦ SYSTEM INTERFACE ✦   ❀ MIDARA COLLECTION ❀       ₊˚⊹ MAIN MENU ⊹˚₊
⋆｡‧˚ʚ DIGITAL WORLD ɞ˚‧｡⋆    ꒰ა MAGIC ARCHIVE ໒꒱     ♡ PERSONAL BELONGINGS ♡
✧ FINANCIAL RECORD ✧   ୨୧ SOCIAL CONNECTION ୨୧
```

3. Divisórias
```
────────────── ♡ ──────────────      ୨୧・────────────────・୨୧      ⋆｡‧˚ʚ♡ɞ˚‧｡⋆
ೋღ♡ღೋ────────ೋღ♡ღೋ                  ⊹ ࣪ ˖ ─────────── ⊹ ࣪ ˖        ─────── ✧ ───────
♡・・・・・・・・・・・・♡                  ✧･ﾟ: *✧･ﾟ:* *:･ﾟ✧*:･ﾟ✧     ꒰ঌ ─────── ♡ ─────── ໒꒱
୨୧ ──────── ✦ ──────── ୨୧            ₊˚⊹──────────────⊹˚₊          ❀ ─────────────── ❀
━━━━━━━━ ♡ ━━━━━━━━
```

4. Símbolos decorativos
```
♡ ღ ୨୧ ʚɞ ꒰ა ໒꒱ ・ ✧ ✦ ☆ ★ ⋆ ⊹ ࣪ ˖ ・ ❀ ✿ ❁ ⚘ ❃ ・ ♧ ♡ ♢ ♤ ・ ༺ ༻ ༄ ༅ ・ ୭ ˚. ᵎᵎ ・ ₊˚⊹♡ ・ ｡ﾟ･ ･ﾟ｡ ・ ੈ✩‧₊˚ ・ ˚ ༘♡ ⋆｡˚
```

5. Kaomojis
```
(｡•̀ᴗ-)✧  (˶ᵔ ᵕ ᵔ˶)  (´｡• ᵕ •｡`)  (๑˃ᴗ˂)ﻭ  (｡•́︿•̀｡)  (╥﹏╥)  (¬‿¬)  (⁄ ⁄•⁄ω⁄•⁄ ⁄)
(づ｡◕‿‿◕｡)づ  (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧  ૮₍ ˶ᵔ ᵕ ᵔ˶ ₎ა  ૮꒰ ˶• ༝ •˶꒱ა  ꒰ᐢ. .ᐢ꒱  (ง'̀-'́)ง  (｡•̀ᴗ•́｡)
```

6. Menus
```
╭─────── ୨୧ MENU ୨୧ ───────╮            ╔═══════ ೋღ♡ღೋ ═══════╗
       ✧ O QUE DESEJA FAZER? ✧                    ✧ MAIN MENU ✧
       [01] ♡ Personagem                   ୨୧ Perfil
       [02] ✦ Inventário                   ୨୧ Status
       [03] ❀ Mercado                      ୨୧ Inventário
       [04] ୨୧ Patrimônio                  ୨୧ Habilidades
       [05] ☆ MiHub                    ୨୧ Configurações
       [06] ✧ Poderes                 ╚═══════ ೋღ♡ღೋ ═══════╝
────────────── ♡ ──────────────
       Selecione uma opção.
╰──────────────────────────────╯
```

7. Status e atributos
```
╭────── ୨୧ STATUS ୨୧ ──────╮
       ✦ CHARACTER STATUS ✦
       Nível: 05
       Experiência: 340 / 500
────────────── ♡ ──────────────
       CORPO       [██████░░░░] 06
       DESTREZA    [████████░░] 08
       MENTAL      [███████░░░] 07
       SOCIAL      [█████████░] 09
────────────── ♡ ──────────────
       Energia: 80 / 100
       Fome: 25 / 100
╰──────────────────────────────╯
```

8. Inventário
```
╭────── ୨୧ INVENTORY ୨୧ ──────╮
       ♡ PERSONAL BELONGINGS ♡
       Carteira: ¥ 2.500
       Espaço: 04 / 20
────────────── ♡ ──────────────
[01] 📱 Celular
[02] 🎀 Laço Rosa x2
[03] 🍙 Onigiri x3
[04] 🧴 Perfume x1
────────────── ♡ ──────────────
       ✧ Seus pertences pessoais ✧
╰──────────────────────────────╯
```

9. Poderes e habilidades
```
╭───── ୨୧ MAGIC ARCHIVE ୨୧ ─────╮
       ✧ GRIMOIRE SYSTEM ✧
       Afinidade: Natureza
       Energia: 80 / 100
────────────── ♡ ──────────────
[01] ✿ Florescer          Tipo: Suporte
[02] ✧ Jardim Ilusório    Tipo: Ilusão
[03] ♡ Barreira Natural   Tipo: Defesa
────────────── ♡ ──────────────
       Domínio Mágico: 12%
╰────────────────────────────────╯
```

10. Mensagens de estado
```
╭─────── ♡ SUCCESS ♡ ───────╮   ╭─────── ✧ ERROR ✧ ───────╮   ╭────── ୨୧ WARNING ୨୧ ──────╮   ╭─────── ✧ LOADING ✧ ───────╮
       ✧ Ação concluída! ✧        Não foi possível concluir.       Atenção! Verifique os dados.        Processando...
       (˶ᵔ ᵕ ᵔ˶)                   (｡•́︿•̀｡)                         (¬‿¬)                              ⋆｡‧˚ʚ♡ɞ˚‧｡⋆
╰───────────────────────────╯   ╰─────────────────────────╯   ╰───────────────────────────╯   ╰───────────────────────────╯
```

11. Rodapés
```
♡ Obrigado por visitar Midara! ♡      ୨୧・あなたの物語が始まる場所・୨୧      ⋆｡‧˚ʚ Até a próxima! ɞ˚‧｡⋆
✧ MIDARA SYSTEM • 2026 ✧              ₊˚⊹ Made with love ♡                ─────── ୨୧ ───────
♡ あなたの物語を紡ごう ♡
```

### 8. Tudo o que foi pago com Onyra é PERMANENTE (pedido do dono, 30/11/2026)

"Quando a pessoa trocar de personagem ela não pode perder nada que pegou pagando"; "tudo que ela ganhou por meio de Onyra
mantém permanente". Vale para a troca de personagem e para o reset (os dois passam por `resetarDados`):
- O que é da CONTA fica em coleções de `PROTEGIDAS` (reset.ts): Onyra e vales ("premium"), pity/Fragmentos/Arquivo/🗄️ Slot de
  Destino ("destino-conta"), Essência e Dotes comprados ("dotes-conta", `comprados`), o bilhete 2× ATIVO ("impulsos").
- O que estava no PERSONAGEM vai para o **cofre** (`src/sistemas/permanentes.ts`, coleção "permanentes", protegida) em
  `guardarPermanentes` (começo do `resetarDados`) e volta no personagem novo em `devolverPermanentes` (ficha/nascimento.ts): bilhetes 2×
  da mochila, Escolhas de Dote pagas (`paga`), Destinos de roll pago (`pagos` no Destino; resgate sem custo no 🌠 Destinos, menu
  `dest:cofre`, ou herdando na ficha). **Raça e potencial** de roll Premium (`Ficha.pago`): a ficha nova (filho ou depois de reset)
  pode **manter** os do antigo em vez dos novos (💎 Manter, `manterRacaPaga`; escolheu, não volta).
- **Rolls já usados não voltam** (foram usados; decisão do dono): volta o que eles DERAM.
- Coisa NOVA vendida por Onyra: guarde na conta (coleção protegida) ou ponha no cofre, e teste a troca (tests/permanentes.test.ts).

### 9. Navegação: uma versão de cada tela, trocando no lugar (pedido do dono, 01/12/2026)

"A navegação de botões é algo bem importante"; "não deixar 2 versões da mesma tela":
- **Botão dentro de uma tela efêmera TROCA a tela no lugar** (`deferUpdate`/`update` + `editReply`); só o clique numa mensagem
  PÚBLICA (cartão fixado, post do canal) abre uma efêmera nova. **Exceção: o `/mapa`** (pedido do dono: o mapa não pode sumir): os
  botões dos lugares na tela dele abrem mensagem nova (`marcarTelaDoMapa`/`abreNovaMensagem` em `src/sistemas/mapa-mensagens.ts`). Aviso curto de dentro do celular também troca no lugar, com 🏠 Início.
- **Toda tela aberta do `/perfil` termina com ↩️ Perfil** (`botaoDoPerfil`, `src/sistemas/perfil-botao.ts`): Mochila, Patrimônio,
  Combate, Hoje, Acessórios, Relações, Destino, Dotes, Distribuir pontos e 🚗 Viajar (do MiMap, `via:v:c`, volta ao MiMap); a 🪟 janela da viagem não leva (pedido do dono).
- **Tela inicial de app é UMA**: com o ❓ Como funciona venha de onde vier (`comAtalhoDoGuia` dentro de `telaBanco`, `telaHome`,
  `telaDoTrabalho`, `telaApp`, `telaMapa`); a linha da navegação (↩️ Voltar 🏠 Início) é sempre a de baixo.
- **O que já está no `/perfil` não se repete em outra tela** (pedido do dono, 27/11 e 01/12/2026): a tela Hoje (diárias e missões) não
  mostra corpo nem atributos, a mochila não mostra as barras do corpo, o patrimônio não mostra nível/título/barra de XP. Cada tela mostra
  só o que é DELA e, se precisar do resto, aponta para o perfil.
- **Uma versão de cada coisa**: antes de criar uma tela, veja se a coisa já tem uma e melhore essa; a versão pior sai (foi assim com os
  detalhes da loja premium, a central do /premium, o painel em texto da moradia e o catálogo dentro da vitrine de pacotes; e em
  01/12/2026: 🧬 Raças do painel de fichas = a vitrine em imagem; 📋 Minha ficha = a folha da ficha aprovada (`folhaDaFicha`); barras do
  corpo só no /perfil (saíram da mochila); o 🌟 do patrimônio sem nível/título/barra; 🍙 Consumo rápido = a imagem do Consumir; a 🪟
  janela só no chat da viagem quando ele existe; `servicosDoLugar` do MiMap com tudo do cartão fixado; MiJobs numa tela só (as vagas);
  🗄️ Slot só na tela 🌠 Destinos; "Primeiros passos" numa lista só, `passosDoComeco` em `mensagens/primeiros-passos.ts`).

## Trailer das atualizações

**Trailers de 27/11** (`npm run trailer:vida|personagem|cidade`): Vida a dois, Seu personagem e Uma cidade viva, com as telas DE
VERDADE num mundo de demonstração (`scripts/trailer/mundo.ts`: banco em memória, fotos em `dados/trailer/_fotos-de-demonstracao` via
`MIDARA_IMAGENS`; Akemi e a Rin, a anja par dela) e um trecho em que a tela troca de cor com o cargo (`cenas.ts`). Cada atualização tem
a sua pasta em `dados/trailer/` (`26-11 (telas e cozinha)`, `27-11 (vida, personagem, cidade)`, `01-12 (trabalho e mapas)`); prévias em `previas/`.
**Trailers de 01/12** (`npm run trailer:trabalho|mapas`, pedido do dono): **Mãos à obra** (crachá, o cliente que pede do jeito dele, o
pedido se montando nas 5 lojas, estagiário × CEO, a volta pelos empregos, o lazer que virou emprego, a porta do clube, o drinque do Yoru,
a batida e o placar em dupla) e **Cada lugar tem um mapa** (/mapa, dia → pôr do sol → noite, o interior à noite, uma volta pelas
regiões, andar com as setas, objetos quebrando na praia, a visão da luta e o cartão "o combate vem aí": no jogo os objetos ainda não
quebram). As cenas dos jogos saem do PRÓPRIO jogo (`jogoDa(id).sortear` com semente + `corpo`, a montagem com as escolhas uma a uma) e
os mapas do `desenharMapa`; a posição da grade na imagem do mapa (`GRADE` em mapas.ts) põe o 💥 no objeto.

`npm run trailer` (`scripts/trailer/`, pedido do dono 26/11/2026) gera um vídeo Full HD deitado (~1 min e 25 s) com as telas
DE VERDADE (as funções de `src/ui/`) e uma personagem de demonstração (Akemi Kurogane, retrato da mascote): perfil
trocando de cor, celular nos 4 tiers, apps (MiBank, Gram, Map, mapa da cidade, Chat), postar no Gram (app e canal),
News/Match/Market/Home, celular em cada cor de cargo, papel de parede (artes e foto do Gram), mochila nas 4 bolsas e
patrimônio da rua à mansão. **Parte 2, a cozinha** (`npm run trailer:cozinha`, `cozinha.ts` + `telas-cozinha.ts`, ~54 s):
a ficha da receita, as 6 etapas do capricho na mesa de preparo de verdade (GIFs tocando), a mascote provando (Excelente
e queimado) e o nível de cozinheiro. `telas.ts` desenha as telas, `motor.ts` monta os quadros (sharp → ffmpeg),
`pecas.ts` tem o que as duas partes dividem (placas, fundo, sakuras, GIF, render), `index.ts` é a linha do tempo.
Sai em `dados/trailer/`: `trailer.mp4` (o principal: o dono tem Nitro) e `trailer-discord.mp4` (até 10 MB, para quem não tem). `-- --previa 5,20` gera só
os quadros desses segundos. A Parte 2 abre com as 10 receitas passando e anima a cozinha a 30 quadros por segundo. Banco em memória: não toca no `midara.db`. Música: Apple Cider (CC0, `assets/trailer/`).
Precisa do ffmpeg no PATH. **Anúncio** no 🆕・atualizações: `npm run anuncio` (`scripts/anunciar-atualizacao.ts`; só mede),
`-- dm teceemi` (prévia na DM de quem for dito; o dono do servidor no Discord é outra conta, a eeitoo__) e `-- canal --marcar` (posta marcando 🆕 Atualizações; só com o ok do dono). Os vídeos vão nas versões de até 10 MB: o
servidor está no boost nível 1 e o bot só envia arquivo maior a partir do nível 2 (50 MB).

## Skills do projeto

- `container-discord`: como toda tela/mensagem do bot deve ficar (hierarquia, enfeites Amino,
  cores rosa, limites do V2).
- `banner-discord`: capa 1200×300 rosa/kawaii para mensagens de destaque.
- `pedir-emoji`: emojis próprios (Codex) para substituir os genéricos dos banners; perfil em
  `.claude/emojis.md`.
