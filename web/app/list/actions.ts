"use server";
// 내 리스트를 내보냈다(공유하기·글로 복사)는 행동 기록 (2026-12-18, 05_decisions.md 10·12번 고침)
// 기록 종류 'list_export' 는 supabase/migrations/20261218000100_list_export_event.sql 을 돌려야 저장된다.
// 기록이 실패해도 사용자에게는 알리지 않는다(내보내기는 이미 끝났으므로).
import { cookies } from "next/headers";
import { after } from "next/server";
import { ANON_COOKIE, readAnonId } from "@/lib/anon-id";
import { createAdminClient } from "@/lib/supabase/admin";

export async function logListExport(method: "share" | "copy", count: number) {
  if (method !== "share" && method !== "copy") return;
  const anonId = readAnonId((await cookies()).get(ANON_COOKIE)?.value);
  if (!anonId) return;
  after(async () => {
    const { error } = await createAdminClient()
      .from("events")
      .insert({ anon_id: anonId, kind: "list_export", detail: `${method}:${Math.max(0, Math.floor(count))}` });
    if (error) console.error("행동 기록을 저장하지 못했어요:", error.message);
  });
}
