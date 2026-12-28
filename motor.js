// Som do V8: cada loop é a soma das explosões dos 8 cilindros passando pelo escape,
// gerado em várias rotações. O jogo mistura os dois loops vizinhos da rotação atual.
(function (G) {
  const GIROS = [900, 1450, 2300, 3500, 5000, 7000];
  const BANCO = [0, 1, 0, 0, 1, 0, 1, 1];                         // ordem irregular do V8 americano: dá o "borbulho"
  const FORCA = [1, .86, .95, 1.06, .9, 1.02, .84, .97];
  // Ressonâncias do escape: [frequência, queda em s, volume]
  const TUBO = [[[68, .026, .75], [142, .017, .8], [265, .010, .8], [520, .0055, .75], [980, .003, .5]],
                [[74, .025, .75], [128, .018, .8], [292, .010, .75], [465, .006, .75], [1120, .0028, .45]]];
  function loop(sr, rpm, semente) {
    let s = semente; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, sorte = () => rnd() + rnd() - 1;
    const ciclo = sr * 120 / rpm, K = Math.max(8, Math.round(1.6 * sr / ciclo)), N = Math.round(K * ciclo), o = new Float32Array(N);
    const T = Math.round(sr * .11), alto = Math.min(1, rpm / 7000);
    const pulso = TUBO.map(b => { const p = new Float32Array(T); for (const [f, q, v] of b) for (let i = 0; i < T; i++) { const t = i / sr; p[i] += v * Math.sin(6.28318 * f * t) * Math.exp(-t / q) * (1 - Math.exp(-t / .0006)); } return p; });
    for (let k = 0; k < K; k++) for (let j = 0; j < 8; j++) {
      const a = Math.round(((k + j / 8) * ciclo + sorte() * ciclo * .0035 + BANCO[j] * sr * .0011 + N)) % N, v = FORCA[j] * (1 + sorte() * .13), p = pulso[BANCO[j]];
      let r = 0; const m = Math.min(T, Math.round(sr * .012));
      for (let i = 0; i < T; i++) { let x = p[i]; if (i < m) { r += (rnd() * 2 - 1 - r) * .16; x += r * Math.exp(-i / sr / .0032) * (.35 + .25 * alto); } o[(a + i) % N] += x * v; }
    }
    let md = 0; for (const x of o) md += x / N; let e = 0; for (let i = 0; i < N; i++) { o[i] -= md; e += o[i] * o[i] / N; }
    const g = .3 / Math.sqrt(e); for (let i = 0; i < N; i++) o[i] = Math.tanh(o[i] * g * 1.5) / 1.5; // leve saturação, normalizado
    return o;
  }
  // Peso de cada camada para uma rotação (cruzamento de potência constante)
  function pesos(rpm) {
    const w = GIROS.map(() => 0); if (rpm <= GIROS[0]) { w[0] = 1; return w; } const n = GIROS.length; if (rpm >= GIROS[n - 1]) { w[n - 1] = 1; return w; }
    let i = 0; while (rpm > GIROS[i + 1]) i++; const f = Math.log(rpm / GIROS[i]) / Math.log(GIROS[i + 1] / GIROS[i]); w[i] = Math.cos(f * Math.PI / 2); w[i + 1] = Math.sin(f * Math.PI / 2); return w;
  }
  class Motor {
    constructor(x, saida) {
      this.x = x; this.tom = 1; this.rpm = 900; this.carga = 0;
      this.lp = x.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .5; this.lp.frequency.value = 500;
      const hp = x.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 38; this.g = x.createGain(); this.g.gain.value = 0;
      this.lp.connect(hp); hp.connect(this.g); this.g.connect(saida);
      this.c = GIROS.map((r, i) => { const d = loop(x.sampleRate, r, 11 + i * 97), b = x.createBuffer(1, d.length, x.sampleRate); b.copyToChannel(d, 0); const s = x.createBufferSource(), g = x.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.lp); s.start(); return { s, g, r }; });
    }
    // Rotação e carga suavizadas: sem isso o tom treme com a roda patinando
    passo(dt, rpm, gas, trocando, vol) {
      if (rpm > 5200) rpm = 5200 + (rpm - 5200) * .55; // evita o grito constante no limite de giro
      this.rpm += (rpm - this.rpm) * (1 - Math.exp(-dt * (rpm > this.rpm ? 9 : 7))); this.carga += ((trocando ? .1 : gas) - this.carga) * (1 - Math.exp(-dt * 12));
      const t = this.x.currentTime, w = pesos(this.rpm), k = this.rpm / 7000;
      this.c.forEach((c, i) => { c.g.gain.setTargetAtTime(w[i], t, .025); c.s.playbackRate.setTargetAtTime(this.rpm / c.r * this.tom, t, .025); });
      this.lp.frequency.setTargetAtTime(330 + 900 * k + this.carga * (1100 + 2700 * k), t, .04);
      this.g.gain.setTargetAtTime(vol * (.34 + .16 * k + this.carga * .5), t, .04);
    }
  }
  // Sons de batida, gerados uma vez: 'leve' (raspão), 'forte' (lataria e vidro) e 'explosao'
  function choque(sr, tipo) {
    let s = { leve: 31, forte: 77, explosao: 123 }[tipo]; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, ru = () => rnd() * 2 - 1;
    const dur = { leve: .45, forte: 1.3, explosao: 2.8 }[tipo], N = sr * dur | 0, o = new Float32Array(N), TAU = 6.28318;
    // pancada grave que desce de tom
    const grave = (f0, f1, q, v, t0 = 0) => { let fase = 0; for (let i = t0 * sr | 0; i < N; i++) { const t = i / sr - t0; fase += TAU * (f1 + (f0 - f1) * Math.exp(-t * 14)) / sr; o[i] += v * Math.sin(fase) * Math.exp(-t / q) * Math.min(1, t * 900); } };
    // ruído filtrado: a = abertura no início, b = no fim (0 a 1)
    const ruido = (q, v, a, b, t0 = 0, cresce = 0) => { let y = 0, z = 0; for (let i = t0 * sr | 0; i < N; i++) { const t = i / sr - t0, k = b + (a - b) * Math.exp(-t / (q * .7)); y += (ru() - y) * k; z += (y - z) * k; o[i] += v * z * Math.exp(-t / q) * (cresce ? Math.min(1, t / cresce) : 1); } };
    // chapa: modos metálicos desafinados entre si, com queda rápida
    const chapa = (t0, v, esc) => { for (const [f, q, g] of [[212, .09, 1], [347, .08, .9], [583, .06, .8], [911, .05, .6], [1427, .035, .45], [2239, .025, .3]]) { const F = f * esc * (.96 + rnd() * .08), fa = rnd() * TAU; for (let i = t0 * sr | 0, e = Math.min(N, i + sr * .5); i < e; i++) { const t = i / sr - t0; o[i] += v * g * Math.sin(TAU * F * t + fa) * Math.exp(-t / q); } } };
    const caco = (t0, v) => { const F = 2600 + rnd() * 4200, q = .008 + rnd() * .03; for (let i = t0 * sr | 0, e = Math.min(N, i + sr * .15); i < e; i++) { const t = i / sr - t0; o[i] += v * Math.sin(TAU * F * t) * Math.exp(-t / q); } };
    if (tipo === 'leve') { grave(130, 60, .07, .8); ruido(.05, 2.2, .5, .12); chapa(0, .16, 1.25); chapa(.035, .08, 1.6); }
    if (tipo === 'forte' || tipo === 'explosao') { const v = tipo === 'forte' ? 1 : .8; grave(115, 42, .16, 1.3 * v); ruido(.11, 4 * v, .55, .1); for (let k = 0; k < 9; k++) { const t = .006 + rnd() ** 1.6 * .26; chapa(t, .26 * v * (1 - t * 2.4), .8 + rnd() * .8); ruido(.02 + rnd() * .02, 1.8 * v * (1 - t * 2), .6, .3, t); } for (let k = 0; k < 34; k++) caco(.05 + rnd() ** 1.5 * .85, .07 * rnd() * v); }
    if (tipo === 'explosao') { grave(78, 27, .55, 2.2, .1); ruido(.5, 9, .4, .06, .1, .006); ruido(1.0, 26, .02, .008, .16, .1); for (let k = 0; k < 16; k++) { const t = .5 + rnd() * 1.6; chapa(t, .035 * rnd(), 1.4 + rnd()); ruido(.02, .5 * rnd(), .5, .2, t); } }
    let m = 0; for (let i = 0; i < N; i++) { o[i] = Math.tanh(o[i] * 1.1) * Math.min(1, (N - i) / (sr * .08)); m = Math.max(m, Math.abs(o[i])); } for (let i = 0; i < N; i++) o[i] /= m; return o;
  }
  if (typeof WorkerGlobalScope !== 'undefined') G.onmessage = e => { const d = choque(44100, e.data); G.postMessage({ k: e.data, d }, [d.buffer]); }; // em segundo plano: prepara os sons de batida
  G.V8 = { choque, Motor, loop, pesos, GIROS };
})(globalThis);
