# Tavily 검색 품질 테스트

국내 화장품 상품 정보와 유사 제품 비교 콘텐츠를 Tavily가 얼마나 정확하게 찾는지 확인하기 위한 로컬 도구입니다. 외부 패키지 설치 없이 Node.js(18 이상)만 있으면 됩니다.

## 실행

```bash
cp .env.example .env   # .env에 TAVILY_API_KEY 입력
npm start              # http://localhost:3000
```

## 기능

- 검색어 입력 + Search 버튼 (버튼을 눌렀을 때만 API 호출)
- Basic(1 크레딧) / Advanced(2 크레딧) 검색 방식 선택
- 결과 제목 · 본문 요약 · 출처 URL · 관련도 점수 표시
- API 요청/응답 원본 JSON 보기 및 복사
- 크레딧: 이번 검색 사용량(`usage.credits`), 세션 누적, "계정 사용량 조회"(Tavily `/usage`, 크레딧 소모 없음)
- 선택 옵션: 결과 수, AI 요약 답변, 한국 결과 우선(`country: south korea`), 특정 도메인만 검색
- API 오류(잘못된 키, 한도 초과 등) 발생 시 오류 메시지 표시

API 키는 서버(`server.js`)에서만 사용되며 브라우저로 전달되지 않습니다. 서버는 `127.0.0.1`에만 바인딩됩니다.
