// S6. 첫 측정을 통과한 종류를 구매자에게 연다 (docs/06_slices.md S6, 05_decisions.md 4번)
//
// 실행: web 폴더에서  npm run category:open -- 수분크림
//
// 측정 표를 다시 계산해서 "통과"일 때만 categories.is_open 을 참으로 바꾼다.
// 종류 열기는 비밀 키를 쓰는 이 스크립트만 한다(공개 키로는 종류를 읽기만 할 수 있다).

import { connect, fail, findCategory, printScore, scoreMeasureFile } from "./measure-lib.mjs";

const supabase = connect();
const category = await findCategory(supabase, process.argv[2], "category:open");

if (category.is_open) {
  console.log(`[${category.name}] 이미 열려 있어요.`);
  process.exit(0);
}

const score = await scoreMeasureFile(category.slug);
printScore(category.name, score);
if (!score.pass) fail(`\n미통과라서 [${category.name}]을(를) 열지 않았어요.`);

const { error } = await supabase.from("categories").update({ is_open: true }).eq("id", category.id);
if (error) fail("종류를 열지 못했어요:", error);
console.log(`\n[${category.name}]을(를) 열었어요 (is_open = 참).`);
