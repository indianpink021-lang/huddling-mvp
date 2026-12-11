-- 보안 점검 (2026-12-12): RLS는 끄지 않고, 공개 키(anon)·로그인 사용자(authenticated)의 권한을 화면에 필요한 만큼만 남긴다.
-- 근거
--   - PRD 8장 지킬 것: 언급 수는 협찬을 빼고 확인된 것만 센다 → 거르기 전 내부 숫자는 밖에 보이지 않게 한다.
--   - 05_decisions.md 10·11·12번: 사 볼래요·신고·행동 기록은 서버가 비밀 키로만 쓴다.
--   - 화면이 공개 키로 읽는 것은 6가지뿐이다:
--     categories, public_product_list, public_product_detail, public_product_videos, product_points, product_point_videos
-- 여러 번 돌려도 결과가 같다.

-- 1) public 의 모든 표에 줄 단위 접근 규칙(RLS)을 켠다 (이미 켜져 있으면 그대로)
do $$
declare r record;
begin
  for r in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('alter table public.%I enable row level security', r.relname);
  end loop;
end $$;

-- 2) 공개 키와 로그인 사용자는 public 의 어떤 표·보기에도 쓰지 못한다 (넣기·고치기·지우기 등)
do $$
declare r record;
begin
  for r in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format(
      'revoke insert, update, delete, truncate, references, trigger on table public.%I from anon, authenticated',
      r.relname
    );
  end loop;
end $$;

-- 앞으로 만드는 표·보기도 공개 키에 쓰기 권한이 저절로 붙지 않게 한다 (읽기는 SQL 파일에서 따로 준다)
alter default privileges for role postgres in schema public
  revoke insert, update, delete, truncate, references, trigger on tables from anon, authenticated;

-- 3) S1~S4 확인용 보기: 화면은 쓰지 않고, 닫힌 종류의 내부 숫자(분석·확인 전 언급 수)를 보여 주므로 공개 키에서 닫는다
revoke all on table public.category_video_counts from anon, authenticated;
grant select on table public.category_video_counts to service_role;

-- 4) 검사: 아래 결과가 "No rows returned"이면 문제가 없다. 줄이 나오면 그 줄이 남은 문제다.
with rels as (
  select c.oid, c.relname, c.relkind, c.relrowsecurity
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
    and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
),
roles(role) as (values ('anon'), ('authenticated')),
privs(priv) as (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER'))
select relname as "이름", '줄 단위 규칙(RLS)이 꺼져 있어요' as "문제"
from rels where relkind in ('r', 'p') and not relrowsecurity
union all
select relname, role || ' 에게 ' || priv || ' 권한이 있어요'
from rels, roles, privs
where has_table_privilege(role, rels.oid, priv)
union all
select relname, role || ' 가 읽을 수 있어요 (공개용이 아님)'
from rels, roles
where has_table_privilege(role, rels.oid, 'SELECT')
  and relname not in ('categories', 'product_points', 'product_point_videos',
                      'public_product_list', 'public_product_detail', 'public_product_videos')
union all
select tablename, '공개 키로 쓰기를 허락하는 규칙이 있어요: ' || policyname
from pg_policies
where schemaname = 'public' and cmd <> 'SELECT'
  and roles && array['anon', 'authenticated', 'public']::name[]
union all
select p.proname, '공개 키로 부를 수 있는 함수예요'
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and has_function_privilege('anon', p.oid, 'EXECUTE')
  and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');
