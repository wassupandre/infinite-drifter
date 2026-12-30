// Ranking online (Supabase). Sem endereço e chave abaixo, o jogo funciona normalmente, só que sem ranking.
// A chave é a pública (publishable). Nunca coloque aqui a chave secreta nem a senha do banco.
window.Ranking = (() => {
  const URL_SUPABASE = 'https://mhlqqcfwgxjlqaxnhkdn.supabase.co', CHAVE_PUBLICA = 'sb_publishable_gUGiLitu1_S6okpYZZPjrA_Jy2at9xN';
  const url = window.RANKING_TESTE?.url ?? URL_SUPABASE, chave = window.RANKING_TESTE?.chave ?? CHAVE_PUBLICA, GUARDA = 'mdrift.jogador', IDA = 'mdrift.login', VISITA = 'mdrift.visitante';
  let eu = null, corrida = null, semVeiculo = false, semConquistas = false, fila = Promise.resolve(); // fila: a corrida nova só abre depois que a anterior foi gravada
  try { eu = JSON.parse(localStorage.getItem(GUARDA)); } catch {}
  const guarda = v => { eu = v; try { v ? localStorage.setItem(GUARDA, JSON.stringify(v)) : localStorage.removeItem(GUARDA); } catch {} };
  // ---- Conta Google (opcional). O login serve só para receber a chave deste aparelho: o acesso é encerrado em seguida e nada dele fica guardado
  const le = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, poe = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch {} };
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), aqui = () => location.origin + location.pathname; let acesso = null; // acesso: só na memória, entre o login e a escolha do nome
  async function pede(caminho, corpo, token) { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(url + caminho, { method: corpo ? 'POST' : 'GET', headers: { apikey: chave, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: corpo && JSON.stringify(corpo), signal: c.signal }); let j = null; try { j = await r.json(); } catch {} return { ok: r.ok, status: r.status, j }; } catch { return { ok: false, status: 0 }; } finally { clearTimeout(t); } }
  async function entra(nome) {
    const r = await pede('/rest/v1/rpc/entra_conta', { p_chave: eu?.chave ?? null, p_nome: nome ?? null }, acesso), v = r.ok ? r.j : { erro: r.status === 404 ? 'antiga' : r.status === 401 ? 'sessao' : 'conexao' };
    if (v.chave) { if (eu && eu.nome !== v.nome && !eu.conta) poe(VISITA, eu); guarda({ nome: v.nome, chave: v.chave, conta: true }); }
    if (v.chave || v.erro === 'antiga' || v.erro === 'sessao') { pede('/auth/v1/logout?scope=local', {}, acesso); acesso = null; } return v;
  }
  async function chama(f, corpo = {}, tentativas = 1) {
    for (let i = 0; ; i++) try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
      try { const r = await fetch(`${url}/rest/v1/rpc/${f}`, { method: 'POST', headers: { apikey: chave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: c.signal, keepalive: true }); if (r.status === 404) return { erro: 'antiga' }; if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
    } catch (e) { if (i + 1 >= tentativas) return { erro: 'conexao' }; await new Promise(k => setTimeout(k, 1500)); }
  }
  return {
    get ligado() { return !!(url && chave) && !/claude/.test(location.hostname); }, get nome() { return eu?.nome || ''; }, get conta() { return !!eu?.conta; }, get entrando() { return !!acesso; }, // entrando: login feito, falta escolher o nome
    // O botão só aparece quando o Google está ligado no projeto do Supabase e o jogo está aberto por um endereço da web
    async podeGoogle() { if (!this.ligado || !/^https?:$/.test(location.protocol) || !crypto.subtle) return false; const r = await pede('/auth/v1/settings'); return !!r.j?.external?.google; },
    async google() { const v = b64(crypto.getRandomValues(new Uint8Array(48))), d = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))); poe(IDA, { v, t: Date.now() }); location.href = `${url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(aqui())}&code_challenge=${d}&code_challenge_method=s256`; },
    get voltando() { return !!le(IDA) && /[?&#](code|error)=/.test(location.search + location.hash); },
    async volta() { // volta da página do Google: troca o código, que só vale com o segredo guardado neste navegador
      const ida = le(IDA), q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), code = q.get('code'); poe(IDA, null); history.replaceState(null, '', aqui());
      if (!ida || Date.now() - ida.t > 9e5) return { erro: 'sessao' }; if (!code) return { erro: (q.get('error') || h.get('error')) === 'access_denied' ? 'cancelou' : 'sessao' };
      const r = await pede('/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: ida.v }); if (!r.ok || !r.j?.access_token) return { erro: r.status ? 'sessao' : 'conexao' }; acesso = r.j.access_token; return entra(); },
    async sai() { const k = eu?.chave; guarda(le(VISITA)); poe(VISITA, null); if (k) await chama('sai_conta', { p_chave: k }, 2); },
    async registra(nome) { if (acesso) { const r = await entra(nome); if (r.erro !== 'sessao' && r.erro !== 'antiga') return r; } const r = await chama('registra_jogador', { p_nome: nome }); if (r.chave) guarda({ nome: r.nome, chave: r.chave }); return r; },
    // Se o banco ainda não guarda o veículo, abre a corrida sem ele
    abre(mapa, veiculo) { const k = eu?.chave, simples = () => chama('abre_corrida', { p_chave: k, p_mapa: mapa }, 2); corrida = this.ligado && k ? fila.then(async () => { if (semVeiculo) return simples(); const r = await chama('abre_corrida', { p_chave: k, p_mapa: mapa, p_veiculo: veiculo }, 2); return r.erro === 'antiga' ? (semVeiculo = true, simples()) : r; }) : null; corrida?.then(r => { if (r.erro === 'jogador') guarda(null); }); },
    // A cada 10 s o servidor confere se o avanço cabe no tempo que passou
    marca(pontos, distancia) { const c = corrida, k = eu?.chave; if (c && k) c.then(r => r.corrida && c === corrida && chama('marca_corrida', { p_chave: k, p_corrida: r.corrida, p_pontos: pontos, p_distancia: distancia })); },
    // resumo: os números da corrida para as conquistas. Vai depois da pontuação e não atrasa o placar
    async fecha(pontos, distancia, resumo) { const c = corrida; corrida = null; if (!c || !eu) return { erro: 'sem_corrida' }; const k = eu.chave, envio = c.then(async r => { if (!r.corrida) return r; const v = await chama('salva_corrida', { p_chave: k, p_corrida: r.corrida, p_pontos: pontos, p_distancia: distancia }, 3); if (v.posicao && resumo && !semConquistas) chama('salva_resumo', { p_chave: k, p_corrida: r.corrida, p_resumo: resumo }, 2).then(d => { if (d.erro === 'antiga') semConquistas = true; else if (k === eu?.chave) this.aoResumo?.(d); }); return v; }); fila = envio; return envio; },
    async conquistas() { if (semConquistas) return null; const k = eu?.chave, d = await chama('ver_conquistas', { p_chave: k ?? null }); if (d.erro === 'antiga') semConquistas = true; return d.erro || k !== eu?.chave ? null : d; },
    async lista() { const r = await chama('ranking_geral'); return Array.isArray(r) ? { ranking: r } : r; }
  };
})();
