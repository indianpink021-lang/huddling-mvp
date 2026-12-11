// 다이소몰 검색 결과 주소를 대표 이름으로 만든다 (05_decisions.md 9번)
// 주소만 만들 뿐 다이소몰의 내용은 가져오지도 저장하지도 않는다.
export function daisoMallSearchUrl(displayName: string): URL {
  const url = new URL("https://www.daisomall.co.kr/ds/dst/SCR_DST_0015");
  url.searchParams.set("searchTerm", displayName); // 이름은 주소용으로 바꿔 넣는다
  return url;
}
