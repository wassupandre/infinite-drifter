// Ranking online (Supabase). Sem endereço e chave abaixo, o jogo funciona normalmente, só que sem ranking.
// A chave é a pública (publishable). Nunca coloque aqui a chave secreta nem a senha do banco.
window.Ranking = (() => {
  const URL_SUPABASE = 'https://mhlqqcfwgxjlqaxnhkdn.supabase.co', CHAVE_PUBLICA = 'sb_publishable_gUGiLitu1_S6okpYZZPjrA_Jy2at9xN';
  const url = window.RANKING_TESTE?.url ?? URL_SUPABASE, chave = window.RANKING_TESTE?.chave ?? CHAVE_PUBLICA, GUARDA = 'mdrift.jogador';
  let eu = null, corrida = null, semVeiculo = false, fila = Promise.resolve(); // fila: a corrida nova só abre depois que a anterior foi gravada
  try { eu = JSON.parse(localStorage.getItem(GUARDA)); } catch {}
  const guarda = v => { eu = v; try { v ? localStorage.setItem(GUARDA, JSON.stringify(v)) : localStorage.removeItem(GUARDA); } catch {} };
  async function chama(f, corpo = {}, tentativas = 1) {
    for (let i = 0; ; i++) try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
      try { const r = await fetch(`${url}/rest/v1/rpc/${f}`, { method: 'POST', headers: { apikey: chave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: c.signal, keepalive: true }); if (r.status === 404) return { erro: 'antiga' }; if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
    } catch (e) { if (i + 1 >= tentativas) return { erro: 'conexao' }; await new Promise(k => setTimeout(k, 1500)); }
  }
  return {
    get ligado() { return !!(url && chave) && !/claude/.test(location.hostname); }, get nome() { return eu?.nome || ''; },
    async registra(nome) { const r = await chama('registra_jogador', { p_nome: nome }); if (r.chave) guarda({ nome: r.nome, chave: r.chave }); return r; },
    // Se o banco ainda não guarda o veículo, abre a corrida sem ele
    abre(mapa, veiculo) { const k = eu?.chave, simples = () => chama('abre_corrida', { p_chave: k, p_mapa: mapa }, 2); corrida = this.ligado && k ? fila.then(async () => { if (semVeiculo) return simples(); const r = await chama('abre_corrida', { p_chave: k, p_mapa: mapa, p_veiculo: veiculo }, 2); return r.erro === 'antiga' ? (semVeiculo = true, simples()) : r; }) : null; corrida?.then(r => { if (r.erro === 'jogador') guarda(null); }); },
    // A cada 10 s o servidor confere se o avanço cabe no tempo que passou
    marca(pontos, distancia) { const c = corrida, k = eu?.chave; if (c && k) c.then(r => r.corrida && c === corrida && chama('marca_corrida', { p_chave: k, p_corrida: r.corrida, p_pontos: pontos, p_distancia: distancia })); },
    async fecha(pontos, distancia) { const c = corrida; corrida = null; if (!c || !eu) return { erro: 'sem_corrida' }; const k = eu.chave, envio = c.then(r => r.corrida ? chama('salva_corrida', { p_chave: k, p_corrida: r.corrida, p_pontos: pontos, p_distancia: distancia }, 3) : r); fila = envio; return envio; },
    async lista() { const r = await chama('ranking_geral'); return Array.isArray(r) ? { ranking: r } : r; }
  };
})();
