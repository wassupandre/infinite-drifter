// Conquistas. A lista abaixo é a mesma da tabela "conquistas" do Supabase; quando há conexão, vale a do banco
// (dá para mudar nome, texto, meta e XP por lá, sem mexer no site). Sem conexão, vale esta.
// Cada uma: [id, nível 1 a 4, nome, descrição, XP, medida, meta, 'corrida' ou 'total', ícone]
//   corrida: o melhor valor em uma única corrida.   total: a soma de todas as corridas.
window.Conquistas = (() => {
  const LISTA = [
    // Bronze: aparecem nas primeiras corridas
    ['corridas_1', 1, 'Chave na ignição', 'Termine sua primeira corrida.', 5, 'corridas', 1, 'total', 'chave'],
    ['dist_500', 1, 'Saindo da garagem', 'Ande 500 m em uma corrida.', 5, 'dist', 500, 'corrida', 'estrada'],
    ['drift_10', 1, 'De lado é melhor', 'Some 10 segundos de drift em uma corrida.', 5, 'drift', 10, 'corrida', 'drift'],
    ['giros_1', 1, 'Pião', 'Faça um 360.', 5, 'giros', 1, 'total', 'giro'],
    ['flips_1', 1, 'Virou a mesa', 'Faça um flip.', 5, 'flips', 1, 'total', 'flip'],
    ['backs_1', 1, 'De ponta-cabeça', 'Faça um backflip.', 5, 'backs', 1, 'total', 'back'],
    ['saltos_1', 1, 'Decolagem autorizada', 'Salte uma rampa.', 5, 'saltos', 1, 'total', 'rampa'],
    ['pontos_10k', 1, 'Cinco dígitos', 'Faça 10 mil pontos em uma corrida.', 5, 'pontos', 1e4, 'corrida', 'estrela'],
    ['mult_5', 1, 'Esquentando', 'Chegue ao multiplicador ×5.', 5, 'mult', 5, 'corrida', 'vezes'],
    ['clips_1', 1, 'Na mosca', 'Passe rente a um marcador de curva.', 5, 'clips', 1, 'total', 'alvo'],
    ['muros_1', 1, 'Tinta fresca', 'Raspe no muro sem encostar.', 5, 'muros', 1, 'total', 'muro'],
    ['quase_1', 1, 'Por um fio', 'Passe raspando em um obstáculo.', 5, 'quase', 1, 'total', 'quase'],
    ['veiculos_3', 1, 'Test drive', 'Corra com 3 veículos diferentes.', 5, 'veiculos', 3, 'total', 'carro'],
    ['corridas_10', 1, 'Freguês da casa', 'Termine 10 corridas.', 5, 'corridas', 10, 'total', 'chave'],
    // Prata: pedem uma corrida boa
    ['dist_2k', 2, 'Tanque cheio', 'Ande 2.000 m em uma corrida.', 10, 'dist', 2000, 'corrida', 'estrada'],
    ['pontos_50k', 2, 'Meia centena de mil', 'Faça 50 mil pontos em uma corrida.', 10, 'pontos', 5e4, 'corrida', 'estrela'],
    ['saltos_3', 2, 'Canguru', 'Salte 3 rampas na mesma corrida.', 10, 'saltos', 3, 'corrida', 'rampa'],
    ['arcos_1', 2, 'Escapou do churrasco', 'Atravesse um arco de fogo.', 10, 'arcos', 1, 'total', 'fogo'],
    ['moinhos_1', 2, 'Saca-rolhas', 'Complete o rodamoinho.', 10, 'moinhos', 1, 'total', 'espiral'],
    ['abismos_1', 2, 'Olha o vão', 'Salte por cima de um desfiladeiro ou lago.', 10, 'abismos', 1, 'total', 'abismo'],
    ['combos_1', 2, 'Dois em um', 'Combine duas manobras ao mesmo tempo.', 10, 'combos', 1, 'total', 'duplo'],
    ['duplos_1', 2, 'Dose dupla', 'Faça um double flip.', 10, 'duplos', 1, 'total', 'flip'],
    ['tandens_1', 2, 'Coladinho', 'Passe de lado, rente a um carro em movimento.', 10, 'tandens', 1, 'total', 'tandem'],
    ['clips_5', 2, 'Régua e compasso', 'Acerte 5 marcadores de curva na mesma corrida.', 10, 'clips', 5, 'corrida', 'alvo'],
    ['muros_3', 2, 'Pintor de parede', 'Raspe no muro 3 vezes na mesma corrida.', 10, 'muros', 3, 'corrida', 'muro'],
    ['mult_10', 2, 'Dez vezes melhor', 'Chegue ao multiplicador ×10.', 10, 'mult', 10, 'corrida', 'vezes'],
    ['vel_150', 2, 'Pé no porão', 'Passe de 150 km/h.', 10, 'vel', 150, 'corrida', 'raio'],
    ['biomas_3', 2, 'Volta ao mundo', 'Passe por deserto, selva e neve na mesma corrida.', 10, 'biomas', 3, 'corrida', 'mundo'],
    ['dist_50k', 2, 'Troca de óleo', 'Rode 50 km somando todas as corridas.', 10, 'dist', 5e4, 'total', 'estrada'],
    ['pontos_1m', 2, 'Primeiro milhão', 'Some 1 milhão de pontos em todas as corridas.', 10, 'pontos', 1e6, 'total', 'estrela'],
    // Ouro: para quem já domina o carro
    ['dist_5k', 3, 'Sem hora para voltar', 'Ande 5.000 m em uma corrida.', 25, 'dist', 5000, 'corrida', 'estrada'],
    ['pontos_250k', 3, 'Um quarto de milhão', 'Faça 250 mil pontos em uma corrida.', 25, 'pontos', 25e4, 'corrida', 'estrela'],
    ['saltos_6', 3, 'Mais voo que pista', 'Salte 6 rampas na mesma corrida.', 25, 'saltos', 6, 'corrida', 'rampa'],
    ['arcos_3', 3, 'Domador de fogo', 'Atravesse 3 arcos de fogo na mesma corrida.', 25, 'arcos', 3, 'corrida', 'fogo'],
    ['loops_1', 3, 'Montanha-russa', 'Complete um loop.', 25, 'loops', 1, 'total', 'loop'],
    ['triplos_3', 3, 'Tudo ao mesmo tempo', 'Faça 3 combos triplos na mesma corrida.', 25, 'triplos', 3, 'corrida', 'duplo'],
    ['perfeitos_3', 3, 'Milimétrico', 'Faça 3 clips perfeitos na mesma corrida.', 25, 'perfeitos', 3, 'corrida', 'alvo'],
    ['mult_25', 3, 'Fora de controle', 'Chegue ao multiplicador ×25.', 25, 'mult', 25, 'corrida', 'vezes'],
    ['limpo_2k', 3, 'Lataria intacta', 'Ande 2.000 m seguidos sem bater em nada.', 25, 'limpo', 2000, 'corrida', 'escudo'],
    ['veiculos_12', 3, 'Garagem completa', 'Corra com 12 veículos diferentes.', 25, 'veiculos', 12, 'total', 'carro'],
    ['giros_500', 3, 'Labirintite', 'Faça 500 giros de 360 no total.', 25, 'giros', 500, 'total', 'giro'],
    ['backs_300', 3, 'Cambalhota profissional', 'Faça 300 backflips no total.', 25, 'backs', 300, 'total', 'back'],
    ['pontos_10m', 3, 'Conta recheada', 'Some 10 milhões de pontos em todas as corridas.', 25, 'pontos', 1e7, 'total', 'estrela'],
    // Lendária: semanas de jogo ou uma corrida histórica
    ['dist_10k', 4, 'O infinito é logo ali', 'Ande 10.000 m em uma corrida.', 50, 'dist', 1e4, 'corrida', 'estrada'],
    ['pontos_1m_corrida', 4, 'Um milhão de uma vez', 'Faça 1 milhão de pontos em uma corrida.', 50, 'pontos', 1e6, 'corrida', 'trofeu'],
    ['mult_50', 4, 'Quebrou o contador', 'Chegue ao multiplicador ×50.', 50, 'mult', 50, 'corrida', 'vezes'],
    ['corridas_1000', 4, 'Morador da pista', 'Termine 1.000 corridas.', 50, 'corridas', 1000, 'total', 'chave'],
    ['dist_1000k', 4, 'Mil quilômetros', 'Rode 1.000 km somando todas as corridas.', 70, 'dist', 1e6, 'total', 'estrada'],
    ['pontos_100m', 4, 'Cem milhões', 'Some 100 milhões de pontos em todas as corridas.', 75, 'pontos', 1e8, 'total', 'trofeu'],
    ['pontos_1b', 4, 'Bilionário', 'Some 1 bilhão de pontos em todas as corridas.', 100, 'pontos', 1e9, 'total', 'coroa']
  ].map(([id, nivel, nome, descricao, xp, metrica, alvo, escopo, icone], i) => ({ id, ordem: i + 1, nivel, nome, descricao, xp, metrica, alvo, escopo, icone }));
  const NIVEIS = ['', 'Bronze', 'Prata', 'Ouro', 'Lendárias'];
  const ICONES = {
    chave: '<circle cx="8" cy="8" r="4.5"/><path d="m11.3 11.3 8.7 8.7M16.300 16.300l2.700-2.700M13.500 13.500l2-2"/>',
    estrada: '<path d="M8 3 4 21M16 3l4 18M12 4v3M12 10.500v3M12 17v3"/>',
    drift: '<path d="M4 21C4 13 9 8 17 8M10 21c0-4 3-7 8-7"/><path d="m14 4 4.500 4-4.500 4"/>',
    giro: '<path d="M19.500 13a7.500 7.500 0 1 1-2.200-6.300L20 9"/><path d="M20.500 3.500V9H15"/>',
    flip: '<path d="M3.500 11c2-4.500 15-4.500 17 0M20.500 13c-2 4.500-15 4.500-17 0"/><path d="m21.500 6-1 5-4.800-1M2.500 18l1-5 4.800 1"/>',
    back: '<path d="M19 17A7.500 7.500 0 1 0 5 13"/><path d="m1.800 10 3.200 4 4-3"/><path d="M9 21h6"/>',
    rampa: '<path d="M3 19.500h12V9z"/><path d="m16 5.500 4.500-2.500M18 10l3.500-.8"/>',
    estrela: '<path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>',
    vezes: '<path d="M6 6l12 12M18 6 6 18"/>',
    alvo: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.300"/><circle cx="12" cy="12" r=".6"/>',
    muro: '<path d="M3 5.500h18v13H3zM3 12h18M9 5.500V12M15 12v6.500"/>',
    quase: '<path d="M9 4v16M15 4v16M2.500 12h3M18.500 12h3"/>',
    carro: '<path d="M4 17v-5l2.200-6h11.600L20 12v5zM4 12h16"/><path d="M6.500 17v2.500M17.500 17v2.500"/>',
    fogo: '<path d="M12.500 3c.5 4 5.500 6 5.500 11a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500.3 1.500 1 2.300 2 2.500-.5-3 .7-6.500 2.500-9z"/>',
    espiral: '<path d="M12 12.500a1.800 1.800 0 1 1 1.800-2c0 2.800-2.300 4.500-5 4.500S4 12.700 4 9.500 7.300 3 12 3s8.500 3.700 8.500 8.700S16.800 21 11 21"/>',
    abismo: '<path d="M3 11h5v10M21 11h-5v10"/><path d="M6 6.500C8.500 3 15.500 3 18 6.500M18.500 3v4h-4"/>',
    duplo: '<path d="m5 12.500 7-7 7 7M5 19.500l7-7 7 7"/>',
    tandem: '<rect x="3.500" y="4" width="7" height="14" rx="2" transform="rotate(-10 7 11)"/><rect x="13.500" y="6" width="7" height="14" rx="2" transform="rotate(-10 17 13)"/>',
    raio: '<path d="M13.500 2.500 5 13.500h6l-1 8 9-11.500h-6z"/>',
    mundo: '<path d="m2 19.500 7-11.500 4 6.500 2.200-3L22 19.500z"/><circle cx="17" cy="6" r="2.200"/>',
    loop: '<path d="M2.500 19H9c6 0 9.500-4 9.500-8.500a5.700 5.700 0 0 0-11.400 0C7.100 15 10 19 16 19h5.500"/>',
    escudo: '<path d="m12 3 7.500 2.800V12c0 4.500-3.200 7.500-7.500 9-4.300-1.500-7.500-4.500-7.500-9V5.800z"/><path d="m8.500 12 2.500 2.500 4.500-5"/>',
    trofeu: '<path d="M7.500 4h9v6a4.500 4.500 0 0 1-9 0zM12 14.500V18M8 20.500h8"/><path d="M7.500 5.500H4c0 3.500 1.200 5 3.700 5.300M16.500 5.500H20c0 3.500-1.200 5-3.700 5.300"/>',
    coroa: '<path d="M4.500 18.500h15l1.500-10.500-5 4-4-7.500L8 12 3 8z"/>'
  };
  const MEDIDAS = ['corridas', 'dist', 'pontos', 'drift', 'giros', 'flips', 'backs', 'duplos', 'combos', 'triplos', 'saltos', 'arcos', 'loops', 'moinhos', 'abismos', 'pontes', 'quase', 'tandens', 'clips', 'perfeitos', 'muros', 'mult', 'vel', 'limpo', 'biomas', 'salto_m', 'veiculos'];
  const SOMA = new Set(['corridas', 'dist', 'pontos', 'drift', 'giros', 'flips', 'backs', 'duplos', 'combos', 'triplos', 'saltos', 'arcos', 'loops', 'moinhos', 'abismos', 'pontes', 'quase', 'tandens', 'clips', 'perfeitos', 'muros']);
  const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  let lista = LISTA, liga = {}, dono = null, est = null, raras = null, daCorrida = [], filtro = 'todas';

  // ---- Progresso guardado no navegador, separado por jogador; o que era do visitante passa para o nome escolhido
  const chave = n => 'mdrift.conquistas.' + (n || 'visitante').toLowerCase(), vazio = () => ({ feitas: {}, tot: {}, mel: {}, veic: [] });
  const le = n => { try { const v = JSON.parse(localStorage.getItem(chave(n))); return v && v.feitas ? { ...vazio(), ...v } : null; } catch { return null; } };
  const grava = () => { try { localStorage.setItem(chave(dono), JSON.stringify(est)); } catch {} };
  function abreEstado() {
    const n = Ranking.nome || ''; if (est && n === dono) return; const antes = dono; dono = n; est = le(n);
    if (!est && n && !antes) { est = le(''); try { localStorage.removeItem(chave('')); } catch {} }
    if (!est) { est = vazio(); const r = !n || !antes ? liga.recorde?.() : null; if (r) { est.mel = { pontos: r.pts | 0, dist: r.dist | 0 }; } } // quem já jogava começa com o recorde
    raras = null;
  }
  const valor = (q, r) => q.metrica === 'veiculos' ? Math.max(est.veic.length, est.tot.veiculos || 0) : q.escopo === 'total' ? (est.tot[q.metrica] || 0) + (r && SOMA.has(q.metrica) ? r[q.metrica] || 0 : 0) : Math.max(est.mel[q.metrica] || 0, r?.[q.metrica] || 0);
  function confere(r) { const n = []; for (const q of lista) if (!est.feitas[q.id] && valor(q, r) >= q.alvo) { est.feitas[q.id] = Date.now(); n.push(q); } return n; }

  // ---- Durante a corrida: r são os números dela até agora
  function passo(r) { abreEstado(); usaVeiculo(r); const n = confere({ ...r, corridas: 0 }); if (n.length) { daCorrida.push(...n); grava(); n.forEach(mostra); conta(); } }
  const usaVeiculo = r => { if (r.veiculo && r.dist >= 200 && !est.veic.includes(r.veiculo)) est.veic.push(r.veiculo); };
  function fecha(r) { // fim da corrida: soma tudo e devolve as conquistas dela
    abreEstado(); usaVeiculo(r); const n = confere({ ...r, corridas: 1 }); for (const k of MEDIDAS) { const v = k === 'corridas' ? 1 : r[k] || 0; if (SOMA.has(k)) est.tot[k] = (est.tot[k] || 0) + v; est.mel[k] = Math.max(est.mel[k] || 0, v); }
    grava(); n.forEach(mostra); conta(); const t = daCorrida.concat(n); daCorrida = []; return t;
  }
  const comeca = () => { daCorrida = []; };

  // ---- Banco: junta o que está lá com o que está aqui. O servidor refaz a conta e devolve o que valeu
  function junta(d, calado) {
    if (!d || d.erro) return; abreEstado();
    if (Array.isArray(d.lista) && d.lista.length) { const v = d.lista.filter(q => MEDIDAS.includes(q.metrica) && q.alvo > 0 && q.nome); if (v.length) { lista = v.map(q => ({ ...q, alvo: +q.alvo })).sort((a, b) => a.nivel - b.nivel || a.ordem - b.ordem); raras = Object.fromEntries(v.map(q => [q.id, q.tem])); } }
    const novas = []; for (const id in d.feitas || {}) { if (!est.feitas[id]) { const q = lista.find(q => q.id === id); if (q) novas.push(q); } est.feitas[id] = Math.min(est.feitas[id] || Infinity, Date.parse(d.feitas[id]) || Date.now()); }
    for (const [de, em] of [['totais', 'tot'], ['melhores', 'mel']]) for (const k in d[de] || {}) if (MEDIDAS.includes(k)) est[em][k] = Math.max(est[em][k] || 0, +d[de][k] || 0);
    for (const v of d.veiculos || []) if (!est.veic.includes(v)) est.veic.push(v);
    novas.push(...confere()); grava(); conta(); if (!$('conquistas').hidden) pinta(); if (!calado) resume(novas); return novas;
  }
  // Ao abrir o jogo ou trocar de conta: libera de uma vez o que o jogador já tinha feito
  async function sinc() { abreEstado(); const n = confere(); if (n.length) grava(); conta(); const d = Ranking.ligado ? await Ranking.conquistas() : null, m = junta(d, true) || []; if (dono === (Ranking.nome || '')) resume(n.concat(m)); }
  function resume(n) { if (!n.length) return; if (n.length < 3) return n.forEach(mostra); mostra({ nivel: Math.max(...n.map(q => q.nivel)), icone: 'trofeu', titulo: 'Pelo que você já jogou', nome: `${n.length} conquistas`, xp: n.reduce((a, q) => a + q.xp, 0) }); }

  // ---- Aviso: a medalha aparece, abre em uma faixa e se recolhe. Um de cada vez
  const fila = []; let ocupado = false; const espera = ms => new Promise(r => setTimeout(r, ms));
  const medalha = q => { const m = el('i', 'medalha n' + q.nivel); m.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[q.icone] || ICONES.estrela}</svg>`; return m; };
  function mostra(q) { fila.push(q); if (!ocupado) roda(); }
  async function roda() {
    ocupado = true;
    while (fila.length) {
      const q = fila.shift(), c = $('conq'), t = el('div'); t.append(el('small', '', q.titulo || 'Conquista desbloqueada'), el('b', '', q.nome)); c.replaceChildren(medalha(q), t, el('em', '', `+${q.xp} XP`));
      c.hidden = false; c.className = ''; void c.offsetWidth; c.classList.add('on'); liga.som?.(q.nivel); await espera(420); c.classList.add('abre'); await espera(fila.length > 1 ? 2100 : 3600);
      c.classList.remove('abre'); await espera(330); c.classList.remove('on'); await espera(240); c.hidden = true;
    }
    ocupado = false;
  }

  // ---- Página
  const nf = new Intl.NumberFormat('pt-BR'), um = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }), corta = (v, d) => Math.floor(v / d * 10) / 10;
  const num = n => n >= 1e9 ? um.format(corta(n, 1e9)) + ' bi' : n >= 1e6 ? um.format(corta(n, 1e6)) + ' mi' : n >= 1e5 ? um.format(corta(n, 1e3)) + ' mil' : nf.format(Math.floor(n));
  const lido = (q, v) => q.metrica === 'dist' || q.metrica === 'limpo' ? q.alvo > 2e4 ? num(v / 1000) + ' km' : num(v) + ' m' : q.metrica === 'drift' ? num(v) + ' s' : q.metrica === 'vel' ? num(v) + ' km/h' : q.metrica === 'mult' ? '×' + num(v) : num(v);
  const feitas = () => lista.filter(q => est.feitas[q.id]);
  function conta() { const n = $('nconq'); if (n && est) n.textContent = `${feitas().length}/${lista.length}`; }
  function cartao(q) {
    const f = est.feitas[q.id], v = Math.min(valor(q), q.alvo), li = el('li', f ? 'feita' : ''), t = el('div'), x = el('span', 'xp', q.xp + ' XP'); t.append(el('b', '', q.nome), el('p', '', q.descricao));
    if (f) { const p = raras?.[q.id]; t.append(el('small', '', `Desbloqueada em ${new Date(f).toLocaleDateString('pt-BR')}${p != null ? `. ${p < 1 ? 'Menos de 1' : Math.round(p)}% dos pilotos têm` : ''}`)); }
    else if (q.alvo > 1) { const b = el('span', 'barra'), i = el('i'); i.style.width = v / q.alvo * 100 + '%'; b.append(i); t.append(b, el('small', '', `${lido(q, v)} de ${lido(q, q.alvo)}`)); }
    li.append(medalha(q), t, x); return li;
  }
  function pinta() {
    const F = feitas(), xp = a => a.reduce((s, q) => s + q.xp, 0), tudo = xp(lista); $('cqtot').textContent = `${F.length} de ${lista.length}`; $('cqxp').textContent = `${nf.format(xp(F))} de ${nf.format(tudo)} XP`; $('cqbar').style.width = xp(F) / tudo * 100 + '%';
    for (const b of document.querySelectorAll('#cqfil button')) { b.classList.toggle('on', b.dataset.f === filtro); b.setAttribute('aria-pressed', b.dataset.f === filtro); }
    const cab = [], bloco = (t, n, L) => { if (!L.length) return; const h = el('h3', '', t); if (n) h.append(el('small', '', n)); const u = el('ul'); u.append(...L.map(cartao)); cab.push(h, u); };
    if (filtro === 'todas') bloco('Mais perto de desbloquear', '', lista.filter(q => !est.feitas[q.id] && q.alvo > 1 && valor(q) > 0).sort((a, b) => valor(b) / b.alvo - valor(a) / a.alvo).slice(0, 3));
    for (let n = 1; n < 5; n++) { const T = lista.filter(q => q.nivel === n), L = T.filter(q => filtro === 'todas' || !!est.feitas[q.id] === (filtro === 'feitas')); bloco(NIVEIS[n], `${T.filter(q => est.feitas[q.id]).length} de ${T.length}`, L); }
    if (!cab.length) cab.push(el('p', 'nada', filtro === 'feitas' ? 'Nenhuma ainda. A primeira sai na sua próxima corrida.' : 'Você desbloqueou todas.')); $('cqlista').replaceChildren(...cab);
  }
  async function abre() { abreEstado(); filtro = 'todas'; $('conquistas').hidden = false; pinta(); $('cqlista').scrollTop = 0; $('cqfecha').focus({ preventScroll: true }); if (Ranking.ligado) junta(await Ranking.conquistas()); }
  const fechaPag = () => { $('conquistas').hidden = true; }, rola = d => $('cqlista').scrollBy({ top: d, behavior: 'smooth' });
  document.addEventListener('DOMContentLoaded', () => { for (const b of document.querySelectorAll('#cqfil button')) b.onclick = () => { filtro = b.dataset.f; pinta(); $('cqlista').scrollTop = 0; }; });
  return { LISTA, ICONES, NIVEIS, get lista() { return lista; }, get estado() { return est; }, liga: o => { liga = o; }, comeca, passo, fecha, junta, sinc, abre, fechaPag, rola, mostra, medalha };
})();
