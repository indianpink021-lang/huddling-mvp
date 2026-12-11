// 서버에서 비밀 키로 Supabase에 연결할 때 쓰는 함수 (행동 기록 저장 등)
// 비밀 키는 .env.local 의 SUPABASE_SECRET_KEY 에서만 읽는다. NEXT_PUBLIC_ 이 아니라서 브라우저로 가지 않는다.
// 이 파일은 서버 코드에서만 불러야 한다.
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) throw new Error("SUPABASE_SECRET_KEY 가 .env.local 에 없어요");
  return createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
