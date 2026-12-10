-- S3. AI에게 다르게 다시 물어, 맞지 않는 언급을 뺀다 (docs/06_slices.md)
-- mentions.verified 칸은 S2에서 이미 만들었다. 여기서는 첫 화면용 숫자 보기에 '확인됨 수'만 더한다.
-- 숫자만 내보낸다. 언급 내용은 여전히 공개 키로 읽을 수 없다.

create or replace view public.category_video_counts as
select
  c.id                                                         as category_id,
  count(v.id)::int                                             as video_count,
  count(v.id) filter (where cv.analyzed_at is not null)::int   as analyzed_count,
  coalesce((
    select count(*)::int
    from public.mentions m
    join public.videos mv on mv.id = m.video_id and mv.removed_at is null
    where m.category_id = c.id
  ), 0)                                                        as mention_count,
  coalesce((
    select count(*)::int
    from public.mentions m
    join public.videos mv on mv.id = m.video_id and mv.removed_at is null
    where m.category_id = c.id and m.verified is true
  ), 0)                                                        as verified_count
from public.categories c
left join public.category_videos cv on cv.category_id = c.id
left join public.videos v           on v.id = cv.video_id and v.removed_at is null
group by c.id;

comment on view public.category_video_counts is '종류마다 찾아 둔 영상 수, 분석한 영상 수, 언급 수, 확인됨 수 (S1~S3 임시 첫 화면)';

grant select on table public.category_video_counts to anon, authenticated, service_role;
