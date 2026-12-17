# 떡 큐브 (Tteok cubes)

한국 떡 8종을 gouache 스타일로 그려, 틀에 넣어 키운 네모 수박처럼 말랑한 육면체로 조립한 asset 세트.

![overview](assets/overview.jpg)

송편 · 인절미 · 백설기 · 무지개떡 · 팥시루떡 · 꿀떡 · 약식 · 쑥절편

## 구성 (`assets/<id>/`)

| 파일 | 내용 |
| --- | --- |
| `icon/{front,right,left,back,top,bottom}.webp` | 면별 그림. iPhone 앱 아이콘 프레임(squircle)에 꽉 차게 부풀린 버전, 투명 배경, 1024px |
| `texture/*.jpg` | 큐브에 입히는 full-bleed 정사각 면 텍스처, 1024px |
| `cube.png` | 조립된 떡 큐브 3/4 뷰, 투명 배경, 1024px |
| `turntable.webp` | 45° 간격 8방향 스프라이트 스트립 (512px × 8) |
| `<id>.glb` | 6면 텍스처가 들어간 soft cube 3D 모델 (glTF binary) |
| `sheet.jpg` | 턴어라운드(앞·옆·뒤) + 전개도 + 조립 결과 시트 |

`assets/overview.jpg`는 8종 큐브, `assets/icons.jpg`는 8종 앞면 아이콘 모음.

## 다시 만들기

```bash
npm install
node build.cjs                      # 전체, 1024px
node build.cjs --size 512 --only kkul,siru --out preview --preview   # 빠른 미리보기
```

Playwright(Chromium)가 필요하다. 그림은 전부 코드로 그린다 — 사진이나 생성 이미지는 쓰지 않았다.

- `src/engine.js` — 붓 자국, 설기 crumb, 종이결, 그리고 명암을 평평한 톤 단계로 끊어 칠하는 gouache compositor
- `src/tteok.js` — 떡 8종의 색·켜·고명 정의
- `src/cube.js` — squircle과 같은 지수(4.6)의 superquadric 큐브, 렌더와 GLB export
- `src/main.js` — 시트 조판

면 방향은 바깥에서 본 기준이다. 윗면 그림은 아래쪽이 앞, 아랫면 그림은 위쪽이 앞.
