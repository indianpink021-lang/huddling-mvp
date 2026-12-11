-- S5. 제품마다 영상들이 공통으로 말한 좋은 점·아쉬운 점을 정리한다 (docs/06_slices.md, 05_decisions.md 7번)
-- 권한: 지금은 스크립트(비밀 키)만 읽고 쓴다.
--       공개 키로 '열린 종류의 제품 문장'을 읽는 규칙은 구매자 화면을 만드는 S9에서 더한다.
--       아직 열린 종류가 없으므로, 그때까지 공개 키로는 아무것도 읽을 수 없다.

-- 1) 제품마다 좋은 점·아쉬운 점 문장
create table if not exists public.product_points (
  id         bigint generated always as identity primary key,
  product_id bigint not null references public.products (id) on delete cascade,
  kind       text   not null check (kind in ('good', 'bad')),  -- good: 좋은 점, bad: 아쉬운 점
  sentence   text   not null,                                  -- "영상에서 '~'라고 말해요"
  position   int    not null check (position between 1 and 3), -- 화면에 보일 순서 (각 3개까지)
  created_at timestamptz not null default now(),
  unique (product_id, kind, position)
);

-- 2) 문장마다 그 말을 한 영상
create table if not exists public.product_point_videos (
  point_id bigint not null references public.product_points (id) on delete cascade,
  video_id text   not null references public.videos (id) on delete cascade,
  primary key (point_id, video_id)
);

create index if not exists product_point_videos_video_idx on public.product_point_videos (video_id);

alter table public.product_points enable row level security;
alter table public.product_point_videos enable row level security;
-- 정책을 만들지 않는다 = 공개 키로는 읽기·쓰기 모두 막힌다. (S9에서 읽기 정책을 더한다)

revoke all on table public.product_points from anon, authenticated;
revoke all on table public.product_point_videos from anon, authenticated;
grant select, insert, update, delete on table public.product_points to service_role;
grant select, insert, update, delete on table public.product_point_videos to service_role;
