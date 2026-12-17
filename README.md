# 🎲 주사위 세계여행

가족이 태블릿 한 대를 돌려가며 하는 주사위 땅따먹기 보드게임 (2~4명, 빈자리는 컴퓨터).

- 플레이: https://talktochiyoung-tech.github.io/dice-trip/
- 엔진 테스트: https://talktochiyoung-tech.github.io/dice-trip/test.html

## 구조
- `js/settings.js` — 모든 숫자(설정 JSON)와 프리셋(정식 / 빠른 게임 / 6살 모드 / 내 프리셋)
- `js/engine.js` — 규칙 엔진. 화면 없음, 시드 고정 랜덤, 결정이 필요하면 `yield`로 요청
- `js/ai.js` — 컴퓨터 플레이어 (규칙 시뮬레이터의 판단 로직)
- `js/ui.js`, `index.html`, `style.css` — 2D 보드 화면
- `test.html` — 컴퓨터끼리 수천 판 돌려 승률·역전 지표 확인
- `tools/sim-literal.html` — 원본 C 시뮬레이터를 한 줄씩 옮긴 검증용 페이지

게임 저장은 시드 + 선택 기록으로 해서, '이어하기'는 기록을 다시 재생해 같은 상태로 돌아가요.
