// 브라우저(화면)에서 Supabase에 연결할 때 쓰는 함수
// 사용 예: "use client" 파일 안에서 const supabase = createClient();
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
