// 유튜브 영상 정보를 저장할 모양으로 바꾸는 도우미 (S1 영상 찾기, S13 주간 수집이 함께 쓴다)
// 05_decisions.md 6·13번

export const SPONSOR_WORDS = ["협찬", "광고", "유료 광고", "제품 제공", "지원받아", "#ad"];

// "PT1H2M3S" 같은 길이 표기를 초로 바꾼다.
export function durationToSeconds(iso) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? "");
  if (!m) return 0;
  const [, d, h, min, s] = m.map((x) => Number(x ?? 0));
  return d * 86400 + h * 3600 + min * 60 + s;
}

// 유튜브 '유료 광고 포함' 표시가 있는지 (협찬 판정)
export function hasPaidFlag(video) {
  return video.paidProductPlacementDetails?.hasPaidProductPlacement === true;
}

// 제목·설명에서 협찬 낱말을 찾는다 (판정 아님, 후보)
export function sponsorWordHits(video) {
  const text = `${video.snippet.title}\n${video.snippet.description ?? ""}`.toLowerCase();
  return SPONSOR_WORDS.filter((w) => text.includes(w.toLowerCase()));
}

// 유튜브 API의 영상 정보 → videos 표 한 줄.
// stored: 이미 저장된 줄(있으면). S2에서 AI가 협찬이라고 판단해 둔 표시는 새로 받을 때 지우지 않는다.
export function toVideoRow(video, stored) {
  const paid = hasPaidFlag(video);
  const aiSponsored = !paid && stored?.sponsored_reason === "AI 판단";
  const words = sponsorWordHits(video);
  const thumbs = video.snippet.thumbnails ?? {};
  return {
    id: video.id,
    title: video.snippet.title,
    channel_title: video.snippet.channelTitle,
    duration_seconds: durationToSeconds(video.contentDetails?.duration),
    published_at: video.snippet.publishedAt,
    thumbnail_url: (thumbs.medium ?? thumbs.high ?? thumbs.default)?.url ?? null,
    sponsored: paid || aiSponsored,
    sponsored_reason: paid ? "유료 광고 표시" : aiSponsored ? "AI 판단" : null,
    sponsor_word_hits: words.length > 0 ? words : null,
    last_checked_at: new Date().toISOString(),
  };
}
