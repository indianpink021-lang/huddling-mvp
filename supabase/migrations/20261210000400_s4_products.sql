-- S4. 같은 제품끼리 묶는다 (docs/06_slices.md, 05_decisions.md 1번)
-- 권한: 스크립트(비밀 키)만 쓰고 읽는다. 공개 키로는 products, product_stats를 읽을 수 없다(S6에서 연다).
-- 첫 화면에는 숫자 보기(category_video_counts)로 숫자만 내보낸다.

-- 1) 묶인 제품
create table if not exists public.products (
  id           bigint generated always as identity primary key,
  category_id  bigint not null references public.categories (id) on delete cascade,
  display_name text   not null,                -- 대표 이름
  hidden_at    timestamptz,                    -- S12(신고 3건)에서 씀
  created_at   timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category_id);

alter table public.products enable row level security;
-- 정책을 만들지 않는다 = 공개 키로는 읽기·쓰기 모두 막힌다.
revoke all on table public.products from anon, authenticated;
grant select, insert, update, delete on table public.products to service_role;

-- 2) 언급 → 제품 연결 (S2에서 만든 칸에 연결만 더한다)
alter table public.mentions
  drop constraint if exists mentions_product_id_fkey;
alter table public.mentions
  add constraint mentions_product_id_fkey
  foreign key (product_id) references public.products (id) on delete set null;

create index if not exists mentions_product_idx on public.mentions (product_id);

-- 3) 제품마다 '유효한 언급이 있는 영상 수' (06_slices.md 용어 정리)
--    유효한 언급: 두 번째 확인을 통과했고, 협찬이 아닌 영상, 지워지지 않았고 올라온 지 1년 안인 영상의 언급
create or replace view public.product_stats
with (security_invoker = true) as
select
  p.id           as product_id,
  p.category_id,
  p.display_name,
  p.hidden_at,
  count(distinct v.id)::int as video_count
from public.products p
left join public.mentions m
  on m.product_id = p.id
 and m.verified is true
left join public.videos v
  on v.id = m.video_id
 and v.removed_at is null
 and v.sponsored is false
 and v.published_at >= now() - interval '1 year'
group by p.id;

comment on view public.product_stats is '제품마다 유효한 언급이 있는 영상 수 (S4). 스크립트만 읽는다.';

revoke all on table public.product_stats from anon, authenticated;
grant select on table public.product_stats to service_role;

-- 4) 첫 화면용 숫자 보기에 '묶인 제품 수', '영상 2개 이상 제품 수'를 더한다
--    product_stats는 '읽는 사람 권한'으로 도는 보기라서, 공개 키로 이 보기를 읽으면 막힌다.
--    그래서 여기서는 product_stats를 쓰지 않고 같은 기준(유효한 언급)으로 원래 표에서 직접 센다.
create or replace view public.category_video_counts as
select
  c.id                                                         as category_id,
  count(v.id)::int                                             as video_count,
  count(v.id) filter (where cv.analyzed_at is not null)::int   as analyzed_count,
  coalesce((
    select count(*)::int
    from public.mentions m
    join public.videos mv on mv.id = m.video_id and mv.removed_at is null
    where m.category_id = c.id
  ), 0)                                                        as mention_count,
  coalesce((
    select count(*)::int
    from public.mentions m
    join public.videos mv on mv.id = m.video_id and mv.removed_at is null
    where m.category_id = c.id and m.verified is true
  ), 0)                                                        as verified_count,
  coalesce((
    select count(*)::int
    from public.products p
    where p.category_id = c.id and p.hidden_at is null
  ), 0)                                                        as product_count,
  coalesce((
    select count(*)::int
    from (
      select p.id
      from public.products p
      join public.mentions m on m.product_id = p.id and m.verified is true
      join public.videos v
        on v.id = m.video_id
       and v.removed_at is null
       and v.sponsored is false
       and v.published_at >= now() - interval '1 year'
      where p.category_id = c.id and p.hidden_at is null
      group by p.id
      having count(distinct v.id) >= 2
    ) multi
  ), 0)                                                        as multi_video_product_count
from public.categories c
left join public.category_videos cv on cv.category_id = c.id
left join public.videos v           on v.id = cv.video_id and v.removed_at is null
group by c.id;

comment on view public.category_video_counts is '종류마다 찾아 둔 영상 수, 분석한 영상 수, 언급 수, 확인됨 수, 묶인 제품 수, 영상 2개 이상 제품 수 (S1~S4 임시 첫 화면)';

grant select on table public.category_video_counts to anon, authenticated, service_role;
