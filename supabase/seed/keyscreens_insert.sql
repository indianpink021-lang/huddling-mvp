-- 키스크린(첫 화면 · 종류 목록 · 제품 화면)을 확인하려고 넣는 **예시 데이터**
-- 지우기: supabase/seed/keyscreens_delete.sql
--
-- 표 구조는 바꾸지 않는다. 예시는 아래 세 가지 표시로 진짜 데이터와 구분한다.
--   · 종류: slug 'seed-keyscreen', 이름 '[예시] 키스크린'
--   · 영상: 번호가 'seed-'로 시작 (진짜 유튜브 번호는 11자라 겹치지 않는다)
--   · 제품: 이름이 '[예시]'로 시작
--
-- ⚠️ 이 DB는 배포된 앱도 쓴다. 넣어 둔 동안에는 실제 사용자에게도 '[예시] 키스크린' 칸이 보인다.
-- ⚠️ 주간 수집(매주 일요일 22:00)이 돌기 전에 꼭 지운다. 지우지 않으면 주간 수집이
--    예시 종류도 처리하려 하고, 가짜 영상을 '사라진 영상'으로 표시한다.
--
-- 확인할 수 있는 것 (docs/06_slices.md S7~S12, docs/05_decisions.md 3·6·7·11번)
--   목록에 보임
--     [예시] 촉촉 세라마이드 수분크림  영상 5개 → 1위(코랄 카드), 좋은 점 3 · 아쉬운 점 1
--     [예시] 아주 긴 이름의 …          영상 3개 → 긴 이름 줄바꿈, 좋은 점만 있음
--     [예시] 꾸덕 보습 밤               영상 3개 → 같은 수일 때 최근 영상이 있는 쪽이 앞
--     [예시] 산뜻 시카 젤크림           영상 2개 → 문장 없음 상태, 협찬 영상·1년 지난 영상은 수에서 빠짐
--   목록에 안 보임 (주소로 열면 "찾을 수 없는 제품이에요")
--     [예시] 영상 하나뿐인 크림         영상 1개 → 2개 미만
--     [예시] 확인 안 된 크림            언급 2개 중 1개가 두 번째 확인 실패 → 유효한 영상 1개
--     [예시] 신고로 숨긴 크림           영상 2개지만 신고 3건으로 숨김
--   제품 화면의 영상 목록
--     3분 넘는 영상 → "○분 ○초 장면 보기", 3분 이하 → "영상 보기", 썸네일 없음
--
-- 다시 넣어도 된다: 맨 앞에서 이전 예시를 먼저 지운다.

begin;

-- 0) 이전 예시 지우기 (keyscreens_delete.sql과 같다)
delete from public.events
where category_id in (select id from public.categories where slug = 'seed-keyscreen')
   or product_id in (
        select p.id from public.products p
        join public.categories c on c.id = p.category_id
        where c.slug = 'seed-keyscreen')
   or video_id like 'seed-%';
delete from public.categories where slug = 'seed-keyscreen';  -- 제품·언급·문장·사 볼래요·신고가 함께 지워진다
delete from public.videos where id like 'seed-%';

do $$
declare
  cat bigint;
  p_ceramide bigint;
  p_long bigint;
  p_balm bigint;
  p_cica bigint;
  p_single bigint;
  p_unverified bigint;
  p_hidden bigint;
  pt bigint;
begin
  -- 1) 종류: 맨 끝(99번째)에, 열린 상태로. 검색어는 비워 둔다.
  insert into public.categories (slug, name, search_terms, is_open, sort_order)
  values ('seed-keyscreen', '[예시] 키스크린', '{}', true, 99)
  returning id into cat;

  -- 2) 영상 9개. 올린 날은 오늘 기준으로 잡아서 언제 넣어도 '1년 안'이 된다.
  insert into public.videos (id, title, channel_title, duration_seconds, published_at, thumbnail_url, sponsored, sponsored_reason)
  values
    ('seed-v01', '[예시] 다이소 수분크림 3종 솔직 비교',          '예시채널 하나', 58,   now() - interval '3 days',   null, false, null),
    ('seed-v02', '[예시] 겨울 보습 루틴 전부 다이소로 바꿔 봤어요', '예시채널 둘',   754,  now() - interval '10 days',  null, false, null),
    ('seed-v03', '[예시] 5천 원 이하 수분크림 추천',              '예시채널 셋',   45,   now() - interval '20 days',  null, false, null),
    ('seed-v04', '[예시] 건성 피부 한 달 사용 후기 (긴 영상)',     '예시채널 넷',   1260, now() - interval '35 days',  null, false, null),
    ('seed-v05', '[예시] 다이소 신상 크림 하울',                  '예시채널 다섯', 59,   now() - interval '60 days',  null, false, null),
    ('seed-v06', '[예시] 민감성 피부 진정 크림 모음',             '예시채널 여섯', 600,  now() - interval '90 days',  null, false, null),
    ('seed-v07', '[예시] (협찬) 시카 젤크림 리뷰',                '예시채널 일곱', 50,   now() - interval '5 days',   null, true,  '예시: 유료 광고 표시'),
    ('seed-v08', '[예시] 작년 수분크림 추천 (1년 지남)',          '예시채널 여덟', 40,   now() - interval '400 days', null, false, null),
    ('seed-v09', '[예시] 다이소 밤 타입 크림 써 봄',              '예시채널 아홉', 52,   now() - interval '1 day',    null, false, null);

  insert into public.category_videos (category_id, video_id, analyzed_at)
  select cat, id, now() from public.videos where id like 'seed-%';

  -- 3) 제품
  insert into public.products (category_id, display_name) values (cat, '[예시] 촉촉 세라마이드 수분크림') returning id into p_ceramide;
  insert into public.products (category_id, display_name) values (cat, '[예시] 아주 긴 이름을 가진 저자극 판테놀 진정 모이스처라이징 젤 크림 대용량') returning id into p_long;
  insert into public.products (category_id, display_name) values (cat, '[예시] 꾸덕 보습 밤') returning id into p_balm;
  insert into public.products (category_id, display_name) values (cat, '[예시] 산뜻 시카 젤크림') returning id into p_cica;
  insert into public.products (category_id, display_name) values (cat, '[예시] 영상 하나뿐인 크림') returning id into p_single;
  insert into public.products (category_id, display_name) values (cat, '[예시] 확인 안 된 크림') returning id into p_unverified;
  insert into public.products (category_id, display_name, hidden_at) values (cat, '[예시] 신고로 숨긴 크림', now()) returning id into p_hidden;

  -- 4) 언급. 3분 넘는 영상(v02·v04·v06)만 장면 시각(start_seconds)이 있다.
  insert into public.mentions (category_id, video_id, raw_name, product_name, said_good, said_bad, start_seconds, verified, product_id)
  values
    -- 촉촉 세라마이드: 영상 5개 → 1위
    (cat, 'seed-v01', '세라마이드 크림', '촉촉 세라마이드 수분크림', '{"촉촉하다"}', '{}', null, true, p_ceramide),
    (cat, 'seed-v02', '세라 수분크림',   '촉촉 세라마이드 수분크림', '{"촉촉하다","향이 순하다"}', '{"양이 적다"}', 125, true, p_ceramide),
    (cat, 'seed-v03', '세라마이드 크림', '촉촉 세라마이드 수분크림', '{"끈적임이 없다"}', '{"양이 적다"}', null, true, p_ceramide),
    (cat, 'seed-v04', '촉촉 크림',       '촉촉 세라마이드 수분크림', '{"촉촉하다","끈적임이 없다"}', '{}', 412, true, p_ceramide),
    (cat, 'seed-v05', '세라마이드',      '촉촉 세라마이드 수분크림', '{"향이 순하다"}', '{}', null, true, p_ceramide),
    -- 아주 긴 이름: 영상 3개
    (cat, 'seed-v02', '판테놀 젤크림',   '판테놀 진정 젤 크림', '{"가볍게 발린다"}', '{}', 380, true, p_long),
    (cat, 'seed-v04', '판테놀 크림',     '판테놀 진정 젤 크림', '{"가볍게 발린다"}', '{}', 905, true, p_long),
    (cat, 'seed-v06', '판테놀 진정 크림', '판테놀 진정 젤 크림', '{"자극이 없다"}', '{}', 61, true, p_long),
    -- 꾸덕 보습 밤: 영상 3개 (가장 최근 영상 v09가 있어 '아주 긴 이름'보다 앞)
    (cat, 'seed-v01', '보습 밤',         '꾸덕 보습 밤', '{}', '{}', null, true, p_balm),
    (cat, 'seed-v05', '꾸덕 밤',         '꾸덕 보습 밤', '{}', '{}', null, true, p_balm),
    (cat, 'seed-v09', '보습 밤',         '꾸덕 보습 밤', '{}', '{}', null, true, p_balm),
    -- 산뜻 시카: 유효한 영상 2개 (협찬 v07, 1년 지난 v08은 빠진다)
    (cat, 'seed-v03', '시카 젤크림',     '산뜻 시카 젤크림', '{}', '{}', null, true, p_cica),
    (cat, 'seed-v06', '시카 크림',       '산뜻 시카 젤크림', '{}', '{}', 240, true, p_cica),
    (cat, 'seed-v07', '시카 젤크림',     '산뜻 시카 젤크림', '{}', '{}', null, true, p_cica),
    (cat, 'seed-v08', '시카 젤크림',     '산뜻 시카 젤크림', '{}', '{}', null, true, p_cica),
    -- 영상 하나뿐: 목록에 안 보임
    (cat, 'seed-v01', '하나뿐인 크림',   '영상 하나뿐인 크림', '{}', '{}', null, true, p_single),
    -- 확인 안 된: 두 번째 확인 실패가 하나 → 유효한 영상 1개라 안 보임
    (cat, 'seed-v02', '확인 안 된 크림', '확인 안 된 크림', '{}', '{}', 50, true,  p_unverified),
    (cat, 'seed-v03', '확인 안 된 크림', '확인 안 된 크림', '{}', '{}', null, false, p_unverified),
    -- 신고로 숨김: 영상 2개지만 hidden_at이 있어 안 보임
    (cat, 'seed-v01', '숨긴 크림',       '신고로 숨긴 크림', '{}', '{}', null, true, p_hidden),
    (cat, 'seed-v05', '숨긴 크림',       '신고로 숨긴 크림', '{}', '{}', null, true, p_hidden);

  -- 5) 좋은 점·아쉬운 점 문장. 문장마다 그 말을 한 영상이 2개 이상이다(05_decisions.md 7번).
  insert into public.product_points (product_id, kind, sentence, position)
  values (p_ceramide, 'good', '영상에서 ''촉촉하게 발린다''라고 말해요', 1) returning id into pt;
  insert into public.product_point_videos (point_id, video_id) values (pt, 'seed-v01'), (pt, 'seed-v02'), (pt, 'seed-v04');

  insert into public.product_points (product_id, kind, sentence, position)
  values (p_ceramide, 'good', '영상에서 ''끈적임 없이 흡수된다''라고 말해요', 2) returning id into pt;
  insert into public.product_point_videos (point_id, video_id) values (pt, 'seed-v03'), (pt, 'seed-v04');

  insert into public.product_points (product_id, kind, sentence, position)
  values (p_ceramide, 'good', '영상에서 ''향이 순하다''라고 말해요', 3) returning id into pt;
  insert into public.product_point_videos (point_id, video_id) values (pt, 'seed-v02'), (pt, 'seed-v05');

  insert into public.product_points (product_id, kind, sentence, position)
  values (p_ceramide, 'bad', '영상에서 ''용량이 적다''라고 말해요', 1) returning id into pt;
  insert into public.product_point_videos (point_id, video_id) values (pt, 'seed-v02'), (pt, 'seed-v03');

  insert into public.product_points (product_id, kind, sentence, position)
  values (p_long, 'good', '영상에서 ''가볍게 발린다''라고 말해요', 1) returning id into pt;
  insert into public.product_point_videos (point_id, video_id) values (pt, 'seed-v02'), (pt, 'seed-v04');
end $$;

commit;

-- 6) 확인용: 넣은 제품과 열어 볼 주소. 결과 표의 '주소'를 앱 주소 뒤에 붙여 연다.
select
  p.id                                   as "제품 번호",
  p.display_name                         as "제품",
  coalesce(l.video_count, 0)             as "목록에 보이는 언급 영상 수",
  case when l.product_id is null then '안 보임' else '보임' end as "목록",
  '/p/' || p.id                          as "주소"
from public.products p
join public.categories c on c.id = p.category_id and c.slug = 'seed-keyscreen'
left join public.public_product_list l on l.product_id = p.id
order by l.video_count desc nulls last, l.latest_video_at desc nulls last, p.id;
