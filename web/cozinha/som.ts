// Os sons da cozinha, feitos na hora com a Web Audio (nada de arquivo para baixar): corte, plop, chiado, ding.
// O navegador só deixa tocar depois do primeiro toque da pessoa; antes disso, os sons ficam quietos.

let ctx: AudioContext | null = null;
let mudo = false;
let chiado: { fonte: AudioBufferSourceNode; volume: GainNode } | null = null;

function audio(): AudioContext | null {
  if (mudo) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function alternarSom(): boolean {
  mudo = !mudo;
  if (mudo) pararChiado();
  return !mudo;
}

let ruidoPronto: AudioBuffer | null = null;
function ruido(a: AudioContext): AudioBuffer {
  if (ruidoPronto) return ruidoPronto;
  const b = a.createBuffer(1, a.sampleRate, a.sampleRate);
  const d = b.getChannelData(0);
  for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
  return (ruidoPronto = b);
}

/** Um tom curto com envelope (frequência pode deslizar). */
function tom(freq: number, dur: number, tipo: OscillatorType = "sine", volume = 0.18, ate?: number, atraso = 0): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + atraso;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, t);
  if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Um estalo de ruído filtrado (corte, pitada). */
function estalo(freq: number, dur: number, volume = 0.35, q = 1.2): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const f = a.createBufferSource();
  f.buffer = ruido(a);
  const filtro = a.createBiquadFilter();
  filtro.type = "bandpass";
  filtro.frequency.value = freq;
  filtro.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.connect(filtro).connect(g).connect(a.destination);
  f.start(t, Math.random() * 0.5);
  f.stop(t + dur + 0.02);
}

export const som = {
  corte: () => { estalo(2400, 0.09, 0.5, 0.8); tom(180, 0.08, "triangle", 0.12, 90); },
  plop: () => tom(520, 0.16, "sine", 0.22, 160),
  pegar: () => { tom(660, 0.08, "triangle", 0.14); tom(990, 0.1, "triangle", 0.1, undefined, 0.06); },
  pitada: () => estalo(5200, 0.12, 0.22, 2),
  mexer: () => estalo(900, 0.18, 0.12, 0.6),
  virar: () => { estalo(1400, 0.2, 0.25, 0.7); tom(300, 0.15, "sine", 0.1, 600); },
  tampa: () => { tom(880, 0.25, "triangle", 0.12); estalo(3000, 0.08, 0.2); },
  certo: () => { tom(880, 0.14, "sine", 0.2); tom(1320, 0.3, "sine", 0.18, undefined, 0.1); },
  erro: () => { tom(220, 0.22, "sawtooth", 0.08, 150); tom(165, 0.3, "sawtooth", 0.06, 110, 0.12); },
  chance: () => { tom(440, 0.15, "triangle", 0.14); tom(554, 0.2, "triangle", 0.12, undefined, 0.12); },
  fim: (bom: boolean) => (bom
    ? [523, 659, 784, 1047].forEach((f, k) => tom(f, 0.3, "sine", 0.16, undefined, k * 0.12))
    : [392, 330, 262].forEach((f, k) => tom(f, 0.35, "triangle", 0.12, undefined, k * 0.16))),
};

/** O chiado contínuo da frigideira e do fogo (forca 0 a 1; 0 para). */
export function chiar(forca: number): void {
  if (forca <= 0) return pararChiado();
  const a = audio();
  if (!a) return;
  if (!chiado) {
    const fonte = a.createBufferSource();
    fonte.buffer = ruido(a);
    fonte.loop = true;
    const filtro = a.createBiquadFilter();
    filtro.type = "highpass";
    filtro.frequency.value = 3500;
    const volume = a.createGain();
    volume.gain.value = 0;
    fonte.connect(filtro).connect(volume).connect(a.destination);
    fonte.start();
    chiado = { fonte, volume };
  }
  chiado.volume.gain.setTargetAtTime(Math.min(1, forca) * 0.06, a.currentTime, 0.1);
}
export function pararChiado(): void {
  if (!chiado) return;
  try {
    chiado.fonte.stop();
  } catch {
    // já tinha parado
  }
  chiado = null;
}
