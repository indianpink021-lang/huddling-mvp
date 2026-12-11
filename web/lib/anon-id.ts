// 익명 번호: 로그인 없이 같은 기기인지 구분하려고 쿠키에 저장해 두는, 이름 없는 번호 (05_decisions.md 5번)
// 만드는 곳은 proxy.ts, 읽는 곳은 화면(서버)이다.

export const ANON_COOKIE = "anon_id";
export const ANON_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1년

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 쿠키 값이 우리가 만든 모양(무작위 번호)인지 확인한다. 아니면 null
export function readAnonId(value: string | undefined): string | null {
  return value && UUID.test(value) ? value : null;
}
