// Leitura de controles (Gamepad API). Cada ação aceita vários botões ou eixos.
// Botão: { b: índice }   Eixo: { e: índice, r: valor em repouso, a: valor acionado }
(function (G) {
  const PADRAO = {
    esq: [{ e: 0, r: 0, a: -1 }, { b: 14 }], dir: [{ e: 0, r: 0, a: 1 }, { b: 15 }],
    gas: [{ b: 7 }], freio: [{ b: 6 }], mao: [{ b: 0 }, { b: 5 }], giro: [{ b: 2 }, { b: 4 }], flip: [{ b: 1 }], cam: [{ b: 3 }], repos: [{ b: 8 }], ini: [{ b: 9 }]
  };
  const valor = (p, m) => {
    if (m.b != null) { const b = p.buttons[m.b]; return b ? Math.max(b.value, b.pressed ? (b.value > 0 ? b.value : 1) : 0) : 0; }
    const v = p.axes[m.e]; if (v == null) return 0;
    if (Math.abs(m.r) > 1.05) return Math.abs(v - m.a) < .1 ? 1 : 0;      // direcional lido como eixo: valores fixos
    return Math.max(0, Math.min(1, (v - m.r) / (m.a - m.r)));
  };
  const morta = (v, z) => v < z ? 0 : (v - z) / (1 - z);
  class Controle {
    constructor(mapas) { this.mapas = mapas || {}; this.pad = null; this.bloqueado = false; this.antes = {}; this.aprende = null; }
    lista() { try { const l = [...navigator.getGamepads()].filter(p => p && p.connected !== false); this.bloqueado = false; return l; } catch { this.bloqueado = true; return []; } }
    mapa(p) { return { ...PADRAO, ...this.mapas[p.id] }; }
    // Devolve os comandos do quadro, ou null sem controle
    le() {
      const l = this.lista(), p = l.find(p => p.buttons.some(b => b.pressed)) || l.find(p => this.pad && p.index === this.pad.index) || l[0] || null;
      const novo = p && (!this.pad || this.pad.id !== p.id), saiu = !p && this.pad; this.pad = p;
      if (!p) { this.aprende = null; return saiu ? { saiu: true } : null; }
      if (this.aprende) { this.passoAprende(p); return { novo, gas: 0, freio: 0, d: 0, mao: 0, toque: {} }; }
      const m = this.mapa(p), v = k => Math.max(0, ...(m[k] || []).map(x => valor(p, x)));
      const d = morta(v('esq'), .1) - morta(v('dir'), .1), toque = {};
      for (const k of ['cam', 'repos', 'ini', 'mao', 'giro', 'flip', 'esq', 'dir']) { const on = v(k) > .5; toque[k] = on && !this.antes[k]; this.antes[k] = on; }
      return { novo, gas: morta(v('gas'), .05), freio: morta(v('freio'), .05), d: Math.sign(d) * Math.abs(d) ** 1.35, mao: v('mao') > .4 ? 1 : 0, toque };
    }
    // Assistente: pede uma ação por vez e grava o primeiro botão ou eixo que mexer
    comecaAprender(acoes, aviso) { this.aprende = { acoes, i: 0, novo: {}, aviso, rep: null, solto: false }; aviso(acoes[0], 0); }
    passoAprende(p) {
      const A = this.aprende, ap = p.buttons.some(b => b.pressed || b.value > .3);
      if (!A.solto) { // espera soltar tudo e guarda a posição de repouso
        const ex = p.axes.slice(); if (!ap && A.ult && ex.every((v, i) => Math.abs(v - A.ult[i]) < .02) && (!A.base || ex.every((v, i) => Math.abs(v - A.base[i]) < .25))) { if (++A.n > 8) { A.rep = ex; A.base ||= ex; A.solto = true; } } else A.n = 0; A.ult = ex; return; }
      let m = null; const b = p.buttons.findIndex(b => b.pressed || b.value > .6); if (b >= 0) m = { b };
      else { let i = -1, mx = .55; p.axes.forEach((v, k) => { const d = Math.abs(v - A.rep[k]); if (d > mx) { mx = d; i = k; } });
        if (i >= 0) { const v = p.axes[i], r = A.rep[i]; m = { e: i, r: Math.abs(r) < .2 ? 0 : r, a: Math.abs(r) > 1.05 ? v : Math.sign(v - r) }; } }
      if (!m) return;
      A.novo[A.acoes[A.i]] = [m]; A.i++; A.solto = false; A.n = 0; A.ult = null;
      if (A.i < A.acoes.length) return A.aviso(A.acoes[A.i], A.i);
      this.mapas[p.id] = A.novo; this.aprende = null; for (const k of ['cam', 'repos', 'ini', 'mao', 'giro', 'flip', 'esq', 'dir']) this.antes[k] = true; A.aviso(null, A.i);
    }
    esquece() { if (this.pad) delete this.mapas[this.pad.id]; }
    vibra(forte, fraco, ms) { try { this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, forte), weakMagnitude: Math.min(1, fraco) })?.catch?.(() => {}); } catch {} }
  }
  G.Controle = Controle;
})(globalThis);
