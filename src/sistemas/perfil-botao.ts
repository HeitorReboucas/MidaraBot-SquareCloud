// ↩️ PERFIL: o botão de volta de TODA tela que abre do /perfil (pedido do dono, 01/12/2026: "padronize para só editar e ter
// botões para voltar ao perfil"). Todo botão do perfil troca a tela NO LUGAR e a tela aberta termina com este botão.
// Fica num arquivo próprio para as telas (mochila, patrimônio, pontos, viagem...) usarem sem importar o perfil inteiro.
import { botao } from "../ui/container.ts";

/** Volta ao perfil de `dono` (padrão: quem clicou), no lugar. */
export const botaoDoPerfil = (dono?: string, rotulo = "Perfil") => botao({ id: dono ? `perfil:voltar:${dono}` : "perfil:voltar", rotulo, emoji: "↩️" });
