-- S13. 매주 새 영상을 모으고, 영상 정보를 새로 받는다 (docs/06_slices.md, 05_decisions.md 2·13번)
-- 1) 제품마다 '문장 정리 때 쓴 영상 목록'을 적어 둔다. 지금 유효한 영상 목록과 다를 때만 문장을 다시 정리한다.
-- 2) 문장마다 그 말을 한 영상 목록에서, 지워졌거나 1년 지난(=보기에서 빠진) 영상은 공개 키로 읽히지 않게 한다.
--    그래서 문장 옆 "(영상 K개)"도 함께 줄어든다. (언급 수와 영상 목록은 S8·S9 보기가 이미 거른다)

alter table public.products add column if not exists points_video_ids text[];
comment on column public.products.points_video_ids is
  '마지막으로 문장을 정리할 때 쓴 유효한 영상 번호 목록(정렬). 주간 수집이 지금 목록과 비교해 바뀐 제품만 다시 정리한다 (S13)';

-- 지금 있는 문장은 지금의 유효한 영상으로 만든 것이므로, 그 목록을 채워 둔다
-- (안 채우면 첫 주간 수집 때 모든 제품의 문장을 다시 만든다). 정렬은 스크립트와 같게 글자 코드 순(collate "C").
update public.products p
set points_video_ids = sub.ids
from (
  select product_id, array_agg(video_id order by video_id collate "C") as ids
  from (
    select distinct m.product_id, m.video_id
    from public.mentions m
    join public.videos v on v.id = m.video_id
    where m.verified = true
      and m.product_id is not null
      and v.sponsored = false
      and v.removed_at is null
      and v.published_at >= now() - interval '1 year'
  ) valid
  group by product_id
) sub
where sub.product_id = p.id
  and p.points_video_ids is null;

drop policy if exists "읽을 수 있는 문장의 영상 목록은 누구나 읽을 수 있다" on public.product_point_videos;
drop policy if exists "읽을 수 있는 문장의, 아직 유효한 영상만 누구나 읽을 수 있다" on public.product_point_videos;
create policy "읽을 수 있는 문장의, 아직 유효한 영상만 누구나 읽을 수 있다"
  on public.product_point_videos for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.product_points pp                       -- 공개된 제품의 문장만 (위 규칙이 함께 걸린다)
      join public.public_product_videos pv                -- 그 제품의 유효한 영상만 (S9·S10 보기)
        on pv.product_id = pp.product_id
      where pp.id = product_point_videos.point_id
        and pv.video_id = product_point_videos.video_id
    )
  );
