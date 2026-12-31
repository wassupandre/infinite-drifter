// Gerador da pista infinita: peças sorteadas à frente, apagadas atrás. Sem dependência de gráficos.
(function (G) {
  const { clamp } = Drift, mistura = (a, b, t) => a + (b - a) * t;
  const PASSO = 2, RUMO = 1.25;          // m por amostra; limite do rumo (rad): a pista sempre avança e nunca se cruza
  const PESO = { proxMoinho: 9, proxLoop: 6, proxLago: 6, proxCanion: 4, proxTunel: 3, proxPonte: 2.5, proxViaduto: 3, proxGarfo: 3, proxArco: 7, proxRampa: 2.5 }; // quem fura a fila quando vários estão atrasados
  const ESPECIAIS = [['proxMoinho', 'trechoMoinho'], ['proxLoop', 'trechoLoop'], ['proxCanion', 'trechoCanion'], ['proxTunel', 'trechoTunel'], ['proxLago', 'trechoLago'], ['proxArco', 'trechoArco'], ['proxPonte', 'trechoPonte'], ['proxViaduto', 'trechoViaduto'], ['proxGarfo', 'trechoGarfo'], ['proxColina', 'trechoColina'], ['proxRampa', 'trechoRampa']];
  class PistaInfinita {
    constructor(semente, { salto = 1 } = {}) { // salto: alcance dos vãos, conforme a velocidade do veículo
      this.saltoK = salto; this.transito = []; this.proxArco = 0;
      this.s = (semente % 2147483646 + 2147483646) % 2147483646 + 1; for (let i = 0; i < 5; i++) this.rnd();
      this.passo = PASSO; this.n = Infinity; this.base = 0; this.p = []; this.notas = []; this.obs = [];
      this.x = 0; this.z = 0; this.h = 0; this.k = []; this.lado = this.rnd() < .5 ? 1 : -1; this.bloco = 0; this.proxObs = 110; this.proxAzul = 150 + (this.rnd() * 60 | 0); this.proxOuro = 430 + (this.rnd() * 160 | 0); this.ultLado = 1; this.rampas = []; this.proxRampa = 150 + (this.rnd() * 90 | 0);
      this.rMin = -RUMO; this.rMax = RUMO; this.livreEm = 0;             // faixa de rumo permitida (a bifurcação aperta)
      this.zonas = []; this.larguras = []; this.canions = []; this.loops = []; this.placas = []; this.garfo = null; this.garfoEm = null; this.outro = null;
      this.nos = []; this.margens = []; this.folgaEsp = 0; this.proxColina = 95 + (this.rnd() * 60 | 0); this.proxViaduto = 270 + (this.rnd() * 110 | 0); this.proxPonte = 430 + (this.rnd() * 120 | 0);
      this.proxGarfo = 230 + (this.rnd() * 90 | 0); this.proxCanion = 340 + (this.rnd() * 130 | 0); this.proxLoop = 700 + (this.rnd() * 110 | 0);
      this.tuneis = []; this.proxTunel = 300 + (this.rnd() * 120 | 0); this.proxLago = 520 + (this.rnd() * 130 | 0); this.proxArco = 200 + (this.rnd() * 90 | 0); this.moinhos = []; this.proxMoinho = 440 + (this.rnd() * 120 | 0); this.quer = false; this.passagem = null; this.centro = 0; // quer: o jogo pediu um marco para trocar de cenário
      this.reta(107); this.gera(260);
    }
    rnd() { return (this.s = this.s * 16807 % 2147483647) / 2147483647; }
    entre(a, b) { return a + (b - a) * this.rnd(); }
    get fim() { return this.base + this.p.length; }
    // Dificuldade de 0 a 1 conforme a distância
    static dif(m) { return clamp((m - 150) / 3600, 0, 1); }
    static abre(m) { return clamp((m - 4000) / 7000, 0, 1); } // dos 4 aos 11 km as curvas voltam a abrir: a pista fica mais rápida, no ritmo da nevasca
    // ---- Peças: cada uma só empilha curvaturas ----
    reta(m) { for (let i = 0; i < m / PASSO; i++) this.k.push(0); }
    curva(raio, ang) { // ang com sinal: + esquerda. Entrada e saída graduais
      const k = 1 / raio, ramp = Math.min(6, Math.abs(ang) / k / PASSO * .5) | 0, n = Math.max(1, Math.round(Math.abs(ang) / k / PASSO - ramp)), s = Math.sign(ang), v = [];
      for (let i = 1; i <= ramp; i++) v.push(i / (ramp + 1)); for (let i = 0; i < n; i++) v.push(1); for (let i = ramp; i >= 1; i--) v.push(i / (ramp + 1));
      const f = Math.abs(ang) / (v.reduce((a, b) => a + b, 0) * PASSO); // acerta o ângulo exato
      const i0 = this.fim + this.k.length; for (const x of v) this.k.push(x * f * s);
      this.hFim += ang; this.notas.push({ i: i0, f: i0 + v.length, raio: 1 / f, ang: Math.abs(ang), lado: s });
    }
    vira(raio, ang) { // escolhe o lado respeitando o limite de rumo
      let s = this.rnd() < .68 ? -this.lado : this.lado;
      const fora = h => h > this.rMax || h < this.rMin; if (fora(this.hFim + s * ang)) s = -s;
      const h = clamp(this.hFim + s * ang, this.rMin, this.rMax), a = h - this.hFim; if (Math.abs(a) < .25) return; this.lado = s; this.curva(raio, a);
    }
    peca() {
      this.hFim = this.h; const d = PistaInfinita.dif(this.fim * PASSO), ab = PistaInfinita.abre(this.fim * PASSO), r0 = mistura(58, 21, d) + 10 * ab, x = this.rnd();
      if (this.livreEm) { // logo após a bifurcação: só curvas simples, sem cruzar o outro caminho
        if (this.fim > this.livreEm) { this.rMin = -RUMO; this.rMax = RUMO; this.livreEm = 0; } else { this.vira(this.entre(r0, r0 * 1.9), this.entre(.45, .9)); this.reta(this.entre(20, 50)); return; } }
      // Trechos especiais: entra o mais atrasado; entre um e outro há sempre um pedaço de pista comum
      if (this.quer && this.fim >= this.folgaEsp && !this.garfo && !this.garfoEm && !this.outro) { this.quer = false; const s = this.rnd(); // marco da mudança de cenário
        this[s < .45 ? 'trechoTunel' : s < .66 ? 'trechoLago' : s < .86 ? 'trechoCanion' : 'trechoLoop'](d); this.passagem = this.centro; this.folgaEsp = this.fim + this.k.length + 34; return; }
      if (this.fim >= this.folgaEsp) { let q = null, m = 0; for (const [prox, faz] of ESPECIAIS) { const a = (this.fim - this[prox] + 1) * (PESO[prox] || 1); if (a > m) { m = a; q = faz; } }
        if (q) { this[q](d); this.folgaEsp = this.fim + this.k.length + (q === 'trechoRampa' || q === 'trechoColina' ? 14 : 34); return; } }
      if (++this.bloco > 5) { this.bloco = 0; this.reta(mistura(70, 45, d)); this.vira(this.entre(55, 80), this.entre(.4, .8)); return; } // respiro
      if (d > .55 && x < .22 && Math.abs(this.hFim) > .45) { // grampo
        const s = -Math.sign(this.hFim); this.reta(18); this.lado = s; this.curva(this.entre(20, 24) + 7 * ab, s * (Math.abs(this.hFim) + this.entre(.9, RUMO)));
      } else if (d > .12 && x < .5) { // S
        const r = this.entre(r0, r0 * 1.5), a = this.entre(.5, mistura(.8, 1.2, d)); let s = -this.lado; if (Math.abs(this.hFim + s * a) > RUMO) s = -s;
        this.curva(r, s * a); this.curva(this.entre(r0, r0 * 1.5), -s * this.entre(.9, 1.2) * a); this.lado = -s;
      } else this.vira(this.entre(r0, r0 * 1.9), this.entre(.55, mistura(1.1, 2.1, d)));
      this.reta(this.entre(12, mistura(60, 34, d)));
    }
    // Rampa: sorteia distância, posição, lado, altura e se há algo para saltar; reserva reta para embalar e pousar
    trechoRampa(d) {
      const i = this.fim + this.k.length + 11 + (this.rnd() * 6 | 0), salta = d > .16 && this.rnd() < mistura(.35, .75, d) ? (this.rnd() < .5 ? 'barreira' : 'carro') : null, alt = this.entre(salta ? 1.95 : 1.65, mistura(2.25, 2.7, d)), comp = alt * this.entre(3.8, 4.3);
      this.rampas.push({ i, l: this.rnd() < .5 ? 1 : -1, alt, comp, salta });
      this.reta(190); this.proxRampa = i + 420 + (this.rnd() * 200 | 0); this.vira(this.entre(45, 70), this.entre(.4, .9)); this.reta(20);
    }
    // Rampa com arco de fogo: o carro voa por dentro do aro
    trechoArco(d) {
      this.apruma(.9); this.reta(74); const i = this.fim + this.k.length; this.rampas.push({ i, l: 1, alt: 2.2, comp: 9, arco: true }); this.zonas.push({ a: i - 34, b: i + 46 });
      this.reta(112); this.proxArco = i + 480 + (this.rnd() * 240 | 0); this.vira(this.entre(45, 70), this.entre(.4, .9)); this.reta(20);
    }
    apruma(max) { if (Math.abs(this.hFim) > max) this.curva(50, -Math.sign(this.hFim) * Math.max(.3, Math.abs(this.hFim) - max * .5)); }
    // ---- Relevo: lista de nós [amostra, altura]; entre eles a pista sobe e desce suavemente ----
    altura(i) { for (const M of this.moinhos) if (i >= M.a && i <= M.b) return M.y[i - M.a]; const N = this.nos; for (let j = N.length - 1; j > 0; j--) { const a = N[j - 1], b = N[j]; if (i >= a[0] && i <= b[0]) { const t = (i - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); } } return 0; }
    // Colinas: lombadas compridas sobre aterro; rápido demais na crista, o carro descola
    trechoColina(d) {
      const i0 = this.fim + this.k.length + 4, n = 1 + (this.rnd() * 2.4 | 0), N = [[i0, 0]]; let i = i0, y = 0;
      for (let k = 0; k < n; k++) { const h = this.entre(1.8, 3.1); i += Math.round(this.entre(17, 25)); N.push([i, h]); if (this.rnd() < .5) { i += 6 + (this.rnd() * 14 | 0); N.push([i, h]); } i += Math.round(this.entre(17, 25)); y = k < n - 1 ? this.entre(.2, .9) : 0; N.push([i, y]); }
      const r0 = mistura(58, 34, d); while (this.fim + this.k.length < i + 6) { if (this.rnd() < .6) this.vira(this.entre(r0, r0 * 1.7), this.entre(.4, .9)); this.reta(this.entre(26, 60)); }
      this.nos.push(...N); this.proxColina = i + 540 + (this.rnd() * 220 | 0);
    }
    // Viaduto: sobe, faz curvas lá em cima sobre pilares e desce. Pode passar por cima de um desfiladeiro
    trechoViaduto(d) {
      this.apruma(1); this.reta(16); const i0 = this.fim + this.k.length, H = this.entre(6, 9.5), up = Math.round(H * 5.2), N = [[i0, 0], [i0 + up, H]], r0 = mistura(62, 36, d); this.reta(up * PASSO);
      const n = 1 + (this.rnd() * 2.4 | 0), sob = this.rnd() < .6; for (let k = 0; k < n; k++) { this.vira(this.entre(r0, r0 * 1.7), this.entre(.5, 1.15)); if (k === 0 && sob) { this.reta(8); const g = 2 * Math.round(this.entre(13, 19)); this.canions.push({ i: this.fim + this.k.length, g, larg: 38, sob: true }); this.reta(g + 8); } else this.reta(this.entre(24, 60)); }
      const m = this.fim + this.k.length, H2 = clamp(H + this.entre(-3, 3), 5.5, 10.5); let j = m; if (this.rnd() < .5) { N.push([m, H], [m + 34, H2]); this.reta(68); this.vira(this.entre(r0, r0 * 1.7), this.entre(.4, .9)); this.reta(20); j = this.fim + this.k.length; N.push([j, H2]); } else N.push([j, H]);
      const f = j + Math.round(N[N.length - 1][1] * 5.2); N.push([f, 0]); this.reta((f - j) * PASSO + 30); this.nos.push(...N); this.margens.push({ a: i0 + 14, b: f - 14, m: 1.2 }); this.proxViaduto = f + 880 + (this.rnd() * 260 | 0);
    }
    // Ponte: estreita, sem mureta, por cima de um desfiladeiro largo
    trechoPonte(d) {
      this.apruma(.8); this.reta(96); const i = this.fim + this.k.length, g = 2 * Math.round(this.entre(mistura(16, 22, d), mistura(22, 32, d))), n = g / 2, M = mistura(4.1, 3.3, d);
      this.canions.push({ i, g, larg: 38, ponte: true, deck: M + .45 }); this.nos.push([i - 3, 0], [i + n / 2 | 0, .9], [i + n + 3, 0]); this.larguras.push({ a: i - 24, b: i + n + 6, m: M }); this.zonas.push({ a: i - 34, b: i + n + 24 });
      this.reta(g + 56); this.proxPonte = i + 940 + (this.rnd() * 260 | 0); this.vira(this.entre(45, 70), this.entre(.4, .9)); this.reta(20);
    }
    // Desfiladeiro: rampa na largura toda, buraco e reta de pouso. vmin = velocidade para chegar do outro lado
    trechoCanion(d) {
      this.apruma(.8); this.reta(216); const K = this.saltoK, lip = this.fim + this.k.length, g = 2 * Math.round(this.entre(mistura(13, 17.5, d), mistura(16.5, 22, d)) * K), alt = 4, comp = 12, inc = alt / comp;
      let v = 8; while (v * (v * inc + Math.sqrt((v * inc) ** 2 + 2 * 9.81 * (alt - .43))) / 9.81 < g + 1.2) v += .1;
      this.canions.push({ i: lip, g, alt, comp, larg: 38, kmh: Math.ceil(v * 3.6 * 1.05 / 5) * 5, vmin: v }); this.zonas.push({ a: lip - 108, b: lip + g / 2 + 84 }); this.centro = lip + (g / 4 | 0); this.reta(g * 1.35 + 150);
      this.proxCanion = lip + 860 + (this.rnd() * 260 | 0); this.vira(this.entre(45, 70), this.entre(.4, .9)); this.reta(24);
    }
    // Lago: como o desfiladeiro, mas com rampa maior e pouso bem mais longe
    trechoLago(d) {
      this.apruma(.8); this.reta(236); const K = this.saltoK, lip = this.fim + this.k.length, g = 2 * Math.round(this.entre(mistura(16.5, 21, d), mistura(20, 26, d)) * K), alt = 4.6, comp = 14, inc = alt / comp;
      let v = 8; while (v * (v * inc + Math.sqrt((v * inc) ** 2 + 2 * 9.81 * (alt - .43))) / 9.81 < g + 1.2) v += .1;
      this.canions.push({ i: lip, g, alt, comp, larg: 38, kmh: Math.ceil(v * 3.6 * 1.05 / 5) * 5, vmin: v, lago: true }); this.zonas.push({ a: lip - 118, b: lip + g / 2 + 88 }); this.centro = lip + (g / 4 | 0); this.reta(g * 1.35 + 160);
      this.proxLago = lip + 820 + (this.rnd() * 280 | 0); this.vira(this.entre(45, 70), this.entre(.4, .9)); this.reta(24);
    }
    // Túnel: curvas abertas por dentro de um morro
    trechoTunel(d) {
      this.apruma(.9); this.reta(44); const a = this.fim + this.k.length, n = this.entre(48, 78); this.reta(18);
      while (this.fim + this.k.length < a + n) { this.vira(this.entre(62, 95), this.entre(.35, .75)); this.reta(this.entre(14, 34)); }
      const b = this.fim + this.k.length; this.tuneis.push({ a, b }); this.margens.push({ a: a - 16, b: b + 3, m: 1.2 }); this.zonas.push({ a: a - 20, b: b + 16, livre: true }); this.centro = (a + b) / 2 | 0;
      this.reta(40); this.proxTunel = b + 760 + (this.rnd() * 260 | 0);
    }
    // Loop: a pista estreita, sobe, dá a volta e sai deslocada para o lado
    trechoLoop(d) {
      this.apruma(.9); this.reta(118); const i = this.fim + this.k.length - 1, raio = this.entre(6.8, mistura(7.4, 8.6, d));
      const vmin = Math.sqrt(Math.max(60, 5 * 9.81 * raio - 1.5 * raio - 2 * 3.5 * Math.PI * raio * .9)); // já conta o motor empurrando
      this.loops.push({ i, raio, meia: 4.2, desvio: 9.8, lado: this.rnd() < .5 ? 1 : -1, motor: 3.5, vmin, kmh: Math.ceil(vmin * 3.6 * 1.06 / 5) * 5, volta: 0 }); this.larguras.push({ a: i - 30, b: i + 12, m: 4.2 }); this.zonas.push({ a: i - 60, b: i + 58 }); this.centro = i;
      this.reta(66); this.proxLoop = i + 590 + (this.rnd() * 120 | 0); this.vira(this.entre(45, 70), this.entre(.4, .9)); this.reta(20);
    }
    // Rodamoinho: a pista sobe em espiral por duas voltas completas (720°), cada vez mais fechada e inclinada para dentro, e sai lá do alto por cima de si mesma
    trechoMoinho(d) {
      if (this.garfo || this.garfoEm || this.outro || this.ramo) { this.proxMoinho = this.fim + this.k.length + 70; this.reta(40); return; } // nunca com dois caminhos abertos
      this.apruma(.5); this.reta(116); const V = 4 * Math.PI, R1 = mistura(18.5, 16.5, d), R0 = R1 + 2 * 13.6, b = (R0 - R1) / V, H = 16.5, s = this.rnd() < .5 ? 1 : -1, k = [], fi = [], y = [], bk = []; let f = 0;
      while (f < V) { const falta = V - f, c = Math.min(1, (k.length + 1) / 8, Math.max(.2, falta * R1 / (6 * PASSO) + .12)) / (R0 - b * f); k.push(c); f += c * PASSO; }
      const K = V / f; f = 0; for (let i = 0; i < k.length; i++) { k[i] *= K; fi.push(f); f += k[i] * PASSO; } // fecha exatamente 720°
      const A = .9, B = .7, tot = V - (A + B) / 2, W = 7, sobe = f => (f < A ? f * f / (2 * A) : f > V - B ? tot - (V - f) ** 2 / (2 * B) : f - A / 2) / tot * H, sv = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
      for (const f of [...fi, V]) { y.push(sobe(f)); bk.push(-s * .2 * sv(.2, 2.3, f) * (1 - sv(V - 1.1, V, f))); }
      while ((this.fim + this.k.length + k.length) % 20) this.k.push(0); // termina no limite de um trecho: a saída só é montada depois que o carro passa por baixo dela
      const a = this.fim + this.k.length, e = a + k.length, fd = e + 32 + Math.round(H * 5.2), M = { a, b: e, lado: s, R0, R1, H, y, bk, raio: R0 + W, mostra: a + fi.findIndex(f => f > 2 * Math.PI + 2), parede: e + 10, feito: false };
      { let x = 0, z = 0, h = 0, n = 0; for (let i = 0; i < k.length; i++) { const t = h + k[i] * PASSO / 2; x += Math.cos(t) * PASSO; z += Math.sin(t) * PASSO; h += k[i] * PASSO; if (h > 2 * Math.PI && h < V - .8) { const r = 1 / k[i]; M.ao = ((M.ao || 0) * n + x - Math.sin(h) * r) / (n + 1); M.la = ((M.la || 0) * n + z + Math.cos(h) * r) / (n + 1); n++; } } } // centro da espiral, visto da entrada
      for (const c of k) this.k.push(c * s); this.moinhos.push(M); this.nos.push([a, 0], [e, H], [e + 32, H], [fd, 0]); this.larguras.push({ a: a - 30, b: e + 8, m: mistura(5.8, 5.4, d) }); this.margens.push({ a: a - 6, b: e, m: .7 }, { a: e, b: fd - 14, m: 1.2 }); this.zonas.push({ a: a - 34, b: fd + 6 }); this.placas.push({ i: a - 46, tipo: 'moinho' }, { i: a - 22, tipo: 'moinho' });
      this.reta((fd - e) * PASSO + 34); this.proxMoinho = fd + 1500 + (this.rnd() * 400 | 0); this.vira(this.entre(50, 75), this.entre(.4, .9)); this.reta(24);
    }
    // Bifurcação: dois caminhos nascem do mesmo ponto e abrem um para cada lado
    trechoGarfo(d) {
      this.apruma(.25); this.reta(70); while ((this.fim + this.k.length) % 20) this.k.push(0);
      const i = this.fim + this.k.length, s = this.rnd() < .5 ? 1 : -1; this.garfoEm = { i, s, hF: this.hFim }; this.zonas.push({ a: i - 22, b: i + 58 }); this.larguras.push({ a: i - 12, b: i + 26, m: Math.min(6.4, mistura(7, 5.6, d)) });
      this.curva(46, s * .62); this.reta(44); this.proxGarfo = i + 640 + (this.rnd() * 260 | 0);
    }
    abreGarfo() {
      const q = this.garfoEm, o = Object.create(PistaInfinita.prototype), H = q.hF; this.garfoEm = null; Object.assign(o, this, { base: q.i, p: [], k: [], obs: [], notas: [], rampas: [], canions: [], loops: [], placas: [], nos: [], margens: [], tuneis: [], moinhos: [], transito: [], garfo: null, outro: this, zonas: this.zonas.slice(), larguras: this.larguras.slice(), s: this.s * 48271 % 2147483647, hFim: H, ramo: true });
      o.curva(46, -q.s * .62); o.reta(44); o.lado = -q.s; for (const k of ['proxCanion', 'proxRampa', 'proxTunel', 'proxLago', 'proxArco']) o[k] += o.rnd() * 60 | 0;
      const lim = (t, s) => { t.livreEm = q.i + 230; if (s > 0) { t.rMin = H + .14; t.rMax = RUMO; } else { t.rMax = H - .14; t.rMin = -RUMO; } }; lim(this, q.s); lim(o, -q.s); this.garfo = { i: q.i, s: q.s, bico: null, naOutra: false }; this.outro = o;
    }
    // O carro já está claramente em um dos caminhos? Devolve 'este' ou 'outro' e descarta o que sobrou
    decide(c) {
      const G = this.garfo; if (!G || !this.outro || c.i < G.i + 6) return null; const o = this.outro, a = this.em(c.i), b = o.em(c.i);
      if (Math.hypot(a.x - b.x, a.z - b.z) < a.lim + b.lim - 1.5) return null;
      this.garfo = null; if (!G.naOutra) { this.outro = o.outro = null; return 'este'; }
      const j = G.i - this.base; this.p = this.p.slice(0, j).concat(o.p); this.tuneis = this.tuneis.filter(v => v.b < G.i).concat(o.tuneis); this.transito = this.transito.filter(v => v.s < G.i).concat(o.transito); for (const k of ['obs', 'canions', 'loops', 'placas']) this[k] = this[k].filter(v => v.i < G.i).concat(o[k].filter(v => !v.bico)).sort((x, y) => x.i - y.i);
      for (const k of ['s', 'x', 'z', 'h', 'k', 'lado', 'bloco', 'proxObs', 'ultLado', 'rampas', 'proxRampa', 'rMin', 'rMax', 'livreEm', 'zonas', 'larguras', 'proxGarfo', 'proxCanion', 'proxLoop', 'proxPonte', 'proxViaduto', 'proxColina', 'proxTunel', 'proxLago', 'proxArco', 'proxMoinho', 'folgaEsp', 'nos', 'margens', 'garfoEm', 'hFim']) this[k] = o[k]; this.outro = null; return 'outro';
    }
    garfoS() { return (this.garfo || this.outro?.garfo)?.s || 0; }
    // Este ponto cai dentro da pista do outro caminho?
    noOutro(x, z, i, folga = 0) { const o = this.outro; if (!o) return false; const lo = Math.max(i - 9, o.base), hi = Math.min(i + 9, o.fim - 1); for (let j = lo; j <= hi; j++) { const p = o.em(j); if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.lim + folga) ** 2 && Math.abs((x - p.x) * p.tx + (z - p.z) * p.tz) < 1.6) return true; } return false; }
    // Buraco do desfiladeiro: posição relativa { a: metros após a borda, l: lateral }
    fosso(x, z) { for (const q of this.canions) { if (q.x == null || q.sob) continue; const dx = x - q.x, dz = z - q.z, sh = Math.sin(q.h), ch = Math.cos(q.h), a = -dx * sh - dz * ch, l = -dx * ch + dz * sh; if (a > 0 && a < q.g && Math.abs(l) < q.larg && !(q.ponte && Math.abs(l) < q.deck)) return { q, a, l }; } return null; }
    poeRampa(q) {
      if (q.arco) { const p = this.em(q.i), j = q.i + Math.round((q.comp + 12) / PASSO), e = this.em(j), raio = 5.4;
        this.guarda({ tipo: 'rampa', arco: true, i: q.i, l: 1, x: p.x, z: p.z, h: p.h, alt: q.alt, comp: q.comp, larg: 3.6, circ: [], min: 9, livre: 0, centro: 0 });
        this.guarda({ tipo: 'arco', i: j, x: e.x, z: e.z, h: e.h, cy: 5.9, raio, livre: 0, min: 9, topo: 2.6, circ: [-1, 1].map(s => ({ x: e.x + e.ex * s * (raio + .75), z: e.z + e.ez * s * (raio + .75), r: .3 })) }); return; }
      const p = this.em(q.i), W = p.meia, lat = q.l * W * .42;
      this.guarda({ tipo: 'rampa', i: q.i, l: q.l, x: p.x + p.ex * lat, z: p.z + p.ez * lat, h: p.h, alt: q.alt, comp: q.comp, larg: 2.4, circ: [], min: 9, livre: -q.l * W * .5, centro: lat, salta: q.salta });
      if (q.salta) this.poe(q.salta, q.i + Math.round((q.comp + (q.salta === 'carro' ? 13 : 10)) / PASSO), q.l, .85);
    }
    gera(ate) {
      while (this.fim < ate) {
        if (this.garfoEm && this.fim === this.garfoEm.i) this.abreGarfo();
        if (!this.k.length) this.peca();
        const i = this.fim, c = this.k.shift(), d = PistaInfinita.dif(i * PASSO), meia = mistura(7, 5.2, d) + (Math.abs(c) > 1 / 30 ? 0.5 : 0), zl = this.larguras.find(z => i >= z.a && i <= z.b), alvo = zl ? zl.m : meia;
        const mo = this.moinhos.find(q => i >= q.a && i <= q.parede); if (mo && i === mo.b) this.h -= mo.lado * 4 * Math.PI; // as duas voltas não contam no rumo
        const a = this.p[this.p.length - 1], m = a ? a.meia + clamp(alvo - a.meia, -.15, .15) : meia, h = this.h + c * PASSO / 2, tx = -Math.sin(h), tz = -Math.cos(h);
        for (const L of this.loops) if (L.i === i - 1) { this.x += tz * L.lado * L.desvio; this.z -= tx * L.lado * L.desvio; } // a saída do loop é deslocada
        const mg = this.margens.find(z => i >= z.a && i <= z.b), folga = a ? a.folga + clamp((mg ? mg.m : mistura(3.4, 2.4, d)) - a.folga, -.16, .16) : 3.4, y = this.altura(i), y0 = this.altura(i - 1), y1 = this.altura(i + 1);
        this.p.push({ x: this.x, z: this.z, tx, tz, ex: tz, ez: -tx, c, h, meia: m, lim: m + folga, folga, y, sl: (y1 - y0) / (2 * PASSO), cv: (y1 + y0 - 2 * y) / (PASSO * PASSO), tunel: this.tuneis.find(t => i >= t.a && i <= t.b) || null, viaduto: !!mg && y > 3.2 && !mo, moinho: mo || null, bk: mo?.bk[i - mo.a] || 0, db: mo ? ((mo.bk[i - mo.a + 1] || 0) - (mo.bk[i - mo.a - 1] || 0)) / (2 * PASSO) : 0 });
        if (mo && i === mo.a) { mo.cx = this.x + tx * mo.ao + tz * mo.lado * mo.la; mo.cz = this.z + tz * mo.ao - tx * mo.lado * mo.la; }
        this.x += tx * PASSO; this.z += tz * PASSO; this.h += c * PASSO;
      }
      for (const q of this.canions) if (q.x == null && q.i < this.fim - 40 - q.g / 2) { const p = this.em(q.i); Object.assign(q, { x: p.x, z: p.z, h: p.h }); if (q.sob) continue; if (q.ponte) { for (let j = q.i; j < q.i + q.g / 2; j++) { const e = this.em(j); e.ponte = true; } continue; } const r = this.em(q.i - q.comp / 2); for (let j = q.i; j < q.i + q.g / 2; j++) this.em(j).buraco = true;
        this.guarda({ tipo: 'rampa', canion: q, i: q.i - q.comp / 2, l: 1, x: r.x, z: r.z, h: r.h, alt: q.alt, comp: q.comp, larg: r.lim + .6, circ: [], min: 9, livre: 0, centro: 0 }); this.placas.push({ i: q.i - 72, kmh: q.kmh, tipo: 'salto' }, { i: q.i - 34, kmh: q.kmh, tipo: 'salto' }); }
      for (const L of this.loops) if (L.x == null && L.i < this.fim - 40) { const p = this.em(L.i), e = this.em(L.i + 1); Object.assign(L, { x: p.x, z: p.z, h: p.h, sx: e.x, sz: e.z }); p.quebra = true; this.placas.push({ i: L.i - 46, kmh: L.kmh, tipo: 'loop' }, { i: L.i - 22, kmh: L.kmh, tipo: 'loop' }); }
      // Bico da bifurcação: tambores onde os dois caminhos se separam
      if (this.outro && this.garfo && !this.garfo.bico) { const o = this.outro; o.gera(this.garfo.i + 70); for (let j = this.garfo.i + 6; j < this.garfo.i + 60 && j < this.fim; j++) { const a = this.em(j), b = o.em(j), m = Math.hypot(a.x - b.x, a.z - b.z); if (m > a.meia + b.meia + 3.4) { const t = { tipo: 'tambores', bico: true, i: j, circ: [], min: 9, topo: 1.1, h: (a.h + b.h) / 2, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, f = [-Math.sin(t.h), -Math.cos(t.h)], e = [-Math.cos(t.h), Math.sin(t.h)];
        for (const [u, v] of [[0, 0], [1.1, .6], [1.1, -.6], [2.2, 1.1], [2.2, 0], [2.2, -1.1]]) t.circ.push({ x: t.x + f[0] * u + e[0] * v, z: t.z + f[1] * u + e[1] * v, r: .5 }); this.garfo.bico = t; this.guarda(t); o.guarda(t); this.placas.push({ i: this.garfo.i - 26, tipo: 'garfo' }); break; } } }
      if (this.outro && !this.ramo) this.outro.gera(Math.min(ate, this.garfo.i + 260));
      while (this.rampas.length && this.rampas[0].i < this.fim - 12) { const q = this.rampas.shift(); this.poeRampa(q); }
      while (this.proxObs < this.fim - 40) this.obstaculo();
      while (this.proxAzul < this.fim - 112) this.moeda('back'); while (this.proxOuro < this.fim - 54) this.moeda('duplo');
      for (const n of this.notas) if (!n.visto && n.f < this.fim - 40) { n.visto = true; this.marcador(n); }
    }
    // Moedas: liberam um uso de backflip (azul) ou de double flip (dourada). A azul vem mais vezes e em lugar fácil, às vezes no embalo de uma rampa;
    // a dourada é rara e fica na beirada, do lado de fora da curva. Nunca em cima de obstáculo, ladeira, túnel, ponte ou bifurcação
    moeda(qual) {
      const ouro = qual === 'duplo', k = ouro ? 'proxOuro' : 'proxAzul', adia = n => { this[k] += n; }; let i = this[k];
      if (this.garfo || this.garfoEm || this.outro || this.ramo) return adia(12);
      const r = !ouro && this.obs.find(o => o.tipo === 'rampa' && o.quer !== false && o.i > i + 14 && o.i < i + 110); let l = null;
      if (r) { if ((r.quer ??= this.rnd() < .7)) { i = r.i - Math.round(this.entre(15, 26)); const p = this.em(i); l = clamp((r.x - p.x) * p.ex + (r.z - p.z) * p.ez, -p.meia + 1.2, p.meia - 1.2); } }
      const p = this.em(i); if (p.tunel || p.viaduto || p.moinho || p.ponte || p.buraco || Math.abs(p.sl) > .01 || Math.abs(p.y) > .05) return adia(4);
      if (l == null) { const z = this.zonas.find(z => i > z.a - 3 && i < z.b + 3); if (z) return adia(Math.max(4, z.b + 4 - i)); }
      if (l != null) r.quer = false; // uma tentativa por rampa
      if (this.obs.some(o => o.tipo === 'rampa' ? o !== r && i > o.i - 8 && i < o.i + 44 : o.tipo !== 'clip' && Math.abs(o.i - i) < 8)) return adia(4);
      if (l == null) { const s = Math.abs(p.c) > 1 / 110 ? -Math.sign(p.c) : this.rnd() < .5 ? 1 : -1; l = s * (ouro ? p.meia - .5 : p.meia * this.entre(.2, .6)); }
      this.guarda({ tipo: 'moeda', qual, i, l, x: p.x + p.ex * l, z: p.z + p.ez * l, h: p.h, circ: [], min: 9, livre: null, topo: 0 });
      this[k] = i + Math.round(ouro ? this.entre(560, 820) : this.entre(250, 370)); // em amostras de 2 m
    }
    // Marcador de curva (clipping point): poste flexível na zebra de dentro. Passar perto dele de lado vale pontos
    marcador(n) {
      if (n.raio > 95 || n.ang < .42 || this.rnd() > .95 || this.garfo || this.garfoEm || this.outro || this.ramo) return;
      const i = Math.round(n.i + (n.f - n.i) * this.entre(.45, .62)), p = this.em(i); if (i < 130 || p.tunel || p.viaduto || p.moinho || p.ponte || p.buraco || Math.abs(p.sl) > .02) return;
      if (this.zonas.some(z => i > z.a - 4 && i < z.b + 4) || this.obs.some(o => Math.abs(o.i - i) < 9 || o.tipo === 'rampa' && i > o.i - 22 && i < o.i + 50)) return;
      const l = n.lado * (p.meia + .75), x = p.x + p.ex * l, z = p.z + p.ez * l; this.guarda({ tipo: 'clip', i, l: n.lado, x, z, h: p.h, circ: [{ x, z, r: .1, mole: true }], min: 9, livre: null, topo: 1.4 });
    }
    poda(i) { const n = i - this.base; if (n > 0) { this.p.splice(0, n); this.base = i; this.notas = this.notas.filter(o => o.f > i); this.obs = this.obs.filter(o => o.i > i); this.zonas = this.zonas.filter(o => o.b > i); this.larguras = this.larguras.filter(o => o.b > i); this.margens = this.margens.filter(o => o.b > i); { let j = 0; while (j < this.nos.length && this.nos[j][0] < i) j++; if (j > 1) this.nos.splice(0, j - 1); } this.moinhos = this.moinhos.filter(o => o.b + 50 > i); this.loops = this.loops.filter(o => o.i > i + 1); this.canions = this.canions.filter(o => o.i + o.g > i); this.tuneis = this.tuneis.filter(o => o.b > i); this.placas = this.placas.filter(o => o.i > i); } }
    // ---- Obstáculos: só em trecho visível e sempre com passagem livre ----
    obstaculo() {
      const i = this.proxObs, d = PistaInfinita.dif(i * PASSO);
      for (const z of this.zonas) if (i > z.a && i < z.b) { this.proxObs = z.b; return; }
      for (const o of this.obs) if (o.tipo === 'rampa' && i > o.i - 22 && i < o.i + 78) { this.proxObs = o.i + 78; return; } // nada perto das rampas
      for (let k = -8; k <= 9; k++) if (Math.abs(this.em(i + k).c) > 1 / 50) { this.proxObs += 3; return; }
      for (const k of [-5, 0, 5, 9]) if (Math.abs(this.em(i + k).sl) > .004) { this.proxObs += 3; return; } // só onde a pista está nivelada
      const op = ['cones']; if (d > .1) op.push('barreira', 'cones'); if (d > .25) op.push('oleo', 'barreira'); if (d > .06) op.push('carro'); if (d > .3) op.push('carro', 'carro'); if (d > .65) op.push('dupla', 'dupla');
      let t = op[this.rnd() * op.length | 0]; const l = this.rnd() < .7 ? -this.ultLado : this.ultLado; this.ultLado = l;
      if (t === 'dupla') { let ok = true; for (let k = 9; k < 33; k++) if (Math.abs(this.em(i + k).c) > 1 / 50 || this.zonas.some(z => i + k > z.a && i + k < z.b) || this.obs.some(o => o.tipo === 'rampa' && Math.abs(o.i - i - 24) < 80)) ok = false; if (ok) { this.poe('barreira', i, l, .75); this.poe('barreira', i + 24, -l, .75); this.proxObs += 24; } else t = 'barreira'; }
      if (t === 'carro') { const x = this.rnd(), m = x < .42 ? 'vai' : x < .72 ? 'vem' : 'costura'; this.transito.push({ s: i, dir: m === 'vem' ? -1 : 1, l: m === 'vem' ? 1 : -1, modo: m, v: this.entre(8.5, mistura(11, 14, d)), vel: 0, lat: 0, t: this.rnd() * 6, cor: this.rnd() * 4 | 0, min: 9, x: 0, z: 0, h: 0, vx: 0, vz: 0 }); }
      else if (t !== 'dupla') this.poe(t, i, l, mistura(.8, 1, d));
      this.proxObs += Math.round(mistura(75, 34, d) + this.rnd() * 22);
    }
    poe(tipo, i, l, cobre) { // l: lado bloqueado (+ esquerda); livre: centro da passagem
      const p = this.em(i), W = p.meia, em = (lat, ao) => ({ x: p.x + p.ex * lat + p.tx * ao, z: p.z + p.ez * lat + p.tz * ao }), o = { tipo, i, l, circ: [], min: 9, bateu: false, passou: false };
      if (tipo === 'cones') { for (let k = 0; k < 5; k++) o.circ.push({ ...em(l * (W - .4 - k * W * .22), -6 + k * 3), r: .28, mole: true }); o.livre = -l * W * .45; }
      if (tipo === 'barreira') { const de = W + 1, ate = W * (1 - cobre); for (let y = de; y >= ate; y -= 1) o.circ.push({ ...em(l * y, 0), r: .5 }); o.livre = -l * W * .55; }
      if (tipo === 'oleo') { const lat = l * W * .4; Object.assign(o, em(lat, 0), { oleo: true, rl: 2.3, ra: 4.2, giro: p.h }); o.livre = -l * W * .5; }
      if (tipo === 'carro') { o.h = p.h + this.entre(-.5, .5); const c = em(l * W * .5, 0); Object.assign(o, c); for (const k of [-1.45, 0, 1.45]) o.circ.push({ x: c.x - Math.sin(o.h) * k, z: c.z - Math.cos(o.h) * k, r: .92 }); o.livre = -l * W * .55; }
      o.topo = { cones: .6, barreira: .85, carro: 1.3 }[tipo] || 0;   // altura para passar por cima
      this.guarda(o); return o;
    }
    // Carros em movimento: alguns vão, outros vêm na contramão e outros costuram. Antes de rampa, loop ou ponte, encostam
    passoTransito(dt, c) {
      const T = this.transito; for (let n = T.length - 1; n >= 0; n--) { const q = T[n]; if (!q.vivo) { if (q.s - c.i > 125) continue; q.vivo = true; q.vel = q.v; q.lat = q.l * this.em(q.s | 0).meia * .48; }
        const i = Math.floor(q.s), f = q.s - i; if (i < this.base + 2 || i > this.fim - 5 || q.s < c.i - 26) { T.splice(n, 1); continue; }
        const p = this.em(i), e = this.em(i + 1), W = p.meia; q.t += dt; let v = q.bateu ? 0 : q.v, alvo = q.l * W * .48; if (q.modo === 'costura') alvo = Math.sin(q.t * 1.15) * W * .55;
        const a = q.dir > 0 ? i : i - 15, b = q.dir > 0 ? i + 15 : i; let para = this.zonas.some(z => !z.livre && b > z.a && a < z.b) || this.garfo && b > this.garfo.i - 24;
        for (const o of this.obs) { if (o.i > b + 6) break; if (o.i < a - 2) continue; if (o.tipo === 'rampa' && !o.canion) para = true; else if (o.livre != null && !o.oleo && o.tipo !== 'arco') alvo = o.livre; }
        if (para) { v = 0; alvo = q.l * (W + 1.3); }
        q.vel += clamp(v - q.vel, -7 * dt, 4 * dt); q.s += q.dir * q.vel * dt / PASSO; const l0 = q.lat; q.lat += clamp(alvo - q.lat, -2.6 * dt, 2.6 * dt) * Math.min(1, q.vel / 4 + .02);
        const x = p.x + (e.x - p.x) * f, z = p.z + (e.z - p.z) * f; q.x = x + p.ex * q.lat; q.z = z + p.ez * q.lat; q.y = p.y + (e.y - p.y) * f; q.sl = p.sl * q.dir; if (q.gira) { q.gd = (q.gd || 0) + q.gira * dt; q.gira *= Math.exp(-dt * 2.5); }
        const vl = (q.lat - l0) / Math.max(dt, 1e-4), alvoH = p.h + (e.h - p.h) * f + (q.dir < 0 ? Math.PI : 0) + Math.atan2(vl, Math.max(4, q.vel)) * q.dir + (q.gd || 0); q.h = q.ja ? q.h + Math.atan2(Math.sin(alvoH - q.h), Math.cos(alvoH - q.h)) * Math.min(1, dt * 7) : alvoH; q.ja = true; q.vx = p.tx * q.vel * q.dir; q.vz = p.tz * q.vel * q.dir; }
    }
    guarda(o) { let k = this.obs.length; while (k && this.obs[k - 1].i > o.i) k--; this.obs.splice(k, 0, o); } // sempre em ordem de distância
    // ---- Mesma interface do circuito ----
    em(i) { return this.p[clamp(i - this.base, 0, this.p.length - 1)]; }
    rumo(i) { return this.em(i).h; }
    perto(x, z, i0) {
      const a = this.pertoDe(x, z, i0), o = this.outro; if (!o || this.ramo || i0 < this.garfo.i - 9) return a;
      const b = o.pertoDe(x, z, Math.max(i0, o.base)); return Math.abs(b.lat) - b.lim < Math.abs(a.lat) - a.lim && b.i >= this.garfo.i && Math.abs(b.ao) < 2.5 ? Object.assign(b, { outro: true }) : a;
    }
    pertoDe(x, z, i0) {
      let lo = Math.max(this.base, i0 - 9), hi = Math.min(this.fim - 1, i0 + 9); for (const L of this.loops) if (i0 <= L.i) hi = Math.min(hi, L.i); else lo = Math.max(lo, L.i + 1); // não confunde a entrada com a saída do loop
      let m = 1e9, k = lo; for (let i = lo; i <= hi; i++) { const p = this.em(i), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; k = i; } }
      const p = this.em(k); return { i: k, lat: (x - p.x) * p.ex + (z - p.z) * p.ez, ao: (x - p.x) * p.tx + (z - p.z) * p.tz, ex: p.ex, ez: p.ez, lim: p.ponte || p.viaduto ? 40 : p.lim, meia: p.meia, p };
    }
    // Toques nos obstáculos perto do carro. Devolve { forca, oleo, cones: [...], raspou: [...] }
    toca(c) {
      if (this.outro && !this.ramo && this.garfo) { const q = this.perto(c.x, c.z, c.i); this.garfo.naOutra = !!q.outro; }
      const R = { forca: 0, oleo: false, moeda: null, cones: [], multa: 0, raspou: [], voou: 0, clip: null, errou: false };
      if (c.loop || c.capota || c.caindo) return R;
      for (const q of this.transito) { if (!q.vivo || q.passou || Math.abs(q.s - c.i) > 16) continue;
        for (const m of [-1.45, 0, 1.45]) { const k = c.folga(q.x - Math.sin(q.h) * m, q.z - Math.cos(q.h) * m, .92); q.min = Math.min(q.min, k.d); if (k.d >= 0) continue; if (c.y > 1.3) { q.voou = true; continue; }
          c.x -= k.nx * k.d; c.z -= k.nz * k.d; c.vx -= q.vx; c.vz -= q.vz; const f = c.impulso(k.rx, k.rz, k.nx, k.nz); c.vx += q.vx; c.vz += q.vz; if (f > 0) { R.forca = Math.max(R.forca, f); q.bateu = true; q.vel *= .35; q.gira = (q.gira || 0) + (Math.random() - .5) * f * .25; } } // o choque conta a velocidade dos dois
        if (q.s < c.i - 4) { q.passou = true; if (q.voou && !q.bateu) R.voou++; else if (!q.bateu && q.min < 1.3 && c.vel > 9) { R.raspou.push(q); if (q.dir < 0) R.buzina = true; } } }
      for (const o of this.obs) {
        if (o.i > c.i + 14) break; if (o.passou) continue;
        if (o.tipo === 'arco') { const dx = c.x - o.x, dz = c.z - o.z, a = -dx * Math.sin(o.h) - dz * Math.cos(o.h), l = -dx * Math.cos(o.h) + dz * Math.sin(o.h); if (o.a0 < 0 && a >= 0) { const m = Math.hypot(l, c.y + .6 - o.cy); if (c.noAr && m < o.raio - .5) R.arco = 'passou'; else if (m < o.raio + 1.1 && c.y > .5) R.arco = 'raspou'; } o.a0 = a; }
        if (o.tipo === 'rampa') { if (o.i < c.i - 12) o.passou = true; continue; }
        if (o.tipo === 'moeda') { if (c.y < 2.8 && c.folga(o.x, o.z, 1.25).d < 0) { o.passou = o.pego = true; R.moeda = o; } else if (o.i < c.i - 4) o.passou = true; continue; }
        if (o.oleo) { const dx = c.x - o.x, dz = c.z - o.z, a = -dx * Math.sin(o.giro) - dz * Math.cos(o.giro), l = -dx * Math.cos(o.giro) + dz * Math.sin(o.giro); if ((a / (o.ra + c.caixa[1] * .52)) ** 2 + (l / (o.rl + c.caixa[0] * .62)) ** 2 < 1 && !c.noAr) { R.oleo = !o.usado; o.usado = true; } if (o.i < c.i - 8) o.passou = true; continue; }
        for (const q of o.circ) { if (q.solto) continue; const k = c.folga(q.x, q.z, q.r); if (k.d < o.min) { o.min = k.d; o.ang = Math.abs(c.deslize); } if (k.d >= 0) continue; if (c.y > o.topo) { o.voou = true; continue; } o.bateu = true;
          if (o.tipo === 'clip') { q.solto = true; R.errou = true; R.cones.push(q); continue; }
          if (q.mole) { q.solto = true; if (!o.multa) { o.multa = true; R.multa++; } c.vx *= .985; c.vz *= .985; R.cones.push(q); continue; }
          c.x -= k.nx * k.d; c.z -= k.nz * k.d; R.forca = Math.max(R.forca, c.impulso(k.rx, k.rz, k.nx, k.nz)); }
        if (o.tipo === 'clip') { if (o.i < c.i - 2) { o.passou = true; if (!o.bateu && !o.voou && o.min < 1.8 && c.vel > 9) R.clip = o; } continue; }
        if (o.i < c.i - 5) { o.passou = true; if (o.voou && !o.bateu) R.voou++; else if (!o.bateu && o.tipo !== 'arco' && o.min < 1.1 && c.vel > 9) R.raspou.push(o); }
      }
      return R;
    }
  }
  // Relevo: põe o carro na altura da pista, aplica a ladeira e solta na crista quando o peso some
  PistaInfinita.prototype.relevo = function (c, k, dt) {
    const p = k.p; if (p && k.i <= this.base && k.ao < 0) { c.x -= p.tx * k.ao; c.z -= p.tz * k.ao; const v = c.vx * p.tx + c.vz * p.tz; if (v < 0) { c.vx -= p.tx * v; c.vz -= p.tz * v; } k.ao = 0; }
    if (!p || c.loop || c.caindo || c.capota) return;
    const ao = k.ao / Math.max(.4, 1 - k.lat * (p.c || 0)), bk = (p.bk || 0) + (p.db || 0) * ao; // por dentro da curva as amostras ficam mais juntas
    c.alt = p.y + p.sl * ao + .5 * p.cv * ao * ao + bk * k.lat; c.sl = p.sl; c.bk = bk; c.adere = 1 + Math.abs(bk) * 1.3; c.cv = p.cv; c.rumoP = p.h; const v = c.vx * p.tx + c.vz * p.tz; c.gv = Math.max(1.5, 9.81 + v * v * p.cv);
    if (!c.noAr && p.y + Math.abs(p.sl) > .001) { c.vx -= 9.81 * (p.sl * p.tx + bk * p.ex) * dt; c.vz -= 9.81 * (p.sl * p.tz + bk * p.ez) * dt; if (9.81 + v * v * p.cv < -.4 && !c.rampa) { c.noAr = true; c.origem = 'crista'; c.y = .001; c.vy = 0; c.ar = c.arDist = 0; } }
    else if (c.noAr) { const e = 9.81 + v * v * p.cv; if (e < 1.5) c.gv = e; }
  };
  // Altura do carro: sobe a rampa, decola na ponta e cai. Devolve { decolou, pousou: { d, t, vy }, forca }
  PistaInfinita.prototype.salto = function (c, dt) {
    const R = { decolou: false, pousou: null, forca: 0, caiu: false, capotou: false, loop: '', canion: null };
    if (c.fundo) return R;
    c.passoFlip(dt);
    if (c.loop) return R;
    for (const L of this.loops || []) { if (L.x == null) continue;
      if (!L.feito && c.i > L.i - 3 && c.i <= L.i && !c.capota) { const a = -(c.x - L.x) * Math.sin(L.h) - (c.z - L.z) * Math.cos(L.h), va = -c.vx * Math.sin(L.h) - c.vz * Math.cos(L.h); if (a >= 0 && va > 0) { c.entraLoop(L); R.loop = 'entrou'; return R; } }
      if (c.i === L.i + 1) { const a = -(c.x - L.sx) * Math.sin(L.h) - (c.z - L.sz) * Math.cos(L.h); if (a < 0) { c.x += Math.sin(L.h) * a; c.z += Math.cos(L.h) * a; const va = -c.vx * Math.sin(L.h) - c.vz * Math.cos(L.h); if (va < 0) { c.vx += Math.sin(L.h) * va; c.vz += Math.cos(L.h) * va; } } } } // não volta de ré pela saída
    // Viaduto sem mureta: passou da beirada, cai até o chão lá embaixo
    if (this.fosso && !c.caindo && !c.rampa && (!c.noAr || c.y <= .05 && c.vy <= 0)) { const p = this.em(c.i); if (p.viaduto) { const l = (c.x - p.x) * p.ex + (c.z - p.z) * p.ez; if (Math.abs(l) > p.lim + .6) {
      const b = this.canions.some(q => { if (q.x == null || !q.sob) return false; const dx = c.x - q.x, dz = c.z - q.z, a = -dx * Math.sin(q.h) - dz * Math.cos(q.h); return a > 0 && a < q.g; }); c.noAr = true; c.origem = 'queda'; c.vy = Math.min(c.vy, 0); c.flip = c.back = null; c.tomba = 0; c.ar = c.arDist = 0; c.caindo = { viaduto: true, chao: -p.y - (b ? 20 : 0), lado: Math.sign(l) }; } } }
    const fo = this.fosso ? this.fosso(c.x, c.z) : null;
    if (fo && !c.noAr && !c.rampa && fo.a > .4) { c.noAr = true; c.origem = 'queda'; c.vy = 0; c.ar = c.arDist = 0; }
    if (c.noAr) {
      c.vy -= (c.caindo || c.capota ? 9.81 : c.gv) * dt; c.y += c.vy * dt; c.ar += dt; c.arDist += c.vel * dt; if (!c.capota) c.arfa += (Math.atan2(c.vy, Math.max(c.vel, 5)) * .7 - c.arfa) * Math.min(1, dt * 2.5);
      if (fo && c.y <= 0 && fo.a < fo.q.g - 1) c.caindo = fo.q;
      if (c.caindo?.viaduto) { const q = c.caindo; c.rol += q.lado * dt * 1.3; c.arfa -= dt * .45; if (c.y < -1) R.caiu = true; if (c.y <= q.chao) { c.y = q.chao; c.vy = 0; c.fundo = R.fundo = true; } return R; }
      if (c.caindo?.lago) { const q = c.caindo, a = -(c.x - q.x) * Math.sin(q.h) - (c.z - q.z) * Math.cos(q.h); if (a > q.g - 2.6 || a < 2.6) { c.vx *= Math.exp(-dt * 30); c.vz *= Math.exp(-dt * 30); } // na água: freia e afunda devagar
        if (c.y < -1) { if (!q.molhou) { q.molhou = true; R.agua = true; } R.caiu = true; c.vy = Math.max(c.vy, -1.5); c.vx *= Math.exp(-dt * 3); c.vz *= Math.exp(-dt * 3); c.arfa += (-.28 - c.arfa) * Math.min(1, dt * 1.5); } if (c.y < -4.2) { c.y = -4.2; c.vy = 0; c.fundo = R.fundo = true; } return R; }
      if (c.caindo) { const q = c.caindo, a = -(c.x - q.x) * Math.sin(q.h) - (c.z - q.z) * Math.cos(q.h); if (a > q.g - 2.4 || a < 2.4) { c.vx *= Math.exp(-dt * 30); c.vz *= Math.exp(-dt * 30); } if (c.y < -1.2) R.caiu = true; if (c.y < -20) { c.y = -20; c.vy = 0; c.fundo = R.fundo = true; } c.arfa -= dt * .9; return R; }
      if (!c.capota && !c.caindo && c.vy < 0 && c.y < 2.5) { const o = this.obs && this.obs.find(o => o.tipo === 'rampa' && Math.abs(o.i - c.i) < 8); if (o) { const dx = c.x - o.x, dz = c.z - o.z, sh = Math.sin(o.h), ch = Math.cos(o.h), a = -dx * sh - dz * ch, l = -dx * ch + dz * sh, h = a * o.alt / o.comp;
        if (a > 0 && a < o.comp - 1.5 && Math.abs(l) < o.larg && c.y <= h) { R.pousou = { d: c.arDist, t: c.ar, vy: -c.vy, rampa: false, torto: c.pousaFlip() }; c.noAr = false; c.vy = 0; c.y = h; c.rampa = o; return R; } } }
      if (c.y <= 0 && c.capota) { c.y = c.vy = 0; c.noAr = false; c.vx *= .3; c.vz *= .3; R.capotou = true; return R; }
      if (c.y <= 0) { R.canion = c.voo || null; c.voo = null; R.pousou = { d: c.arDist, t: c.ar, vy: -c.vy, rampa: c.origem === 'rampa' || c.origem === 'crista', torto: c.pousaFlip() }; c.y = c.vy = 0; c.noAr = false; c.rampa = null; c.sabao = Math.max(c.sabao, .15); }
      return R;
    }
    const o = c.rampa || (this.obs || []).find(o => o.tipo === 'rampa' && Math.abs(o.i - c.i) < 12);
    if (o) {
      const sh = Math.sin(o.h), ch = Math.cos(o.h), dx = c.x - o.x, dz = c.z - o.z, a = -dx * sh - dz * ch, l = -dx * ch + dz * sh, va = -c.vx * sh - c.vz * ch, inc = o.alt / o.comp;
      const e = 1.42 * Math.abs(Math.cos(c.h - o.h)), af = a + e, at = a - e;
      if (!c.rampa && Math.abs(l) < o.larg + .25 && af >= 0 && af < 1.6) c.rampa = o;
      if (c.rampa) {
        if (Math.abs(l) > o.larg + .5) { c.rampa = null; c.noAr = c.y > .1; c.origem = 'queda'; c.vy = 0; c.ar = c.arDist = 0; return R; }
        if (af < 0) { c.rampa = null; c.y = 0; return R; }
        if (af >= o.comp && va > 2) { c.noAr = true; c.origem = 'rampa'; c.rampa = null; { const m = o.canion ? o.canion.vmin * 1.15 : 99; c.vy = (va > m ? m * m / va : va) * inc; } // rápido demais: voa mais baixo, para não passar da área de pouso
          c.ar = c.arDist = 0; o.usada = true; c.voo = o.canion || null; R.decolou = true; return R; }
        const s = x => clamp(x, 0, o.comp) * inc; c.y = (s(af) + s(at)) / 2; c.arfa += (Math.atan2(s(af) - s(at), 2 * e || 1) * Math.sign(Math.cos(c.h - o.h) || 1) - c.arfa) * Math.min(1, dt * 25); return R;
      }
      // Lados e fundo são sólidos: empurram para fora
      if (a > -.6 && a < o.comp + 2.3) {
        const L = Math.abs(l), s = Math.sign(l) || 1, pl = o.larg + .92 - L, pf = o.comp + 2.3 - a;
        if (L > o.larg + .2 && pl > 0) { const nx = -ch * s, nz = sh * s; c.x += nx * pl; c.z += nz * pl; R.forca = c.impulso(-nx * .92, -nz * .92, nx, nz); }
        else if (L <= o.larg + .2 && a > o.comp * .5 && va < 0) { const nx = -sh, nz = -ch; c.x += nx * pf; c.z += nz * pf; R.forca = c.impulso(-nx * 2.3, -nz * 2.3, nx, nz); }
      }
    }
    c.y = 0; if (!c.capota) c.arfa *= Math.exp(-dt * 12); return R;
  };
  Drift.Pista.prototype.salto = PistaInfinita.prototype.salto;   // o circuito também permite pular
  // Parede de poeira: acelera com a distância até um teto (24 m/s) que ainda dá para bater, e nunca fica muito para trás
  class Poeira {
    constructor(k = 1) { this.k = k; this.s = -38; this.t = 0; this.vel = 0; } // k: ritmo conforme o veículo
    passo(dt, dist) { this.t += dt; if (this.t < 2.5) return dist - this.s; const f = clamp(dist / 3500, 0, 1); this.vel = Math.min(this.k * (mistura(9, 18, f) + 6 * (1 - Math.exp(-Math.max(0, dist - 3500) / 5000))), 3 + (this.t - 2.5) * 2); this.s = Math.max(this.s + this.vel * dt, dist - mistura(120, 68, f)); return dist - this.s; }
  }
  // Batida que encerra a corrida, em km/h contra o muro ou obstáculo (padrão; o jogador ajusta)
  G.Infinito = { PistaInfinita, Poeira, FORTE: 16 };
})(globalThis);
