# 부산 퍽커스 아이스하키 · 회원 활동 페이지 (예시)

부산 퍽커스 아이스하키 회원 활동 페이지의 **예시 화면**입니다. 화면에 나오는 회원·출석·회비·경기 기록·알림톡 내용은 모두 가짜 데이터이며 실제 운영 시트와 연결되어 있지 않습니다.

- 접속 주소: https://mmj124412.github.io/puckers_activity/
- 구성: 단일 `index.html` (별도 빌드 없음) + `assets/puckers-badge.jpg` (PROPERTY OF PUCKERS 팀마크)
- 탭: 홈 / 이번 달 / 월별 / 회비·결제 / 경기 기록 / 알림톡 / 관리자
- 다크 모드: 브라우저 설정을 따르며, 주소 뒤에 `?theme=dark` 또는 `?theme=light`를 붙이면 고정할 수 있습니다.
- 반응형: 휴대폰에서는 전체 화면, 720px 이상 브라우저에서는 가운데 정렬 카드(`<html data-wide>`)로 보입니다.
- 배포: GitHub Pages (`gh-pages` 브랜치 `/` 경로). `main`과 내용이 같습니다. 수정 후 올릴 때는 `git push origin main:gh-pages`도 함께 실행해야 사이트에 반영됩니다.

## 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 페이지 전체 (HTML · CSS · JS 한 파일) |
| `assets/puckers-badge.jpg` | 퍽커스 팀마크 — 파비콘, 상단 히어로, 알림톡 프로필 아이콘, 관리자 상단에 사용 |
