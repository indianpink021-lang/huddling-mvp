-- S1. 정해진 검색어로 수분크림 영상 20개를 찾아 둔다 (docs/06_slices.md)
-- 표 3개(categories, videos, category_videos)와 보기 1개(category_video_counts)를 만든다.
-- 넣고 고치는 일은 비밀 키를 쓰는 스크립트(npm run videos:search)만 한다.

-- 1) 종류 ------------------------------------------------------------------
create table if not exists public.categories (
  id            bigint generated always as identity primary key,
  slug          text    not null unique,         -- 주소에 쓰는 이름 (예: moisture-cream)
  name          text    not null unique,         -- 화면에 보이는 이름 (예: 수분크림)
  search_terms  text[]  not null,                -- 유튜브 검색어 2개 (05_decisions.md 2번)
  is_open       boolean not null default false,  -- 구매자에게 열렸는지. 첫 측정을 통과하면 연다 (S6)
  sort_order    int     not null
);

comment on table public.categories is '첫 화면 종류 4개 (05_decisions.md 4번)';

insert into public.categories (slug, name, search_terms, sort_order) values
  ('moisture-cream',    '수분크림',          array['다이소 수분크림 추천',          '다이소 수분크림 후기'],          1),
  ('sunscreen',         '선크림',            array['다이소 선크림 추천',            '다이소 선크림 후기'],            2),
  ('cleansing-foam',    '클렌징폼',          array['다이소 클렌징폼 추천',          '다이소 클렌징폼 후기'],          3),
  ('trouble-spot-care', '트러블 스팟 케어',  array['다이소 트러블 스팟 케어 추천',  '다이소 트러블 스팟 케어 후기'],  4)
on conflict (slug) do nothing;

-- 2) 영상 ------------------------------------------------------------------
create table if not exists public.videos (
  id                text        primary key,          -- 유튜브 영상 번호 (같은 영상은 한 번만)
  title             text        not null,
  channel_title     text        not null,
  duration_seconds  int         not null,
  published_at      timestamptz not null,
  thumbnail_url     text,
  sponsored         boolean     not null default false,  -- 협찬 표시가 있는지 (05_decisions.md 6번)
  sponsored_reason  text,                                -- 어느 표시인지 (예: 유료 광고 표시, 낱말: 협찬)
  last_checked_at   timestamptz not null default now(),  -- 유튜브에서 마지막으로 정보를 받은 때 (05_decisions.md 13번)
  removed_at        timestamptz,                         -- 지워졌거나 비공개가 된 것을 안 때 (S13)
  created_at        timestamptz not null default now()
);

comment on table public.videos is '유튜브에서 찾은 영상 정보. 30일 안에 새로 받아야 한다 (05_decisions.md 13번)';

-- 3) 어느 종류 검색에서 찾은 영상인지 ---------------------------------------
create table if not exists public.category_videos (
  category_id  bigint      not null references public.categories (id) on delete cascade,
  video_id     text        not null references public.videos (id) on delete cascade,
  found_at     timestamptz not null default now(),
  analyzed_at  timestamptz,                 -- 이 종류로 AI 분석한 때 (S2에서 씀)
  primary key (category_id, video_id)       -- 같은 종류에 같은 영상은 한 번만
);

-- 4) 줄 단위 접근 규칙(RLS) --------------------------------------------------
alter table public.categories      enable row level security;
alter table public.videos          enable row level security;
alter table public.category_videos enable row level security;

-- 종류는 누구나 읽을 수 있다. 닫힌 종류도 첫 화면에 "준비 중"으로 보여야 하기 때문이다.
drop policy if exists "누구나 종류를 읽을 수 있다" on public.categories;
create policy "누구나 종류를 읽을 수 있다"
  on public.categories for select
  to anon, authenticated
  using (true);

-- videos, category_videos 에는 규칙을 만들지 않는다.
-- 그래서 공개 키로는 읽지도 쓰지도 못하고, 비밀 키(스크립트)만 쓴다.

-- 5) 종류마다 찾아 둔 영상 수 (보기) ------------------------------------------
-- 공개 키로는 영상 정보를 못 읽지만, 이 보기로 '종류마다 영상 수'만은 읽을 수 있다.
-- 보기는 만든 사람 권한으로 표를 읽으므로(RLS를 거치지 않음), 숫자 말고는 아무것도 내보내지 않게 한다.
create or replace view public.category_video_counts as
select
  c.id                          as category_id,
  count(v.id)::int              as video_count
from public.categories c
left join public.category_videos cv on cv.category_id = c.id
left join public.videos v           on v.id = cv.video_id and v.removed_at is null
group by c.id;

comment on view public.category_video_counts is '종류마다 찾아 둔 영상 수 (S1 임시 첫 화면)';

-- 6) 접근 허락(GRANT) --------------------------------------------------------
-- Supabase가 새 표에 허락을 자동으로 주지 않을 수 있어서 직접 준다.
grant select on table public.categories            to anon, authenticated;
grant select on table public.category_video_counts to anon, authenticated;

grant select, insert, update, delete on table public.categories      to service_role;
grant select, insert, update, delete on table public.videos          to service_role;
grant select, insert, update, delete on table public.category_videos to service_role;
grant select on table public.category_video_counts                   to service_role;
