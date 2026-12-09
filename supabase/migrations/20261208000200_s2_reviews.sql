-- S2. 10개 제품의 후기를 손으로 모아 넣는다 (docs/slices.md)
-- 후기 표(reviews)와 본문 전체 표(review_bodies)를 만들고,
-- 제품 표에 수집 기준일(collected_at)을 더한다.
-- 권한:
--   - reviews: 누구나 읽기만 (발췌·피부 타입·작성일·원문 링크. 본문 전체는 없음)
--   - review_bodies: 공개 키로는 읽을 수도 쓸 수도 없다 (요약 만들 때만 비밀 키로 쓴다)
--   - 쓰기는 비밀 키를 쓰는 후기 넣기 스크립트만 한다

-- 1) 제품 표에 수집 기준일 칸 더하기
alter table public.products
  add column if not exists collected_at date;

comment on column public.products.collected_at is '이 날짜까지의 후기를 모았다 (S2). 비어 있으면 아직 안 모음';

-- 2) 후기 표
create table if not exists public.reviews (
  id                bigint generated always as identity primary key,
  product_id        bigint      not null references public.products (id) on delete cascade,
  source_review_id  text        not null unique,  -- 같은 후기를 두 번 넣지 않기 위한 고유 번호
  skin_type         text        not null,         -- 판매처 피부 타입 이름 그대로
  excerpt           text        not null,         -- 본문 앞부분 100자 정도
  written_at        date        not null,
  source_url        text        not null,         -- 원문 링크 (올리브영은 제품 상품 주소)
  collected_at      date        not null          -- 이 후기를 넣은 날
);

create index if not exists reviews_product_id_idx on public.reviews (product_id);

comment on table public.reviews is '판매처 후기 (S2). 닉네임은 저장하지 않는다';

-- 3) 후기 본문 전체 표 (공개하지 않음)
create table if not exists public.review_bodies (
  review_id  bigint primary key references public.reviews (id) on delete cascade,
  body       text not null
);

comment on table public.review_bodies is '후기 본문 전체 (S2). 공개 키로 읽을 수 없다. 요약 만들 때만 쓴다';

-- 4) 줄 단위 접근 규칙(RLS) 켜기
alter table public.reviews       enable row level security;
alter table public.review_bodies enable row level security;

-- reviews: 누구나 읽을 수 있다
drop policy if exists "누구나 후기를 읽을 수 있다" on public.reviews;
create policy "누구나 후기를 읽을 수 있다"
  on public.reviews
  for select
  to anon, authenticated
  using (true);

-- review_bodies: 공개 키용 규칙은 일부러 만들지 않는다 (읽기·쓰기 모두 막힘)

-- 5) 접근 허락(GRANT)
-- 새 표에는 Supabase가 허락을 자동으로 주지 않을 수 있어서 직접 준다.
grant select on table public.reviews to anon, authenticated;
grant select, insert, update, delete on table public.reviews       to service_role;
grant select, insert, update, delete on table public.review_bodies to service_role;
-- review_bodies 는 anon, authenticated 에게 아무 허락도 주지 않는다.
revoke all on table public.review_bodies from anon, authenticated;
