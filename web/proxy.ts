// 처음 온 기기에 익명 번호를 만들어 쿠키에 저장한다 (docs/06_slices.md S8, 05_decisions.md 5번)
// 화면을 그리는 중에는 쿠키를 저장할 수 없어서(Next.js cookies 가이드), 화면보다 먼저 도는 proxy에서 한다.
import { NextResponse, type NextRequest } from "next/server";
import { ANON_COOKIE, ANON_MAX_AGE_SECONDS, readAnonId } from "@/lib/anon-id";

export function proxy(request: NextRequest) {
  if (readAnonId(request.cookies.get(ANON_COOKIE)?.value)) return NextResponse.next();

  const anonId = crypto.randomUUID();
  // 이번 요청의 화면도 새 번호를 읽을 수 있게 요청 쪽에도 넣는다.
  request.cookies.set(ANON_COOKIE, anonId);
  const response = NextResponse.next({ request });
  // 기기에 저장한다. 화면의 자바스크립트로는 읽지 못하게(httpOnly) 한다.
  response.cookies.set({
    name: ANON_COOKIE,
    value: anonId,
    path: "/",
    maxAge: ANON_MAX_AGE_SECONDS,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export const config = {
  // 화면 주소에만 돈다. 정적 파일·이미지·파비콘은 뺀다.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)"],
};
