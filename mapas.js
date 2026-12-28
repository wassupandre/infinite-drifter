// Mapas: texturas, luz, vegetação, clima e regras de cada cenário.
// Para criar outro, copie um bloco de MAPAS, mude os valores e adicione o nome em ORDEM (index.html).
window.criaMapas = (T, tela, grao) => {
  const R = Math.random, cor = new T.Color();
  // Junta várias formas simples em uma só malha com cor por vértice
  function junta(partes) {
    const P = [], N = [], C = [], o = new T.Object3D(), c = new T.Color();
    for (const [g0, hex, pos = [0, 0, 0], rot = [0, 0, 0], esc = [1, 1, 1], topo] of partes) {
      const g = g0.index ? g0.toNonIndexed() : g0.clone(); o.position.set(...pos); o.rotation.set(...rot); o.scale.set(...esc); o.updateMatrix(); g.applyMatrix4(o.matrix); g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); if (!(i % 3)) c.set(topo != null && n.getY(i) > .45 ? topo : hex).multiplyScalar(.88 + ((i * 7919) % 100) / 100 * .24); C.push(c.r, c.g, c.b); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.userData.partes = partes; return g;
  }
  const bola = new T.IcosahedronGeometry(1, 1), pedra = new T.IcosahedronGeometry(1, 0), cone = new T.ConeGeometry(1, 1, 9), tronco = new T.CylinderGeometry(.7, 1, 1, 7);
  // Mesma planta com menos faces, para quando ela está longe
  const LEVE = new Map([[bola, pedra], [cone, new T.ConeGeometry(1, 1, 5, 1, true)], [tronco, new T.CylinderGeometry(.7, 1, 1, 4, 1, true)]]), leve = g => g.userData.leve ??= junta(g.userData.partes.map(p => [LEVE.get(p[0]) || p[0], ...p.slice(1)]));
  // Folha comprida e curvada para baixo
  const folha = (comp, larg, cai) => { const P = [], q = []; const S = 4; for (let i = 0; i <= S; i++) { const t = i / S, w = larg * Math.sin(Math.PI * (.12 + t * .86)); q.push([t * comp * (1 - t * .12), .35 * comp * t - cai * t * t, w]); }
    for (let i = 0; i < S; i++) { const [x, y, w] = q[i], [X, Y, W] = q[i + 1]; P.push(x, y, -w, X, Y, W, x, y, w, x, y, -w, X, Y, -W, X, Y, W); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); return g; };

  // ---- Texturas ----
  const fundo = (base, graos, onda) => { const t = tela(512, (g, n) => { g.fillStyle = base; g.fillRect(0, 0, n, n); grao(g, n, 9000, graos, .35, 5); if (onda) { g.strokeStyle = onda; g.lineWidth = 3; for (let y = 0; y < n; y += 32) { g.globalAlpha = .2; g.beginPath(); for (let x = 0; x <= n; x += 8) g.lineTo(x, y + 9 * Math.sin(x / n * Math.PI * 4 + y * .06)); g.stroke(); } g.globalAlpha = 1; } }); t.repeat.set(75, 75); return t; };
  const beira = (base, graos) => tela(512, (g, n) => { g.fillStyle = base; g.fillRect(0, 0, n, n); grao(g, n, 5000, graos, .8, 9); });
  const asfalto = (base, graos, trilho, borda, linha, op) => tela(1024, (g, n) => {
    g.fillStyle = base; g.fillRect(0, 0, n, n); grao(g, n, 26000, graos, .5, 4);
    for (const [x, w] of [[.3, .11], [.7, .11]]) { const l = g.createLinearGradient((x - w) * n, 0, (x + w) * n, 0); l.addColorStop(0, trilho + '00'); l.addColorStop(.5, trilho + '66'); l.addColorStop(1, trilho + '00'); g.fillStyle = l; g.fillRect(0, 0, n, n); }
    for (const e of [0, 1]) { const l = g.createLinearGradient(e * n, 0, e ? n * .88 : n * .12, 0); l.addColorStop(0, borda + 'd8'); l.addColorStop(1, borda + '00'); g.fillStyle = l; g.fillRect(0, 0, n, n); }
    g.fillStyle = linha; g.globalAlpha = op; g.fillRect(n * .035, 0, n * .011, n); g.fillRect(n * .954, 0, n * .011, n); g.globalAlpha = 1; });

  return Object.defineProperty({
    deserto: {
      nome: 'Deserto', fosso: { alto: 0xb06a3c, baixo: 0x5e3a24, fundo: 0x3b2416, agua: 0, lago: 0x2c8c86, margem: 0xb98a56 }, som: { chao: [300, .8], pneu: 1, derrapa: 0, onda: 170 }, piso: 1, perigo: ['A poeira', 'Poeira'], fora: 'Areia', mancha: ['Óleo', 0x07070b, .05, .9],
      texturas: () => ({ chao: () => fundo('#d9d0c4', ['#fff', '#8d7f70', '#b9aa98'], '#8f7f6c'), brita: () => beira('#94714c', ['#c9a274', '#5e4630', '#ad8355', '#3f3024']), asf: () => asfalto('#57504c', ['#7a716a', '#2f2b2a', '#6b5d50'], '#1e1b1b', '#a07a50', '#e8dcc8', .55) }),
      terra: [0xc9a478, 0x83794a, 0xc0a072], brilho: .82, madeira: 0x5b3f29, marca: [.03, .025, .025], fumo: [.93, .86, .78], po: [.72, .52, .33], onda: [.72, .52, .33], nuvem: '#a87440e6', env: .55, chuva: { n: 240, cor: [1, .9, .72], tam: .045, queda: .06, vai: 1.5, pisca: .7, op: [.55, .7] },
      ceu: [[0xb3957a, 2.9, 1.15, 0xffc896], [0xa8644a, 2.3, .95, 0xff9a5c], [0x3d3a4e, 1.1, .8, 0xb9a5d8]],
      flora: () => [
        { g: junta([[pedra, 0xffffff]]), dens: 9, min: 4, esc: () => .4 + R() ** 3 * 2.8, y: .15, livre: true, cor: u => cor.setHSL(.07, .16, .3 + u * .16) },
        { g: junta([[bola, 0xffffff]]), dens: 17, min: 4, esc: () => .4 + R() * .8, y: .3, livre: true, cor: u => cor.setHSL(.13 + u * .05, .38, .2 + u * .1) }]
    },
    selva: {
      nome: 'Selva', fosso: { alto: 0x6b6a4c, baixo: 0x33402a, fundo: 0x1c5c58, agua: 1, lago: 0x1f6b5c, margem: 0x5d6b3a }, som: { chao: [1100, .75], pneu: .85, derrapa: .1, onda: 100, trovao: true }, piso: .95, perigo: ['A tempestade', 'Tempestade'], fora: 'Mato', mancha: ['Lama', 0x9a6430, .3, .97],
      texturas: () => ({ chao: () => fundo('#c9cfb8', ['#f4ffd8', '#5d7544', '#93a56c', '#6e5a3a'], null), brita: () => beira('#5b4a2c', ['#7d6a3f', '#35502a', '#4f7434', '#2f2517', '#688a3f']), asf: () => asfalto('#484a44', ['#5f625a', '#242722', '#4b5a3a'], '#141612', '#4d6b2f', '#e6e2c4', .42) }),
      terra: [0x5b8a3a, 0x35602a, 0x4d7a34], brilho: .5, madeira: 0x4d3b22, marca: [.035, .025, .015], fumo: [.86, .88, .84], po: [.33, .24, .14], onda: [.17, .21, .2], nuvem: '#1c2a27ee', env: .5,
      chuva: { n: 260, cor: [.85, 1, .35], tam: .11, queda: .12, vai: 1.6, pisca: 1, op: [.25, 1] },
      ceu: [[0x9fb98f, 2.7, 1.2, 0xfff0c4], [0xb98a50, 2.2, 1, 0xffac62], [0x1b3238, 1, .9, 0xbcd8ea]],
      flora: () => {
        const verdes = [0x3f7d2c, 0x2f6826, 0x549335, 0x6aa53c], arv = [[tronco, 0x5d4427, [0, 2.4, 0], [0, 0, 0], [.32, 4.8, .32]]];
        [[0, 5.6, 0, 2], [1.3, 4.8, .5, 1.5], [-1.2, 5, .7, 1.45], [.1, 4.7, -1.4, 1.5], [.5, 6.7, .3, 1.2]].forEach(([x, y, z, r], i) => arv.push([bola, verdes[i % 4], [x, y, z], [i, i * 2, 0], [r, r * .78, r]]));
        const pal = [0, 1, 2, 3].map(i => [tronco, 0x7a6240, [i * i * .1, .85 + i * 1.6, 0], [0, 0, -.1 - i * .05], [.2 - i * .02, 1.75, .2 - i * .02]]), f1 = folha(3, .42, 2.1), f2 = folha(1.5, .2, .75);
        for (let i = 0; i < 10; i++) pal.push([f1, verdes[(i * 3) % 4], [1.05, 6.4, 0], [0, i * .628 + (i % 2) * .15, 0], [1, i % 2 ? .8 : 1.15, 1]]);
        for (let i = 0; i < 3; i++) pal.push([pedra, 0x6b4a22, [1.05 + Math.cos(i * 2.1) * .28, 6.15, Math.sin(i * 2.1) * .28], [0, 0, 0], [.17, .17, .17]]);
        const sam = []; for (let i = 0; i < 9; i++) sam.push([f2, verdes[(i * 2 + 1) % 4], [0, .05, 0], [0, i * .7, 0], [1, i % 2 ? 1.5 : .9, 1]]);
        const flor = sam.slice(0, 6).concat([[pedra, 0xe0457a, [.1, .95, 0], [0, 0, 0], [.17, .2, .17]], [pedra, 0xffb23a, [-.35, .75, .3], [0, 0, 0], [.14, .16, .14]], [pedra, 0xe0457a, [.2, .7, -.4], [0, 0, 0], [.13, .15, .13]]]);
        const claro = u => cor.setScalar(.78 + u * .4);
        return [{ g: junta(arv), dens: 15, min: 5, esc: () => .8 + R() * .75, y: 0, cor: claro }, { g: junta(pal), dens: 9, min: 4.5, esc: () => .75 + R() * .5, y: 0, cor: claro },
          { g: junta(sam), dens: 40, min: 1.6, esc: () => .7 + R() * .9, y: 0, cor: claro, perto: true }, { g: junta(flor), dens: 9, min: 1.6, esc: () => .8 + R() * .6, y: 0, cor: claro, perto: true },
          { g: junta([[pedra, 0x7b8074, [0, 0, 0], [0, 0, 0], [1, 1, 1], 0x5f8a3c]]), dens: 6, min: 3.5, esc: () => .4 + R() ** 2 * 1.7, y: .15, cor: claro }];
      }
    },
    gelo: {
      nome: 'Neve', fosso: { alto: 0x8cc6ee, baixo: 0x44708f, fundo: 0x123c5e, agua: 1, lago: 0x2a6f9c, margem: 0xc3d6e6 }, som: { chao: [640, 1], pneu: .28, derrapa: .75, onda: 75 }, claro: true, piso: .79, perigo: ['A avalanche', 'Avalanche'], fora: 'Neve', mancha: ['Gelo', 0x35c4f2, .03, .82],
      texturas: () => ({ chao: () => fundo('#eef3f8', ['#ffffff', '#c6d5e4', '#dbe6f0'], '#a9c0d6'), brita: () => beira('#d3dfe9', ['#ffffff', '#aebfce', '#eef4f8', '#93a7b8']), asf: () => asfalto('#7d8d9b', ['#a5b5c2', '#5d6d7b', '#cbd7e0'], '#33404c', '#eaf1f6', '#c23a2c', .62) }),
      terra: [0xe2ebf3, 0xbdd0e2, 0xd5e1ec], brilho: .38, madeira: 0x4a382c, marca: [.035, .05, .075], fumo: [.95, .97, 1], po: [.93, .96, 1], onda: [.9, .94, .99], nuvem: '#eaf2f9f0', env: .5,
      chuva: { n: 900, cor: [1, 1, 1], tam: .13, queda: 3.2, vai: 1.2, pisca: 0, op: [.75, 1] },
      ceu: [[0xb9cedf, 2, 1.05, 0xfff0dc], [0xc79fb6, 1.7, .95, 0xffb79c], [0x1d2f50, .95, 1, 0x9fc2ff]],
      flora: () => {
        const pinho = (n, h) => { const v = [[tronco, 0x4f3826, [0, .6, 0], [0, 0, 0], [.22, 1.3, .22]]]; for (let i = 0; i < n; i++) { const t = i / n, r = 1.75 * (1 - t * .72), y = 1.3 + t * h; v.push([cone, i % 2 ? 0x24523f : 0x2d5f48, [0, y + .7, 0], [0, i, 0], [r, 1.9, r]], [cone, 0xf3f8fc, [0, y + .98, 0], [.04, i + .4, .03], [r * .76, 1.45, r * .76]]); } return junta(v); };
        const cr = [[0, 0, 1.7, .3, 0], [.42, .2, 1.1, .22, .4], [-.4, .15, 1.25, .24, -.38], [.05, -.42, .9, .2, .3]].map(([x, z, h, r, a], i) => [new T.ConeGeometry(1, 1, 6), i % 2 ? 0x8fdcf7 : 0x5fbfe8, [x, h * .45, z], [a * .6, i, -a], [r, h, r]]);
        const claro = u => cor.setScalar(.85 + u * .25);
        return [{ g: pinho(5, 4.4), dens: 15, min: 4.5, esc: () => .8 + R() * .8, y: 0, cor: claro }, { g: pinho(3, 1.9), dens: 10, min: 3.2, esc: () => .55 + R() * .5, y: 0, cor: claro },
          { g: junta([[pedra, 0x6f7a86, [0, 0, 0], [0, 0, 0], [1, 1, 1], 0xf5f9fc]]), dens: 9, min: 3, esc: () => .4 + R() ** 2 * 2.2, y: .2, cor: claro }, { g: junta([[bola, 0xf2f7fb, [0, 0, 0], [0, 0, 0], [1.5, .55, 1.2]]]), dens: 14, min: 2.4, esc: () => .5 + R() * 1.2, y: 0, cor: claro, perto: true },
          { g: junta(cr), dens: 4, min: 3, esc: () => .7 + R() * 1.1, y: 0, cor: claro }];
      }
    }
  }, 'leve', { value: leve });
};
