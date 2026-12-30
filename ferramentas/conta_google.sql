-- Conta Google opcional: liga um jogador a uma conta e deixa usar o mesmo nome em vários aparelhos.
-- O jogo só usa o login para receber uma chave de aparelho; nenhum e-mail é copiado para as tabelas do jogo.
alter table public.jogadores add column conta uuid unique references auth.users on delete set null;
create table public.acessos (chave bytea primary key, jogador bigint not null references public.jogadores on delete cascade, em timestamptz not null default now()); -- chaves dos outros aparelhos (só o resumo)
create index acessos_jogador on public.acessos (jogador, em);
alter table public.acessos enable row level security;
revoke all on public.acessos from anon, authenticated;

-- Interna: de quem é esta chave de aparelho?
create or replace function public.quem(p_chave text) returns bigint
language sql stable security definer set search_path = '' as $$
  select id from public.jogadores where chave = sha256(convert_to(p_chave, 'UTF8'))
  union all select jogador from public.acessos where chave = sha256(convert_to(p_chave, 'UTF8')) limit 1
$$;
revoke execute on function public.quem(text) from public, anon, authenticated;

-- Entrar com a conta. Conta já ligada: devolve o jogador dela com uma chave nova para este aparelho.
-- Conta nova: liga o jogador deste aparelho (p_chave) ou cria um com p_nome.
create function public.entra_conta(p_chave text default null, p_nome text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare v_conta uuid := auth.uid(); j public.jogadores; v_chave text := gen_random_uuid()::text || gen_random_uuid()::text; r json;
begin
  if v_conta is null then return json_build_object('erro', 'sessao'); end if;
  perform pg_advisory_xact_lock(hashtextextended(v_conta::text, 0)); -- dois cliques ao mesmo tempo não criam dois jogadores
  select * into j from public.jogadores where conta = v_conta;
  if found then
    insert into public.acessos (chave, jogador) values (sha256(convert_to(v_chave, 'UTF8')), j.id);
    delete from public.acessos where jogador = j.id and chave not in (select chave from public.acessos where jogador = j.id order by em desc limit 10); -- no máximo 10 aparelhos
    return json_build_object('nome', j.nome, 'chave', v_chave);
  end if;
  if p_chave is not null then
    update public.jogadores set conta = v_conta where id = public.quem(p_chave) and conta is null returning * into j;
    if found then return json_build_object('nome', j.nome, 'chave', p_chave); end if;
  end if;
  if p_nome is null then return json_build_object('erro', 'sem_nome'); end if;
  r := public.registra_jogador(p_nome);
  if r->>'chave' is null then return r; end if;
  update public.jogadores set conta = v_conta where id = public.quem(r->>'chave');
  return r;
end $$;
revoke execute on function public.entra_conta(text, text) from public, anon, authenticated;
grant execute on function public.entra_conta(text, text) to authenticated;

-- Sair: a chave deste aparelho deixa de valer. Só vale para jogador com conta, que consegue entrar de novo
create function public.sai_conta(p_chave text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.acessos where chave = sha256(convert_to(p_chave, 'UTF8'));
  update public.jogadores set chave = sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')) where chave = sha256(convert_to(p_chave, 'UTF8')) and conta is not null;
  return json_build_object('ok', true);
end $$;
revoke execute on function public.sai_conta(text) from public, anon, authenticated;
grant execute on function public.sai_conta(text) to anon;

-- As funções da corrida passam a aceitar a chave de qualquer aparelho do jogador
create or replace function public.abre_corrida(p_chave text, p_mapa text) returns json
language plpgsql security definer set search_path = '' as $$
declare v uuid := gen_random_uuid();
begin
  if p_mapa is null or p_mapa not in ('deserto', 'selva', 'gelo') then return json_build_object('erro', 'mapa'); end if;
  update public.jogadores set corrida = v, corrida_mapa = p_mapa, corrida_em = now() where id = public.quem(p_chave);
  if not found then return json_build_object('erro', 'jogador'); end if;
  return json_build_object('corrida', v);
end $$;

create or replace function public.salva_corrida(p_chave text, p_corrida uuid, p_pontos integer, p_distancia integer) returns json
language plpgsql security definer set search_path = '' as $$
declare j public.jogadores; s double precision; v_melhor integer; v_em timestamptz; v_pos bigint;
begin
  select * into j from public.jogadores where id = public.quem(p_chave) for update;
  if not found then return json_build_object('erro', 'jogador'); end if;
  if not exists (select 1 from public.pontuacoes where corrida = p_corrida and jogador = j.id) then -- reenvio da mesma corrida não duplica
    if p_corrida is null or j.corrida is distinct from p_corrida then return json_build_object('erro', 'corrida'); end if;
    s := extract(epoch from now() - j.corrida_em);
    if p_pontos is null or p_distancia is null or p_pontos < 0 or p_distancia < 0 or p_distancia > s * 80 + 60 or p_pontos > p_distancia * 10.0 + s * 6000 + 20000 then return json_build_object('erro', 'invalida'); end if;
    insert into public.pontuacoes (jogador, corrida, mapa, pontos, distancia) values (j.id, p_corrida, j.corrida_mapa, p_pontos, p_distancia);
    update public.jogadores set corrida = null where id = j.id;
  end if;
  select pontos, criado into v_melhor, v_em from public.pontuacoes where jogador = j.id order by pontos desc, criado limit 1;
  select 1 + count(*) into v_pos from (select distinct on (p.jogador) p.jogador, p.pontos, p.criado from public.pontuacoes p where p.jogador <> j.id order by p.jogador, p.pontos desc, p.criado) o where o.pontos > v_melhor or (o.pontos = v_melhor and o.criado < v_em);
  return json_build_object('posicao', v_pos, 'melhor', v_melhor, 'ranking', public.ranking_geral());
end $$;
