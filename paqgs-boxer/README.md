# paqgs-boxer

원화의 두 체형(인파이터, 아웃복서)을 **skinned quad Gaussian splat**으로 만든 캐릭터와 그 도구입니다.
그림은 이 캐릭터들이 기준이고, 모션의 형식은 `../pixel-boxer`에서 가져올 예정입니다(순서: 인물 모델링 완성 → QC → 액션 이식 시험; `../pixel-boxer/docs/pending.md` 2026-12-15 절).

```sh
npm install                       # three, vite, typescript (벤치와 타입 검사에만)
python3 -I tools/build.py all     # 원화(tools/art/) → src/splatData.ts   (--debug <폴더>: 중간 그림, --no-write: 쓰지 않음)
npm run bench                     # http://localhost:5198/bench/index.html (window.__S)
node bench/check.mjs <debug> <out>            # 원화를 그린 자세의 정면과 턴어라운드를 그림
python3 -I tools/compare.py <debug> <out>     # 정면을 원화와 대조 (실루엣 IoU, 색 PSNR)
npm run typecheck
```

- `tools/build.py` 원화의 정면을 종이에서 떼어 몸의 부분으로 나누고, 옆모습(`tools/turn.py`)으로 앞뒤 두께를, 뒷모습으로 등의 그림을 얻어 방향 있는 가우시안 원판(surfel)으로 뽑습니다. splat마다 뼈 넷까지의 가중치.
- `src/splat.ts` 불러오기와 셰이더(뼈 텍스처로 스키닝, 보는 방향에 따라 정면 · 뒷면 · 옆면 그림을 고름). `src/rig.ts` 모델의 관절 20개.
- 원화: `tools/art/`(무손실 WebP). `outboxer_sheet2.webp`는 2026-12-15에 받은 아웃복서 시트(가드 3/4 · 옆 · 뒤 · 스트레이트 · 얼굴/글러브/신발 확대).
