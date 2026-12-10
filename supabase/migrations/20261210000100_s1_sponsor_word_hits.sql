-- S1. 협찬 낱말은 '후보'로만 적는다 (docs/05_decisions.md 6번, 2026-12-10 고침)
-- 처음 돌려 보니 "유료광고를 포함하지 않습니다", "광고가 아닙니다" 같은 문장 때문에
-- 내돈내산 영상 4개가 협찬으로 잘못 표시됐다.
-- 그래서 낱말은 협찬 판정에 쓰지 않고, S2에서 AI가 설명을 읽고 판단할 때 참고하도록 따로 적는다.

alter table public.videos
  add column if not exists sponsor_word_hits text[];

comment on column public.videos.sponsor_word_hits is '제목·설명에서 찾은 협찬 낱말 (판정 아님, S2 AI 참고용)';
