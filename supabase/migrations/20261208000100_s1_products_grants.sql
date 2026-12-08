-- S1. products 표 접근 허락 (docs/slices.md)
-- 새로 만든 표에 Supabase가 접근 허락(GRANT)을 자동으로 주지 않아서,
-- 비밀 키로도 쓸 수 없고 공개 키로도 읽을 수 없었다. 필요한 만큼만 직접 준다.
-- 어떤 줄을 읽고 쓸 수 있는지는 여전히 RLS 규칙(20261208000000_s1_products.sql)이 정한다.

-- 공개 키(로그인 안 한 사람, 로그인한 사람): 읽기만
grant select on table public.products to anon, authenticated;

-- 비밀 키(등록 스크립트): 읽기·넣기·고치기·지우기
grant select, insert, update, delete on table public.products to service_role;
