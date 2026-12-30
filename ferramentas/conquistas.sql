-- Conquistas do Infinite Drifter. Só cria coisas novas: não altera jogadores nem pontuações já gravadas.
-- Para mudar nome, texto, meta ou XP, edite a tabela "conquistas" no painel do Supabase. O jogo lê de lá.
-- Para tirar uma conquista do ar sem perder quem já a tem, marque ativa = false.
create table public.conquistas (
  id text primary key check (id ~ '^[a-z0-9_]{2,32}$'),
  ordem smallint not null,
  nivel smallint not null check (nivel between 1 and 4),          -- 1 bronze, 2 prata, 3 ouro, 4 lendária
  nome text not null, descricao text not null,
  xp smallint not null check (xp >= 0),
  metrica text not null,                                          -- o que é medido: dist, pontos, saltos...
  alvo bigint not null check (alvo > 0),
  escopo text not null check (escopo in ('corrida', 'total')),    -- melhor corrida ou soma de todas
  icone text not null default 'estrela',
  ativa boolean not null default true
);
create table public.conquistas_feitas (                           -- quem desbloqueou o quê, quando e em qual corrida
  jogador bigint not null references public.jogadores on delete cascade,
  conquista text not null references public.conquistas on update cascade on delete cascade,
  em timestamptz not null default now(), corrida uuid,
  primary key (jogador, conquista)
);
create index conquistas_feitas_por_conquista on public.conquistas_feitas (conquista);
create table public.progresso (                                   -- somas e melhores marcas de cada jogador
  jogador bigint primary key references public.jogadores on delete cascade,
  totais jsonb not null default '{}', melhores jsonb not null default '{}', veiculos text[] not null default '{}',
  atualizado timestamptz not null default now()
);
alter table public.pontuacoes add column resumo jsonb;            -- números da corrida (saltos, flips...); nulo se ainda não contou
alter table public.conquistas enable row level security;
alter table public.conquistas_feitas enable row level security;
alter table public.progresso enable row level security;
revoke all on public.conquistas, public.conquistas_feitas, public.progresso from anon, authenticated;

insert into public.conquistas (id, ordem, nivel, nome, descricao, xp, metrica, alvo, escopo, icone) values
  ('corridas_1', 1, 1, 'Chave na ignição', 'Termine sua primeira corrida.', 5, 'corridas', 1, 'total', 'chave'),
  ('dist_500', 2, 1, 'Saindo da garagem', 'Ande 500 m em uma corrida.', 5, 'dist', 500, 'corrida', 'estrada'),
  ('drift_10', 3, 1, 'De lado é melhor', 'Some 10 segundos de drift em uma corrida.', 5, 'drift', 10, 'corrida', 'drift'),
  ('giros_1', 4, 1, 'Pião', 'Faça um 360.', 5, 'giros', 1, 'total', 'giro'),
  ('flips_1', 5, 1, 'Virou a mesa', 'Faça um flip.', 5, 'flips', 1, 'total', 'flip'),
  ('backs_1', 6, 1, 'De ponta-cabeça', 'Faça um backflip.', 5, 'backs', 1, 'total', 'back'),
  ('saltos_1', 7, 1, 'Decolagem autorizada', 'Salte uma rampa.', 5, 'saltos', 1, 'total', 'rampa'),
  ('pontos_10k', 8, 1, 'Cinco dígitos', 'Faça 10 mil pontos em uma corrida.', 5, 'pontos', 10000, 'corrida', 'estrela'),
  ('mult_5', 9, 1, 'Esquentando', 'Chegue ao multiplicador ×5.', 5, 'mult', 5, 'corrida', 'vezes'),
  ('clips_1', 10, 1, 'Na mosca', 'Passe rente a um marcador de curva.', 5, 'clips', 1, 'total', 'alvo'),
  ('muros_1', 11, 1, 'Tinta fresca', 'Raspe no muro sem encostar.', 5, 'muros', 1, 'total', 'muro'),
  ('quase_1', 12, 1, 'Por um fio', 'Passe raspando em um obstáculo.', 5, 'quase', 1, 'total', 'quase'),
  ('veiculos_3', 13, 1, 'Test drive', 'Corra com 3 veículos diferentes.', 5, 'veiculos', 3, 'total', 'carro'),
  ('corridas_10', 14, 1, 'Freguês da casa', 'Termine 10 corridas.', 5, 'corridas', 10, 'total', 'chave'),
  ('dist_2k', 15, 2, 'Tanque cheio', 'Ande 2.000 m em uma corrida.', 10, 'dist', 2000, 'corrida', 'estrada'),
  ('pontos_50k', 16, 2, 'Meia centena de mil', 'Faça 50 mil pontos em uma corrida.', 10, 'pontos', 50000, 'corrida', 'estrela'),
  ('saltos_3', 17, 2, 'Canguru', 'Salte 3 rampas na mesma corrida.', 10, 'saltos', 3, 'corrida', 'rampa'),
  ('arcos_1', 18, 2, 'Escapou do churrasco', 'Atravesse um arco de fogo.', 10, 'arcos', 1, 'total', 'fogo'),
  ('moinhos_1', 19, 2, 'Saca-rolhas', 'Complete o rodamoinho.', 10, 'moinhos', 1, 'total', 'espiral'),
  ('abismos_1', 20, 2, 'Olha o vão', 'Salte por cima de um desfiladeiro ou lago.', 10, 'abismos', 1, 'total', 'abismo'),
  ('combos_1', 21, 2, 'Dois em um', 'Combine duas manobras ao mesmo tempo.', 10, 'combos', 1, 'total', 'duplo'),
  ('duplos_1', 22, 2, 'Dose dupla', 'Faça um double flip.', 10, 'duplos', 1, 'total', 'flip'),
  ('tandens_1', 23, 2, 'Coladinho', 'Passe de lado, rente a um carro em movimento.', 10, 'tandens', 1, 'total', 'tandem'),
  ('clips_5', 24, 2, 'Régua e compasso', 'Acerte 5 marcadores de curva na mesma corrida.', 10, 'clips', 5, 'corrida', 'alvo'),
  ('muros_3', 25, 2, 'Pintor de parede', 'Raspe no muro 3 vezes na mesma corrida.', 10, 'muros', 3, 'corrida', 'muro'),
  ('mult_10', 26, 2, 'Dez vezes melhor', 'Chegue ao multiplicador ×10.', 10, 'mult', 10, 'corrida', 'vezes'),
  ('vel_150', 27, 2, 'Pé no porão', 'Passe de 150 km/h.', 10, 'vel', 150, 'corrida', 'raio'),
  ('biomas_3', 28, 2, 'Volta ao mundo', 'Passe por deserto, selva e neve na mesma corrida.', 10, 'biomas', 3, 'corrida', 'mundo'),
  ('dist_50k', 29, 2, 'Troca de óleo', 'Rode 50 km somando todas as corridas.', 10, 'dist', 50000, 'total', 'estrada'),
  ('pontos_1m', 30, 2, 'Primeiro milhão', 'Some 1 milhão de pontos em todas as corridas.', 10, 'pontos', 1000000, 'total', 'estrela'),
  ('dist_5k', 31, 3, 'Sem hora para voltar', 'Ande 5.000 m em uma corrida.', 25, 'dist', 5000, 'corrida', 'estrada'),
  ('pontos_250k', 32, 3, 'Um quarto de milhão', 'Faça 250 mil pontos em uma corrida.', 25, 'pontos', 250000, 'corrida', 'estrela'),
  ('saltos_6', 33, 3, 'Mais voo que pista', 'Salte 6 rampas na mesma corrida.', 25, 'saltos', 6, 'corrida', 'rampa'),
  ('arcos_3', 34, 3, 'Domador de fogo', 'Atravesse 3 arcos de fogo na mesma corrida.', 25, 'arcos', 3, 'corrida', 'fogo'),
  ('loops_1', 35, 3, 'Montanha-russa', 'Complete um loop.', 25, 'loops', 1, 'total', 'loop'),
  ('triplos_3', 36, 3, 'Tudo ao mesmo tempo', 'Faça 3 combos triplos na mesma corrida.', 25, 'triplos', 3, 'corrida', 'duplo'),
  ('perfeitos_3', 37, 3, 'Milimétrico', 'Faça 3 clips perfeitos na mesma corrida.', 25, 'perfeitos', 3, 'corrida', 'alvo'),
  ('mult_25', 38, 3, 'Fora de controle', 'Chegue ao multiplicador ×25.', 25, 'mult', 25, 'corrida', 'vezes'),
  ('limpo_2k', 39, 3, 'Lataria intacta', 'Ande 2.000 m seguidos sem bater em nada.', 25, 'limpo', 2000, 'corrida', 'escudo'),
  ('veiculos_12', 40, 3, 'Garagem completa', 'Corra com os 12 veículos.', 25, 'veiculos', 12, 'total', 'carro'),
  ('giros_500', 41, 3, 'Labirintite', 'Faça 500 giros de 360 no total.', 25, 'giros', 500, 'total', 'giro'),
  ('backs_300', 42, 3, 'Cambalhota profissional', 'Faça 300 backflips no total.', 25, 'backs', 300, 'total', 'back'),
  ('pontos_10m', 43, 3, 'Conta recheada', 'Some 10 milhões de pontos em todas as corridas.', 25, 'pontos', 10000000, 'total', 'estrela'),
  ('dist_10k', 44, 4, 'O infinito é logo ali', 'Ande 10.000 m em uma corrida.', 50, 'dist', 10000, 'corrida', 'estrada'),
  ('pontos_1m_corrida', 45, 4, 'Um milhão de uma vez', 'Faça 1 milhão de pontos em uma corrida.', 50, 'pontos', 1000000, 'corrida', 'trofeu'),
  ('mult_50', 46, 4, 'Quebrou o contador', 'Chegue ao multiplicador ×50.', 50, 'mult', 50, 'corrida', 'vezes'),
  ('corridas_1000', 47, 4, 'Morador da pista', 'Termine 1.000 corridas.', 50, 'corridas', 1000, 'total', 'chave'),
  ('dist_1000k', 48, 4, 'Mil quilômetros', 'Rode 1.000 km somando todas as corridas.', 70, 'dist', 1000000, 'total', 'estrada'),
  ('pontos_100m', 49, 4, 'Cem milhões', 'Some 100 milhões de pontos em todas as corridas.', 75, 'pontos', 100000000, 'total', 'trofeu'),
  ('pontos_1b', 50, 4, 'Bilionário', 'Some 1 bilhão de pontos em todas as corridas.', 100, 'pontos', 1000000000, 'total', 'coroa');

-- Interna: de quem é esta chave de aparelho?
create or replace function public.quem(p_chave text) returns bigint
language sql stable security definer set search_path = '' as $$
  select id from public.jogadores where chave = sha256(convert_to(p_chave, 'UTF8'))
$$;

-- Interna: números do jogador. Corridas, pontos e distância saem sempre das pontuações gravadas, então as corridas antigas também contam
create function public.numeros(p_jogador bigint, out tot jsonb, out mel jsonb)
language sql stable security definer set search_path = '' as $$
  select coalesce(g.totais, '{}') || jsonb_build_object('corridas', p.n, 'pontos', p.sp, 'dist', p.sd, 'veiculos', coalesce(cardinality(g.veiculos), 0)),
         coalesce(g.melhores, '{}') || jsonb_build_object('pontos', greatest(p.mp, (g.melhores->>'pontos')::bigint), 'dist', p.md)
  from (select count(*) n, coalesce(sum(pontos), 0) sp, coalesce(sum(distancia), 0) sd, coalesce(max(pontos), 0) mp, coalesce(max(distancia), 0) md from public.pontuacoes where jogador = p_jogador) p
  left join public.progresso g on g.jogador = p_jogador
$$;

-- Interna: libera tudo o que os números do jogador já alcançam e devolve só as novas
create function public.avalia_conquistas(p_jogador bigint, p_corrida uuid) returns text[]
language sql volatile security definer set search_path = '' as $$
  with n as (select tot, mel from public.numeros(p_jogador)),
  f as (insert into public.conquistas_feitas (jogador, conquista, corrida)
    select p_jogador, c.id, p_corrida from public.conquistas c, n
    where c.ativa and coalesce(((case c.escopo when 'total' then n.tot else n.mel end)->>c.metrica)::numeric, 0) >= c.alvo
    on conflict do nothing returning conquista)
  select coalesce(array_agg(conquista), '{}') from f
$$;

-- Interna: o que o jogo mostra na página de conquistas
create function public.estado_conquistas(p_jogador bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('totais', n.tot, 'melhores', n.mel,
    'veiculos', coalesce((select to_jsonb(veiculos) from public.progresso where jogador = p_jogador), '[]'),
    'feitas', coalesce((select jsonb_object_agg(f.conquista, f.em) from public.conquistas_feitas f where f.jogador = p_jogador), '{}'))
  from public.numeros(p_jogador) n
$$;

-- Lista completa, com a porcentagem de jogadores que têm cada uma, e o estado de quem perguntou
create function public.ver_conquistas(p_chave text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare j bigint := public.quem(p_chave); r jsonb; pilotos numeric;
begin
  if j is not null then perform public.avalia_conquistas(j, null); end if;
  select count(distinct jogador) into pilotos from public.pontuacoes;
  select jsonb_build_object('lista', coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'ordem', c.ordem, 'nivel', c.nivel, 'nome', c.nome, 'descricao', c.descricao, 'xp', c.xp,
      'metrica', c.metrica, 'alvo', c.alvo, 'escopo', c.escopo, 'icone', c.icone, 'tem', round(100.0 * coalesce(q.quantos, 0) / greatest(pilotos, 1), 1)) order by c.nivel, c.ordem), '[]'))
    into r from public.conquistas c left join (select conquista, count(*) quantos from public.conquistas_feitas group by 1) q on q.conquista = c.id where c.ativa;
  return case when j is null then r else r || public.estado_conquistas(j) end;
end $$;

-- Recebe os números de uma corrida que já foi aceita no ranking. Cada corrida conta uma vez só,
-- e cada número tem um teto que depende da distância e dos pontos gravados: não adianta mandar "1000 flips" em 200 m.
create function public.salva_resumo(p_chave text, p_corrida uuid, p_resumo jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j bigint := public.quem(p_chave); p public.pontuacoes; g public.progresso; m record; v numeric; r jsonb := '{}'; novas text[] := '{}'; t jsonb; b jsonb; ve text;
begin
  if j is null then return jsonb_build_object('erro', 'jogador'); end if;
  if p_resumo is null or jsonb_typeof(p_resumo) <> 'object' or length(p_resumo::text) > 1500 then return jsonb_build_object('erro', 'resumo'); end if;
  insert into public.progresso (jogador) values (j) on conflict do nothing;
  select * into g from public.progresso where jogador = j for update;
  select * into p from public.pontuacoes where corrida = p_corrida and jogador = j and resumo is null for update;
  if found then
    t := g.totais; b := g.melhores;
    for m in select * from (values                                -- medida, teto nesta corrida, soma no total?
      ('drift', p.distancia / 5.0 + 30, true), ('giros', p.distancia / 8.0 + 5, true), ('flips', p.distancia / 8.0 + 5, true), ('backs', p.distancia / 10.0 + 5, true),
      ('duplos', p.pontos / 40000.0 + 1, true), ('combos', p.distancia / 8.0 + 3, true), ('triplos', p.distancia / 10.0 + 3, true),
      ('saltos', p.distancia / 150.0 + 2, true), ('arcos', p.distancia / 500.0 + 1, true), ('loops', p.distancia / 1500.0, true), ('moinhos', p.distancia / 1200.0, true),
      ('abismos', p.distancia / 400.0, true), ('pontes', p.distancia / 1000.0, true), ('quase', p.distancia / 20.0 + 3, true), ('tandens', p.distancia / 30.0 + 2, true),
      ('clips', p.distancia / 60.0 + 2, true), ('perfeitos', p.distancia / 60.0 + 2, true), ('muros', p.distancia / 10.0 + 3, true),
      ('mult', p.distancia / 12.0 + 8, false), ('vel', 420, false), ('limpo', p.distancia, false), ('biomas', least(3, 1 + p.pontos / 25000), false), ('salto_m', 150, false),
      ('pontos', p.pontos * 1.1 + 5000, false)) x(k, teto, soma)  -- pontos: o pico da corrida, que pode cair um pouco até o fim
    loop
      continue when jsonb_typeof(p_resumo->m.k) is distinct from 'number';
      v := floor(least(greatest((p_resumo->>m.k)::numeric, 0), m.teto)); continue when v <= 0;
      r := r || jsonb_build_object(m.k, v); b := b || jsonb_build_object(m.k, greatest(v, (b->>m.k)::numeric));
      if m.soma then t := t || jsonb_build_object(m.k, coalesce((t->>m.k)::numeric, 0) + v); end if;
    end loop;
    ve := p_resumo->>'veiculo'; if ve = any (array['mustang','camaro','f1','impreza','rx7','sileighty','camry','f250','jcb','bike','skate','trike']) then r := r || jsonb_build_object('veiculo', ve); if p.distancia >= 200 and not ve = any (g.veiculos) then g.veiculos := g.veiculos || ve; end if; end if;
    update public.pontuacoes set resumo = r where id = p.id;
    update public.progresso set totais = t, melhores = b, veiculos = g.veiculos, atualizado = now() where jogador = j;
    novas := public.avalia_conquistas(j, p_corrida);
  end if;
  return public.estado_conquistas(j) || jsonb_build_object('novas', to_jsonb(novas));
end $$;

revoke execute on function public.quem(text), public.numeros(bigint), public.avalia_conquistas(bigint, uuid), public.estado_conquistas(bigint) from public, anon, authenticated;
revoke execute on function public.ver_conquistas(text), public.salva_resumo(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.ver_conquistas(text), public.salva_resumo(text, uuid, jsonb) to anon;
