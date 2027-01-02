// Som dos veículos. Nos motores, cada loop é a soma das explosões dos cilindros passando pelo escape,
// gerado em várias rotações. O jogo mistura os dois loops vizinhos da rotação atual.
(function (G) {
  const GIROS = [900, 1450, 2300, 3500, 5000, 7000];
  const BANCO = [0, 1, 0, 0, 1, 0, 1, 1];                         // ordem irregular do V8 americano: dá o "borbulho"
  const FORCA = [1, .86, .95, 1.06, .9, 1.02, .84, .97];
  // Ressonâncias do escape: [frequência, queda em s, volume]
  const TUBO = [[[68, .026, .75], [142, .017, .8], [265, .010, .8], [520, .0055, .75], [980, .003, .5]],
                [[74, .025, .75], [128, .018, .8], [292, .010, .75], [465, .006, .75], [1120, .0028, .45]]];
  // Tipos de motor. cil: explosões por ciclo; k: rotação real em relação à do jogo; tubo: ressonâncias do escape;
  // treme: irregularidade; bate: batida metálica do diesel; apito: turbina ou sopro agudo [múltiplo da rotação, volume]; pipoca: estouros ao soltar o gás; sopro: alívio da turbina ao soltar o gás
  const escala = (b, f, q, v = 1) => b.map(t => t.map(([a, c, d]) => [a * f, c * q, d * v]));
  const TIPOS = {
    v8: { cil: 8, k: 1, banco: BANCO, forca: FORCA, tubo: TUBO, treme: .0035, brilho: 1, pipoca: .35 },
    muscle: { cil: 8, k: .82, banco: [0, 1, 1, 0, 1, 0, 0, 1], forca: [1, .7, 1.1, .82, 1.12, .74, .96, .86], tubo: escala(TUBO, .78, 1.45), treme: .008, brilho: .72, pipoca: .8 },
    f1: { cil: 6, k: 2.35, banco: [0, 1, 0, 1, 0, 1], forca: [1, .97, 1.02, .98, 1.01, .99], tubo: [[[190, .010, .7], [430, .007, .9], [900, .0042, 1], [1750, .0026, .8], [3300, .0013, .5]], [[205, .010, .7], [470, .0065, .9], [980, .004, 1], [1900, .0024, .8], [3600, .0012, .5]]], treme: .0008, brilho: 2.6, apito: [11.5, .05], pipoca: 1 },
    boxer: { cil: 4, k: .92, banco: [0, 1, 1, 0], forca: [1, .66, 1.08, .74], tubo: [[[72, .030, .9], [150, .018, .9], [300, .009, .7], [610, .005, .5]], [[96, .024, .8], [205, .014, .8], [410, .007, .7], [840, .0035, .45]]], treme: .005, brilho: .9, apito: [58, .012], pipoca: .7, sopro: .8 },
    rotativo: { cil: 4, k: 1.55, banco: [0, 1, 0, 1], forca: [1, .95, 1.03, .97], tubo: [[[118, .018, .8], [260, .012, 1], [545, .007, .9], [1180, .0035, .7], [2300, .0016, .35]], [[126, .018, .8], [282, .011, 1], [590, .0065, .9], [1260, .0032, .7], [2450, .0015, .35]]], treme: .004, brilho: 1.7, apito: [40, .010], pipoca: 1.5, sopro: .7 },
    turbo6: { cil: 6, k: 1.02, banco: [0, 0, 0, 0, 0, 0], forca: [1, .94, 1.05, .97, 1.02, .92], tubo: [[[80, .026, .95], [162, .016, 1], [318, .010, .9], [655, .0052, .7], [1340, .0025, .42]]], treme: .0024, brilho: 1.25, apito: [54, .02], pipoca: .9, sopro: 1.2 },
    gt6: { cil: 6, k: .96, banco: [0, 1, 0, 1, 0, 1], forca: [1, .9, 1.06, .95, 1.03, .88], tubo: [[[70, .030, 1], [140, .019, 1], [276, .011, .85], [560, .006, .6], [1120, .0028, .35]], [[76, .028, .95], [152, .018, 1], [300, .010, .8], [610, .0055, .6], [1230, .0026, .35]]], treme: .0028, brilho: 1.05, apito: [48, .026], pipoca: 1.1, sopro: 1.5 },
    aspirado: { cil: 4, k: 1.38, banco: [0, 0, 0, 0], forca: [1, .96, 1.03, .97], tubo: [[[104, .020, .8], [216, .013, 1], [440, .0075, 1], [920, .004, .8], [1850, .0018, .42]]], treme: .0016, brilho: 1.6, pipoca: .35 },
    rali: { cil: 4, k: 0.96, banco: [0, 0, 1, 0], forca: [1, .88, 1.05, .93], tubo: [[[82, .027, .9], [170, .017, 1], [345, .0095, .85], [700, .005, .7], [1400, .0024, .4]], [[90, .025, .85], [188, .016, .95], [380, .009, .8], [770, .0045, .65], [1540, .0022, .4]]], treme: .0045, brilho: 1.2, apito: [60, .02], pipoca: 1.7, sopro: 1.1 },
    turbo4: { cil: 4, k: 1.12, banco: [0, 0, 0, 0], forca: [1, .9, 1.04, .94], tubo: [[[92, .024, .9], [188, .015, 1], [372, .009, .8], [760, .0045, .65], [1500, .002, .3]]], treme: .003, brilho: 1.15, apito: [62, .016], pipoca: .6, sopro: 1 },
    seda: { cil: 4, k: .8, banco: [0, 0, 0, 0], forca: [1, .97, 1.02, .98], tubo: [[[84, .026, 1], [168, .016, .8], [330, .008, .45], [690, .0035, .2]]], treme: .0012, brilho: .55 },
    diesel: { cil: 6, k: .4, banco: [0, 0, 0, 0, 0, 0], forca: [1, .93, 1.05, .96, 1.03, .9], tubo: [[[46, .040, 1], [92, .028, .9], [178, .015, .7], [390, .007, .4], [820, .003, .2]]], treme: .0025, bate: .55, brilho: .6, apito: [46, .035] },
    trator: { cil: 4, k: .36, banco: [0, 0, 0, 0], forca: [1, .84, 1.08, .9], tubo: [[[38, .050, 1], [83, .034, 1], [150, .02, .8], [320, .009, .5], [700, .004, .25]]], treme: .006, bate: .95, brilho: .5, apito: [31, .02] }
  };
  function loop(sr, giro, semente, tipo = 'v8') {
    const M = TIPOS[tipo], rpm = giro * M.k; let s = semente; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, sorte = () => rnd() + rnd() - 1;
    const ciclo = sr * 120 / rpm, K = Math.max(8, Math.round(1.6 * sr / ciclo)), N = Math.round(K * ciclo), o = new Float32Array(N);
    const T = Math.round(sr * (M.k < .6 ? .2 : .11)), alto = Math.min(1, giro / 7000);
    const pulso = M.tubo.map(b => { const p = new Float32Array(T); for (const [f, q, v] of b) for (let i = 0; i < T; i++) { const t = i / sr; p[i] += v * Math.sin(6.28318 * f * t) * Math.exp(-t / q) * (1 - Math.exp(-t / .0006)); } return p; });
    for (let k = 0; k < K; k++) for (let j = 0; j < M.cil; j++) {
      const a = Math.round(((k + j / M.cil) * ciclo + sorte() * ciclo * M.treme + M.banco[j] * sr * .0011 / Math.max(1, M.k) + N)) % N, v = M.forca[j] * (1 + sorte() * .13), p = pulso[M.banco[j]];
      let r = 0; const m = Math.min(T, Math.round(sr * .012));
      for (let i = 0; i < T; i++) { let x = p[i]; if (i < m) { r += (rnd() * 2 - 1 - r) * .16; x += r * Math.exp(-i / sr / .0032) * (.35 + .25 * alto); if (M.bate) { const t = i / sr; x += M.bate * Math.exp(-t / .0022) * (.5 * Math.sin(6.28318 * 1900 * t) + .35 * Math.sin(6.28318 * 3150 * t + 1) + .5 * (rnd() - .5)); } } o[(a + i) % N] += x * v; }
    }
    return nivela(o, .3, 1.5);
  }
  // Volume parejo, com leve saturação
  function nivela(o, alvo, sat) { const N = o.length; let md = 0; for (const x of o) md += x / N; let e = 0; for (let i = 0; i < N; i++) { o[i] -= md; e += o[i] * o[i] / N; } const g = alvo / Math.sqrt(e || 1); for (let i = 0; i < N; i++) o[i] = Math.tanh(o[i] * g * sat) / sat; return o; }
  // ---- Ruídos contínuos dos veículos sem motor ----
  function sementes(n) { let s = n; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; return { rnd, ru: () => rnd() * 2 - 1 }; }
  const passeia = (sr, hz, ru) => { const a = 1 - Math.exp(-6.28318 * hz / sr), g = 1 / Math.sqrt(a / (2 - a)) * .58; let y = 0; return () => { y += (ru() - y) * a; return y * g; }; }; // ruído lento, por volta de -1 a 1
  const filtro = (sr, f, q) => { let lo = 0, ba = 0; return x => { const k = 2 * Math.sin(Math.PI * Math.min(f, sr * .22) / sr); lo += k * ba; ba += k * (x - lo - q * ba); return ba; }; }; // passa-faixa
  function emenda(o, X) { const N = o.length - X, p = o.slice(0, N); for (let i = 0; i < X; i++) { const t = i / X; p[i] = o[i] * Math.sqrt(t) + o[N + i] * Math.sqrt(1 - t); } return p; } // o fim encosta no começo sem clique
  function ruidoDe(sr, tipo) {
    const N = sr * 2.6 | 0, X = sr * .25 | 0, o = new Float32Array(N + X), { rnd, ru } = sementes({ rodinha: 29, catraca: 57, corrente: 73, rangido: 83 }[tipo]), TAU = 6.28318;
    if (tipo === 'rodinha') { const a = filtro(sr, 260, .7), b = filtro(sr, 760, .8), c = filtro(sr, 1900, 1), g = passeia(sr, 24, ru); let p = sr * .3, e = 0; for (let i = 0; i < o.length; i++) { if (--p < 0) { p = sr * (.34 + rnd() * .3); e = 1; } e *= Math.exp(-1 / (sr * .009)); const r = ru(); o[i] = (1.1 * a(r) + .8 * b(r) + .3 * c(r)) * (.8 + .4 * g()) + e * ru() * 1.6; } } // emendas do piso: tac
    if (tipo === 'catraca') { const a = filtro(sr, 3300, .09), b = filtro(sr, 5600, .1); let p = 0; for (let i = 0; i < o.length; i++) { let x = 0; if (--p < 0) { p = sr / 34 * (.97 + rnd() * .06); x = 30; } o[i] = a(x) + .6 * b(x) + ru() * .015; } }
    if (tipo === 'corrente') { const a = filtro(sr, 1450, .35), b = filtro(sr, 2900, .4), c = filtro(sr, 300, .9); let f = 0; for (let i = 0; i < o.length; i++) { f += TAU * 46 / sr; const r = ru() * (.45 + .55 * Math.max(0, Math.sin(f)) ** 3); o[i] = a(r) + .5 * b(r) + .5 * c(ru()); } }
    if (tipo === 'rangido') { const c = filtro(sr, 420, .8), P = (sr * 2.6 / 6) | 0; let f = 0; for (let i = 0; i < o.length; i++) { const t = (i % P) / P, w = t < .34 ? Math.sin(Math.PI * t / .34) : 0; f += TAU * (1450 + 620 * t * 2.4 + 60 * Math.sin(i / sr * 190)) / sr; o[i] = w * w * (Math.sin(f) + .4 * Math.sin(2.01 * f) + .2 * Math.sin(3.02 * f)) * .8 + c(ru()) * .55; } }
    return nivela(emenda(o, X), .22, 1.3);
  }
  // Camadas de cada som. m: o que comanda o tom e o volume: rotação do motor, giro das rodas, pedalando ou solto
  const RODA = { bike: [['corrente', 'pedal'], ['catraca', 'solto']], skate: [['rodinha', 'roda']], trike: [['rangido', 'pedal'], ['rodinha', 'leve']] };
  const receita = nome => TIPOS[nome] ? GIROS.map((r, i) => ({ r, i, m: 'giro' })) : RODA[nome].map(([t, m]) => ({ r: 11, t, m }));
  const camada = (nome, c) => c.t ? ruidoDe(44100, c.t) : loop(44100, c.r, 11 + c.i * 97, nome);
  // Peso de cada camada para uma rotação (cruzamento de potência constante)
  function pesos(rpm) {
    const w = GIROS.map(() => 0); if (rpm <= GIROS[0]) { w[0] = 1; return w; } const n = GIROS.length; if (rpm >= GIROS[n - 1]) { w[n - 1] = 1; return w; }
    let i = 0; while (rpm > GIROS[i + 1]) i++; const f = Math.log(rpm / GIROS[i]) / Math.log(GIROS[i + 1] / GIROS[i]); w[i] = Math.cos(f * Math.PI / 2); w[i + 1] = Math.sin(f * Math.PI / 2); return w;
  }
  class Motor {
    constructor(x, saida) {
      this.x = x; this.saida = saida; this.rpm = 900; this.carga = 0; this.nome = ''; this.c = []; this.gasA = 0;
      this.lp = x.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .5; this.lp.frequency.value = 500;
      const hp = x.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 38; this.g = x.createGain(); this.g.gain.value = 0;
      this.lp.connect(hp); hp.connect(this.g); this.gr = x.createGain(); this.gr.gain.value = 0; this.g.connect(saida); this.gr.connect(saida); // gr: sons de roda, sem o filtro do escape
      this.ap = x.createOscillator(); this.apg = x.createGain(); this.apg.gain.value = 0; this.ap.frequency.value = 900; this.ap.connect(this.apg); this.apg.connect(this.g); this.ap.start();
      const n = x.sampleRate * .16 | 0, b = this.po = x.createBuffer(1, n, x.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < n; i++) { const t = i / x.sampleRate; y += (Math.random() * 2 - 1 - y) * .3; d[i] = (y * 2.2 + Math.sin(6.28318 * 95 * t)) * Math.exp(-t / .022); }
      { const m = x.sampleRate * .38 | 0, q = this.al = x.createBuffer(1, m, x.sampleRate), o = q.getChannelData(0); let l = 0, z = 0; for (let i = 0; i < m; i++) { const t = i / x.sampleRate, r = Math.random() * 2 - 1; l += (r - l) * (.55 - .9 * t); z += (l - z) * .12; o[i] = (l - z) * Math.min(1, t * 120) * Math.exp(-t / .1) * (.75 + .25 * Math.sin(6.28318 * 26 * t)); } }
    }
    // Troca as camadas de som pelas do novo veículo
    usa(nome, dados) { const x = this.x, t = x.currentTime; for (const c of this.c) { c.g.gain.setTargetAtTime(0, t, .04); c.s.stop(t + .4); } this.nome = nome;
      this.c = receita(nome).map((q, i) => { const d = dados[i], b = x.createBuffer(1, d.length, 44100); b.copyToChannel(d, 0); const s = x.createBufferSource(), g = x.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(q.t ? this.gr : this.lp); s.start(); return { s, g, r: q.r, m: q.m }; }); }
    // Rotação e carga suavizadas: sem isso o tom treme com a roda patinando
    passo(dt, rpm, gas, trocando, vol, vel = 0, chao = true) {
      if (rpm > 5200) rpm = 5200 + (rpm - 5200) * .55; // evita o grito constante no limite de giro
      this.rpm += (rpm - this.rpm) * (1 - Math.exp(-dt * (rpm > this.rpm ? 9 : 7))); this.carga += ((trocando ? .1 : gas) - this.carga) * (1 - Math.exp(-dt * 12));
      const t = this.x.currentTime, M = TIPOS[this.nome], k = this.rpm / 7000;
      if (!M) { this.g.gain.setTargetAtTime(0, t, .04); this.apg.gain.setTargetAtTime(0, t, .04); this.gr.gain.setTargetAtTime(vol * (chao ? 1 : .35), t, .05); const q = Math.max(.25, Math.min(2.6, vel / 11));
        for (const c of this.c) { const v = Math.min(1, vel / 9), p = { roda: v * 1.5, leve: v * .55, pedal: v * (.25 + .75 * this.carga), solto: v * .8 * (1 - this.carga) }[c.m] || 0; c.g.gain.setTargetAtTime(p, t, .05); c.s.playbackRate.setTargetAtTime(c.m === 'pedal' ? Math.min(1.7, .5 + q * .6) : c.m === 'roda' ? .6 + q * .4 : q, t, .06); } return; }
      const w = pesos(this.rpm); this.gr.gain.setTargetAtTime(0, t, .04);
      this.c.forEach((c, i) => { c.g.gain.setTargetAtTime(w[i], t, .025); c.s.playbackRate.setTargetAtTime(this.rpm / c.r, t, .025); });
      this.lp.frequency.setTargetAtTime((330 + 900 * k + this.carga * (1100 + 2700 * k)) * M.brilho, t, .04);
      if (M.apito) { this.ap.frequency.setTargetAtTime(Math.min(9000, this.rpm * M.k / 60 * M.apito[0]), t, .08); this.apg.gain.setTargetAtTime(M.apito[1] * k * (.25 + this.carga), t, .12); } else this.apg.gain.setTargetAtTime(0, t, .05);
      this.g.gain.setTargetAtTime(vol * (.34 + .16 * k + this.carga * .5), t, .04);
      // Soltou o acelerador em giro alto: estouros no escape
      if (M.pipoca && vol && this.rpm > 3600 && this.gasA > .5 && gas < .2) this.estoura = .45;
      if (M.sopro && vol && this.rpm > 3000 && this.gasA > .5 && gas < .2 && t > (this.alT || 0)) { this.alT = t + .7; const s = this.x.createBufferSource(), g = this.x.createGain(); s.buffer = this.al; g.gain.value = vol * .5 * M.sopro; s.connect(g); g.connect(this.saida); s.start(); } this.gasA = gas;
      if (this.estoura > 0) { this.estoura -= dt; if (gas > .3) this.estoura = 0; else if (Math.random() < dt * 22 * M.pipoca) { const s = this.x.createBufferSource(), g = this.x.createGain(); s.buffer = this.po; s.playbackRate.value = .8 + Math.random() * .7; g.gain.value = vol * (.25 + Math.random() * .5); s.connect(g); g.connect(this.lp); s.start(); } }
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
  if (typeof WorkerGlobalScope !== 'undefined') G.onmessage = e => { if (e.data.som) { const d = e.data.t ? ruidoDe(44100, e.data.t) : camada(e.data.som, e.data.c); return G.postMessage({ ...e.data, d }, [d.buffer]); } const d = choque(44100, e.data); G.postMessage({ k: e.data, d }, [d.buffer]); }; // em segundo plano: prepara os sons de batida
  G.V8 = { choque, Motor, loop, pesos, GIROS, receita, camada, ruidoDe, TIPOS };
})(globalThis);
