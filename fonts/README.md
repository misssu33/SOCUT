# fonts/ — 네쇼프로젝트 프리셋 웹폰트

SOCUT 의 네쇼프로젝트 프리셋(A·B·C·D·T1·T2)이 쓰는 실제 폰트 파일입니다.
`index.html` 의 `@font-face` 가 `./fonts/` 에서 그대로 불러오므로, 폰에 폰트가 설치돼 있지
않아도(아이폰·안드로이드 공통) 캔버스 미리보기와 내보내기가 같은 모양으로 그려집니다.

| 파일 | 패밀리 이름 | 굵기 | 쓰는 프리셋 |
|---|---|---|---|
| `GmarketSansBold.woff2` | `Gmarket Sans` | Bold(700) | A 만능 · D 큐레이션 · T2 여행 가성비 |
| `SCDream7-ExtraBold.woff` | `S-Core Dream` | 700 | B 강력 문제해결 |
| `SCDream8-Heavy.woff` | `S-Core Dream` | 800 | B 강력 문제해결(더 굵게) |
| `Pretendard-Bold.woff2` | `Pretendard` | Bold(700) | C 뷰티·감성 · T1 여행 감성 |
| `NanumSquareNeoBold.woff2` | `NanumSquare Neo` | Bold(700) | C·T1 선택 시 |
| `JalnanOTF.otf` | `Jalnan OTF` | 단일(400~900) | 자막 디자인 프리셋 폰트 · 여기어때 잘난체 |
| `Pretendard-Black.woff2` | `Pretendard` | Black(900) | 자막 디자인 프리셋 폰트 · 프리텐다드 Black |

## 출처와 라이선스

- **G마켓 산스(Gmarket Sans)** — ㈜지마켓 무료 배포 폰트. 개인·기업 사용 가능, 폰트 파일 자체의
  유료 판매만 금지. 웹 임베딩 허용. 원본 `GmarketSansTTFBold.ttf` 를 웹 배포용 `woff2` 로
  포장했습니다(글리프·이름표는 원본 그대로).
- **에스코어 드림(S-Core Dream)** — ㈜에스코어 무료 배포 폰트. 개인·기업 무료, 재배포 가능,
  파일 수정·판매 금지. 그래서 변환하지 않고 배포본 그대로(`.woff`) 씁니다.
  출처: http://www.s-core.co.kr/who-we-are/font/
- **프리텐다드(Pretendard)** — SIL Open Font License 1.1. 원문 `OFL-Pretendard.txt` 동봉.
  출처: https://github.com/orioncactus/pretendard
- **나눔스퀘어 네오(NanumSquare Neo)** — 네이버·네이버문화재단 나눔글꼴. 무료 사용·수정·재배포
  가능(폰트 단독 유료 판매 금지). 네이버 공식 웹폰트 `NanumSquareNeoTTF-cBd.woff2` 원본 그대로.
  출처: https://campaign.naver.com/nanumsquare_neo

- **여기어때 잘난체(Jalnan)** — ㈜여기어때컴퍼니 무료 배포 폰트. 개인·기업, 인쇄·광고·상품·CI/BI 등
  **상업적 사용 가능**, 소프트웨어 임베딩·번들 재배포 허용(단, 폰트 파일 자체 유료 판매와 임의 수정·개작 재배포 금지).
  그래서 변환하지 않고 배포본 `JalnanOTF.otf` 를 그대로 씁니다. 출처: https://www.goodchoice.kr/font
  (라이선스 안내: “이 페이지에는 ㈜여기어때컴퍼니가 제공한 여기어때 잘난체가 적용되어 있습니다.”)
- **프리텐다드 Black** — SIL Open Font License 1.1, `Pretendard-Black.woff2` (Bold와 같은 패밀리, 900 굵기).

각 폰트의 저작권은 위 제작사에 있습니다. 이 앱은 폰트를 수정하지 않고 웹 임베딩 용도로만
포함합니다.
