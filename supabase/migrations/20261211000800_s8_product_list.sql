-- S8. 언급 영상 수 순서로 제품을 본다 (docs/06_slices.md)
-- 보기 1개(public_product_list)와 표 1개(events)를 만든다.

-- 1) 공개용 제품 목록 (보기) ---------------------------------------------------
-- 화면(공개 키)은 mentions·products 원래 표를 읽지 못하고, 이 보기만 읽는다.
-- 보기는 만든 사람 권한으로 표를 읽으므로(RLS를 거치지 않음), 아래 칸 말고는 아무것도 내보내지 않는다.
-- 주의: security_invoker 보기(product_stats)를 읽으면 공개 키 권한으로 막히므로, 원래 표에서 바로 센다.
--
-- 유효한 언급만 센다(06_slices.md 용어):
--   두 번째 확인 통과 + 협찬 아닌 영상 + 지워지지 않음 + 올라온 지 1년 안
-- 그리고 영상 2개 이상, 숨기지 않은 제품, 열린 종류만 넣는다.
create or replace view public.public_product_list as
select
  p.id                       as product_id,
  p.category_id,
  p.display_name,
  count(distinct v.id)::int  as video_count,      -- 언급 영상 수 (유효한 언급이 있는 영상 수)
  max(v.published_at)        as latest_video_at   -- 가장 최근 영상이 올라온 날 (같은 수일 때 순서)
from public.products p
join public.categories c
  on c.id = p.category_id
 and c.is_open is true
join public.mentions m
  on m.product_id = p.id
 and m.verified is true
join public.videos v
  on v.id = m.video_id
 and v.removed_at is null
 and v.sponsored is false
 and v.published_at >= now() - interval '1 year'
where p.hidden_at is null
group by p.id
having count(distinct v.id) >= 2;

comment on view public.public_product_list is '열린 종류의, 영상 2개 이상에서 언급된 숨기지 않은 제품과 언급 영상 수 (S8). 공개 키로 읽는다.';

grant select on table public.public_product_list to anon, authenticated, service_role;

-- 2) 구매자 행동 기록 ----------------------------------------------------------
-- 6가지 행동만 익명 번호·시각과 함께 남긴다(05_decisions.md 12번).
-- 이름·연락처·나이·피부 정보 칸은 없다.
create table if not exists public.events (
  id           bigint generated always as identity primary key,
  anon_id      uuid        not null,               -- 기기(쿠키)에 저장한 익명 번호
  kind         text        not null check (kind in (
                 'category_open',   -- 1. 종류를 열었다 (S8)
                 'product_open',    -- 2. 제품 화면을 열었다 (S9)
                 'video_click',     -- 3. 영상 링크나 장면 바로 가기를 눌렀다 (S10)
                 'buy_intent',      -- 4. "사 볼래요"를 누르거나 취소했다 (S11)
                 'mall_click',      -- 5. 다이소몰 링크를 눌렀다 (S11)
                 'report'           -- 6. "정보가 틀렸어요"를 눌렀다 (S12)
               )),
  category_id  bigint      references public.categories (id) on delete set null,
  product_id   bigint      references public.products (id) on delete set null,
  video_id     text        references public.videos (id) on delete set null,
  detail       text,                              -- 덧붙일 것 (예: 장면인지, 누름/취소)
  created_at   timestamptz not null default now()
);

comment on table public.events is '구매자 행동 기록 6가지 (05_decisions.md 12번). 서버가 비밀 키로만 쓴다';

create index if not exists events_anon_idx on public.events (anon_id, created_at);

-- 줄 단위 접근 규칙(RLS)을 켜고 규칙은 만들지 않는다.
-- 그래서 공개 키로는 읽지도 쓰지도 못하고, 서버가 비밀 키로만 쓴다(구매자는 자기 기록도 못 본다).
alter table public.events enable row level security;
revoke all on table public.events from anon, authenticated;
grant select, insert, update, delete on table public.events to service_role;
