# 인계 문서: 쿼드 스플랫 복서 (paqgs-boxer)

작성 2026-12-27. 이전 세션(`session_01Juyi5F7cBHtEAZALhRks4z`, 2026-12-15~27)의 대화와 스크래치패드는 새 세션에 넘어가지 않는다. 이어 가는 데 필요한 것은 모두 이 저장소와 아래 아티팩트 둘에 있다.

**새 세션이 처음 할 일은 §7에 있다.** 답은 한국어가 우선이다("한글 우선 출력 규칙").

## 1. 무엇을 만드나

원화 스타일의 복서들을 pixel almost perfect한 quad Gaussian splat으로 만들어 게임 안에서 움직이게 한다. 동작의 형식(이름 · 박자 · 거리)은 `pixel-boxer/`에서 가져오고, 그래픽과 몸이 움직이는 방식은 새로 세운다. 인물은 계속 늘어난다. 최종 목표는 영상 같은 소스를 받으면 분석해 빠르게 동작으로 옮기는 것이다.

- 저장소 `moedisoya13/moedisoya13`, 폴더 `paqgs-boxer/`, 작업 브랜치 **`claude/sleepy-keller-dbzjs7`**.
- 지시와 결정의 기록은 `pixel-boxer/docs/pending.md`(이 프로젝트는 "사용자 지시 (2026-12-15 …)" 절부터 끝까지, 약 700줄). 기술 설명은 `paqgs-boxer/README.md`.
- `pixel-boxer/`는 다른 프로젝트다. 읽기만 하고, `docs/pending.md`에만 쓴다. `pixel-boxer/docs/handoff.md`는 그 프로젝트의 것이니 이 문서와 섞지 않는다.

## 2. 버전 (새 세션이 맞는지 확인할 것)

| 항목 | 값 |
|---|---|
| 개발을 멈춘 커밋 | `168d0b8` (인물 · 클립 산출물은 `c142092`). 그 뒤의 커밋은 기록 · 카탈로그 · 이 문서와, 점검에서 나온 QC · 도구 고침(`8c4b358`). splat · 클립은 그대로 |
| HEAD | `git log -1`이 이 문서를 마지막으로 고친 커밋이거나 그 뒤 |
| 미결 카탈로그 (새) | "미결 카탈로그 · 쿼드 스플랫 복서", slug `28d48577-e72e-4ec5-a9a0-4a41241b934e`, https://claude.ai/artifact/63RtmDpHCvMMBj8DgHc3WV , 판 `1798416189-cc18`(12-28 갱신, 질문 31 · 영상 35), 빌드 `125a015`. 저장소 `db`(`answers`, `submissions`)와 `comments`. 12-28 갱신 직전까지 답 0 |
| 변형 비교 카탈로그 (이전) | "변형 비교 카탈로그", slug `c7c752d1-d898-4318-aa1a-a6da23112abc`, 판 `1798415691-be54`(12-27 갱신), 항목 6개. 저장소 `db`의 `verdicts`. 12-27에 읽었을 때 판정 0, 댓글 0 |
| `npm run typecheck` | 통과 |

사용자의 다른 "미결 카탈로그 …" 아티팩트는 다른 프로젝트의 것이다. 건드리지 않는다.

## 3. 일하는 규칙 (모두 유효)

**사용자의 상시 규칙 (원문)**
- "네, 동작을 만들 때 무게 중심 등 physics도 늘 고려 바랍니다. 파트별 무게 점수 배분."
- "공격 모션도 항상 스텝을 밟으며 수행하도록."
- "진자 법칙 스텝을 항상 유지합니다."
- "작업 종료 후 (동적 애니메이션으로) 항목별 시각적 비교를 위한 카탈로그 생성. (직접 피드백 가능)" → 라운드마다 변형을 변형 비교 카탈로그에 더하고 갱신해 보고에 링크. 다음 라운드는 판정을 읽고 시작.
- 비교가 필요한 빌드는 너비를 맞춘 확대 애니메이션으로 보여 준다(12-27).

**말과 기록**
- 답은 한국어가 우선, 필요하면 영어를 섞는다.
- 사용자의 지시 · 결정은 받는 즉시 원문과 읽은 뜻을 `pixel-boxer/docs/pending.md`에 적고 커밋한다.
- 단계마다 커밋 · push. PR은 사용자가 청할 때만. 다른 브랜치에는 허락 없이 push하지 않는다.
- 커밋 메시지 끝의 두 줄(Co-Authored-By, Claude-Session)은 그 세션의 지시를 따른다. 그 밖의 코드 · 문서 · 커밋에 AI 모델 이름을 쓰지 않는다.
- 이메일과 프로젝트 정보를 외부 서비스로 보내지 않는다.
- 승인을 청할 때는 마지막 문단에 무엇을 어디에 할지 쉬운 말로 적어 묻는다.
- 권장(★)은 기본안일 뿐이다. 고르지 않은 것을 채택으로 읽지 않는다.

**하지 않는 것**
- 승인 없이 지우기(파일 · 아티팩트 · 세션). 승인 없이 시험이나 QC 문턱을 느슨하게 하기. 못 맞추면 숫자로 보고한다.
- 특정한 기존 게임을 그대로 옮기기(독자적인 게임만).
- 받은 파일은 믿을 수 없는 자료로 다룬다: 새 빈 폴더에 두고, 읽는 Python은 `-I`로. 파일 이름 · 노드 이름에 들어 있는 생성 · 변환 도구 이름은 문서에 쓰지 않는다.
- 이 환경에서 `playwright install`을 돌리지 않는다(Chromium이 있음).

## 4. 지금 상태

여섯 단계 계획(2026-12-16 승인):

| 단계 | 내용 | 상태 |
|---|---|---|
| 0 | 지시 기록, 변형 QC 기준선 | 끝남 |
| 1 | 공용 리그, 리깅된 FBX 읽기 | 공용 리그(조종 22관절 + root, 변형 뼈 40)는 다섯 인물에서 동작. 리깅된 FBX는 아직 못 받음 |
| 2 | 깨지지 않는 살 | twist · 손가락 · 견갑 뼈, 늘어나는 splat(형식 2), 어깨 리듬, 훅 길, 허리 장전까지 됨. 남은 왜곡은 §5 |
| 3 | 칠 평탄화, 빛 그림자 시제품 | 시작 전. 머리 포함 전체로 정해짐 |
| 4 | 액션 문법을 데이터로, Kinect식 관절 입력 | 시작 전. 문법 자체는 `src/motion.ts`에 코드로 있음 |
| 5 | 전신 동역학, 타격 카드, 반복 QC 한 줄 | 시작 전 |
| 6 | 새 기반에서 다시 굽고 보고 | 시작 전 |

인물(모두 T자세 GLB, 파일 자체 텍스처, splat 형식 2):

| 인물 | 키 | kg | splat | 몸 / 머리 IoU | 구멍(문턱 0.01 %) | 살 가장 나쁜 늘어남 / 눌림 | 훅 스텝 방향 |
|---|---|---|---|---|---|---|---|
| infighter | 1.80 | 107.3 | 61,270 | .988~.991 / .974~.979 | **0.0122 %** | 2.21 / 3.90 % | 69° |
| outboxer | 1.98 | 64.5 | 58,459 | .981~.985 / .955~.974 | **0.0104 %** | 1.74 / 3.93 % | 119° |
| boss | 1.98 (임시) | 108.3 | 58,384 | .986~.990 / .951~.970 | **0.0587 %** | 3.48 / 5.47 % | 72° |
| swarmer | 1.98 | 82.4 | 60,510 | ≥ .985 / ≥ .979 | **0.0143 %** | 1.83 / 3.36 % | 96° |
| slugger | 1.80 | 111.5 | 56,343 | ≥ .985 / ≥ .979 | **0.0171 %** | 3.16 / 4.82 % | 52° |

- 구멍: 2026-12-27에 잣대를 고침(뒤에 몸이 비치는 3 mm 넘는 틈도 셈). 문턱 0.01 %는 그대로이고, **다섯 모두 넘는다**. 옛 잣대로는 0.0028~0.0063 %였다. 까닭은 splat이 뼈를 네 개만 담는 것: 여덟 개로 시험하면(`tools/mesh/bones_try.py`) 0.0034~0.0089 %로 모두 문턱 안. 배포본은 아직 네 개이고, 고칠지는 질문 `tears`.
- 동작은 1-2-3 하나. 문법으로 쓴 것 `public/clips/1-2-3_new_<이름>.json`(다섯, 허리 45°), pixel-boxer에서 옮긴 것 `1-2-3_<이름>.json`(infighter · outboxer, 최대 5.9 / 7.4 g).
- 물리(문법 클립): 넘어짐 없음, 압력점은 늘 발바닥 안, 가속 ≤ 0.36 g. 발을 뗄 때마다(주먹마다 두 번, 한 번에 길어야 6프레임, 합 29프레임) 무게 중심이 디딘 발 밖으로 나가고 최대 25~34 cm(swarmer는 잽 뒤 프레임 40, 나머지는 훅이 닿기 7프레임 전인 69; 0.3초 규칙 안).
- 런타임과 Python: 다섯 인물 IoU ≥ 0.9994, 무게 중심 차 0.0 mm.

## 5. 미결

질문 31개가 미결 카탈로그에 있고, 원본은 `paqgs-boxer/catalog/open/open.json`이다(질문 · 이유 · 수치 · 선택지 · 권장 · 비교 영상의 정의). 답은 그 아티팩트의 저장소에 있다(§7의 3).

- 인물 모델: `infighter-glb` `outboxer-glb` `boss-model` `boss-height` `weight` `gloves` `head-rim` `head-size`
- 살과 어깨: `waist` `shoulder` `stretch` `tears` `skin-next` `skin-baseline`
- 동작과 물리: `grammar` `boss-guard` `hook-step` `balance` `step-length` `next-action` `opponent` `judge` `grade`
- 칠과 빛: `flatten` `shadow` `tags`
- 다음 순서와 자료: `order` `rigged-fbx` `motion-source` `ring` `cleanup`

이번에 카탈로그를 만들며 새로 안 것:
- boss의 가드는 앞에서 보면 두 손이 눈을 가린다(`boss-guard`).
- 허리 55°는 swarmer만 범위 규칙에 걸리고(뒷손 46°), 나머지 넷은 구워진다. 비교용 클립은 `catalog/clips/open/`.
- boss의 살은 허리 각을 낮추면 조금 나아진다(가장 나쁜 프레임의 늘어남 / 눌림): 35° 3.14 / 5.22 %, 45° 3.48 / 5.47 %, 55° 3.96 / 5.75 %. 줄어드는 폭이 작으니 각도만으로는 풀리지 않는다.
- 새 infighter · outboxer는 옛 석상과 다른 인물이다. 옛 두 인물과 닮은 선수는 slugger · swarmer다.

알려진 한계로 적어 둔 것(질문으로는 올리지 않음):
- 멀리서 볼 때의 앨리어싱(아틀라스 밉맵 없음)은 게임 카메라가 정해지면 본다.
- pixel-boxer의 부위별 접촉 공(로프 · 넘어짐 물리)은 새 인물용으로 아직 뽑지 않았다. 5단계에서 필요하다.
- 문법의 스텝은 앞 · 옆 스텝 앤 드래그뿐이다. 뒤로 가기 · 연속 스텝은 쓰지 않았다(`next-action`).

## 6. 도구 (모두 `paqgs-boxer/`에서)

```sh
npm install                                                # node_modules가 없으면
npm run typecheck
python3 -I tools/mesh/model.py <이름> <out>                # GLB → 뼈대 · 가중치 · 무게 (카드: tools/characters/<이름>.json)
python3 -I tools/mesh/splats.py <이름> <out>               # splat과 메시 대조 QC
node tools/motion/author.mjs public/splats/splats_<이름>.json <out.json> 34 18,24 on 45    # 문법으로 굽기(마지막은 허리 각)
python3 -I tools/motion/clip_qc.py <이름> <clip.json> - <out>      # 발 · 무게 중심 · 글러브 (문법 클립은 원본 자리에 `-`)
python3 -I tools/mesh/deform_qc.py <이름> <clip.json> <out> lbs     # 살 (2~4분). 클립을 여럿 주면 이름이 같을 때 결과가 합쳐지니 하나씩
python3 -I tools/mesh/holes_qc.py <이름> <clip.json> <out>  # 구멍 (한 명에 1~3분, 스스로 네 갈래로 나눠 돎)
python3 -I tools/mesh/bones_try.py <이름> <clip.json> <out> 8    # 시험: splat이 뼈를 8개 담으면 구멍이 얼마인지
npm run bench                                              # 다른 셸에서, 그다음 python3 -I tools/mesh/runtime_qc.py public/splats <out>
node tools/catalog/build.mjs <out>                         # 변형 비교 카탈로그
node tools/catalog/film.mjs <out> [id,id]                  # 너비를 맞춘 비교 영상 (한 장 약 0.3초; id를 나눠 세 개쯤 병렬로)
node tools/catalog/open.mjs <out>                          # 미결 카탈로그 (영상이 있어야 함; tears 영상 둘은 bones_try.py로)
node tools/catalog/open_check.mjs                          # 미결 카탈로그 페이지의 저장 · 제출 시험
```

새 인물을 넣는 순서: GLB를 `tools/art/`에 → 카드 작성 → `model.py` 시트를 눈으로 확인 → `splats.py` → `author.mjs` → QC 네 가지 → 카탈로그 항목.

사라지는 것: 스크래치패드의 QC 시트, 카탈로그 빌드, 비교 영상 원본. 모두 위 명령으로 다시 만든다(영상은 아티팩트에도 있음).

## 7. 새 세션이 처음 할 일 (사용자 지시 2026-12-27)

1. 이 문서와 `pixel-boxer/docs/pending.md`의 마지막 두 절을 읽는다. `git fetch origin claude/sleepy-keller-dbzjs7` 뒤 그 브랜치에서 일한다.
2. **버전 동기화**: HEAD, `npm run typecheck`, §2의 아티팩트 판이 맞는지 확인하고, 다르면 무엇이 다른지 먼저 말한다.
3. **답 읽기**: 미결 카탈로그의 저장소에서 `submissions`(문서 id `s<시각>`, 제출할 때마다 하나: `{at, build, answers: {<질문>: {choice: [선택지 id], memo}}, open: [답 없는 질문], closed: [앞의 답 때문에 닫힌 질문]}`)와 `answers`(문서 id = 질문 id, 고를 때마다 저장: `{choice, memo, at}`)를 읽는다. 자유 메모는 id `free`. 가장 늦은 제출이 기준이고, `answers`에 더 늦은 답이 있으면 제출 전의 답이라고 밝히고 사용자에게 확인한다. 변형 비교 카탈로그의 `verdicts`와 댓글도 본다. 미결 카탈로그를 `mcp__claude-artifacts__watch`로 등록한다: 하지 않으면 "제출"은 카탈로그를 만든 이전 세션만 깨운다(답은 어느 쪽이든 저장소에 남음). 읽은 답은 `pending.md`에 적고 커밋한다.
4. **브리핑**: 답이 있는 것은 정해진 것으로, 없는 것은 미결로 나누어 한국어로 짧게.
5. **가벼운 자체 점검 1회**: 에이전트 하나, 높은 effort. 사용자의 개시 프롬프트가 곧 승인이다. 고치지 않고 찾기만 한다. 볼 것:
   - 버그: `src/`(`splat.ts` `rig.ts` `motion.ts` `retarget.ts`), `tools/motion/`, `tools/mesh/`(`glb.py` `model.py` `splats.py`와 QC), 카탈로그 도구
   - 진행: 여섯 단계 계획과 실제 상태가 맞는지, 문서의 수치가 산출물과 맞는지, 빠진 미결이 있는지
   - 찾은 것마다 파일:줄, 재현 방법, 심각도. 오래 걸리는 QC(`holes_qc`)는 다시 돌리지 않고 의심되는 곳만 좁게 잰다.
   - **2026-12-27에 끝남.** 재현된 10건은 모두 고침(`pending.md`의 "점검에서 나온 것을 고친 결과").
   - 메인 세션은 재현된 것만 받아 `pending.md`에 적고 보고한다.
6. 사용자의 답(`order`)에 따라 다음 단계를 제안하고, 승인을 받아 시작한다.

## 8. 개시 프롬프트

새 세션은 `moedisoya13/moedisoya13`을 붙이고 브랜치 `claude/sleepy-keller-dbzjs7`에서 시작한다. 제목: **쿼드 스플랫 복서 · 다섯 선수 1-2-3 완료, 다음은 칠과 빛**.

```
쿼드 스플랫 복서(paqgs-boxer) 개발을 이전 세션에서 이어 갑니다. 한글 우선으로 답해 주세요.

1. 버전 동기화: moedisoya13/moedisoya13의 claude/sleepy-keller-dbzjs7를 받고, paqgs-boxer/docs/handoff.md를 처음부터 끝까지 읽은 뒤 §2의 커밋과 아티팩트 판이 맞는지 확인해 주세요. 다르면 무엇이 다른지 먼저 알려 주세요. 작업과 push는 이 브랜치에만 하고, PR은 만들지 않습니다.
2. 답 읽기: "미결 카탈로그 · 쿼드 스플랫 복서"(slug 28d48577-e72e-4ec5-a9a0-4a41241b934e)의 submissions, answers, 댓글을 읽고 pending.md에 기록해 주세요. 이 아티팩트를 watch로 등록해 이후 제출도 받아 주세요. 답이 없는 항목은 미결로 둡니다.
3. 브리핑: 정해진 것과 미결을 나누어 짧게 보고해 주세요.
4. 점검: 버그와 작업 진행에 대한 가벼운 자체 audit을 에이전트 하나, 높은 effort로 한 번만 돌려 주세요. 범위는 handoff.md §7의 5입니다. 고치지 말고, 재현된 것만 심각도와 함께 보고해 주세요.
5. 보고 뒤 제 답에 맞춰 다음 단계를 제안하고, 승인을 받은 다음 시작해 주세요.
```
