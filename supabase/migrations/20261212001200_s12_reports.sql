-- S12. "정보가 틀렸어요"를 누른다 (docs/06_slices.md, 05_decisions.md 11번)
-- 표 1개(reports)를 만든다. 같은 익명 번호는 한 제품에 한 번만 센다.
-- 서로 다른 번호의 신고가 3건이 되면 서버가 products.hidden_at 을 적고,
-- S8·S9의 공개용 보기(hidden_at 이 빈 제품만)에서 저절로 빠진다.

create table if not exists public.reports (
  anon_id     uuid        not null,                                          -- 기기(쿠키)에 저장한 익명 번호
  product_id  bigint      not null references public.products (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (anon_id, product_id)                                          -- 익명 번호 × 제품마다 한 줄
);

comment on table public.reports is '"정보가 틀렸어요" 신고 (05_decisions.md 11번). 이유는 받지 않는다. 서버가 비밀 키로만 쓴다';

create index if not exists reports_product_idx on public.reports (product_id);

-- 줄 단위 접근 규칙(RLS)을 켜고 규칙은 만들지 않는다.
-- 그래서 공개 키로는 읽지도 쓰지도 못한다(다른 사람의 신고 수도 보이지 않는다).
alter table public.reports enable row level security;
revoke all on table public.reports from anon, authenticated;
grant select, insert, update, delete on table public.reports to service_role;
