-- S2. 영상마다 AI로 다이소 제품 언급을 뽑는다 (docs/06_slices.md)
-- 언급 표(mentions)를 만들고, 첫 화면용 숫자 보기에 '분석한 영상 수'와 '언급 수'를 더한다.
-- 넣고 고치는 일은 비밀 키를 쓰는 스크립트(npm run videos:analyze)만 한다.

-- 1) 언급 -------------------------------------------------------------------
-- 언급 = 영상 하나가 제품 하나를 말한 것
create table if not exists public.mentions (
  id                  bigint generated always as identity primary key,
  category_id         bigint      not null references public.categories (id) on delete cascade,
  video_id            text        not null references public.videos (id) on delete cascade,
  raw_name            text        not null,                  -- 영상에서 부른 이름 그대로
  brand               text,                                  -- 브랜드 (모르면 비움)
  product_name        text        not null,                  -- 제품 이름 (브랜드 뺀 것)
  said_good           text[]      not null default '{}',     -- 영상에서 좋다고 한 말
  said_bad            text[]      not null default '{}',     -- 영상에서 아쉽다고 한 말
  start_seconds       int,                                   -- 그 제품 이야기가 시작되는 시각(초). 3분 초과 영상만 (05_decisions.md 3번)
  sponsored_in_video  boolean     not null default false,    -- AI가 영상 안에서 협찬·유료 광고 표시를 봤는지 (05_decisions.md 6번)
  verified            boolean,                               -- 두 번째 확인 결과 (S3에서 씀)
  product_id          bigint,                                -- 묶인 제품 (S4에서 씀. products 표를 S4에서 만들 때 연결한다)
  created_at          timestamptz not null default now()
);

comment on table public.mentions is 'AI가 영상에서 뽑은 다이소 제품 언급 (S2). AI 원래 답이라 공개하지 않는다';

create index if not exists mentions_category_video_idx on public.mentions (category_id, video_id);

-- 줄 단위 접근 규칙(RLS)을 켜고 규칙은 만들지 않는다.
-- 그래서 공개 키로는 읽지도 쓰지도 못하고, 비밀 키(스크립트)만 쓴다.
alter table public.mentions enable row level security;

grant select, insert, update, delete on table public.mentions to service_role;

-- 2) 첫 화면용 숫자 보기에 칸 두 개를 더한다 ----------------------------------
-- 숫자만 내보낸다. 언급 내용(제품 이름, 영상별 말)은 내보내지 않는다.
-- 지워진 영상(removed_at)은 세지 않는다.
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
  ), 0)                                                        as mention_count
from public.categories c
left join public.category_videos cv on cv.category_id = c.id
left join public.videos v           on v.id = cv.video_id and v.removed_at is null
group by c.id;

comment on view public.category_video_counts is '종류마다 찾아 둔 영상 수, 분석한 영상 수, 언급 수 (S1·S2 임시 첫 화면)';

grant select on table public.category_video_counts to anon, authenticated, service_role;
