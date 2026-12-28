-- Ranking do Mustang Drift. As tabelas ficam fechadas: o jogo só usa as quatro funções abaixo.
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
  from (select * from (select distinct on (p.jogador) j.nome, p.pontos, p.mapa, p.criado from public.pontuacoes p join public.jogadores j on j.id = p.jogador order by p.jogador, p.pontos desc, p.criado) m order by m.pontos desc, m.criado limit 5) t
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
