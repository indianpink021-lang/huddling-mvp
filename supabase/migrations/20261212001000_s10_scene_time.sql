-- S10. 영상(긴 영상은 그 장면)으로 바로 가서 확인한다 (docs/06_slices.md, 05_decisions.md 3번)
-- 보기 public_product_videos 맨 끝에 start_seconds(장면 시각)를 더한다.
-- 공개 키로는 장면 시각만 더 읽게 된다. 부른 이름·영상별 의견 같은 AI 원래 답은 여전히 내보내지 않는다.
--
-- 같은 영상에서 한 제품을 두 번 언급했으면 가장 이른 시각을 쓴다(영상 한 줄에 시각 하나).
-- 3분(180초) 넘는 영상만 시각을 내보낸다. 3분 이하 영상은 항상 비어 있다.
-- (보기의 칸은 끝에만 더할 수 있어서 앞의 칸 순서는 S9와 같다)
create or replace view public.public_product_videos as
select
  d.product_id,
  v.id             as video_id,
  v.title,
  v.channel_title,
  v.thumbnail_url,
  v.published_at,
  min(m.start_seconds) filter (where v.duration_seconds > 180) as start_seconds
from public.public_product_detail d
join public.mentions m
  on m.product_id = d.product_id
 and m.verified is true
join public.videos v
  on v.id = m.video_id
 and v.removed_at is null
 and v.sponsored is false
 and v.published_at >= now() - interval '1 year'
group by d.product_id, v.id;

comment on view public.public_product_videos is '제품마다 유효한 언급이 있는 영상의 번호·제목·채널·썸네일·올린 날·장면 시각(3분 넘는 영상만) (S9·S10). 공개 키로 읽는다.';

grant select on table public.public_product_videos to anon, authenticated, service_role;
