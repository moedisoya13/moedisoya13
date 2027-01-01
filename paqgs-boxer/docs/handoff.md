# 인계 문서: 쿼드 스플랫 복서 (paqgs-boxer)

작성 2026-12-27. 이전 세션(`session_01Juyi5F7cBHtEAZALhRks4z`, 2026-12-15~27)의 대화와 스크래치패드는 새 세션에 넘어가지 않는다. 이어 가는 데 필요한 것은 모두 이 저장소와 변형 비교 카탈로그(§2)에 있다.

**새 세션이 처음 할 일은 §7에 있다.** 답은 한국어가 우선이다("한글 우선 출력 규칙").

## 1. 무엇을 만드나

원화 스타일의 복서들을 pixel almost perfect한 quad Gaussian splat으로 만들어 게임 안에서 움직이게 한다. 동작의 형식(이름 · 박자 · 거리)은 `pixel-boxer/`에서 가져오고, 그래픽과 몸이 움직이는 방식은 새로 세운다. 인물은 계속 늘어난다. 최종 목표는 영상 같은 소스를 받으면 분석해 빠르게 동작으로 옮기는 것이다.

- 저장소 `moedisoya13/moedisoya13`, 폴더 `paqgs-boxer/`, 작업 브랜치 **`claude/sleepy-keller-dbzjs7`**.
- 지시와 결정의 기록은 `pixel-boxer/docs/pending.md`(이 프로젝트는 "사용자 지시 (2026-12-15 …)" 절부터 끝까지, 약 700줄). 기술 설명은 `paqgs-boxer/README.md`.
- `pixel-boxer/`는 다른 프로젝트다. 읽기만 하고, `docs/pending.md`에만 쓴다. `pixel-boxer/docs/handoff.md`는 그 프로젝트의 것이니 이 문서와 섞지 않는다.

## 2. 버전 (새 세션이 맞는지 확인할 것)

| 항목 | 값 |
|---|---|
| 개발을 멈춘 커밋 | `168d0b8`(12-19의 인물 · 클립은 `c142092`). 그 뒤: 점검에서 나온 QC · 도구 고침(`8c4b358`), 뼈 8개 형식(`a2440fe`), 원판 크기와 빈틈 채우기(`87fd28a`). **지금 배포본의 splat · 클립 · 빛은 `ab70d08`**(2027-01-01: 주먹 글러브, 턱선, 고른 1-2-3) |
| HEAD | `git log -1`이 이 문서를 마지막으로 고친 커밋이거나 그 뒤 |
| 미결 카탈로그 | **2026-12-31에 지워짐**(slug `28d48577-…`, 조회하면 없음). 답 30 / 30(제출 `s1798494420137`)은 `pixel-boxer/docs/pending.md`에 메모까지 있음. 질문의 원본은 `paqgs-boxer/catalog/open/open.json` |
| 변형 비교 카탈로그 (이전) | "변형 비교 카탈로그", slug `c7c752d1-d898-4318-aa1a-a6da23112abc`, https://claude.ai/artifact/RfqFFEqQ4DrJzJJA91gejm , 판 `1798783985-b356`(2027-01-01 갱신), 항목 23개(맨 위부터 `sway` 더 흔들며 인 · 아웃 · `bounce` 탄력과 리듬: **판정 대기**; `elbow`의 '고친 것' · `looks` · `blocks`도 판정 대기이며 지금 모습을 가리킴. 채택: `upper-side`의 이어 밟기 + 슬립, `fist`, `jaw`, `gloves`, `rebuild`, `even`. '다시': `upper`, `steps`, `footwork`. 보류: `fist`의 그림자 판); 그다음 `redo`, `light` …). 받은 판정 12개는 `pending.md`에(마지막: 12-31 00:10 `redo` 채택, `light`의 '지금 칠' 보류 → 채택). 저장소 `db`의 `verdicts`. 12-28 갱신 직전까지 판정 0, 댓글 0 |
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
| 2 | 깨지지 않는 살 | twist · 손가락 · 견갑 뼈, 늘어나는 splat(형식 3, 뼈 여덟: 찢어짐이 다섯 모두 문턱 안), 어깨 리듬, 훅 길, 허리 장전까지 됨. 남은 것은 살의 늘어남 · 눌림(§5 `skin-next`) |
| 3 | 칠 평탄화, 빛 | **배포본에 넣음(12-31)**: `public/light/`, 모습 넷(`LOOKS`: 칠 그대로 · 걷은 칠 · 만화 · 붓질)을 언제든 바꿔 켬, 드리운 그림자(`keyLight`). 기본 모습은 판정 대기(카탈로그 `looks`) |
| 4 | 액션 문법, 새 동작 | 발놀림: 이어 밟기 + 슬립 채택(배포), 탄력 · 리듬 · 좌우 흔들림을 더한 엔진은 판정 대기(`bounce` · `sway`). 막기 넷은 그 엔진으로 다시 구움(`blocks` 판정 대기). `src/footwork.ts`, `catalog/clips/footwork/`, 다섯 명. Kinect식 관절 입력은 시작 전 |
| 5 | 전신 동역학, 타격 카드, 반복 QC 한 줄 | 시작 전 |
| 6 | 새 기반에서 다시 굽고 보고 | 시작 전 |

인물(모두 T자세 GLB, 파일 자체 텍스처, splat 형식 3):

| 인물 | 키 | kg | splat | 몸 / 머리 IoU | 구멍(문턱 0.01 %) | 살 가장 나쁜 늘어남 / 눌림 | 훅 스텝 방향(옛 45° 클립) |
|---|---|---|---|---|---|---|---|
| infighter | 1.80 | 106.4 | 76,592 | .990~.993 / .985~.988 | 0.0024 % | 2.11 / 2.82 % | 69° |
| outboxer | 1.98 | 75.0 (정함) | 85,313 | .984~.988 / .977~.985 | 0.0055 % | 1.80 / 2.65 % | 119° |
| boss | 2.06 | 120.5 | 76,585 | .990~.993 / .971~.980 | 0.0031 % | 2.20 / 2.95 % | 72° |
| swarmer | 1.98 | 81.6 | 78,546 | .987~.991 / .986~.988 | 0.0086 % | 1.73 / 2.55 % | 96° |
| slugger | 1.80 | 111.0 | 65,126 | .990~.993 / .990~.993 | 0.0020 % | 2.60 / 3.26 % | 52° |

- 구멍: 2026-12-27에 잣대를 고침(뒤에 몸이 비치는 3 mm 넘는 틈도 셈). 문턱 0.01 %는 그대로. 형식 2에서는 다섯 모두 넘었고(0.0104~0.0587 %), 12-28에 셋을 고쳐 모두 문턱 안: splat마다 뼈 여덟(형식 3), 가중치가 휘는 곳은 작은 원판(`bent_radius` · `even_radius`), 아무 원판도 덮지 않던 자리 채우기(`fill`).
- 비용(형식 2와 견줘): splat 15~20 %, 파일 한 명에 2.05~2.42 → 2.38~2.76 MB, 그리는 시간은 그래픽 카드 없는 환경에서 boss 한 명을 크게 / 작게 그릴 때 약 12 / 22 % 늘어남. 실제 그래픽 카드에서는 재지 않음.
- 턱선(`chin_qc.py`, 배포본 1-2-3 + 막기 넷, 다섯 명): 윤곽 밀림 0 mm, 제 어깨에 파묻힌 깊이는 outboxer의 크로스에서 4.5 mm(문턱 5), 나머지 0.
- 윤곽 밖으로 3 mm 넘게 나온 픽셀(확대 30장, 적기만 하고 문턱 없음): infighter 452, outboxer 236, boss 386, swarmer 168, slugger 149(형식 2에서는 1685 · 1211 · 686 · 1332 · 474).
- 동작: 배포본 `public/clips/1-2-3_new_<이름>.json`(다섯, `oneTwoHookBounce` `bounce-even`: 원본의 발놀림 · 박자 + 새 문법의 주먹, 허리 55°, 골반이 1 g보다 느리게 내려감, 훅의 팔꿈치는 어깨 · 손목 아래; 2027-01-01 `even` 채택). 발놀림 · 막기는 `catalog/clips/footwork/`. `catalog/clips/even/`은 채택 전 비교용 클립 그대로(옛 글러브의 몸으로 구운 것: 지금 splat과 함께 쓰지 말 것). pixel-boxer에서 옮긴 `1-2-3_<이름>.json`(infighter · outboxer)은 보관.
- 물리(문법 클립): 넘어짐 없음, 압력점은 늘 발바닥 안, 가속 ≤ 0.36 g. 발을 뗄 때마다(주먹마다 두 번, 한 번에 길어야 6프레임, 합 29프레임) 무게 중심이 디딘 발 밖으로 나가고 최대 25~34 cm(swarmer는 잽 뒤 프레임 40, 나머지는 훅이 닿기 7프레임 전인 69; 0.3초 규칙 안).
- 런타임과 Python: 다섯 인물 IoU ≥ 0.9995, 무게 중심 차 0.0 mm.

## 5. 미결

**미결 카탈로그의 질문 30개는 모두 답을 받았다**(제출 `s1798494420137`, 12-29 06:47, 빌드 `b3ae9c1`). 답의 표와 읽은 방법은 `pixel-boxer/docs/pending.md`의 "미결 카탈로그 제출 … 답 30 / 30"에 있다. 질문의 원본은 `paqgs-boxer/catalog/open/open.json`(그대로 둠). 페이지는 2026-12-31에 지워짐.

답과 판정에서 나온 작업(2027-01-01 현재):
1. 칠과 빛: **배포본에 넣음.** 남은 것은 기본 모습의 판정(`looks`). splat을 다시 구우면 `light.py <이름> public/light`를 꼭 다시(바이트가 다르면 스스로 멈춤).
2. 모델: `rebuild` · `gloves` · `fist` · `jaw` **모두 채택**(주먹 글러브 `glove.py` `fist`, 턱선 `model.py` `JAW`, 검사 `chin_qc.py`). 그림자를 켠 주먹은 보류. 글러브나 가중치를 바꾸면 순서대로: `splats.py` → `public/splats` → 클립 모두 다시 굽기 → `light.py` → QC.
3. 살 기준선: `even` 채택에 따라 배포본의 수치로 **다시 저장함(12-31 승인)**. 그 밖의 재저장은 다시 여쭐 것.
4. 1-2-3: `even` 채택, 팔꿈치를 낮춤. `elbow`의 '전'에 '다시'와 새 상시 규칙("팔꿈치가 스윙 방향과 수평 이상의 각도로 들리지 않습니다."): `elbowHeld`가 모든 주먹을 봄. 걸린 것은 outboxer의 크로스(위팔 +2.1°)뿐이라 그 크로스의 조준만 1.7 cm 내려 −1.7°(살 기준선을 지키려고 훅의 팔꿈치 각을 110 → 109.8°로).
5. 발놀림: 이어 밟기 + 슬립 **채택**(배포 `public/clips/step-chain_new_*`). 메모 "탄력 & 리듬 강화." · "더 좌우로 흔들며 인, 아웃."에 따라 엔진을 다시 씀(판정 대기 `bounce` · `sway`), 막기도 그 위에 다시 구움(판정 대기 `blocks`). 그다음은 상대와 타격(5단계).
8. 참고 저장소(사용자가 알려 줌): `marcohildebrandmh-ops/booca-all-sports`(공개; 코드 Apache 2.0, 데이터 CC BY 4.0). 복싱 동작 13개는 모두 글을 보고 손으로 만든 것("nachgebaut"), 기록(CMU 모션 캡처)은 축구 · 농구 · 가라테 등 185개에만 쓰임. 슬립 · 위빙(`bx_konter` · `pendeln`)과 기록된 옆걸음(`tw_seitschritt`, CMU 78_29)의 상체 크기와 순서만 쟀고 데이터나 코드는 가져오지 않음. 가져온다면 출처 표시가 필요함. 실제 복서의 기록은 CMU 보관소에 따로 있으나 이 환경에서는 접속되지 않음(이름을 찾지 못함): 쓰려면 사용자에게 파일을 요청.
7. 알아 둘 것: outboxer의 묶은 머리 아래쪽은 메시가 등과 붙어 있어 살이 몸통에 붙음(고개를 돌리면 머리 뿌리와 끝이 따로 감). 고치려면 머리칼을 색으로 가려 머리뼈에 붙여야 함: 아직 안 함.
6. 지울 목록 가 · 나: **지움(12-31 승인)**. 옛 석상 경로와 원화 splat의 도구 · FBX 네 개 · `src/splatData.ts` · 옛 벤치가 없어짐. 마지막으로 있던 커밋 `f3e718a`. 목록에 없어 남긴 것: `tools/mesh/compare.py`(지운 `paint.py`를 불러 이제 돌지 않음), `bench/index.html`(지운 `check.ts`를 부름): **지울지 여쭙는 중**.

훅 audit(`tools/motion/blow_audit.py`)의 결과와 고칠 안, 글러브 원화 확인(slugger · swarmer만 저장소에 있음; boss · infighter · outboxer는 요청해야 함)도 `pending.md`의 같은 날짜 절에 있다. 요점: 지금 훅은 몸통이 닿기 6프레임 전에 다 돌고 멈춘 뒤 팔만으로 닿는다(닿는 순간 가슴 120 deg/s, 최고는 1310 deg/s). 원본은 닿는 순간에 가장 빨리 돈다.

받기로 한 자료: 리깅된 FBX, 동작 영상(막고 있지 않음).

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
node tools/motion/author.mjs public/splats/splats_<이름>.json <out.json> 34 18,24 on 55 bounce-even 100 0 1 0   # 배포본 1-2-3(허리, 훅 팔꿈치 각, 가드 벌림, 걸음, 어깨 비키기; swarmer 허리 45 · outboxer 각 109.8, 비키기 0.8 · boss 벌림 0.45)
python3 -I tools/motion/clip_qc.py <이름> <clip.json> - <out>      # 발 · 무게 중심 · 글러브 (문법 클립은 원본 자리에 `-`)
node tools/motion/author.mjs public/splats/splats_<이름>.json <out.json> 34 18,24 on 45 <동작> 100 0 1   # 발놀림 · 막기(src/footwork.ts FOOTWORK: step-inout step-side step-chain cover block block-body parry; boss 벌림 0.45, swarmer 걸음 0.8)
python3 -I tools/mesh/chin_qc.py <이름> <clip.json> <out> [tag]   # 턱선 검사: 머리에서 벗어남 · 윤곽 밀림 · 제 어깨에 파묻힘 (넘으면 종료 코드 1)
python3 -I tools/mesh/chin_audit.py <이름> <clip.json> <out> [was]   # 머리가 돌 때 아래 얼굴이 머리에서 벗어나는 거리 (문턱 없음; was: 12-31 전의 턱선으로 가중치를 다시 만들어 비교)
python3 -I tools/motion/blow_audit.py public/splats/splats_<이름>.json <clip.json>   # 주먹마다: 주먹 속도, 골반 · 가슴 회전과 시점, 몸통이 실어 준 몫, 운동량 (문턱 없음, 읽는 수치)
python3 -I tools/mesh/deform_qc.py <이름> <clip.json> <out> lbs     # 살 (2~4분). 클립을 여럿 주면 이름이 같을 때 결과가 합쳐지니 하나씩
python3 -I tools/mesh/deform_qc.py <이름> <clip.json> <out> lbs check   # 기준선(tools/mesh/deform_baseline.json: 12-31 배포본 1-2-3의 수치)보다 나쁘면 종료 코드 1. 끝에 save를 쓰면 기준선을 다시 저장(승인받은 때만)
python3 -I tools/mesh/holes_qc.py <이름> <clip.json> <out>  # 구멍 (한 명에 1~3분, 스스로 네 갈래로 나눠 돎)
python3 -I tools/mesh/bones_try.py <이름> <clip.json> <out> 8    # 시험: splat이 뼈를 K개 담으면 구멍이 얼마인지(형식 3을 정할 때 씀)
npm run bench                                              # 다른 셸에서, 그다음 python3 -I tools/mesh/runtime_qc.py public/splats <out>
python3 -I tools/mesh/flat.py <이름> <out> [캐시]          # 칠에서 그늘 걷기: 부위 · 재질 수, 피부 밝기의 폭, 비교 시트 flat_<이름>.jpg (약 1분)
node bench/cost.mjs [n]                                    # 모습(칠 그대로 · 걷은 칠 · 만화 · 드리운 그림자)마다 그리는 시간
python3 -I tools/mesh/light.py <이름> public/light [캐시]   # 빛 파일(splat을 다시 구우면 꼭 다시): 배포본과 같은 splat이 다시 나오는지 확인한 뒤 걷어낸 칠 · 굽음 · 부위 (약 1분 15초)
node tools/catalog/build.mjs <out>                         # 변형 비교 카탈로그
node tools/catalog/film.mjs <out> [id,id]                  # 너비를 맞춘 비교 영상 (한 장 약 0.3초; id를 나눠 세 개쯤 병렬로)
node tools/catalog/film.mjs <out> all <films.json>         # 다른 영상 목록으로(빛: pane에 light · own · shade). FILM_KEEP=1이면 프레임 파일을 남김
node tools/catalog/open.mjs <out>                          # 미결 카탈로그 (영상이 있어야 함)
node tools/catalog/open_check.mjs                          # 미결 카탈로그 페이지의 저장 · 제출 시험
```

새 인물을 넣는 순서: GLB를 `tools/art/`에 → 카드 작성 → `model.py` 시트를 눈으로 확인 → `splats.py` → `author.mjs` → QC 네 가지 → 카탈로그 항목.

사라지는 것: 스크래치패드의 QC 시트, 카탈로그 빌드, 비교 영상 원본. 모두 위 명령으로 다시 만든다(영상은 아티팩트에도 있음).

## 7. 새 세션이 처음 할 일 (사용자 지시 2026-12-27)

1. 이 문서와 `pixel-boxer/docs/pending.md`의 마지막 두 절을 읽는다. `git fetch origin claude/sleepy-keller-dbzjs7` 뒤 그 브랜치에서 일한다.
2. **버전 동기화**: HEAD, `npm run typecheck`, §2의 아티팩트 판이 맞는지 확인하고, 다르면 무엇이 다른지 먼저 말한다.
3. **답 읽기**: 변형 비교 카탈로그(slug `c7c752d1-d898-4318-aa1a-a6da23112abc`)의 저장소에서 `verdicts`(문서 id `<항목>--<변형>`: `{item, variant, verdict: adopt|hold|redo, memo, at, scene}`)와 댓글을 읽는다. 미결 카탈로그는 2026-12-31에 지워졌으니 찾지 않는다(답은 `pixel-boxer/docs/pending.md`).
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
2. 답 읽기: "변형 비교 카탈로그"(slug c7c752d1-d898-4318-aa1a-a6da23112abc)의 verdicts와 댓글을 읽고 pending.md에 기록해 주세요. 이 아티팩트를 watch로 등록해 이후 댓글도 받아 주세요. 판정이 없는 항목은 미결로 둡니다. (미결 카탈로그는 2026-12-31에 지워졌고, 답은 pending.md에 있습니다.)
3. 브리핑: 정해진 것과 미결을 나누어 짧게 보고해 주세요.
4. 점검: 버그와 작업 진행에 대한 가벼운 자체 audit을 에이전트 하나, 높은 effort로 한 번만 돌려 주세요. 범위는 handoff.md §7의 5입니다. 고치지 말고, 재현된 것만 심각도와 함께 보고해 주세요.
5. 보고 뒤 제 답에 맞춰 다음 단계를 제안하고, 승인을 받은 다음 시작해 주세요.
```
