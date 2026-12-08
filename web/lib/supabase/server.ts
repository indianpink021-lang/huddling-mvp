// 서버(페이지를 만드는 쪽)에서 Supabase에 연결할 때 쓰는 함수
// 사용 예: 페이지 파일 안에서 const supabase = await createClient();
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // 페이지를 그리는 중에는 쿠키를 저장할 수 없어서 생기는 오류예요.
            // 로그인 기능을 붙일 때 따로 처리하므로 지금은 무시해도 돼요.
          }
        },
      },
    },
  );
}
