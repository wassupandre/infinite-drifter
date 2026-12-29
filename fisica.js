// Física do drift e traçado da pista. Sem dependência de gráficos.
// Referencial: frente do carro = -Z, esquerda = -X, guinada positiva = esquerda.
(function (G) {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ---------- Ajustes de pilotagem ----------
  const PRESETS = {
    facil:       { traseira: 0.95, potencia: 1.15, esterco: 42, ajuda: 1.0 },
    equilibrado: { traseira: 0.92, potencia: 1.3, esterco: 45, ajuda: 0.65 },
    livre:       { traseira: 0.90, potencia: 1.45, esterco: 52, ajuda: 0.35 }
  };

  // ---------- Carro ----------
  const C = {
    massa: 1650, inercia: 2700, a: 1.42, b: 1.42, hcg: 0.5, raio: 0.352,
    atritoFrente: 1.22, atritoTras: 1.3, // multiplicados pela aderência do piso
    marchas: [3.2, 2.2, 1.62, 1.26, 1.0, 0.82], re: 3.0, diferencial: 3.55,
    giroMax: 7400, giroMin: 900
  };
  // Ficha de cada veículo, em relação ao Mustang (1). forca: arrancada; arrasto: quanto maior, menor a velocidade final;
  // frente/tras: aderência de cada eixo; inercia: peso para girar; resposta: rapidez do volante; esterco: ângulo das rodas; freia: freio; asa: aderência extra com a velocidade
  const FICHA = { forca: 1, arrasto: 1, frente: 1, tras: 1, inercia: 1, resposta: 1, esterco: 1, freia: 1, hcg: 1, asa: 0, motor: 1 }; // motor: quanto o veículo segura ao soltar o acelerador
  // Curva do pneu: sobe até o pico e perde aderência ao escorregar
  const pneu = s => Math.sin(1.36 * Math.atan(10 * s));
  const torque = rpm => {
    const x = clamp(rpm, 900, 7600) / 1000;
    return 590 - 9.5 * (x - 4.4) * (x - 4.4) * (x > 4.4 ? 1.5 : 1.4);
  };

  class Carro {
    constructor() { this.caixa = [0.96, 2.3, 2.4]; /* meia largura, frente e traseira da batida; cada veículo tem a sua */ this.ajuste = { ...PRESETS.facil }; this.ficha = { ...FICHA }; this.reset(0, 0, 0); }
    reset(x, z, h) {
      Object.assign(this, { x, z, h, vx: 0, vz: 0, r: 0, w: 0, esterco: 0, volante: 0, marcha: 1, rpm: 900, troca: 0,
        ax: 0, ay: 0, giroF: 0, giroT: 0, deslize: 0, escorrT: 0, escorrF: 0, vel: 0, u: 0, piso: 1, gas: 0, freio: 0, golpe: 0, pirueta: null, curvaR: 0, sabao: 0,
        y: 0, vy: 0, arfa: 0, noAr: false, rampa: null, ar: 0, arDist: 0, origem: '', flip: null, flipOk: null, rol: 0, sobra: 0, back: null, backOk: null, tomba: 0, sobraT: 0,
        loop: null, capota: false, caindo: null, fundo: false, voo: null,
        alt: 0, sl: 0, cv: 0, gv: 9.81, rumoP: 0, bk: 0, adere: 1 }); // relevo: altura da pista, inclinação, curvatura vertical e peso aparente
    }
    // ent: { gas 0..1, freio 0..1, dir -1..1 (esquerda +), mao 0/1 }
    passo(dt, ent) {
      this.golpe *= Math.exp(-dt / 0.1);
      if (this.loop) return this.passoLoop(dt, ent);
      if (this.pirueta) return this.passoPirueta(dt, ent);
      if (this.noAr) return this.passoAr(dt, ent);
      if (this.sabao > 0) this.sabao -= dt;                       // pneus ainda sujos de óleo
      const piso = this.piso * (this.sabao > 0 ? 0.6 : 1) * this.adere; // adere: a curva inclinada aperta o carro contra o chão
      const A = this.ajuste, sh = Math.sin(this.h), ch = Math.cos(this.h);
      const u = -this.vx * sh - this.vz * ch;   // velocidade para a frente
      const v = -this.vx * ch + this.vz * sh;   // velocidade para a esquerda
      const vel = Math.hypot(u, v);
      let gas = ent.gas, freio = ent.freio;
      // Parado e freando: engata a ré
      if (this.marcha > 0 && u < 0.6 && vel < 1.5 && freio > 0.1 && gas < 0.1) this.marcha = -1;
      if (this.marcha < 0 && gas > 0.1 && u > -1.5) this.marcha = 1;
      const re = this.marcha < 0;
      if (re) { const t = gas; gas = freio; freio = t; }
      this.gas = gas; this.freio = freio;

      // Ângulo entre para onde o carro anda e para onde aponta
      const beta = u > 1 ? Math.atan2(v, u) : 0;
      this.deslize = -beta;
      const pesoDrift = clamp((vel - 4) / 5, 0, 1) * (u > 0 ? 1 : 0);

      // Direção: comando do jogador + contraesterço automático
      const F = this.ficha, max = A.esterco * F.esterco * Math.PI / 180, giraV = 5.5 * F.resposta * dt;
      this.volante += clamp(ent.dir - this.volante, -giraV, giraV);
      const alcance = max * (1 - 0.52 * clamp((vel - 8) / 32, 0, 1));
      const contra = beta * (0.35 + 0.55 * A.ajuda) * pesoDrift;
      const alvo = clamp(this.volante * alcance + contra, -max, max);
      this.esterco += clamp(alvo - this.esterco, -dt * 7 * F.resposta, dt * 7 * F.resposta);
      const sd = Math.sin(this.esterco), cd = Math.cos(this.esterco);

      // Carga por eixo com transferência de peso
      const g = 9.81, L = C.a + C.b, P = C.massa * g;
      const transf = clamp(C.massa * this.ax * C.hcg * F.hcg / L, -P * 0.25, P * 0.25);
      const Nf = P * C.b / L - transf, Nt = P * C.a / L + transf;
      const asa = 1 + F.asa * vel * vel / 1000, muF = C.atritoFrente * F.frente * piso * asa, muT = C.atritoTras * F.tras * piso * A.traseira * asa, IN = C.inercia * F.inercia;

      // Pneus dianteiros
      const fy = v + C.a * this.r;
      const wx = cd * u + sd * fy, wy = -sd * u + cd * fy;
      const ref = Math.max(Math.abs(wx), 3);
      const sl = -wy / ref, fr = freio * 0.13 * Math.min(1, F.freia) * -clamp(wx / 0.5, -1, 1), sF = Math.hypot(sl, fr) || 1e-6;
      const fF = muF * Nf * pneu(sF) / sF, Ffx = fF * fr, Ffy = fF * sl;
      this.escorrF = Math.max(0, sF - 0.16) * ref;

      // Motor e câmbio automático
      this.troca = Math.max(0, this.troca - dt);
      const rel = (re ? C.re : C.marchas[this.marcha - 1]) * C.diferencial;
      const giroRoda = Math.abs(this.w) * rel * 9.549;
      const alvoRpm = ent.mao ? Math.max(this.rpm - 2500 * dt, gas * 5200, C.giroMin) : Math.max(giroRoda, C.giroMin + gas * 1900 * (vel < 6 ? 1 : 0));
      this.rpm += (alvoRpm - this.rpm) * Math.min(1, dt * 18);
      let Tm = 0;
      if (this.troca <= 0 && !ent.mao) {
        Tm = giroRoda > C.giroMax ? 0 : gas * torque(this.rpm) * A.potencia * F.forca * rel * 0.88;
        if (gas < 0.05 && giroRoda > 1200) Tm = -45 * F.motor * rel * Math.sign(this.w) * (re ? -1 : 1);
        if (re) Tm = -Tm;
      }
      if (!re && this.troca <= 0) {
        const chao = Math.max(u, 0) / C.raio * rel * 9.549; // giro sem patinar
        const escorrega = Math.abs(this.deslize) > 0.2;
        if (this.marcha < 6 && (chao > 6500 || (!escorrega && giroRoda > 6900 && chao > 4300))) { this.marcha++; this.troca = 0.16; }
        else if (this.marcha > 1 && chao < (escorrega ? 2300 : 2900) * (this.marcha === 2 ? 0.75 : 1)) { this.marcha--; this.troca = 0.1; }
      }

      // Pneus traseiros: giro da roda e escorregamento combinado
      const ty = v - C.b * this.r;
      const I = 3 + 0.14 * rel * rel * (ent.mao ? 0 : 1);
      const refT = Math.max(Math.abs(u), Math.abs(this.w * C.raio) * 0.8, 3);
      const lx = (this.w * C.raio - u) / refT, ly = -ty / refT, sT = Math.hypot(lx, ly) || 1e-6;
      const fT = muT * Nt * pneu(sT) / sT, Ftx = fT * lx, Fty = fT * ly;
      const Tf = freio * 1900 * F.freia + (ent.mao ? 4200 : 0);
      const rig = fT * C.raio * C.raio / refT;            // termo implícito: mantém estável
      let w = this.w + dt * (Tm - Ftx * C.raio) / (I + dt * rig);
      const df = dt * Tf / (I + dt * rig);
      w = Math.abs(w) <= df ? 0 : w - Math.sign(w) * df;
      this.w = w;
      this.escorrT = Math.max(0, sT - 0.17) * refT;

      // Somatório
      const arr = 0.42 * F.arrasto * u * Math.abs(u) + (12 + (1 - this.piso) * 900) * clamp(u, -8, 8);
      const Fx = Ftx + cd * Ffx - sd * Ffy - arr;
      const Fy = Fty + sd * Ffx + cd * Ffy - 0.5 * v * Math.abs(v);
      let M = C.a * (sd * Ffx + cd * Ffy) - C.b * Fty;

      // Ajuda: segura o ângulo pedido pelo volante e evita rodar
      if (pesoDrift > 0 && A.ajuda > 0) {
        const solto = clamp((Math.abs(this.deslize) - 0.14) / 0.2, 0, 1), vivo = clamp(F.resposta, 0.6, 1.3);
        const pede = this.volante * (gas > 0.2 || ent.mao ? 0.68 : 0.25);
        const caminho = (Fy / C.massa * Math.cos(beta) - Fx / C.massa * Math.sin(beta)) / Math.max(vel, 6);
        const rAlvo = caminho + 2.6 * (pede - this.deslize);
        M += IN * A.ajuda * pesoDrift * solto * clamp(5 * vivo * (rAlvo - this.r), -5 * vivo, 5 * vivo);
      }
      this.ax += (Fx / C.massa - this.ax) * Math.min(1, dt * 12);
      this.ay += (Fy / C.massa - this.ay) * Math.min(1, dt * 12);
      this.r += M / IN * dt;
      this.curvaR += ((vel > 3 ? (Fy * Math.cos(beta) - Fx * Math.sin(beta)) / C.massa / vel : 0) - this.curvaR) * Math.min(1, dt * 8); // quanto a trajetória está curvando
      if (vel < 3) this.r *= 1 - Math.min(1, dt * 2);
      const ex = Fx / C.massa, ey = Fy / C.massa;
      this.vx += (-sh * ex - ch * ey) * dt; this.vz += (-ch * ex + sh * ey) * dt;
      if (gas < 0.05 && Math.hypot(this.vx, this.vz) < 0.25) { this.vx *= 0.9; this.vz *= 0.9; this.r *= 0.9; }
      this.x += this.vx * dt; this.z += this.vz * dt; this.h += this.r * dt;
      this.giroF += u / C.raio * dt; this.giroT += this.w * dt;
      this.vel = vel; this.u = u;
    }
    // Loop: o carro corre preso ao trilho pela própria velocidade. th = ângulo já percorrido
    entraLoop(L) {
      const f = -this.vx * Math.sin(L.h) - this.vz * Math.cos(L.h), dx = this.x - L.x, dz = this.z - L.z;
      this.loop = { L, th: 0, v: Math.max(f, 0.5), lat: clamp(-dx * Math.cos(L.h) + dz * Math.sin(L.h), -L.meia + 1.1, L.meia - 1.1), torto: Math.atan2(Math.sin(this.h - L.h), Math.cos(this.h - L.h)), perdeu: false };
      Object.assign(this, { pirueta: null, flip: null, rol: 0, back: null, tomba: 0, noAr: false, rampa: null, vy: 0, r: 0 });
    }
    passoLoop(dt, ent) {
      const q = this.loop, L = q.L, g = 9.81, sh = Math.sin(L.h), ch = Math.cos(L.h);
      q.v += (-g * Math.sin(q.th) + ent.gas * L.motor - ent.freio * 9 * Math.sign(q.v) - 0.03 * q.v) * dt; q.th += q.v / L.raio * dt;
      this.volante += clamp(ent.dir - this.volante, -dt * 5.5, dt * 5.5); q.lat = clamp(q.lat + this.volante * 3.2 * dt, -L.meia + 1.1, L.meia - 1.1); q.torto *= Math.exp(-dt * 5);
      const fr = L.raio * Math.sin(q.th), l = q.lat + L.lado * L.desvio * q.th / (2 * Math.PI), s = Math.sin(q.th), co = Math.cos(q.th);
      this.x = L.x - sh * fr - ch * l; this.z = L.z - ch * fr + sh * l; this.y = L.raio * (1 - co); this.arfa = q.th; this.h = L.h + q.torto;
      this.vel = Math.abs(q.v); this.u = q.v; this.vx = -sh * q.v * co; this.vz = -ch * q.v * co; this.deslize = 0; this.escorrT = this.escorrF = 0; this.ax = this.ay = 0; this.curvaR = 0; this.gas = ent.gas; this.freio = ent.freio; this.r = 0;
      this.esterco += (this.volante * 0.3 - this.esterco) * Math.min(1, dt * 8); this.w = q.v / C.raio; this.giroF += this.w * dt; this.giroT += this.w * dt;
      const rel = C.marchas[Math.max(0, this.marcha - 1)] * C.diferencial; this.rpm += (clamp(Math.abs(this.w) * rel * 9.549 + ent.gas * 900, C.giroMin, 7300) - this.rpm) * Math.min(1, dt * 8);
      if (q.th >= 2 * Math.PI) { this.loop = null; this.y = 0; this.arfa = 0; this.vx = -sh * q.v; this.vz = -ch * q.v; this.i = L.i + 1; L.feito = true; return 'passou'; }
      if (q.th < 0) { this.loop = null; this.y = 0; this.arfa = 0; this.x += sh * 0.1; this.z += ch * 0.1; this.vx = -sh * q.v; this.vz = -ch * q.v; L.volta = 0.6; return 'voltou'; }
      if (co < -0.05 && q.v * q.v / L.raio + g * co < -1.5) { // sem força para se manter no teto: despenca
        this.loop = null; this.noAr = true; this.capota = true; this.origem = 'queda'; this.vy = q.v * s; this.ar = this.arDist = 0; return 'caiu';
      }
    }
    // No ar os pneus não atuam: o carro segue reto e só gira um pouco com o volante
    passoAr(dt, ent) {
      if (this.fundo) return;
      const k = Math.exp(-dt * 0.03); this.vx *= k; this.vz *= k; this.x += this.vx * dt; this.z += this.vz * dt;
      this.volante += clamp(ent.dir - this.volante, -dt * 5.5, dt * 5.5);
      this.r += (this.volante * 0.7 - this.r) * Math.min(1, dt * 1.2); this.h += this.r * dt;
      const sh = Math.sin(this.h), ch = Math.cos(this.h), u = -this.vx * sh - this.vz * ch, v = -this.vx * ch + this.vz * sh;
      this.u = u; this.vel = Math.hypot(u, v); this.deslize = u > 1 ? -Math.atan2(v, u) : 0; this.gas = ent.gas; this.freio = ent.freio; this.curvaR = 0;
      this.ax *= 1 - dt * 5; this.ay *= 1 - dt * 5; this.escorrT = this.escorrF = 0; this.esterco += (this.volante * 0.4 - this.esterco) * Math.min(1, dt * 6);
      this.rpm += ((ent.gas > 0.2 ? 6900 : 3000) - this.rpm) * Math.min(1, dt * 5); this.giroF += u / C.raio * dt; this.giroT += (this.w + ent.gas * 15) * dt;
    }
    // Movimento especial: 360° completo sem perder o rumo. lado: +1 esquerda, -1 direita
    gira(lado) {
      if (this.pirueta || this.loop || this.capota || this.caindo || this.vel < 8 || this.u < 0.5) return false;
      this.pirueta = this.novaPirueta(lado, 0.8); return true;
    }
    // Flip: dá um pulo (se estiver no chão) e gira 360° no eixo do comprimento. lado: +1 kickflip, -1 heelflip
    // duplo: 720°, com pulo mais alto
    flipa(lado, duplo = false) {
      if (this.flip || this.loop || this.capota || this.caindo || this.vel < 8) return false;
      const ar = this.decola(duplo ? 6.9 : 4.9, duplo ? 1.35 : 0.95); if (duplo && ar && !this.voo) this.vy += 1.8; // no desfiladeiro o double não dá altura extra
      const tl = this.ateChao(), T = duplo ? clamp(tl * 0.92, 0.95, 1.5) : clamp(tl * 0.9, 0.62, 1);
      this.flip = { f: 0, T, v: 1 / T, lado, ar, voltas: duplo ? 2 : 1 }; return true;
    }
    // Backflip: volta completa para trás, com o bico subindo primeiro. Pula mais alto, porque o carro é comprido
    mortal() {
      if (this.back || this.loop || this.capota || this.caindo || this.vel < 8) return false;
      const ar = this.decola(6.6, 1.2), T = clamp(this.ateChao() * 0.92, 0.75, 1.35); this.back = { f: 0, T, v: 1 / T, lado: 1, ar, voltas: 1 }; return true;
    }
    // Sai do chão, ou, se já está no ar por outra manobra, ganha a altura que falta para caber mais uma. Devolve se veio de uma rampa
    decola(pulo, minimo) {
      if (this.noAr) { if (this.origem === 'pulo' && !this.voo) { const g = Math.max(this.gv || 9.81, 4), v = (minimo * minimo * g / 2 - this.y) / minimo; this.vy = Math.max(this.vy, Math.min(v, 7)); } return this.origem === 'rampa'; }
      const R = this.rampa; this.noAr = true; this.origem = 'pulo'; this.vy = R ? Math.max(R.canion ? 0 : pulo, Math.min(this.vel, R.canion ? R.canion.vmin * 1.15 : 99) * R.alt / R.comp) : pulo; if (R) { this.voo = R.canion || null; this.origem = 'rampa'; }
      this.y = Math.max(this.y, 0.01); this.rampa = null; this.ar = this.arDist = 0; return false;
    }
    // Quanto falta para tocar o chão, com o peso de agora
    ateChao() { const g = Math.max(this.gv || 9.81, 4); return (this.vy + Math.sqrt(Math.max(0, this.vy * this.vy + 2 * g * Math.max(0, this.y)))) / g; }
    // O giro dura quase todo o tempo no ar: sai e chega macio, e acelera um pouco se o chão vier antes
    avancaGiro(q, dt) {
      const v = 1 / q.T, corre = this.noAr ? (1 - q.f) / Math.max(this.ateChao() - 0.05, 0.03) : v; q.v += (clamp(corre, v, v * 1.35) - q.v) * Math.min(1, dt * 24); q.f = Math.min(1, q.f + q.v * dt);
      return q.lado * q.voltas * 2 * Math.PI * (q.f - 0.8 * Math.sin(2 * Math.PI * q.f) / (2 * Math.PI));
    }
    passoFlip(dt) {
      if (this.flip) { this.rol = this.avancaGiro(this.flip, dt); if (this.flip.f >= 1) this.fechaFlip(); }
      if (this.back) { this.tomba = this.avancaGiro(this.back, dt); if (this.back.f >= 1) this.fechaBack(); }
    }
    // sobra: embalo do giro que o desenho amortece depois de fechar a volta
    fechaFlip() { const q = this.flip; this.sobra = q.lado * q.voltas * 2 * Math.PI * 0.2 * q.v; this.flip = null; this.rol = 0; this.flipOk = q; }
    fechaBack() { const q = this.back; this.sobraT = 2 * Math.PI * 0.2 * q.v; this.back = null; this.tomba = 0; this.backOk = q; }
    // Tocou o chão no meio do giro: perto do fim ainda salva, senão cai torto
    pousaFlip() {
      if (this.flip && Math.abs(this.rol) > this.flip.voltas * 2 * Math.PI - 0.9) this.fechaFlip(); if (this.back && this.tomba > 2 * Math.PI - 0.8) this.fechaBack();
      if (!this.flip && !this.back) return false; this.flip = this.back = null; this.rol = this.tomba = 0; this.vx *= 0.6; this.vz *= 0.6; this.sabao = 1; return true;
    }
    novaPirueta(lado, T) { return { t: 0, lado, T, ini: this.deslize, fim: this.deslize, r: this.r, giro: clamp(this.r - clamp(this.curvaR, -0.9, 0.9), -3, 3), w: this.w, est: this.esterco, vol: this.volante, curva: clamp(this.curvaR, -0.9, 0.9), ar: this.noAr && this.origem === 'rampa' }; }
    // Óleo: roda sem querer, perde velocidade, quase não obedece ao volante e sai torto
    derrapa(lado, sobra) {
      if (this.vel < 6 || this.noAr || this.pirueta?.oleo) return false;
      const q = this.novaPirueta(lado, 1.25); this.pirueta = Object.assign(q, { oleo: true, fim: sobra, r: 0, w: this.vel / C.raio, est: 0, curva: q.curva * 0.3 }); return true;
    }
    passoPirueta(dt, ent) {
      const q = this.pirueta; q.t += dt; const oleo = q.oleo, f = Math.min(1, q.t / q.T), e = f * f * (3 - 2 * f), cheio = Math.sin(Math.PI * f);
      let v = Math.hypot(this.vx, this.vz); v *= Math.exp(-dt * (oleo ? 0.32 : ent.gas > 0.2 ? 0.05 : 0.25) - dt * ent.freio * (oleo ? 0.15 : 0.6));
      this.volante += clamp(ent.dir - this.volante, -dt * 5.5, dt * 5.5);
      // A trajetória mantém a curva que já fazia; mexer no volante abre ou fecha
      const taxa = this.noAr ? 0 : clamp(q.curva + (this.volante - (oleo ? 0 : q.vol)) * Math.min(0.75, 10 * this.piso / Math.max(v, 6)) * (oleo ? 0.25 : 1), -0.95, 0.95);
      const rumo = Math.atan2(-this.vx, -this.vz) + taxa * dt;
      this.vx = -Math.sin(rumo) * v; this.vz = -Math.cos(rumo) * v; this.x += this.vx * dt; this.z += this.vz * dt;
      if (!oleo) { // já vai saindo na posição que o jogador pede agora, e não na de antes da manobra
        const mudou = clamp(Math.abs(this.volante - q.vol) * 1.6, 0, 1), pede = Math.abs(q.ini) > 0.14 || ent.mao ? this.volante * (ent.gas > 0.2 || ent.mao ? 0.6 : 0.25) : q.ini + (this.volante - q.vol) * 0.14; q.fim = q.ini + (pede - q.ini) * mudou; }
      // Começa na rotação que o carro já tinha e termina na que ele vai ter: nenhum tranco na entrada nem na saída
      const rel = q.ini + (q.lado * 2 * Math.PI + q.fim - q.ini) * e + (oleo ? 0 : q.T * (q.giro * f * (1 - f) * (1 - f) - q.lado * 1.5 * f * f * (1 - f))); this.h = rumo + rel;
      this.r = 0; this.vel = v; this.u = v * Math.cos(rel); this.deslize = Math.atan2(Math.sin(rel), Math.cos(rel));
      this.gas = ent.gas; this.freio = 0; this.ax = -7 * Math.cos(rel) * cheio; this.ay = 7 * Math.sin(rel) * cheio; // a carroceria balança com a freada dos pneus
      const max = this.ajuste.esterco * Math.PI / 180, livre = clamp(this.volante * max * (1 - 0.52 * clamp((v - 8) / 32, 0, 1)) - q.fim * (0.35 + 0.55 * this.ajuste.ajuda), -max, max); // rodas prontas para o comando atual
      this.esterco += ((f < 0.55 ? -q.lado * 0.5 : oleo ? q.est : livre) - this.esterco) * Math.min(1, dt * 16);
      this.escorrT = this.noAr ? 0 : 9 * cheio; this.escorrF = this.escorrT * 0.6; this.giroT += v / C.raio * 1.4 * dt; this.giroF += this.u / C.raio * dt;
      this.rpm += (6200 - this.rpm) * Math.min(1, dt * 8);
      if (v < 4) this.pirueta = null;
      else if (f >= 1) { // devolve o carro ao estado de antes: o drift continua de onde parou
        this.pirueta = null; this.r = oleo ? q.r : taxa + q.lado * 1.5; this.w = oleo ? q.w : Math.max(q.w, v / C.raio); if (oleo) this.esterco = q.est; this.curvaR = taxa;
        if (oleo) this.sabao = 1.3; else this.piruetaOk = { ar: q.ar };
      }
    }
    // Impulso contra algo fixo: ponto de contato (rx, rz) e normal que aponta para o carro
    impulso(rx, rz, nx, nz) {
      const px = this.vx + this.r * rz, pz = this.vz - this.r * rx, vn = px * nx + pz * nz;
      if (vn >= 0) return 0;
      this.ponto = { x: this.x + rx, z: this.z + rz };
      const bn = rz * nx - rx * nz, j = -1.25 * vn / (1 / C.massa + bn * bn / C.inercia);
      const tx = -nz, tz = nx, vt = px * tx + pz * tz, bt = rz * tx - rx * tz;
      const jt = clamp(-vt / (1 / C.massa + bt * bt / C.inercia), -0.22 * j, 0.22 * j);
      this.vx += (nx * j + tx * jt) / C.massa; this.vz += (nz * j + tz * jt) / C.massa;
      this.r = clamp(this.r + (bn * j + bt * jt) / C.inercia * 0.6, -4, 4);
      // Força do golpe: soma os toques de cantos diferentes em 0,1 s, em qualquer direção
      this.golpe += j / C.massa / 1.25;
      return Math.max(-vn, this.golpe);
    }
    // Distância da carroceria (retângulo) até um círculo; negativa = encostou
    folga(x, z, raio) {
      const sh = Math.sin(this.h), ch = Math.cos(this.h), dx = x - this.x, dz = z - this.z;
      const f = clamp(-dx * sh - dz * ch, -this.caixa[2], this.caixa[1]), l = clamp(-dx * ch + dz * sh, -this.caixa[0], this.caixa[0]);
      const rx = -sh * f - ch * l, rz = -ch * f + sh * l;
      let nx = rx - dx, nz = rz - dz, d = Math.hypot(nx, nz);
      if (d < 1e-4) { nx = -dx; nz = -dz; const q = Math.hypot(nx, nz) || 1; nx /= q; nz /= q; d = 0; } else { nx /= d; nz /= d; }
      return { d: d - raio, rx, rz, nx, nz };
    }
    // Batida: impulso de corpo rígido em cada canto que passa da barreira
    colide(pista) {
      let forca = 0; if (this.loop || this.capota || this.caindo) return 0;
      const [m, fr, tr] = this.caixa; for (const [f, l] of [[fr, m], [fr, -m], [-tr, m], [-tr, -m]]) {
        const sh = Math.sin(this.h), ch = Math.cos(this.h);
        const rx = -sh * f - ch * l, rz = -ch * f + sh * l;
        const k = pista.perto(this.x + rx, this.z + rz, this.i), lado = Math.sign(k.lat), pen = Math.abs(k.lat) - (k.lim ?? pista.limite);
        if (pen <= 0) continue;
        const nx = -k.ex * lado, nz = -k.ez * lado;      // normal para dentro da pista
        this.x += nx * pen; this.z += nz * pen;
        forca = Math.max(forca, this.impulso(rx, rz, nx, nz));
      }
      return forca;
    }
  }

  // ---------- Pista ----------
  class Pista {
    constructor(pts, meia = 6.5, limite = 10) {
      this.meia = meia; this.limite = limite;
      const fino = [], n = pts.length;
      for (let i = 0; i < n; i++) {
        const [a, b, c, d] = [0, 1, 2, 3].map(k => pts[(i + k + n - 1) % n]);
        // Catmull-Rom centrípeta: curvas suaves sem laços
        const t = (p, q) => Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1]));
        const t1 = t(a, b), t2 = t1 + t(b, c), t3 = t2 + t(c, d);
        for (let k = 0; k < 60; k++) {
          const s = t1 + (t2 - t1) * k / 60, m = (p, q, x, y) => [0, 1].map(e => (p[e] * (y - s) + q[e] * (s - x)) / (y - x));
          const A1 = m(a, b, 0, t1), A2 = m(b, c, t1, t2), A3 = m(c, d, t2, t3);
          fino.push(m(m(A1, A2, 0, t2), m(A2, A3, t1, t3), t1, t2));
        }
      }
      const ac = [0]; for (let i = 0; i < fino.length; i++) { const q = fino[(i + 1) % fino.length]; ac.push(ac[i] + Math.hypot(q[0] - fino[i][0], q[1] - fino[i][1])); }
      this.total = ac[fino.length]; const N = this.n = Math.round(this.total / 2); this.passo = this.total / N;
      let P = []; for (let i = 0, j = 0; i < N; i++) { const s = i * this.passo; while (ac[j + 1] < s) j++; const f = (s - ac[j]) / (ac[j + 1] - ac[j]), q = fino[(j + 1) % fino.length]; P.push([fino[j][0] + (q[0] - fino[j][0]) * f, fino[j][1] + (q[1] - fino[j][1]) * f]); }
      for (let k = 0; k < 40; k++) P = P.map((p, i) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N]; return [p[0] / 2 + (a[0] + b[0]) / 4, p[1] / 2 + (a[1] + b[1]) / 4]; });
      this.p = P.map((p, i) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N], d = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / d, tz = (b[1] - a[1]) / d; return { x: p[0], z: p[1], tx, tz, ex: tz, ez: -tx, c: 0 }; }); // e = esquerda
      this.p.forEach((p, i) => { const a = this.p[(i + N - 2) % N], b = this.p[(i + 2) % N]; p.c = (a.tx * p.ex * 0 + (b.tx - a.tx) * p.ex + (b.tz - a.tz) * p.ez) / (4 * this.passo); }); // curvatura, + = esquerda
    }
    em(i) { return this.p[((i % this.n) + this.n) % this.n]; }
    perto(x, z, i0) {
      let m = 1e9, k = 0; const a = i0 == null ? 0 : i0 - 9, b = i0 == null ? this.n - 1 : i0 + 9;
      for (let i = a; i <= b; i++) { const p = this.em(i), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; k = i; } }
      const i = ((k % this.n) + this.n) % this.n, p = this.p[i];
      return { i, lat: (x - p.x) * p.ex + (z - p.z) * p.ez, ao: (x - p.x) * p.tx + (z - p.z) * p.tz, ex: p.ex, ez: p.ez };
    }
    rumo(i) { const p = this.em(i); return Math.atan2(-p.tx, -p.tz); }
  }
  const TRACADO = [[0, 60], [0, 0], [0, -70], [-14, -130], [-62, -162], [-115, -145], [-132, -98], [-122, -48], [-150, -5], [-205, -12], [-250, -52], [-310, -48], [-338, 5], [-302, 55], [-238, 58], [-184, 82], [-168, 138], [-118, 168], [-66, 142], [-22, 122]];

  // Piloto automático: usado na tela inicial e nos testes
  function piloto(c, pista, drift) {
    const alvo = pista.em(c.i + Math.round((7 + c.vel * 0.65) / pista.passo));
    const dir = c.vel > 4 ? Math.atan2(-c.vx, -c.vz) : c.h;
    let e = Math.atan2(-(alvo.x - c.x), -(alvo.z - c.z)) - dir; e = Math.atan2(Math.sin(e), Math.cos(e));
    let k = 0; for (let i = 0; i < 4 + c.vel * 0.9; i++) k = Math.max(k, Math.abs(pista.em(c.i + i).c));
    const vm = Math.min(38, Math.sqrt(8.2 / Math.max(k, 0.002)));
    if (drift) { // provoca o drift com o freio de mão nas curvas fechadas
      const m = pista.em(c.i + Math.round(c.vel * 0.45)), fechada = Math.abs(m.c) > 1 / 60, s = Math.sign(m.c);
      if (fechada && c.vel > 13 && c.deslize * s < 0.3) return { dir: clamp(s * 0.8 + e, -1, 1), gas: 0, freio: 0, mao: 1 };
      if (c.deslize * s > 0.25 && fechada) return { dir: clamp(s * 0.45 + e * 2, -1, 1), gas: c.vel < 24 ? 1 : 0.4, freio: 0, mao: 0 };
    }
    return { dir: clamp(e * 2.6, -1, 1), gas: c.vel < vm ? 1 : 0.25, freio: c.vel > vm + 3 ? 0.7 : 0, mao: 0 };
  }

  G.Drift = { FICHA, Carro, Pista, PRESETS, TRACADO, C, piloto, clamp };
})(globalThis);
