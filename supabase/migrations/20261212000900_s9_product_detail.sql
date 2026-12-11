-- S9. 제품 화면에서 영상들이 말한 좋은 점·아쉬운 점과 영상 목록을 본다 (docs/06_slices.md)
-- 보기 2개(public_product_detail, public_product_videos)를 만들고,
-- S5에서 미뤄 둔 문장 표 2개(product_points, product_point_videos)의 공개 읽기 규칙을 더한다.
-- 보기는 만든 사람 권한으로 표를 읽으므로(RLS를 거치지 않음), 아래 칸 말고는 아무것도 내보내지 않는다.

-- 1) 공개용 제품 정보 (보기) ---------------------------------------------------
-- S8의 목록과 같은 조건(열린 종류, 숨기지 않음, 유효한 언급이 있는 영상 2개 이상)의 제품만 보인다.
-- 그 밖의 제품 번호로 들어오면 화면은 "찾을 수 없는 제품이에요"를 보여 준다.
create or replace view public.public_product_detail as
select
  l.product_id,
  l.category_id,
  l.display_name,
  l.video_count
from public.public_product_list l;

comment on view public.public_product_detail is '제품 화면에 보여 줄 제품 이름과 언급 영상 수 (S9). 공개 키로 읽는다.';

grant select on table public.public_product_detail to anon, authenticated, service_role;

-- 2) 제품마다 언급한 영상 목록 (보기) ------------------------------------------
-- 유효한 언급이 있는 영상만 넣는다(협찬·지워진 영상·1년 넘은 영상은 빠진다).
-- 그래서 영상 목록의 수가 "영상 N개"의 N과 같다.
-- AI 원래 답(부른 이름, 영상별 의견)은 넣지 않는다.
create or replace view public.public_product_videos as
select distinct
  d.product_id,
  v.id             as video_id,
  v.title,
  v.channel_title,
  v.thumbnail_url,
  v.published_at
from public.public_product_detail d
join public.mentions m
  on m.product_id = d.product_id
 and m.verified is true
join public.videos v
  on v.id = m.video_id
 and v.removed_at is null
 and v.sponsored is false
 and v.published_at >= now() - interval '1 year';

comment on view public.public_product_videos is '제품마다 유효한 언급이 있는 영상의 번호·제목·채널·썸네일·올린 날 (S9). 공개 키로 읽는다.';

grant select on table public.public_product_videos to anon, authenticated, service_role;

-- 3) 좋은 점·아쉬운 점 문장: 공개된 제품의 것만 누구나 읽는다 ------------------
grant select on table public.product_points to anon, authenticated;

drop policy if exists "공개된 제품의 문장은 누구나 읽을 수 있다" on public.product_points;
create policy "공개된 제품의 문장은 누구나 읽을 수 있다"
  on public.product_points for select
  to anon, authenticated
  using (product_id in (select product_id from public.public_product_detail));

-- 문장마다 그 말을 한 영상 목록: 읽을 수 있는 문장의 것만 (위 규칙이 함께 걸린다)
grant select on table public.product_point_videos to anon, authenticated;

drop policy if exists "읽을 수 있는 문장의 영상 목록은 누구나 읽을 수 있다" on public.product_point_videos;
create policy "읽을 수 있는 문장의 영상 목록은 누구나 읽을 수 있다"
  on public.product_point_videos for select
  to anon, authenticated
  using (point_id in (select id from public.product_points));

-- 쓰기 규칙은 만들지 않는다. 그래서 공개 키로는 문장을 넣거나 고치거나 지울 수 없고, 스크립트(비밀 키)만 쓴다.
