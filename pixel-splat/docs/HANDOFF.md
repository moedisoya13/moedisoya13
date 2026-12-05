# HANDOFF — Pixel art 쿼드 가우시안 스플랫 · BB 필드 테스트

> 인계 **H3** · 갱신 2026-12-05 · H2를 받은 세션 `session_01Juyi5FnqrET9yVfMPeWnDG` ("Pixel art quad gaussian splats H2")가 올림. **이 줄기(BB 필드 테스트)는 멈춤** — 아래 "H3 갱신" 참고.
> (H2 원문) 인계 **H2** · 작성 2026-11-30 · 이전 세션 `session_01Juyi5CsKe8tKoYnxVEPuQA` ("Pixel art quad gaussian splats 모델링") → 새 세션 **"Pixel art quad gaussian splats · BB 필드 테스트 ×2 (파쿠르 준비)"**
> 이 문서 하나로 이어서 작업할 수 있게 썼습니다. H1(니케 시기, 2026-11-25)의 인계 문서는 git 기록(`git show 1ff55e6:pixel-splat/docs/HANDOFF.md`)에 있습니다.

## 0. 30초 요약

- **무엇**: `pixel-splat/`은 3D 모델을 납작한 가우시안 splat 수만 개로 표현해 저해상도 픽셀아트로 그리는 렌더러입니다. 지금은 그 위에서 **게임 기획 단계의 프로토타입**을 만들고 있습니다.
  - 맨몸 마네킹 **BB**(베이스 바디)로 액션을 먼저 개발하고, 스킨은 나중에 입힙니다.
  - 맵은 **그레이박스**(회색 상자로 만든 임시 맵)로 먼저 만듭니다.
  - 결과물은 claude.ai에서 바로 해 볼 수 있는 artifact 페이지 **「BB 필드 테스트」**입니다.
- **현재 빌드**: **×2 밀도**(BB 약 32px), 45° 카메라, 60fps 스프라이트 8방향.
  - 동작: 숨 쉬는 가드 대기, 사람 보행 기준 걷기·달리기, 출발·멈춤·전환, 원투(복싱 카탈로그에서 가져옴)
  - 원투 관련: 이동 중 급정지 원투, 원투 연타
  - 화면·조작: iPhone 맞춤 화면, 떠다니는 스틱
- **미결**: 미결 카탈로그 artifact에서 사용자가 답하는 중입니다(§6).
- **다음 할 일**: §8의 시작 절차를 따릅니다. 미결 briefing을 한 다음, Opus(high) 10회 점검을 제안합니다.

## H3 갱신 (2026-12-05)

- H2를 받은 세션(`session_01Juyi5FnqrET9yVfMPeWnDG`)은 §8의 1~4단계(동기화 확인, 카탈로그 응답 읽기 시도, 미결 briefing)까지 하고, 사용자가 **새 프로젝트 `moedisoya13/quad-splat-game`**(Quad Gaussian splat 던전 크롤 로그라이크)로 옮기면서 이 줄기의 작업을 멈췄습니다. 그쪽 인계는 `quad-splat-game`의 `docs/HANDOFF.md`(H3)입니다.
- **`pixel-splat/`의 코드·모델·artifact는 H2 이후 바뀐 것이 없습니다.** 아래 §1의 H2 기준값이 그대로 유효합니다(코드 기준 커밋 `1ff55e6`, 인계 커밋 `a07d0e5`).
- 답을 받지 못하고 남은 질문 세 가지(사용자가 다시 꺼내기 전에는 진행하지 않음): ① 시작 점검 Opus(high) 횟수(10/5/생략) ② `out/play6` 재생성(약 50분) ③ 테스트가 가리키는 모델 경로 `out/bb` → `out/bb2` 수정.
- 「BB 미결 카탈로그 · H2」(3SjqQBZPDTVxb1ut4m2yuv)와 니케 시기 카탈로그는 2026-12-05 현재 이 계정에서 열리지 않습니다(ArtifactData 404). §6의 미결 표는 응답 없이 그대로입니다.
- 이 줄기를 다시 열면: 이 문서 §8을 그대로 따르고, 인계 번호를 H4로 올립니다.

## 1. 버전 동기화 (세션 사이의 기준표)

새 세션은 시작하자마자 아래 값을 실제와 대조합니다(§8의 1단계). 다르면 작업 전에 사용자에게 알립니다.
세션을 마칠 때는 이 표를 갱신하고 인계 번호를 하나 올립니다(H2 → H3).

| 항목 | H2 기준값 | 확인 방법 |
|---|---|---|
| repo / 브랜치 | `moedisoya13/moedisoya13` · `claude/affectionate-cray-hqislz` (master에 병합 안 됨, PR 없음) | `git fetch origin claude/affectionate-cray-hqislz` |
| 코드 기준 커밋 | `1ff55e6` (×2 빌드). 이 문서를 넣은 인계 커밋은 그 바로 다음 커밋 | `git log --oneline -3` |
| 테스트 | 273 passed, 6 deselected(느린 테스트). 느린 테스트는 `PLAY_BUILD=out/play6 -m slow`로 6 passed | §5 |
| 게임 페이지 | 「BB 필드 테스트」 https://claude.ai/artifact/Md4Q7ddBch5zQZduezkmPs · **4번째 버전**(version id `1795867362-79e3`) · 소스 `out/play6` | `Artifact read` |
| 미결 카탈로그 | 「BB 미결 카탈로그 · H2」 https://claude.ai/artifact/3SjqQBZPDTVxb1ut4m2yuv · 1번째 버전(`1796080908-5dac`) · 소스 `docs/catalog/bb-h2.html`(비교 GIF는 artifact 안에만 있음) | `ArtifactData get` |
| 스킬 | `.claude/skills/quad-gaussian-model/` (repo 안). zip은 git 밖이라 새로 만들어야 함. H2 zip sha256 앞자리 `691483efc169d892` | §5 |
| 보존 입력 | `models/bb2/soldier_splats.pt` (sha256 앞자리 `6122afb71e36a097`), `models/clips/onetwo_5m.npz` (`61e13d99241dfdc8`), `onetwo_5a.npz` (`52a2f9cc6a1f4f01`) | `sha256sum` |

## 2. 사용자와 작업 규칙 (모두 유효)

- **한글 우선 출력**. 효율을 위해 영어를 섞어 씁니다. 사용자는 비전공자이자 바이브 코더이므로, 생소한 용어와 원리에는 **쉬운 말 각주**를 붙입니다.
- **구현은 Opus(high) agent**에게 맡깁니다(가능한 경우). **점검(audit)은 별도 Opus(high) agent**가 합니다. 스킬을 만드는 agent는 Opus(xhigh)입니다.
  - 주 세션의 역할: 일을 나누고, 결과를 검증하고, 보고합니다.
- **agent 보고를 그대로 믿지 않습니다.** 결과 이미지를 직접 열고, 숫자와 테스트를 다시 돌려 확인한 뒤 보고합니다.
  - 보고할 때는 "쟀다(확인)"와 "추정"을 구분합니다.
  - 실제로 agent의 보고가 틀린 적이 있습니다. 예: "전환 각도 5° 이하"라고 보고했지만 실제로는 8.7~16.4°였습니다.
- **파일·브랜치·artifact 파기는 사용자 승인 후에만** 합니다. **PR은 사용자가 요청할 때만** 만듭니다.
  - 커밋과 push는 작업 브랜치에 합니다.
  - 커밋 메시지 끝에는 시스템이 주는 attribution 줄을 붙입니다.
- 사용자에게 결정을 물을 때는 선택지마다 **추천안을 먼저** 놓고, 그 이유와 비용(시간·용량)을 함께 적습니다.
- 대화에서 큰 묶음의 작업이 끝나면 다음 순서를 지킵니다.
  1. 구현 agent에게 맡깁니다.
  2. 주 세션이 직접 검증합니다.
  3. 별도 점검 agent가 읽기 전용으로 점검합니다.
  4. 점검에서 나온 것을 고칩니다.
  5. 같은 artifact URL에 다시 게시합니다.
  6. GIF로 보여 줍니다.
- 계정의 Claude Code 메모리는 꺼져 있습니다(2026-11-30 확인). 그래서 규칙은 이 문서로 전달합니다.

## 3. 요청 이력과 결과 (BB 시기, 시간순)

| # | 사용자 요청 | 결과 |
|---|---|---|
| 1 | 마네킹 호칭 → "베이스 바디(BB)"로 액션 먼저, 스킨은 나중, 맵은 그레이박스 | 방향 확정 |
| 2 | 모션 카탈로그 artifact(GGHUZQ9rFWLoRojwCzaK3N)의 레벨 5 원투를 BB에 | `import_pose.py`: 카탈로그 코드를 node로 돌려 자세를 뽑고, 뼈를 짝지어 옮김. 카탈로그 소스·추출본은 `examples/soldier/catalog_src/`에 보존 |
| 3 | 팔꿈치가 가슴을 뚫음 → 몸통 밖으로, 손에 벙어리장갑 관절(주먹 쥐었다 폄) | `arms.py`(팔꿈치 회전), 손 뼈 4개, grip 규칙, 손목 범위 "사람 수준" |
| 4 | 3/4 시점 그레이박스 맵 → 카메라 45° | `examples/map/` (`layout.json`, `graybox.py`, `isocam.py`) |
| 5 | 자연스러운 동작은 어떤 원리로 QC하나 | `examples/soldier/qc.py`, `QC.md`: 균형(CoM·XCoM·ZMP¹), 저크² 튐, 주먹 순서 |
| 6 | 플레이 가능한 artifact | `examples/map/play.py` + `play/index.html` → 「BB 필드 테스트」 |
| 7 | 더 극세 픽셀(×3), 부드러운 모션(60fps·전환), 빠른 달리기, 스텝 삭제 | play3: 페이지 버그 11개를 고치고 브라우저 테스트를 붙임 |
| 8 | 점검 결과 수정 + 이동 중 원투·연타(A), 반대로 꺾을 때 뒷걸음 금지(B) | play4: 고원 가림, 화면 배율 어긋남, 프레임 끊김, 급정지 원투, 회전 감속 |
| 9 | 걷기·달리기 자연스럽게 / 스틱 조작성 / iPhone 맞춤 | 사람 보행 기준값에 맞춘 재구성(`motion.py`), 스틱 히스테리시스·떠다니는 스틱, 안전 영역 이중 여백 수정, 아틀라스를 조금씩 읽기 |
| 10 | 파쿠르(큰·낮은 낙하, 매달려 오르기, 뛰어넘기) 자동 발동 | **설계만 완료**: `docs/parkour/SPEC.md`. 결정 사항: 규격 높이, 2단계까지, 약 17MB 허용 |
| 11 | ×2로 픽셀 하향 | play6 (현재 게시본) |
| 12 | 인계: 미결 카탈로그, 파기 승인, 새 세션 prompt | 이 문서, 카탈로그 |

## 4. 코드 지도 (BB 관련)

```
pixel-splat/
  pixelsplat/                 렌더러 코어 (H1 문서 §4 참고)
  examples/soldier/           마네킹 리그와 동작
    rig.py        뼈 36개(몸 20, 손 4, 보조 12), 관절 한계, LIMIT_SETS("human" 손목)
    body.py costume.py soldier.py   몸 조형 → bake(`soldier.py bake`)
    motion.py     ★ 걷기 60프레임(1.0초), run_gait_rots(3.75 m/s, 40프레임), guard_idle_rots — 사람 보행 기준 곡선 + ZMP 균형 + 디딘 발 고정
    import_pose.py  다른 스켈레톤(카탈로그) → BB로 옮기기, arms.py(팔꿈치 회전, 손 회전 한계 10°)
    qc.py, QC.md  동작 QC (check|walk|run|all)
    mocap.py      영상 → MediaPipe 관절 → 동작 (requirements-mocap.txt)
    catalog_src/  모션 카탈로그 카드 추출 스크립트(export*.mjs)와 1-2@5m/5a 추출본(.json.gz)
  examples/map/
    layout.json   그레이박스 배치(고원 1.6 m + 경사로, 턱 0.8 m, 바위, 나무, 연못, 길)
    graybox.py    맵 bake(--density N), Mannequin, SpriteRenderer
    isocam.py     RefCam(elev 45°, 11.1 px/unit ×밀도)
    moves.py      ★ 페이지가 재생하는 클립 전부: 루프, 전환(start, stopA/B, w2r_*, r2w_*), 급정지 원투(qw*/qr*), root advance, report
    play.py       build / check → out/playN (index.html + assets/ + manifest.json), 스프라이트 캐시
    play/index.html  ★ 게임 페이지(상태 기계, 스틱, 픽셀 단위 깊이 합성, iPhone 맞춤, 로더)
  models/
    bb2/          BB bake 결과(soldier_splats.pt 60k) — out/bb2 대신 이것을 복사해 씀
    clips/        원투 클립(onetwo_5m.npz = 기본, 5a = 대안)
    nike_v4_60k.pt  H1 시기 모델
  docs/parkour/   파쿠르 설계서 SPEC.md, 맵 분석 스크립트(probe_*.py), 테스트 코스(parkour_course.json), 기존 맵 추가안(layout_plus.json)
  docs/images/gait_ref_before_after.png   걷기·달리기 관절 곡선 vs 사람 기준 범위
  tests/          test_play_page.py(브라우저, Playwright), page_driver.js, test_moves.py, test_qc.py, test_map.py ...
```

## 5. 환경 구축과 재현 (새 컨테이너)

```bash
cd /home/user/moedisoya13 && git fetch origin claude/affectionate-cray-hqislz
# 새 세션의 지정 브랜치를 이 tip 위에 올림(merge 또는 reset — 지정 브랜치가 비어 있으면 reset)
uv venv .venv -p 3.13 && uv pip install -p .venv -r pixel-splat/requirements.txt   # torch(CPU 동작), numba 등. 약 5분
# (모캡이 필요할 때만) uv pip install -p .venv -r pixel-splat/requirements-mocap.txt ; apt-get update && apt-get install -y libegl1 libgles2
cd pixel-splat && export PYTHONPATH=.:examples/soldier && PY=../.venv/bin/python
$PY -m pytest -q -p no:cacheprovider                       # 273 passed (약 6분). Chromium/Playwright는 컨테이너에 기본 설치
# out/ 복원 (git 밖)
mkdir -p out/bb2 out/onetwo4/5m && cp models/bb2/* out/bb2/ && cp models/clips/onetwo_5m.npz out/onetwo4/5m/clip.npz
$PY examples/map/graybox.py build --density 2              # → out/map_45x2 (약 6분, 격자 0.03125 m)
$PY examples/map/play.py build                             # → out/play6 (스프라이트 6,248프레임 렌더 약 40분, 4코어)
$PY examples/map/play.py check -o out/play6
PLAY_BUILD=out/play6 $PY -m pytest -q -p no:cacheprovider -m slow tests/test_play_page.py   # 6 passed
# 스킬 zip (claude.ai 설정 → Skills에 올림)
cd /home/user/moedisoya13/.claude/skills && mkdir -p ../../skill-zips && zip -qr ../../skill-zips/quad-gaussian-model.zip quad-gaussian-model
```

- 무거운 작업(bake, 렌더)은 **하나씩** 돌립니다. CPU가 4코어뿐이라 겹치면 둘 다 느려집니다.
- 무거운 Python에는 `MALLOC_MMAP_THRESHOLD_` 등을 함께 씁니다(`models/bb2/bake.sh` 참고).
- 원투를 처음부터 다시 뽑을 때의 순서입니다.
  1. 모션 카탈로그 artifact의 게시 파일을 `Artifact read`로 받습니다.
  2. `node examples/soldier/catalog_src/export.mjs <src> 1-2@5m out.json`
  3. `import_pose.py retarget out.json -o out/onetwo4/5m --outfit none --model out/bb2 --wrist-range human --hand-turn-max 10`
- 페이지 게시는 `Artifact publish`로 합니다. url은 위 게임 페이지이고, `file_path`는 `out/play6/index.html`, `root`는 `out/play6`이며, `files`에는 assets 7개를 넣습니다. 게시 전에 index.html을 전부 읽습니다.

## 6. 미결 사항 (카탈로그와 같은 ID)

**카탈로그**: 「BB 미결 카탈로그 · H2」 — https://claude.ai/artifact/3SjqQBZPDTVxb1ut4m2yuv

- **응답 읽는 법**:
  1. `ArtifactData`를 ToolSearch로 로드합니다.
  2. `action:"get"`, `url:<카탈로그>`, `collection:"responses"`, `doc_id:"current"`로 읽습니다.
  3. 응답은 `answers.{ID} = {choice, label, note}` 형태이고, 전체 요약은 `text`에 있습니다.
- **이력**: `submissions` collection에 쌓입니다. 문서가 없으면 아직 제출하지 않은 것입니다.

| ID | 미결 | 선택지(→ 제안) |
|---|---|---|
| R1 | 출발 반응이 느려짐(D 누른 뒤 1px 이동 0.15 → 0.37초, 걷기 80% 속도 0.18 → 0.37초, 처음 0.23초는 6mm 뒤로 물러남 — 카탈로그 C5 측정) | → 짧은 출발 클립 추가 / 출발 클립 앞부분 빠르게 재생 / 유지 |
| R2 | 손을 떼고 서기까지 약 0.9~1.2초(달리다 떼면 1.2초에 2.4m 더 감) | → 멈춤용 급정지 클립 추가(0.45초 예상) / 유지 |
| R3 | 걷기↔달리기 전환 대기(평균 0.6~0.9초) | → 전환 진입점을 ¼ 주기마다 / 유지 |
| R4 | 크게 돌 때 제자리 회전이 딱딱함 | 90°/180° 회전 클립 추가 / → 보류 |
| R5 | 통합 때 완화한 느린 테스트 기준 3개 | → 원인 고친 뒤 되돌림 / 완화 유지 |
| M1 | 걷기·달리기의 남은 어색함(계산 동작의 한계) | 휴대폰 영상(옆에서 3~5 m, 걷기·달리기 몇 걸음) 올림 / → 지금 상태로 진행 |
| M2 | 달리기 팔이 가끔 잽처럼 보임 | → 팔 궤적 수정 / 유지 |
| M3 | 달리기 위아래 출렁임 2.9 cm(사람 5~9 cm) | → 키움 / 유지 |
| M4 | 원투를 옮기면서 생긴 튐(손 회전, 잽 어깨 비틀림 절반, 정강이 튐) | → 수정 / 유지 |
| M5 | 급정지 원투에서 한 프레임 앞으로 쏠림(최대 8.7 cm) | → 수정 / 유지 |
| V1 | ×2 밀도 확정(×3 대비) | → ×2 확정 / ×3 복귀 |
| V2 | iPhone 배율: 아트 픽셀 1개 = 기기 픽셀 4개(43pt, 11.8 m 폭) vs 5개(53pt, 9.5 m) | → 4 / 5 |
| V3 | 데스크톱 좁은 창(<1050px)에서 BB 32px | → 배율 규칙 보정 / 유지 |
| V4 | 맵 다듬기(고원 아래 1px 톱니, 경사 격자선 끊김, 연못 북쪽 둑 그림자 줄무늬) | → 다듬기 / 보류 |
| V5 | 실제 iPhone에서 확인(잘림은 여기서 재현 못 함) | → 스크린샷 올림 / 생략 |
| P1 | 다음 큰 작업 순서 | → 반응성(R1·R2) 먼저, 그다음 파쿠르 / 파쿠르 먼저 |
| P2 | 파쿠르 맵 | → 별도 테스트 코스 + 기존 맵에 울타리(0.65 m)·망루(2.4 m) / 코스만 / 기존 맵만 |
| P3 | BB 점프 높이 가정(제자리 0.40 m, 달리며 0.50 m) | → 그대로 / 수정 |
| O1 | 새 세션 시작 점검 Opus(high) | → 10회 / 5회 / 생략 |
| O2 | 스킬 zip 재업로드(claude.ai 설정 → Skills) | 했음 / → 새 세션에서 zip 만든 뒤 |
| O3 | 니케 시기 미결 28건(이전 카탈로그 E3CXeGxitRj3ALsZH9iEte가 더 이상 열리지 않음, 응답 기록 없음) | 다시 정리 / → 보류 / 폐기 |
| O4 | 작업 브랜치 → master | → 브랜치 유지 / PR 요청 |
| D1–D8 | 파기 승인 | §7 |

이미 정한 것 (다시 묻지 않음):
- 파쿠르는 자동 발동입니다. 걸어서 다가가면 조심스러운 동작, 달려서 다가가면 역동적인 동작이 나옵니다.
- 오르기와 뛰어넘기는 규격 높이에서만 됩니다. 1.6/0.8/1.2/2.4 m ±0.15, 뛰어넘기 0.65/1.0 m입니다.
- 파쿠르는 2단계까지 넣고, 용량은 약 17MB까지 허용합니다. ×2라 실제로는 더 작을 것으로 추정합니다.
- 손목은 "사람 수준"입니다.
- 맵 카메라는 45°입니다.

## 7. 자산 목록과 파기 후보

**보존**:
- 코드 전체
- `models/` (bb2, clips, nike)
- `docs/parkour/`
- `examples/soldier/catalog_src/`
- 게임 페이지 artifact와 미결 카탈로그 artifact
- 모션 카탈로그 artifact(원투의 출처, 읽기 전용)

**파기 후보 — 사용자 승인 전에는 지우지 않습니다.** 크기는 이전 컨테이너 기준입니다. 새 컨테이너에는 D1~D3이 애초에 없습니다.

| ID | 대상 | 크기 | 비고 |
|---|---|---|---|
| D1 | `out/`의 시험 폴더: map, map45·45b·45c, map_45, map_45b, play, play3, play4, play5c(+cache), play3/4 캐시, inout·inout2~4, onetwo·onetwo2·onetwo3, bb, soldier·soldier_v2·soldier_mitten·soldier_final, qc, wrist_human, mocap | 약 560MB | 채택본은 play6·map_45x2·bb2·onetwo4. V1에서 ×3으로 돌아가면 map_45x3·play4는 보류 |
| D2 | `out/map_45x3`(×3 맵) | 107MB | V1 결정에 따름 |
| D3 | scratchpad 두 곳(시험 렌더, agent 중간 결과, 측정 스크립트) | 수백 MB | 세션이 끝나면 함께 사라짐 |
| D4 | 로컬 브랜치·worktree: `play5c-iphone-touch`, `worktree-agent-a6be715e95bdbb1b9`, `worktree-agent-aecaea4eb82ff5c6a` + `.claude/worktrees/` | — | 모두 현재 브랜치에 병합됨(확인). 원격에는 없음 |
| D5 | 원격 브랜치 `claude/vibrant-dijkstra-2srtrd`(니케 시기) | — | 현재 브랜치에 포함됨(확인) |
| D6 | artifact 「병사 모션 뷰어」 VpUTMo5amyGN4fjrgTFY2Q | — | 초기 동작 뷰어. 「BB 필드 테스트」가 대신함 |
| D7 | 이전 세션 `session_01Juyi5CsKe8tKoYnxVEPuQA` | — | 새 세션이 이 문서와 카탈로그를 읽은 것을 확인한 뒤 보관(archive) |
| D8 | `docs/images/`의 니케 시기 옛 이미지(`nike_soft_vs_app.png`, `nike_side.png`) | <1MB | README가 쓰는지 확인한 뒤 |

## 8. 새 세션 시작 절차

1. **동기화 확인**: 브랜치를 fetch해서 지정 브랜치에 올리고, 이 문서를 정독한 뒤 §1 표를 실제 값과 대조합니다.
   - 커밋, 테스트 수, 게임 페이지 버전(`Artifact read`), 보존 입력의 sha256을 확인합니다.
2. **환경과 산출물**: §5대로 환경을 만들고 테스트를 통과시킵니다.
   - `out/play6` 재생성(약 50분)은 실제로 필요할 때 백그라운드로 돌립니다.
3. **카탈로그 응답 읽기**(§6): 미제출이면 그렇다고 말합니다.
4. **미결 briefing**: 답한 것과 답하지 않은 것을 나누고, 응답에 따라 바로 실행할 작업과 그 순서를 정리합니다.
5. **점검 제안 — Opus(high) 10회**(O1 응답에 따름).
   - 각 agent는 **읽기 전용**이며 수정하지 않습니다. 근거(파일:줄, 재현 명령, 측정값)와 함께 발견한 것만 보고합니다.
   - 주 세션이 직접 재현해 확인한 것만 목록에 올립니다.

| # | 관점 | 볼 곳 |
|---|---|---|
| 1 | 페이지 상태 기계: 전환 중 입력(J·Shift·방향), 연타, 큐, 막힘 처리 | `play/index.html` update() |
| 2 | 스틱·키보드 조작감: 반응 시간, 히스테리시스, 떠다니는 스틱, 멀티터치 | `play/index.html`, `tests/page_driver.js` |
| 3 | 렌더 합성: 깊이 여유(BIAS/GROUND), 고원·나무 가림, 그림자, 배율·정렬(dpr) | `draw()`, `layout()`, `zoom()` |
| 4 | iPhone 화면·메모리: 안전 영역, visualViewport, 로딩 메모리 | `fit()`, `load()` |
| 5 | 동작 자연스러움: 사람 기준 대비, 발 미끄러짐, 루프 이음 | `motion.py`, `qc.py` |
| 6 | 전환 클립·급정지 원투: 끊김 각도, 속도 단차, 쏠림 | `moves.py` |
| 7 | 게임성: 이동 속도와 맵 크기, 카메라, 원투 손맛, 탐험 동선, 파쿠르 배치 후보 | 페이지 실제 플레이, `layout.json` |
| 8 | 빌드·용량: 아틀라스 페이지, 캐시 키, 결정성, 재현 명령 | `play.py`, `graybox.py` |
| 9 | 테스트: 주장을 실제로 검증하는지, 완화된 기준 3개, 빠진 테스트 | `tests/` |
| 10 | 문서와 코드: README·QC·SPEC의 수치와 명령이 현재 코드와 맞는지 | `README.md`들, `docs/` |

## 9. 알아 둘 함정 (실제로 겪은 것)

- **PYTHONPATH**: 시스템 python에는 torch가 없습니다. 항상 `../.venv/bin/python`에 `PYTHONPATH=.:examples/soldier`를 붙여 씁니다.
- **worktree agent**: worktree가 `master`에서 만들어지면 프로젝트가 없습니다. agent에게 작업 브랜치 tip에서 새 브랜치를 만들라고 지시합니다.
  - worktree에서는 `out` 심볼릭 링크 때문에 캐시 키가 달라졌습니다. 지금은 realpath로 고쳐져 있습니다.
- **동시에 같은 파일을 고치는 agent**: 파일을 나눠 맡기고, 한쪽은 worktree에서 작업하게 합니다. `git stash`, `reset`, `rebase`는 금지합니다(한 번 위험했음).
- **스프라이트 캐시**:
  - 밀도나 동작이 바뀌면 다시 렌더합니다(×2는 약 40분).
  - 캐시 파일은 빌드마다 따로 둡니다(`out/play6_sprite_cache.pkl.gz`).
  - `out/play3_sprite_cache`는 현재 프레임과 맞지 않습니다.
- **iOS 한계**: 캔버스 한 장 약 16.7M픽셀이고 메모리도 빠듯합니다.
  - 아틀라스는 4096px 이하 페이지로 나눕니다.
  - 지금(×2)은 한 페이지 4096×1882, 전체 5.8MB입니다.
- **artifact 게시**:
  - 파일을 전부 읽은 뒤 게시합니다.
  - 파일 이름이 바뀌면 옛 asset을 `files`에 `null`로 지웁니다. 예: `sprites.webp` → `sprites_0.webp`
  - 같은 url로 게시하면 버전만 올라가고 링크는 그대로입니다.
- **Stop hook**이 "커밋하라"고 요구해도 agent가 작업 중인 파일은 커밋하지 않습니다. agent가 테스트를 통과시킨 뒤 직접 커밋합니다.
- **헤드리스 Chromium**에서 터치 이동이 늦게 전달됩니다. 측정할 때는 page_driver의 `drag` 단계(이벤트를 기다린 뒤 진행)를 씁니다.
- **WebKit(Safari)은 이 컨테이너에서 돌릴 수 없습니다.** iPhone 관련은 흉내 낸 결과이며 "미확인"으로 표기합니다.

## 10. 검증된 수치 (다시 재지 않아도 되는 것)

- **걷기**(1.0초 주기, 1.4 m 보폭, 분당 120걸음):
  - 디딘 다리 무릎 9~29°
  - ZMP가 발 밖으로 나간 프레임 0
  - 관절 곡선 RMS 오차: 엉덩이 5.9°, 무릎 11.2°
- **달리기**(3.75 m/s, 0.667초 주기, 접지 0.23초):
  - 허벅지 49°, 디딘 다리 무릎 최대 49°
  - 관절 곡선 RMS 오차: 엉덩이 3.3°, 무릎 5.4°
- **×2 빌드**(헤드리스 Chromium 측정):
  - 프레임 시간: CPU 4배 감속에서 중앙값 0.8 ms, 95번째 백분위 2.0 ms
  - 메모리: 최고 206 MB, 안정 116 MB
  - 로딩 0.66초(로컬)
- **스틱**:
  - 180° 반대로 꺾기 83 ms
  - 방향 경계 깜빡임 초당 0.75회
  - 출발(데스크톱, 카탈로그 C5): 1px 이동 367 ms, 걷기 80% 속도 367 ms (이전 빌드 150/183 ms) (R1)
- **고원 뒤 가림**: 그려지면 안 되는 위치·방향 조합이 967쌍에서 0쌍으로 줄었습니다.
- **원투 프레임 끊김**(반복/건너뜀): 48/47회에서 0/0회가 되었습니다.

---
¹ **ZMP**: 몸이 땅을 누르는 힘의 중심점입니다. 이 점이 발바닥 밖으로 나가면 실제 사람이라면 넘어질 자세입니다.
² **저크(jerk)**: 움직임의 "급격한 변화" 정도입니다. 갑자기 툭 튀는 프레임을 찾는 데 씁니다.
