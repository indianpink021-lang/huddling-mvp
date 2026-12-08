-- S1. 후기가 많은 수분크림 10개를 고른다 (docs/slices.md)
-- 제품 표를 만들고, 누구나 읽기만 할 수 있게 권한(RLS)을 건다.
-- 넣고 고치는 일은 비밀 키(secret key)를 쓰는 등록 스크립트만 한다.

create table if not exists public.products (
  id          bigint generated always as identity primary key,
  name        text        not null,
  brand       text        not null,
  source_url  text        not null unique,  -- 판매처 상품 주소. 같은 주소는 한 번만 들어간다.
  created_at  timestamptz not null default now()
);

comment on table  public.products            is '운영자가 고른 제품 (S1)';
comment on column public.products.source_url is '판매처 상품 주소 (겹치지 않음)';

-- 줄 단위 접근 규칙(RLS)을 켠다.
-- 켜기만 하고 규칙이 없으면 공개 키로는 아무것도 못 한다.
alter table public.products enable row level security;

-- 규칙: 누구나(로그인 안 한 사람 포함) 제품 목록을 읽을 수 있다.
drop policy if exists "누구나 제품을 읽을 수 있다" on public.products;
create policy "누구나 제품을 읽을 수 있다"
  on public.products
  for select
  to anon, authenticated
  using (true);

-- 쓰기(insert / update / delete) 규칙은 일부러 만들지 않는다.
-- 그래서 공개 키로는 쓸 수 없고, RLS를 건너뛰는 비밀 키만 쓸 수 있다.
