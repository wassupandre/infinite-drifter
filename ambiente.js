// Som ambiente de cada mapa, todo sintetizado. Três camadas em loop sem emenda:
// base (sempre), dia e noite (misturadas conforme a corrida avança).
(function (G) {
  const SR = 22050, SEG = 18, N = SR * SEG, TAU = 6.283185;
  function mesa(semente) {
    let s = semente; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, entre = (a, b) => a + (b - a) * rnd();
    const L = new Float32Array(N), D = new Float32Array(N);
    // Vento: ruído periódico num filtro que passeia de frequência. Duas voltas no filtro = emenda perfeita
    function vento(f0, f1, q, ganho, raj, ciclos = [1, 3, 5]) {
      for (const o of [L, D]) { const r = Float32Array.from({ length: N }, () => rnd() * 2 - 1), fs = ciclos.map(() => rnd() * TAU); let lo = 0, ba = 0;
        for (let k = 0; k < 2 * N; k++) { const i = k % N, t = i / N * TAU; let m = 0; for (let c = 0; c < ciclos.length; c++) m += Math.sin(t * ciclos[c] + fs[c]) / (c + 1); m = Math.min(1, Math.max(0, .5 + m * .32));
          const f = 2 * Math.sin(Math.PI * (f0 + (f1 - f0) * m) / SR); lo += f * ba; const hi = r[i] - lo - q * ba; ba += f * hi; if (k >= N) o[i] += ba * ganho * (1 - raj + raj * m * m * 1.6); } }
    }
    // Coloca um som curto no tempo t (s), com lado (-1 a 1) e ecos do ambiente
    function poe(t, dur, lado, ganho, fn, eco = 1) { const n = dur * SR | 0, a = t * SR | 0, gl = Math.cos((lado + 1) * Math.PI / 4), gd = Math.sin((lado + 1) * Math.PI / 4), taps = [[0, 1, 0], [.083, .3 * eco, .5], [.171, .24 * eco, -.6], [.29, .15 * eco, .4], [.45, .09 * eco, -.3], [.66, .05 * eco, .2]];
      for (let i = 0; i < n; i++) { const v = fn(i / SR, i / n) * ganho; if (v) for (const [at, g, vira] of taps) { const k = (a + i + (at * SR | 0)) % N; L[k] += v * g * (gl - vira * .3 * gl); D[k] += v * g * (gd + vira * .3 * gd); } } }
    // Assobio com contorno de frequência: pts = [[posição 0..1, Hz], ...]
    function assobio(t, dur, pts, lado, ganho, { vib = 0, vf = 25, asp = 0, h2 = .12, ata = .12 } = {}) { let fase = rnd() * TAU; poe(t, dur, lado, ganho, (seg, p) => { let k = 0; while (k < pts.length - 2 && p > pts[k + 1][0]) k++; const [a, fa] = pts[k], [b, fb] = pts[k + 1], q = Math.min(1, (p - a) / (b - a)), e = q * q * (3 - 2 * q), f = (fa + (fb - fa) * e) * (1 + vib * Math.sin(TAU * vf * seg)); fase += TAU * f / SR; return (Math.sin(fase) + h2 * Math.sin(2 * fase) + asp * (rnd() - .5) * Math.sin(fase)) * Math.min(1, p / ata) * Math.min(1, (1 - p) / .3); }); }
    const grilo = (t, f, lado, g, pulsos = 3, ritmo = 32) => poe(t, pulsos / ritmo, lado, g, seg => { const p = (seg * ritmo) % 1; return p < .62 ? Math.sin(TAU * f * seg) * Math.sin(Math.PI * p / .62) : 0; }, .4);
    const sapo = (t, dur, f, lado, g) => { let y = 0, z = 0; poe(t, dur, lado, g, (seg, p) => { const imp = ((seg * f * (1 + p * .12)) % 1) < .12 ? 1 : 0; const a = 2 * Math.sin(Math.PI * (620 + 260 * Math.sin(p * 3.1)) / SR); y += a * z; z += a * (imp - y - .22 * z); return z * Math.sin(Math.PI * Math.min(1, p * 1.05)) * 1.6; }, .7); };
    return { L, D, rnd, entre, vento, poe, assobio, grilo, sapo };
  }
  const RECEITAS = {
    deserto: {
      base: m => { m.vento(160, 520, .55, .5, .75); m.vento(1500, 3600, .9, .05, .95, [2, 3, 7]); },
      dia: m => { // cigarra distante e gavião
        for (const [t, l] of [[2, -.6], [8.5, .7], [13.6, -.1]]) { const f = m.entre(4700, 5400); m.poe(t, 3.2, l, .045, (s, p) => Math.sin(TAU * f * s) * (.5 + .5 * Math.sin(TAU * 86 * s)) * (.6 + m.rnd() * .8) * Math.sin(Math.PI * p) ** 1.3, .3); }
        m.assobio(5.6, 1.25, [[0, 2300], [.12, 3050], [.5, 2650], [1, 1850]], .5, .1, { asp: 1.3, h2: .4, ata: .05 }); m.assobio(11.4, .95, [[0, 2200], [.15, 2900], [1, 1900]], .75, .06, { asp: 1.3, h2: .4, ata: .05 }); },
      noite: m => { // grilos esparsos e uivo de coiote
        for (let t = .2, k = 0; t < SEG; t += .82, k++) { m.grilo(t, 4300, -.5, .045); if (k % 3) m.grilo(t + .37, 4650, .65, .032); }
        for (const [t, l, f] of [[4, .6, 1], [5.4, .7, 1.12], [12.2, -.7, .94]]) m.assobio(t, 2.1, [[0, 430 * f], [.18, 760 * f], [.6, 820 * f], [1, 520 * f]], l, .06, { vib: .012, vf: 5.5, h2: .35 }); for (let k = 0; k < 5; k++) m.assobio(7.7 + k * .17, .13, [[0, 900], [.4, 1150], [1, 800]], .65, .045, { h2: .4 }); }
    },
    selva: {
      base: m => { m.vento(350, 1300, .9, .13, .6); for (const [f, r, l, g] of [[5900, 1, -.7, .012], [7100, 2, .7, .009]]) for (let c = 0; c < 2; c++) { const o = c ? m.D : m.L, gl = g * (c ? 1 + l : 1 - l); for (let i = 0; i < N; i++) { const t = i / SR; o[i] += gl * Math.sin(TAU * f * t) * (.5 + .5 * Math.sin(TAU * 54 * t)) * (.55 + .45 * Math.sin(TAU * r * i / N)); } } },
      dia: m => { // vários pássaros, cada um com seu canto
        for (let t = .5; t < SEG - .4; t += m.entre(2.2, 3.4)) { const f = m.entre(3200, 4300), l = m.entre(-.9, .9), n = 3 + m.rnd() * 5 | 0; for (let k = 0; k < n; k++) m.assobio(t + k * .115, .085, [[0, f * 1.25], [.5, f * .85], [1, f * 1.1]], l, .075); }
        for (const [t, l] of [[1.6, .5], [7.2, -.6], [13.1, .3]]) { m.assobio(t, .34, [[0, 1750], [1, 2350]], l, .085); m.assobio(t + .42, .5, [[0, 2350], [.35, 2700], [1, 1650]], l, .095, { vib: .02 }); }
        for (const [t, l] of [[4.4, -.8], [10.3, .8], [16.2, -.4]]) m.assobio(t, .9, [[0, 2900], [.5, 3500], [1, 2700]], l, .05, { vib: .09, vf: 24 });
        for (const [t, l] of [[5.7, .7], [11.9, -.5]]) for (let k = 0; k < 4; k++) m.sapo(t + k * .33, .2, 120, l, .16);                   // tucano
        for (let k = 0; k < 9; k++) m.assobio(14.2 + k * .21 - k * k * .006, .17, [[0, 520 + k * 34], [.5, 760 + k * 48], [1, 560 + k * 30]], .55, .075, { h2: .5 }); }, // macaco
      noite: m => { for (let t = .1, k = 0; t < SEG; t += .5, k++) { m.grilo(t, 4850, -.6, .05, 4, 38); if (k % 4 !== 1) m.grilo(t + .21, 5350, .6, .038, 3, 34); }
        for (let t = .8; t < SEG - .5; t += m.entre(1.3, 2.3)) m.sapo(t, m.entre(.22, .5), m.entre(52, 95), m.entre(-.9, .9), .2);
        for (const [t, l] of [[3.3, .5], [9.8, -.6], [15.1, .5]]) { m.assobio(t, .3, [[0, 390], [.5, 430], [1, 370]], l, .1, { h2: .2 }); m.assobio(t + .5, .62, [[0, 400], [.3, 440], [1, 340]], l, .11, { h2: .2 }); } } // coruja
    },
    gelo: {
      base: m => { m.vento(260, 900, .32, .34, .85); m.vento(700, 1500, .07, .035, .97, [2, 3, 5]); m.vento(1900, 3500, 1, .075, .7, [1, 4, 6]); },
      dia: m => { // estalos de gelo e tilintar de cristais
        for (let k = 0; k < 13; k++) { const t = m.entre(0, SEG), f = m.entre(2100, 5200), l = m.entre(-.9, .9); for (const r of [1, 1.51, 2.37]) m.poe(t, .9, l, .022 / r, (s, p) => Math.sin(TAU * f * r * s) * Math.exp(-s * 7 * r) * (1 - p)); }
        for (const [t, l] of [[3.8, -.6], [10.4, .7], [15.5, 0]]) m.poe(t, .5, l, .06, (s, p) => (Math.sin(TAU * (230 * s + 90 * Math.exp(-s * 18) * .1)) * .7 + (m.rnd() - .5)) * Math.exp(-s * 24) * (1 - p) * Math.min(1, s * 250)); },
      noite: m => { m.vento(380, 1250, .1, .06, .95, [1, 2, 5]); for (const [t, l, f] of [[2.4, -.6, 1], [4.1, .55, .84], [11, .7, 1.06]]) m.assobio(t, 3.6, [[0, 300 * f], [.14, 520 * f], [.55, 560 * f], [.8, 470 * f], [1, 330 * f]], l, .1, { vib: .008, vf: 4.8, h2: .4, ata: .15 }); } // lobos
    }
  };
  function camada(mapa, qual) { const m = mesa({ deserto: 101, selva: 2027, gelo: 40009 }[mapa] + { base: 0, dia: 77, noite: 555 }[qual]); RECEITAS[mapa][qual](m);
    let e = 0, pico = 0; for (let i = 0; i < N; i++) { e += m.L[i] ** 2 + m.D[i] ** 2; pico = Math.max(pico, Math.abs(m.L[i]), Math.abs(m.D[i])); } let k = { base: .055, dia: .03, noite: .036 }[qual] / Math.sqrt(e / (2 * N)); if (qual !== 'base') k = Math.min(k, .2 / pico); // volume parecido em todos os mapas, sem sustos
    for (const o of [m.L, m.D]) for (let i = 0; i < N; i++) o[i] = Math.tanh(o[i] * k * 1.2) / 1.2; return [m.L, m.D]; }
  // Rodando em segundo plano: recebe { mapa, qual } e devolve os dois canais
  if (typeof WorkerGlobalScope !== 'undefined') G.onmessage = e => { const [L, D] = camada(e.data.mapa, e.data.qual); G.postMessage({ ...e.data, L, D }, [L.buffer, D.buffer]); };
  G.Ambiente = { SR, camada, CAMADAS: ['base', 'dia', 'noite'] };
})(globalThis);
