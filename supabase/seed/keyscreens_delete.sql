-- 키스크린 예시 데이터를 한 번에 지운다 (넣기: supabase/seed/keyscreens_insert.sql)
-- 진짜 데이터는 건드리지 않는다. 지우는 것은 아래 표시가 붙은 것뿐이다.
--   · 종류 slug 'seed-keyscreen' (이 종류의 제품·언급·문장·사 볼래요·신고가 함께 지워진다)
--   · 번호가 'seed-'로 시작하는 영상
--   · 예시 화면을 열거나 누르며 생긴 행동 기록 (지표에 섞이지 않게)
-- 여러 번 돌려도 된다. 지울 것이 없으면 아무것도 바뀌지 않는다.

begin;

delete from public.events
where category_id in (select id from public.categories where slug = 'seed-keyscreen')
   or product_id in (
        select p.id from public.products p
        join public.categories c on c.id = p.category_id
        where c.slug = 'seed-keyscreen')
   or video_id like 'seed-%';

delete from public.categories where slug = 'seed-keyscreen';

delete from public.videos where id like 'seed-%';

commit;

-- 확인용: 모두 0이어야 한다
select
  (select count(*) from public.categories where slug = 'seed-keyscreen') as "남은 예시 종류",
  (select count(*) from public.products where display_name like '[예시]%') as "남은 예시 제품",
  (select count(*) from public.videos where id like 'seed-%')             as "남은 예시 영상";
