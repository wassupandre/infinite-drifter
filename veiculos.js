// Veículos: ficha de cada um e montagem dos modelos da pasta "veiculos".
// fis: diferenças de pilotagem (ver FICHA em fisica.js); salto: tamanho dos vãos; som: ver motor.js; duro: força de batida que aguenta; seguro: quanto o piso ruim (chuva, neve, terra) atrapalha (1 = normal);
// recarga: tempo de recarga das manobras; poeira: ritmo da poeira; notas (0 a 10): velocidade, arrancada, aderência, agilidade e peso.
(function (G) {
  const FROTA = [
    // meio: altura do eixo dos giros; caixa: tamanho real para as batidas (meia largura, frente, traseira); dim: meia largura, altura, frente e traseira do desenho; tom: som do motor (0 = sem motor); rola: balanço da carroceria (negativo = inclina para dentro da curva); vira: quanto as rodas da frente esterçam
    { id: 'mustang', fis: {arrasto: 1.7, forca: 0.95}, salto: 1.35, som: "v8", notas: [7, 7, 6, 6, 5], poeira: 1, duro: 1, recarga: 1, dica: "Equilibrado em tudo.",
      nome: 'Mustang', cor: 0xc40d10, meio: .62, caixa: [.96, 2.3, 2.4], dim: [1.12, 1.75, -2.65, 2.65], tom: 1, rola: 1 },
    { id: 'camaro', fis: {forca: 1.12, tras: 0.92, inercia: 1.15, resposta: 0.88, arrasto: 2.1, freia: 0.88}, salto: 1.3, som: "muscle", notas: [7, 6, 5, 5, 6], poeira: 1, duro: 1.1, recarga: 1, dica: "Traseira solta: entra e fica de lado fácil.",
      nome: 'Camaro 69', cor: 0xe8e8e4, meio: .6, caixa: [.93, 2.33, 2.35], dim: [1.1, 1.42, -2.5, 2.52], tom: .92, rola: 1.1 },
    { id: 'f1', fis: {forca: 2.3, arrasto: 1.15, frente: 1.26, tras: 1.4, inercia: 0.62, resposta: 1.35, freia: 1.9, hcg: 0.6, asa: 0.35}, salto: 1.8, som: "f1", notas: [10, 10, 10, 8, 2], poeira: 1.12, duro: 0.85, recarga: 1, dica: "O mais rápido e o que salta mais longe, mas frágil.",
      nome: 'Fórmula 1', cor: 0xc8100c, meio: .48, caixa: [.94, 2.65, 2.2], dim: [1.1, 1.25, -2.9, 2.5], farol: -2.4, tom: 1.7, rola: .3, luzes: [[0, .42, 2.24, .1, .16]] },
    { id: 'impreza', fis: {forca: 1.2, arrasto: 2.3, frente: 1.1, tras: 1.1, inercia: 0.92, resposta: 1.12, freia: 1.2, hcg: 0.95}, salto: 1.3, som: "boxer", notas: [6, 8, 9, 7, 5], poeira: 1, duro: 1.1, seguro: .45, recarga: 1, dica: "Tração nas quatro: quase não escorrega na chuva, na neve e na terra.",
      nome: 'Impreza', cor: 0x1450c8, meio: .6, caixa: [.96, 2.25, 2.25], dim: [1.04, 1.49, -2.31, 2.29], farol: -2.3, tom: .9, rola: .9 },
    { id: 'rx7', fis: {forca: 1.06, arrasto: 1.75, frente: 1.1, tras: 0.94, inercia: 0.78, resposta: 1.25, esterco: 1.14, freia: 1.12, hcg: 0.85}, salto: 1.35, som: "rotativo", notas: [7, 7, 6, 9, 3], poeira: 1.03, duro: .92, recarga: .85, dica: "Feito para drift: leve, vira muito e segura ângulos grandes.",
      nome: 'RX-7', cor: 0xd01418, meio: .54, caixa: [.93, 2.12, 2.3], dim: [1.01, 1.25, -2.17, 2.38], farol: -2.15, tom: 1.25, rola: .7 },
    { id: 'sileighty', fis: {forca: 0.92, arrasto: 2.05, frente: 1.04, tras: 0.88, inercia: 0.84, resposta: 1.18, esterco: 1.1, freia: 0.98, hcg: 0.92}, salto: 1.3, som: "turbo4", notas: [6, 6, 4, 8, 3], poeira: 1, duro: .95, recarga: .75, dica: "A traseira sai com um toque. 360 e flip recarregam mais rápido.",
      nome: 'Sileighty', cor: 0x5a2ca8, meio: .56, caixa: [.88, 2.22, 2.32], dim: [.97, 1.33, -2.25, 2.37], farol: -2.2, tom: 1.1, rola: 1 },
    { id: 'kazan', fis: {forca: 1.3, arrasto: 1.95, frente: 1.04, tras: 1.02, inercia: 1.04, resposta: 1.02, freia: 1.14, hcg: 0.95}, salto: 1.4, som: "turbo6", notas: [8, 9, 7, 6, 6], poeira: 1.04, duro: 1.05, seguro: .7, recarga: 1, dica: "Seis cilindros com turbo: arranca forte e puxa o carro para fora da curva.",
      nome: 'Kazan GT', cor: 0x0f8086, meio: .56, caixa: [.93, 2.24, 2.32], dim: [1.05, 1.32, -2.3, 2.36], farol: -2.24, tom: 1, rola: .9 },
    { id: 'camry', fis: {forca: 0.62, arrasto: 1.9, frente: 1.04, tras: 1.06, inercia: 1.12, resposta: 0.88, esterco: 0.92, freia: 1.05}, salto: 1.25, som: "seda", notas: [5, 4, 7, 5, 6], poeira: .97, duro: 1.3, recarga: 1, dica: "Estável e resistente: o mais fácil de controlar.",
      nome: 'Camry', cor: 0xb8bcc2, meio: .6, caixa: [.92, 2.3, 2.38], dim: [1.04, 1.43, -2.32, 2.42], farol: -2.3, tom: .85, rola: 1.25 },
    { id: 'f250', fis: {forca: 0.62, arrasto: 6.2, frente: 0.74, tras: 0.88, inercia: 2.1, resposta: 0.5, esterco: 0.74, freia: 0.62, hcg: 1.5}, salto: 1.05, som: "diesel", notas: [3, 3, 3, 2, 9], poeira: 0.88, duro: 1.6, sente: .42, recarga: 1.2, dica: "Pesado e lento para virar. Aguenta batidas mais fortes.",
      nome: 'Caminhão', cor: 0xc8502c, meio: 1.2, caixa: [1, 2.4, 3.25], dim: [1.3, 2.65, -2.6, 3.5], farol: -2.4, tom: .7, rola: 1.4, longe: 1.12 },
    { id: 'jcb', fis: {forca: 0.6, arrasto: 9.5, frente: 0.9, tras: 0.95, inercia: 1.7, resposta: 0.45, esterco: 0.85, freia: 0.85}, salto: 0.95, som: "trator", notas: [2, 3, 5, 3, 10], poeira: 0.82, duro: 1.9, sente: .35, recarga: 1.3, dica: "A mais lenta e a mais resistente.",
      nome: 'Escavadeira', cor: 0xd98a10, meio: 1.4, caixa: [1.08, 2.78, 2.84], dim: [1.25, 3.75, -2.95, 2.95], farol: -2.95, tom: .52, rola: .6, longe: 1.18, chao: { FL: [-.85, 0, -1.1], FR: [.85, 0, -1.1], BL: [-.85, 0, 1.4], BR: [.85, 0, 1.4] }, luzes: [[-.7, 1.35, 2.82, .16, .1], [.7, 1.35, 2.82, .16, .1]] },
    { id: 'bike', fis: {forca: 0.86, arrasto: 8.4, frente: 0.96, tras: 0.9, inercia: 0.5, resposta: 1.5, esterco: 1.05, freia: 0.8}, salto: 1, som: "bike", notas: [3, 4, 5, 10, 1], poeira: 0.88, duro: 0.85, recarga: 0.8, dica: "Vira num instante. Frágil.",
      nome: 'Bicicleta', cor: 0xc8142c, meio: .8, caixa: [.32, 1.28, 1.28], dim: [.5, 1.8, -1.3, 1.3], farol: -0.9, tom: 0, rola: -4.5, luzes: [[0, 1.28, .43, .05, .07]] },
    { id: 'skate', fis: {forca: 1.12, arrasto: 4.6, frente: 0.97, tras: 0.9, inercia: 0.45, resposta: 1.55, esterco: 1.05, freia: 0.65, motor: 0.15}, salto: 1.05, som: "skate", notas: [4, 4, 2, 7, 1], poeira: 0.92, duro: 0.85, recarga: 0.55, dica: "Leve e solto. As manobras recarregam quase duas vezes mais rápido.",
      nome: 'Skate', cor: 0x8a5a34, meio: .24, caixa: [.34, 1.36, 1.36], dim: [.5, .55, -1.55, 1.55], farol: -1.3, tom: 0, longe: .7, rola: -1.6, maxR: .13, vira: .22 },
    { id: 'trike', fis: {forca: 0.82, arrasto: 10.5, frente: 0.98, tras: 0.95, inercia: 0.6, resposta: 1.15, esterco: 1.1, freia: 1}, salto: 1, som: "trike", notas: [2, 3, 6, 8, 2], poeira: 0.85, duro: 0.95, recarga: 0.8, dica: "Lento e ágil: bom para aprender.",
      nome: 'Triciclo', cor: 0x18a08c, meio: .8, caixa: [.75, 1.17, .88], dim: [.9, 2.1, -1.15, .95], farol: -1, tom: 0, longe: .8, rola: .5, luzes: [[0, .32, .72, .12, .06]] }
  ];
  const pedidos = {};
  // Baixa o arquivo só quando o veículo é escolhido (com <script>, que também funciona abrindo o jogo direto do disco)
  const baixa = id => pedidos[id] ??= new Promise((ok, erro) => { const s = document.createElement('script'), fim = () => { delete pedidos[id]; s.remove(); erro(new Error(id)); }; s.src = `veiculos/${id}.js`; s.onload = () => G.VEICULOS?.[id] ? ok(G.VEICULOS[id]) : fim(); s.onerror = fim; document.head.append(s); });
  async function monta(T, id, vidro) {
    const D = await baixa(id), ficha = FROTA.find(f => f.id === id), b = Uint8Array.from(atob(D.dados), c => c.charCodeAt(0)); let pos = 0; const fatia = n => b.subarray(pos, pos += n);
    const im = new Image(); im.src = 'data:image/webp;base64,' + D.textura; await im.decode(); const map = new T.Texture(im); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true;
    const lant = new T.MeshStandardMaterial({ map, roughness: .3, emissive: 0xff1408, emissiveMap: map }), luz = new T.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1408 });
    const MT = [new T.MeshPhysicalMaterial({ map, roughness: .42, metalness: .1, clearcoat: 1, clearcoatRoughness: .1 }), new T.MeshStandardMaterial({ map, roughness: .78 }), new T.MeshStandardMaterial({ map, roughness: .3, metalness: .85 }), vidro, lant];
    const corpo = new T.Group(), rodas = {};
    for (const c in D.rodas) { const e = new T.Group(), s = new T.Group(); e.add(s); e.position.set(...D.rodas[c]); rodas[c] = { e, s }; }
    for (const p of D.partes) {
      const vb = new Uint8Array(p.v * 16), P = new Float32Array(p.v * 3), N = new Int8Array(p.v * 4), U = new Uint16Array(p.v * 2), a = new Uint8Array(p.i * 4), z = new Uint8Array(p.z * 4), g = new T.BufferGeometry();
      Compacto.vertices(vb, p.v, 16, fatia(p.t[0])); Compacto.faces(a, p.i, 4, fatia(p.t[1])); Compacto.faces(z, p.z, 4, fatia(p.t[2]));
      const d = new Int16Array(vb.buffer), n8 = new Int8Array(vb.buffer), u = new Uint16Array(vb.buffer), ix = new (p.v > 65535 ? Uint32Array : Uint16Array)(p.i + p.z); ix.set(new Uint32Array(a.buffer)); ix.set(new Uint32Array(z.buffer), p.i);
      for (let i = 0; i < p.v; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = d[i * 8 + k] / 4000; N[i * 4 + k] = n8[i * 16 + 8 + k]; } U[i * 2] = u[i * 8 + 6]; U[i * 2 + 1] = u[i * 8 + 7]; }
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('uv', new T.BufferAttribute(U, 2, true)); g.setIndex(new T.BufferAttribute(ix, 1)); g.userData.faixas = [p.i, p.z];
      const roda = p.g !== 'corpo', m = new T.Mesh(g, MT[roda && !p.c ? 1 : p.c]); m.castShadow = m.receiveShadow = true; (roda ? rodas[p.g].s : corpo).add(m);
    }
    for (const [x, y, z, l, h] of ficha.luzes || []) { const m = new T.Mesh(new T.BoxGeometry(l, h, .04), luz); m.position.set(x, y, z); corpo.add(m); }
    D.dados = D.textura = null;
    return { corpo, rodas, chao: ficha.chao || D.rodas, lant: [lant, luz], pinta: MT.filter(m => m !== vidro).map(m => [m, m.color.clone()]), map };
  }
  G.Veiculos = { FROTA, monta };
})(globalThis);
