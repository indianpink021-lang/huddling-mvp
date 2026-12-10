-- 이전 주제(판매처 후기 거르기)의 표를 지운다. (docs/05_decisions.md 14번)
-- 새 주제에서 products라는 이름을 다른 뜻(영상 언급을 묶은 제품)으로 다시 쓰기 때문이다.
-- 표를 지우면 그 표의 읽기 규칙(policy)과 권한(grant)도 함께 사라진다.
-- 되돌릴 수 없다. 코드와 데이터 파일은 git 커밋 795c43b까지의 기록에 남아 있다.

-- 다른 표를 가리키는 표부터 지운다: review_bodies → reviews → products
drop table if exists public.review_bodies;
drop table if exists public.reviews;
drop table if exists public.products;
