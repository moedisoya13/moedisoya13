# 조용한 장부 — test cook 01

방 하나짜리 잠입 시제품입니다. 기성 game engine 없이 `src/engine`의 작은 engine 위에서 돕니다.
캐릭터, map, 이름, 그림은 모두 이 시제품을 위해 새로 만든 것입니다.

## 실행

```
npm run serve     # http://localhost:8080 (휴대폰에서는 같은 network의 PC 주소로 접속)
npm test          # engine과 game 규칙 test 13개
npm run assets    # assets/*.png 다시 생성 (tools/gen-assets.mjs의 문자 map을 고친 뒤)
```

조작: 화면을 누른 채 끌면 그 방향으로 걷습니다(8방향). 키보드는 방향키 또는 WASD.

## 구조

| 위치 | 내용 |
| --- | --- |
| `src/engine/loop.js` | 60Hz 고정 tick loop |
| `src/engine/grid.js` | 8 px cell 속성 grid, box 이동 충돌 |
| `src/engine/fsm.js` | table 기반 상태 기계 (primitive가 결과 코드를 돌려주면 table이 다음 상태를 고름) |
| `src/engine/input.js` | touch stick과 키보드 → 8방향 |
| `src/engine/screen.js` | 정수 배율 pixel canvas, sprite sheet |
| `src/game/config.js` | 조정 수치 전부 (속도, 시야, 경계 시간) |
| `src/game/room.js` | 방 map(문자), 순찰 route |
| `src/game/vision.js` | 방향별 시야 cell 집합 + 가림 판정 |
| `src/game/alert.js` | 방 전체의 경계 counter (발각 → 수색 → 평온) |
| `src/game/guard.js` | 경비 상태 table과 primitive |
| `src/game/game.js` | 한 tick의 처리 순서, 승패 |
| `src/game/render.js` | 화면 그리기 |

한 tick의 순서: 입력 → 플레이어 이동 → 경비(시야는 2 tick마다 교대로, 행동은 매 tick) → 경계 counter → 장부·출구 판정.

## Sprite rules

`tools/gen-assets.mjs`의 캐릭터는 아래 규칙으로 그립니다.

- 칸은 16×24 px, 서 있는 키는 약 20 px, 발은 21번째 행.
- 약 6등신. 위에서 비스듬히 내려다본 구도라 머리는 작고(폭 4 px 안팎) 어깨가 가장 넓으며(10 px 안팎) 다리는 발목 2 px까지 좁아집니다.
- 윤곽선을 그리지 않습니다. 어두운 색(D)이 몸 덩어리의 약 70%, 중간색(M)이 빛 받는 면(왼쪽 위)의 약 30%, 강조색은 몇 pixel만.
- 캐릭터 하나에 색상 계열 하나. 바닥은 밝게 두어 명도 차이로 캐릭터가 읽히게 합니다.
- 좌우 대칭 자세를 피합니다. 한쪽으로 날리는 것(목도리)이나 한 손에 든 것(등불)을 둡니다.
- 옆모습은 폭 7 px 안팎. 왼쪽은 오른쪽 그림을 반전해서 씁니다.
- 걷기 frame은 이동 거리로 넘깁니다(6 px마다 한 장). 속도가 달라도 발이 미끄러지지 않습니다.

## 다음 단계

증원 → 소음 → 은폐 → 무기 순서로 붙일 예정입니다. 모두 `guard.js`의 table에 상태를 더하고 `alert.js`의 단계에 반응을 거는 방식으로 들어갑니다.
