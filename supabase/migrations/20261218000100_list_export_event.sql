-- 2026-12-18: 내 리스트를 "공유하기"나 "글로 복사"로 내보낸 것을 행동 기록에 남긴다 (05_decisions.md 10·12번 고침)
-- events.kind 에 7번째 종류 'list_export' 를 더한다. detail 에는 'share:개수' 또는 'copy:개수' 를 적는다(예: copy:3).
-- 여러 번 돌려도 결과가 같다.

-- kind 칸의 예전 검사 규칙을 이름과 상관없이 지운다(표를 만들 때 이름 없이 붙인 규칙이라서)
do $$
declare r record;
begin
  for r in
    select conname from pg_constraint
    where conrelid = 'public.events'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%kind%'
  loop
    execute format('alter table public.events drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.events add constraint events_kind_check check (kind in (
  'category_open',   -- 1. 종류를 열었다 (S8)
  'product_open',    -- 2. 제품 화면을 열었다 (S9)
  'video_click',     -- 3. 영상 링크나 장면 바로 가기를 눌렀다 (S10)
  'buy_intent',      -- 4. "사 볼래요"(리스트에 저장)를 누르거나 취소했다 (S11)
  'mall_click',      -- 5. 다이소몰 링크를 눌렀다 (S11)
  'report',          -- 6. "정보가 틀렸어요"를 눌렀다 (S12)
  'list_export'      -- 7. 내 리스트를 공유하거나 글로 복사했다 (2026-12-18)
));
