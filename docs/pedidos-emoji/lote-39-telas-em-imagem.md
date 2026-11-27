# Lote 39: ícones das telas novas em imagem (27/11/2026)

Saíram da leva de telas em imagem (presente, mesa de troca, premium, pontos, balcão, consumir, aniversário, ingresso do
lazer, baú da missão, análise de ficha e ticket). Ou não têm arte própria (sai Twemoji), ou o Unicode já tem arte com
OUTRO sentido no servidor e a tela fica estranha.

| arquivo | emoji | onde | problema |
|---|---|---|---|
| rp_onsen | ♨️ | ingresso do lazer (Onsen) | usa `rp_natureza` (árvore); hoje forçado a Twemoji (`SO_TWEMOJI` em `src/ui/lazer-imagem.ts`) |
| rp_mirante | 🌌 | ingresso do lazer (Mirante) | idem |
| rp_noite | 🌙 | ingresso do lazer (tipo Noite) | usa `rp_rua`; forçado a Twemoji |
| rp_clube | 🎶 | Clube Neon Heart | mesma arte do coquetel do Bar Midnight Rose (🍸): os dois ingressos ficam iguais |
| rp_lazer | 🎟️ | missão "Divirta-se num lugar de lazer" (baú do resgate) | usa a arte do Passe de trem |
| rp_hangar | 🛫 | Hangar Haneda (vitrine do balcão) | usa `rp_transporte` (um trem) |
| rp_mal_cheiroso | 🦨 | efeito "Mal cheiroso" no Consumir | sai a mascote (carinha = a mascote: talvez a mascote tampando o nariz) |
| rp_boia | 🛟 | "erros perdoados" na confirmação do ponto | sem arte |
| rp_ataque | ⚔️ | status de combate Ataque (confirmação do ponto) | sem arte |
| rp_iniciativa | ⚡ | status de combate Iniciativa | usa a lata de energético |
| rp_aberto | 🔓 | selo ABERTO do ticket | sem arte |
| rp_sem_origem | ❔ | origem em branco na análise de ficha | sem arte |

Os selos de raridade ⚪🟢🔵🟡 (chip do Consumir) saem em Twemoji, mas ficam bem como bolinhas: não precisam de arte.
