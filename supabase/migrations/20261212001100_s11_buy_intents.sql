-- S11. 다이소몰 링크로 가서 성분을 보고, "사 볼래요"를 누른다 (docs/06_slices.md, 05_decisions.md 10번)
-- 표 1개(buy_intents)를 만든다. 익명 번호 × 제품마다 마지막 상태 하나만 남긴다.

create table if not exists public.buy_intents (
  anon_id     uuid        not null,                                          -- 기기(쿠키)에 저장한 익명 번호
  product_id  bigint      not null references public.products (id) on delete cascade,
  active      boolean     not null,                                          -- 참: 사 볼래요 누름, 거짓: 취소함
  updated_at  timestamptz not null default now(),                            -- 마지막으로 누른 때
  primary key (anon_id, product_id)                                          -- 익명 번호 × 제품마다 한 줄
);

comment on table public.buy_intents is '"사 볼래요" 마지막 상태 (05_decisions.md 10번). 서버가 비밀 키로만 쓴다';

create index if not exists buy_intents_product_idx on public.buy_intents (product_id);

-- 줄 단위 접근 규칙(RLS)을 켜고 규칙은 만들지 않는다.
-- 그래서 공개 키로는 읽지도 쓰지도 못하고(자기 것도), 서버가 비밀 키로만 읽고 쓴다.
alter table public.buy_intents enable row level security;
revoke all on table public.buy_intents from anon, authenticated;
grant select, insert, update, delete on table public.buy_intents to service_role;
