// Leitura de controles (Gamepad API). Cada ação aceita vários botões ou eixos.
// Botão: { b: índice }   Eixo: { e: índice, r: valor em repouso, a: valor acionado }
(function (G) {
  const PADRAO = {
    esq: [{ e: 0, r: 0, a: -1 }, { b: 14 }], dir: [{ e: 0, r: 0, a: 1 }, { b: 15 }],
    gas: [{ b: 7 }], freio: [{ b: 6 }], mao: [{ b: 0 }, { b: 5 }], giro: [{ b: 2 }, { b: 4 }], flip: [{ b: 1 }], duplo: [{ b: 12 }, { b: 11 }], back: [{ b: 13 }, { b: 10 }], cam: [{ b: 3 }], repos: [{ b: 8 }], ini: [{ b: 9 }]
  };
  // Controle sem mapeamento do navegador: ordem comum de Bluetooth (HID), com direcional no eixo 9 e gatilhos que repousam em -1
  const H = (...v) => v.map(a => ({ e: 9, r: 3.286, a }));
  const CRU = {
    esq: [{ e: 0, r: 0, a: -1 }, ...H(.714, .429, 1)], dir: [{ e: 0, r: 0, a: 1 }, ...H(-.429, -.714, -.143)],
    gas: [{ b: 9 }, { e: 4, r: -1, a: 1, g: 1 }, { e: 5, r: -1, a: 1, g: 1 }], freio: [{ b: 8 }, { e: 3, r: -1, a: 1, g: 1 }, { e: 2, r: -1, a: 1, g: 1 }],
    mao: [{ b: 0 }, { b: 7 }], giro: [{ b: 3 }, { b: 6 }], flip: [{ b: 1 }], duplo: [{ b: 14 }, ...H(-1)], back: [{ b: 13 }, ...H(.143)], cam: [{ b: 4 }], repos: [{ b: 10 }], ini: [{ b: 11 }]
  };
  const valor = (p, m) => {
    if (m.b != null) { const b = p.buttons[m.b]; return b ? Math.max(b.value, b.pressed ? (b.value > 0 ? b.value : 1) : 0) : 0; }
    const v = p.axes[m.e]; if (v == null) return 0;
    if (Math.abs(m.r) > 1.05) return Math.abs(v - m.a) < .1 ? 1 : 0;      // direcional lido como eixo: valores fixos
    return Math.max(0, Math.min(1, (v - m.r) / (m.a - m.r)));
  };
  const morta = (v, z) => v < z ? 0 : (v - z) / (1 - z);
  class Controle {
    constructor(mapas) { this.mapas = mapas || {}; this.pad = null; this.bloqueado = false; this.antes = {}; this.aprende = null; this.vistos = {}; this.gat = {}; }
    lista() { try { const l = [...navigator.getGamepads()].filter(p => p && p.connected !== false); this.bloqueado = false; return l; } catch { this.bloqueado = true; return []; } }
    mapa(p) { return { ...(p.mapping !== 'standard' && p.axes.length > 9 && p.buttons.length > 11 ? CRU : PADRAO), ...this.mapas[p.id] }; }
    // Vale o controle em que algo mudou por último: o Mac pode listar o mesmo controle duas vezes ou um aparelho parado com botão preso
    escolhe(l) {
      let ativo = null;
      for (const p of l) {
        const k = p.index + p.id, b = p.buttons.map(b => b.pressed || b.value > .3 ? 1 : 0).join(''), v = this.vistos[k];
        if (!v) { this.surgiu.add(k); this.vistos[k] = { b, x: p.axes.slice() }; if (b.includes('1') && !this.pad) ativo ||= p; }
        else { if (v.b !== b) { v.b = b; ativo = p; } if (p.axes.some((x, i) => Math.abs(x - v.x[i]) > .4)) { v.x = p.axes.slice(); ativo = p; } }
        if (p.mapping !== 'standard') p.axes.forEach((x, i) => { if (x < -.95 && i > 1) this.gat[k + i] = 1; else if (Math.abs(x) < .05 && !this.gat[k + i]) this.gat[k + i] = 0; });
      }
      const vivos = new Set(l.map(p => p.index + p.id)); for (const k in this.vistos) if (!vivos.has(k)) delete this.vistos[k];
      return ativo || l.find(p => this.pad && p.index === this.pad.index && p.id === this.pad.id) || l[0] || null;
    }
    // O que o navegador entrega agora, para conferir no menu
    cru() { return this.lista().map(p => { const b = p.buttons.map((b, i) => b.pressed || b.value > .3 ? i : -1).filter(i => i >= 0), x = p.axes.map((v, i) => Math.abs(v) > .3 && Math.abs(v) <= 1.05 ? `${i}: ${v.toFixed(1)}` : '').filter(Boolean); return `${this.pad && p.index === this.pad.index ? 'Em uso' : 'Parado'}: ${p.id}${p.mapping === 'standard' ? '' : ' (sem mapeamento)'}. Botões ${b.join(', ') || 'soltos'}${x.length ? '. Eixos ' + x.join(', ') : ''}`; }).join('\n'); }
    // Devolve os comandos do quadro, ou null sem controle
    le() {
      const l = this.lista(), p = (this.surgiu = new Set(), this.escolhe(l));
      const novo = p && (!this.pad || this.pad.id !== p.id), saiu = !p && this.pad; this.pad = p;
      if (!p) { this.aprende = null; return saiu ? { saiu: true } : null; }
      if (this.aprende) { this.passoAprende(p); return { novo, gas: 0, freio: 0, d: 0, mao: 0, toque: {} }; }
      const m = this.mapa(p), v = k => Math.max(0, ...(m[k] || []).map(x => x.g && !this.gat[p.index + p.id + x.e] ? 0 : valor(p, x)));
      const d = morta(v('esq'), .1) - morta(v('dir'), .1), toque = {};
      for (const k of ['cam', 'repos', 'ini', 'mao', 'giro', 'flip', 'duplo', 'back', 'esq', 'dir']) { const on = v(k) > .5; toque[k] = on && !this.antes[k] && !this.surgiu.has(p.index + p.id); this.antes[k] = on; }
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
      this.mapas[p.id] = A.novo; this.aprende = null; for (const k of ['cam', 'repos', 'ini', 'mao', 'giro', 'flip', 'duplo', 'back', 'esq', 'dir']) this.antes[k] = true; A.aviso(null, A.i);
    }
    esquece() { if (this.pad) delete this.mapas[this.pad.id]; }
    vibra(forte, fraco, ms) { try { this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, forte), weakMagnitude: Math.min(1, fraco) })?.catch?.(() => {}); } catch {} }
  }
  G.Controle = Controle;
})(globalThis);
