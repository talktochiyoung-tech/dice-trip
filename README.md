# 🎲 주사위 세계여행

가족이 태블릿 한 대를 돌려가며 하는 주사위 땅따먹기 보드게임 (2~4명, 빈자리는 컴퓨터).

- 플레이: https://talktochiyoung-tech.github.io/dice-trip/
- 엔진 테스트: https://talktochiyoung-tech.github.io/dice-trip/test.html

## 구조
- `js/settings.js` — 모든 숫자(설정 JSON)와 프리셋(정식 / 빠른 게임 / 6살 모드 / 내 프리셋)
- `js/engine.js` — 규칙 엔진. 화면 없음, 시드 고정 랜덤, 결정이 필요하면 `yield`로 요청
- `js/ai.js` — 컴퓨터 플레이어 (규칙 시뮬레이터의 판단 로직)
- `js/ui.js`, `index.html`, `style.css` — 화면 (안내 카드, 선택 버튼, 2D 보드)
- `js/board3d.js` — 3D 쿼터뷰 보드. 바다·섬·칸·건물·말·주사위·동전 효과를 전부 코드로 만들어요 (외부 그림 없음). WebGL이 안 되면 2D로
- `js/flags.js` — 나라 국기를 캔버스에 직접 그려요 (윈도우는 국기 이모지가 글자로 나와서)
- `js/sound.js` — 효과음과 배경음악. 녹음 파일 없이 Web Audio로 그 자리에서 만들어요
- `vendor/` — Three.js r187 (MIT, 레포 안에 넣어 둠: 앱 안에서 외부 주소를 안 쓰려고)
- `test.html` — 컴퓨터끼리 수천 판 돌려 승률·역전 지표 확인
- `tools/sim-literal.html` — 원본 C 시뮬레이터를 한 줄씩 옮긴 검증용 페이지

게임 저장은 시드 + 선택 기록으로 해서, '이어하기'는 기록을 다시 재생해 같은 상태로 돌아가요.

## 3D 모델

`models/`의 동물 말과 랜드마크 10곳은 poly.pizza 무료 모델이에요 (CC-BY 3.0 / CC0). 출처는 [CREDITS.md](CREDITS.md). 나머지 랜드마크 14곳은 `js/landmarks3d.js`에서 코드로 만들어요.

## 올릴 때

파일을 고치면 `index.html`의 `?v=숫자`와 `sw.js`의 `dicetrip-v숫자`를 같이 올려요. 그래야 기기에 남은 예전 파일 대신 새 파일을 받아요.
