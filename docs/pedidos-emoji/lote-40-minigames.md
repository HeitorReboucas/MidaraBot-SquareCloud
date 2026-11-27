# Lote 40: ícones das cenas dos minigames (27/11/2026; no ar em 27/11/2026)

Pedido do dono ("vai anotando os ícones genéricos que teremos que ir fazendo"), nas CENAS em imagem dos minigames refeitos
(`src/ui/minigame-cenas.ts`: o balcão do pedido, a tabela do chá e da lavanderia, a prancheta do hangar, a pista de gelo).
Todos estes Unicode já têm arte própria com OUTRO sentido no servidor (🛞 = moto esportiva, 🔋 = energético duplo, 🌫️ =
agênero, 🫧 = ramune, ♨️ = natureza, 🥛 = calpis, 🍯 = leite com mel, 🥤 = shake de proteína, 📏 = ficha, 🌀 = espiral com cara
de pirulito). Por isso a cena desenha o Twemoji deles (`SO_TWEMOJI`) e o menu do hangar saiu sem emoji.

Ao entregar: salvar `assets/emojis/rp_<nome>.png` e trocar, na cena, o emoji de `SO_TWEMOJI` pela arte pelo NOME. Não ligar
ao Unicode em `src/data/emojis.ts` (trocaria o sentido dos que já existem).

| arquivo | emoji | onde |
|---|---|---|
| rp_pneu | 🛞 | 🛫 Hangar: pressão dos pneus (prancheta) |
| rp_bateria | 🔋 | 🛫 Hangar: bateria (prancheta) |
| rp_nevoa | 🌫️ | 🛫 Hangar: visibilidade (prancheta) |
| rp_lavagem | 🫧 | 🧺 Lavanderia: menu e quadro da lavagem |
| rp_ferro_de_passar | ♨️ | 🧺 Lavanderia: menu do ferro |
| rp_termometro | 🌡️ | 🍵 Casa de chá: temperatura da água |
| rp_leite | 🥛 | ☕ Cafeteria: o leite (quadro) |
| rp_calda | 🍯 | ☕ Cafeteria: a calda (quadro) |
| rp_copo_tamanho | 🥤 | ☕ Cafeteria: o tamanho (quadro) |
| rp_tamanho_do_bolo | 📏 | 🍰 Confeitaria: o tamanho (quadro) |
| rp_giro | 🌀 | ⛸️ Patinação: o giro (quadro dos elementos) |
