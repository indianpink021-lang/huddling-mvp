// 서버에서 공개 키로 Supabase에 연결할 때 쓰는 함수. 쿠키를 쓰지 않는다.
// 모두에게 같은 내용(종류·제품 순위·제품 내용)을 캐시로 담아 둘 때 쓴다(lib/public-data.ts).
// 쿠키를 읽는 함수("use cache" 안에서는 쓸 수 없다)와 달라서, 담아 둔 결과를 누구에게나 보여 줘도 된다.
import { createClient } from "@supabase/supabase-js";

export function createPublicClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
