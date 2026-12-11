// S6. 첫 측정 계산 (docs/06_slices.md S6, PRD 4장)
//
// 실행: web 폴더에서  npm run measure:score -- 수분크림
//
// K가 O/X를 채운 web/out/measure-{종류}.csv 를 읽어
// - 제품 이름, 같은 제품 묶기, 3분 넘는 영상의 장면 시각(앞뒤 10초)이 맞은 비율
// - 두 번째 확인에서 빠진 언급 가운데 실제로는 맞았던 비율
// 을 출력하고, 세 가지가 모두 95% 이상이면 "통과"를 출력한다. DB는 바꾸지 않는다.

import { connect, findCategory, printScore, scoreMeasureFile } from "./measure-lib.mjs";

const supabase = connect();
const category = await findCategory(supabase, process.argv[2], "measure:score");
const score = await scoreMeasureFile(category.slug);
printScore(category.name, score);
if (score.pass) console.log(`\n이제 npm run category:open -- ${category.name} 로 이 종류를 열 수 있어요.`);
