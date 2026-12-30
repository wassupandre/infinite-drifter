-- Ranking do Infinite Drifter. As tabelas ficam fechadas: o jogo só usa as quatro funções abaixo.
create table public.jogadores (
  id bigint generated always as identity primary key,
  nome text not null,
  chave bytea not null unique,            -- resumo (sha256) da chave guardada no navegador do jogador
  criado timestamptz not null default now(),
  corrida uuid, corrida_mapa text, corrida_em timestamptz
);
create unique index jogadores_nome_unico on public.jogadores (lower(nome));

create table public.pontuacoes (
  id bigint generated always as identity primary key,
  jogador bigint not null references public.jogadores on delete cascade,
  corrida uuid not null unique,
  mapa text not null check (mapa in ('deserto', 'selva', 'gelo')),
  pontos integer not null check (pontos >= 0),
  distancia integer not null check (distancia >= 0),
  criado timestamptz not null default now()
);
create index pontuacoes_por_jogador on public.pontuacoes (jogador, pontos desc);

alter table public.jogadores enable row level security;
alter table public.pontuacoes enable row level security;
revoke all on public.jogadores, public.pontuacoes from anon, authenticated;

-- Cria o jogador; o nome é único, sem diferenciar maiúsculas
create function public.registra_jogador(p_nome text) returns json
language plpgsql security definer set search_path = '' as $$
declare v_nome text := regexp_replace(btrim(coalesce(p_nome, '')), '\s+', ' ', 'g'); v_chave text := gen_random_uuid()::text || gen_random_uuid()::text;
begin
  if v_nome !~ '^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _.-]{3,16}$' then return json_build_object('erro', 'nome_invalido'); end if;
  insert into public.jogadores (nome, chave) values (v_nome, sha256(convert_to(v_chave, 'UTF8')));
  return json_build_object('nome', v_nome, 'chave', v_chave);
exception when unique_violation then return json_build_object('erro', 'nome_em_uso');
end $$;

-- Marca no servidor a hora em que a corrida começou
create function public.abre_corrida(p_chave text, p_mapa text) returns json
language plpgsql security definer set search_path = '' as $$
declare v uuid := gen_random_uuid();
begin
  if p_mapa is null or p_mapa not in ('deserto', 'selva', 'gelo') then return json_build_object('erro', 'mapa'); end if;
  update public.jogadores set corrida = v, corrida_mapa = p_mapa, corrida_em = now() where chave = sha256(convert_to(p_chave, 'UTF8'));
  if not found then return json_build_object('erro', 'jogador'); end if;
  return json_build_object('corrida', v);
end $$;

-- Cinco melhores no geral: a melhor pontuação de cada jogador
create function public.ranking_geral() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nome', t.nome, 'pontos', t.pontos, 'mapa', t.mapa) order by t.pontos desc, t.criado), '[]'::json)
  from (select * from (select distinct on (p.jogador) j.nome, p.pontos, p.mapa, p.criado from public.pontuacoes p join public.jogadores j on j.id = p.jogador order by p.jogador, p.pontos desc, p.criado) m order by m.pontos desc, m.criado limit 10) t
$$;

-- Grava a corrida aberta, se os números couberem no tempo que ela durou
create function public.salva_corrida(p_chave text, p_corrida uuid, p_pontos integer, p_distancia integer) returns json
language plpgsql security definer set search_path = '' as $$
declare j public.jogadores; s double precision; v_melhor integer; v_em timestamptz; v_pos bigint;
begin
  select * into j from public.jogadores where chave = sha256(convert_to(p_chave, 'UTF8')) for update;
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

revoke execute on function public.registra_jogador(text), public.abre_corrida(text, text), public.ranking_geral(), public.salva_corrida(text, uuid, integer, integer) from public, authenticated;
grant execute on function public.registra_jogador(text), public.abre_corrida(text, text), public.ranking_geral(), public.salva_corrida(text, uuid, integer, integer) to anon;


-- Reforço: a corrida é acompanhada do começo ao fim, em marcas a cada 10 s, e os cadastros têm limite por endereço
alter table public.jogadores add column marca_em timestamptz, add column marca_pontos integer, add column marca_distancia integer, add column marca_tempo double precision;
alter table public.pontuacoes add column segundos integer, add column veiculo text;
alter table public.jogadores add column corrida_veiculo text;
create table public.cadastros (origem bytea not null, em timestamptz not null default now()); -- resumo do endereço de rede, apagado em um dia
create index cadastros_origem on public.cadastros (origem, em);
alter table public.cadastros enable row level security;
revoke all on public.cadastros from anon, authenticated;

create or replace function public.registra_jogador(p_nome text) returns json
language plpgsql security definer set search_path = '' as $$
declare v_nome text := regexp_replace(btrim(coalesce(p_nome, '')), '\s+', ' ', 'g'); v_chave text := gen_random_uuid()::text || gen_random_uuid()::text;
  h json := nullif(current_setting('request.headers', true), '')::json; v_origem bytea;
begin
  if v_nome !~ '^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _.-]{3,16}$' or v_nome !~ '[A-Za-zÀ-ÖØ-öø-ÿ0-9]' then return json_build_object('erro', 'nome_invalido'); end if;
  if h is not null then
    v_origem := sha256(convert_to(coalesce(h->>'cf-connecting-ip', h->>'x-forwarded-for', 'sem'), 'UTF8'));
    delete from public.cadastros where em < now() - interval '1 day';
    if (select count(*) from public.cadastros where origem = v_origem and em > now() - interval '1 hour') >= 15 then return json_build_object('erro', 'muitos'); end if;
    insert into public.cadastros (origem) values (v_origem);
  end if;
  insert into public.jogadores (nome, chave) values (v_nome, sha256(convert_to(v_chave, 'UTF8')));
  return json_build_object('nome', v_nome, 'chave', v_chave);
exception when unique_violation then return json_build_object('erro', 'nome_em_uso');
end $$;

drop function public.abre_corrida(text, text);
create function public.abre_corrida(p_chave text, p_mapa text, p_veiculo text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare v uuid := gen_random_uuid();
begin
  if p_mapa is null or p_mapa not in ('deserto', 'selva', 'gelo') then return json_build_object('erro', 'mapa'); end if;
  update public.jogadores set corrida = v, corrida_mapa = p_mapa, corrida_veiculo = case when p_veiculo ~ '^[a-z0-9]{2,12}$' then p_veiculo end, corrida_em = now(), marca_em = now(), marca_pontos = 0, marca_distancia = 0, marca_tempo = 0 where chave = sha256(convert_to(p_chave, 'UTF8'));
  if not found then return json_build_object('erro', 'jogador'); end if;
  return json_build_object('corrida', v);
end $$;

-- Interna: o avanço desde a última marca cabe no tempo que passou? Devolve o tempo de corrida acumulado, ou nulo se for impossível.
-- Um intervalo sem marcas vale no máximo 45 s, então não adianta abrir a corrida e esperar.
-- (até a meia-noite de 28/12/2026 aceita corridas sem marcas, da versão anterior do site)
create function public.confere_avanco(j public.jogadores, p_pontos integer, p_distancia integer) returns double precision
language plpgsql stable set search_path = '' as $$
declare s double precision := least(extract(epoch from now() - j.marca_em), case when j.marca_tempo = 0 and now() < timestamptz '2026-12-29 00:00-03' then 1200 else 45 end); t double precision := j.marca_tempo + s;
begin
  if p_pontos is null or p_distancia is null or p_pontos < 0 or p_distancia < j.marca_distancia
    or p_distancia - j.marca_distancia > s * 85 + 40                     -- velocidade
    -- o multiplicador do combo não tem teto: cresce com o tempo, então o máximo possível cresce com o quadrado dele
    or p_pontos - j.marca_pontos > (p_distancia - j.marca_distancia) * 10.0 + s * (7000 + 1200 * t) + 20000 -- rajada
    or p_pontos > p_distancia * 200.0 + 3.0 * p_distancia * p_distancia + 20000 -- pontos por metro
    or p_pontos > p_distancia * 10.0 + t * 7000 + 600 * t * t + 25000    -- ritmo da corrida inteira
  then return null; end if;
  return t;
end $$;

create function public.marca_corrida(p_chave text, p_corrida uuid, p_pontos integer, p_distancia integer) returns json
language plpgsql security definer set search_path = '' as $$
declare j public.jogadores; t double precision;
begin
  select * into j from public.jogadores where chave = sha256(convert_to(p_chave, 'UTF8')) for update;
  if not found or p_corrida is null or j.corrida is distinct from p_corrida then return json_build_object('erro', 'corrida'); end if;
  if now() - j.marca_em < interval '3 seconds' then return json_build_object('erro', 'cedo'); end if;
  t := public.confere_avanco(j, p_pontos, p_distancia);
  if t is null then update public.jogadores set corrida = null where id = j.id; return json_build_object('erro', 'invalida'); end if; -- corrida anulada
  update public.jogadores set marca_em = now(), marca_pontos = p_pontos, marca_distancia = p_distancia, marca_tempo = t where id = j.id;
  return json_build_object('ok', true);
end $$;

create or replace function public.salva_corrida(p_chave text, p_corrida uuid, p_pontos integer, p_distancia integer) returns json
language plpgsql security definer set search_path = '' as $$
declare j public.jogadores; t double precision; v_melhor integer; v_em timestamptz; v_pos bigint;
begin
  select * into j from public.jogadores where chave = sha256(convert_to(p_chave, 'UTF8')) for update;
  if not found then return json_build_object('erro', 'jogador'); end if;
  if not exists (select 1 from public.pontuacoes where corrida = p_corrida and jogador = j.id) then -- reenvio da mesma corrida não duplica
    if p_corrida is null or j.corrida is distinct from p_corrida then return json_build_object('erro', 'corrida'); end if;
    t := public.confere_avanco(j, p_pontos, p_distancia); update public.jogadores set corrida = null where id = j.id;
    if t is null then return json_build_object('erro', 'invalida'); end if;
    insert into public.pontuacoes (jogador, corrida, mapa, pontos, distancia, segundos, veiculo) values (j.id, p_corrida, j.corrida_mapa, p_pontos, p_distancia, round(t), j.corrida_veiculo);
  end if;
  select pontos, criado into v_melhor, v_em from public.pontuacoes where jogador = j.id order by pontos desc, criado limit 1;
  select 1 + count(*) into v_pos from (select distinct on (p.jogador) p.jogador, p.pontos, p.criado from public.pontuacoes p where p.jogador <> j.id order by p.jogador, p.pontos desc, p.criado) o where o.pontos > v_melhor or (o.pontos = v_melhor and o.criado < v_em);
  return json_build_object('posicao', v_pos, 'melhor', v_melhor, 'ranking', public.ranking_geral());
end $$;

create or replace function public.ranking_geral() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('nome', t.nome, 'pontos', t.pontos, 'mapa', t.mapa, 'veiculo', t.veiculo) order by t.pontos desc, t.criado), '[]'::json)
  from (select * from (select distinct on (p.jogador) j.nome, p.pontos, p.mapa, p.veiculo, p.criado from public.pontuacoes p join public.jogadores j on j.id = p.jogador order by p.jogador, p.pontos desc, p.criado) m order by m.pontos desc, m.criado limit 10) t
$$;

revoke execute on function public.abre_corrida(text, text, text) from public, authenticated;
grant execute on function public.abre_corrida(text, text, text) to anon;
revoke execute on function public.confere_avanco(public.jogadores, integer, integer) from public, anon, authenticated;
revoke execute on function public.marca_corrida(text, uuid, integer, integer) from public, authenticated;
grant execute on function public.marca_corrida(text, uuid, integer, integer) to anon;
