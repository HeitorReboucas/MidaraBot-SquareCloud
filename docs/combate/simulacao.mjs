// Simulação de Monte Carlo do combate (etapa 4). Modelo simples: 1 x 1, distância inicial, mago atira de longe, lutador chega e bate.
const N = 20000;
const d20 = () => 1 + Math.floor(Math.random() * 20);

function luta(A, B, v) {
  const s = [structuredClone(A), structuredClone(B)];
  for (const x of s) { x.manaMax += v.manaExtra ?? 0; x.vida = x.vidaMax; x.mana = x.manaMax; }
  let dist = v.dist ?? 5;
  let vez = d20() + s[0].ini >= d20() + s[1].ini ? 0 : 1;
  let turnos = 0;
  const acerta = (atk, alvo) => {
    const r = d20();
    if (r === 1) return 0;
    if (r === 20) return v.piso20 ? 1.5 : (r + atk >= 10 + alvo.esq ? 1.5 : 0);
    return r + atk >= 10 + alvo.esq ? 1 : 0;
  };
  while (s[0].vida > 0 && s[1].vida > 0 && turnos < 200) {
    const eu = s[vez], ele = s[1 - vez];
    let pa = eu.pa;
    if (v.regen) eu.mana = Math.min(eu.manaMax, eu.mana + v.regen);
    let avancou = false, jabs = 0;
    while (pa > 0 && ele.vida > 0) {
      if (eu.tipo === "mago" && eu.mana >= (v.manaFeitico ?? 5) && pa >= (v.custoFeitico ?? 1)) {
        pa -= v.custoFeitico ?? 1; eu.mana -= v.manaFeitico ?? 5;
        const m = acerta(v.focoAcerto ? Math.round(eu.foco * v.focoAcerto) : eu.foco, ele); ele.vida -= m * Math.max(1, ((v.baseMagia ?? 8) + v.bonusMagia) + eu.foco / (v.divFoco ?? 2) - ele.red); continue;
      }
      if (dist > 1) {
        if (v.avancar && !avancou) { avancou = true; pa -= 1; dist = Math.max(1, dist - 2); continue; }
        pa -= 1; dist -= 1; continue;
      }
      // corpo a corpo
      if (eu.tipo === "lutador") {
        if (pa >= 2 && jabs >= 1) { pa -= 2; const m = acerta(eu.prec, ele); ele.vida -= m * Math.max(1, 9 + v.bonusFisico + (v.escalaFisico ? Math.floor(eu.nivel / v.escalaFisico) : 0) + eu.atk / 2 - ele.red); continue; }
        pa -= jabs === 1 ? 0 : 1; jabs++;
        const m = acerta(eu.prec, ele); ele.vida -= m * Math.max(1, 4 + v.bonusFisico + (v.escalaFisico ? Math.floor(eu.nivel / v.escalaFisico) : 0) + eu.atk / 2 - ele.red);
        if (jabs > 2) pa -= 1;
        continue;
      }
      if (pa >= 2) { pa -= 2; const m = acerta(eu.prec, ele); ele.vida -= m * Math.max(1, 3 + v.bonusFisico + eu.atk / 2 - ele.red); continue; }
      if (eu.tipo === "mago" && v.kite && pa >= 1) { pa -= 1; dist += 1; continue; }
      pa = 0;
    }
    turnos++; vez = 1 - vez;
  }
  return { venceu: s[0].vida > 0 ? 0 : 1, rodadas: Math.ceil(turnos / 2) };
}

const akemi = { nivel: 6, nome: "Akemi", tipo: "lutador", atk: 8, prec: 8, esq: 7, foco: 7, ini: 8, vidaMax: 105, manaMax: 17, pa: 3, red: 0 };
const rin = { nivel: 12, nome: "Rin", tipo: "mago", atk: 5, prec: 8, esq: 10, foco: 14, ini: 10, vidaMax: 117, manaMax: 24, pa: 3, red: 0 };
const kurou = { nivel: 45, nome: "Kurou", tipo: "lutador", atk: 41, prec: 24, esq: 27, foco: 33, ini: 25, vidaMax: 283, manaMax: 49, pa: 5, red: 2 };
// Nível 25 "médio": atributos 8/8/8/7 (lutador) e 6/8/10/8 (mago), sem pago.
const lut25 = { nivel: 25, nome: "Lutador 25", tipo: "lutador", atk: 18, prec: 16, esq: 16, foco: 16, ini: 16, vidaMax: 168, manaMax: 31, pa: 4, red: 2 };
const mag25 = { nivel: 25, nome: "Maga 25", tipo: "mago", atk: 12, prec: 16, esq: 18, foco: 22, ini: 18, vidaMax: 158, manaMax: 35, pa: 4, red: 0 };

const maga6 = { nivel: 6, nome: "Maga 6", tipo: "mago", atk: 6, prec: 6, esq: 7, foco: 9, ini: 7, vidaMax: 100, manaMax: 19, pa: 3, red: 0 };
const lut12 = { nivel: 12, nome: "Lutador 12", tipo: "lutador", atk: 11, prec: 10, esq: 10, foco: 9, ini: 10, vidaMax: 127, manaMax: 21, pa: 3, red: 1 };
const variantes = {
  "V12 (referência)": { bonusFisico: 3, bonusMagia: 3, regen: 2, avancar: true, manaExtra: 10, escalaFisico: 4 },
  "V18 = V12, dano de magia Foco/3, base 13": { bonusFisico: 3, bonusMagia: 5, regen: 2, avancar: true, manaExtra: 10, escalaFisico: 4, divFoco: 3 },
  "V19 = V18 base 14": { bonusFisico: 3, bonusMagia: 6, regen: 2, avancar: true, manaExtra: 10, escalaFisico: 4, divFoco: 3 },
  "V20 = V19 + acerto de magia com 3/4 do Foco": { bonusFisico: 3, bonusMagia: 6, regen: 2, avancar: true, manaExtra: 10, escalaFisico: 4, divFoco: 3, focoAcerto: 0.75 },
};
const pares = [[akemi, maga6], [lut12, rin], [lut25, mag25], [akemi, rin], [akemi, kurou]];
for (const [nome, v] of Object.entries(variantes)) {
  console.log(`\n== ${nome}`);
  for (const [a, b] of pares) {
    let vit = 0, rod = 0;
    for (let k = 0; k < N; k++) { const r = luta(a, b, v); if (r.venceu === 0) vit++; rod += r.rodadas; }
    console.log(`${a.nome} x ${b.nome}: ${a.nome} vence ${(100 * vit / N).toFixed(1)}% ・ ${(rod / N).toFixed(1)} rodadas ≈ ${((rod / N) * 80 / 60).toFixed(1)} min`);
  }
}
