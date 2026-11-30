# 인계 문서: 세션 "프로 복서" → 새 세션 "프로 복서 · 단계 S 다듬기부터"

작성 2026-11-25, 2026-11-30에 다시 씀(§1.1 · §3 · §5 · §7 · §8 · §12). 이전 세션(`session_01Juyi5G1R8ZdecM2H5ELKbg`, 2026-11-25~30)의 대화, 스크래치패드, 업로드 파일은 새 세션에 넘어가지 않는다. 이어 가는 데 필요한 것은 모두 이 저장소에 있다. **멈춘 작업 셋은 `docs/wip-2026-11-30/`에 패치로 있다(§12).**

**새 세션이 처음 할 일은 §8에 있다.** 사용자에게 보이는 글은 한국어가 우선이다(§2, "한글 우선 출력 규칙").

## 1. 저장소와 상태

- 저장소 `moedisoya13/moedisoya13`, 프로젝트 폴더 `pixel-boxer/`, 작업 브랜치 **`claude/vibrant-ritchie-xornhd`**(새 세션도 이 브랜치를 이어 쓴다: 사용자의 개시 프롬프트가 허락함). 새 세션에 지정된 다른 브랜치가 있어도 이 프로젝트의 커밋은 이 브랜치에 한다.
- 인계 시점의 HEAD는 이 문서의 마지막 커밋이다(`git log -1`). 모두 푸시됨. 커밋 370개 남짓.
- 검증(인계 시점): `npm test` 전체 통과(수는 §1.1), `node tools/feel.mjs` 10/10, `node tools/audit.mjs` 503개 대본·156,132프레임, 어긴 것은 "중력보다 빨리 떨어짐" 하나(out-log 1프레임 1.6 g; 다운 착지, 예전부터의 예외).
- `npm install`은 조각·굽기(`tools/bake.mjs`)에만 필요하다(ink-studio, 커밋 고정). 시험과 페이지는 설치 없이 돈다.
- Playwright와 Chromium은 환경에 설치되어 있다(`require('playwright')`, 설치 명령을 돌리지 않는다). `ffmpeg`도 있다.
- `git stash`는 비어 있다(예전 인계 문서의 `stash@{0}`은 그 사이 사라졌고, 그 내용은 단계 X에서 새로 만든다).

### 1.1 인계 시점의 수 (새 세션이 맞는지 확인할 것)

| 항목 | 값 |
|---|---|
| `npm test` | **609/609** (2026-11-29, e18c54d; 시험 60은 시드 1~60의 비율 시험이라 4~5분 걸림. 전체는 부하에 따라 10~25분: `setsid nohup` 스크립트로 돌리고 로그를 기다린다) |
| 재현 스크립트 | `docs/audit-2026-11-25/` 1-1 1-2 1-3 2-1 2-2 2-3 3-1 3-2 3-3 4-3 4-5 6-5 모두 `REPRO: no` (11-29) |
| `node tools/balance.mjs --n 72` | 승 38 : 29, 무 5, KO 33 · 판정 34, 맞힘 44 / 45% (11-29, 치우침 없음) |
| 굽기 | 복서 8,657 · 링 18,525 · 로프 · 지하 · 관중은 `assets/manifest.json` |

## 2. 일하는 규칙 (사용자가 정한 것; 모두 유효)

**말과 글**
- 답은 **한국어가 우선**(필요하면 영어를 섞음). 사용자가 2026-11-25에 다시 말함: "한글로 출력 바랍니다", "한글 우선 출력 규칙".
- 사람에게 보이는 글에서 남의 대명사는 they/them.
- 코드·문서·주석·커밋에 AI 모델 이름을 쓰지 않는다("구현 쪽 모델", "기획 쪽 모델"). 커밋 메시지 끝의 두 줄(Co-Authored-By, Claude-Session)은 그 세션의 지시를 따른다.
- 사용자의 이메일 등 개인 정보는 외부로 보내지 않는다.
- 등급은 7개: 1, 2, 3, 4명, 4암, 5명, 5암. 코드·문서는 명/암, **화면은 L/D**(4L/4D/5L/5D).

**결정과 기록**
- 사용자의 지시·결정·보고는 받는 즉시 `docs/pending.md`에 적고 커밋한다. 채팅으로 정해진 것도 적는다.
- 단계를 마칠 때마다 커밋·푸시한다. PR은 요청이 있을 때만.
- 지우는 일(아티팩트, 세션, 코드, 자료)은 사용자의 승인 뒤에만 한다(§7).
- 사용자의 결정이 필요한 것은 미결 카탈로그(§3)에 올리고, 답은 그 페이지의 "제출"이나 채팅으로 받는다. ★(권장)는 기본안일 뿐, 고르지 않은 것을 ★로 읽지 않는다.

**시험과 점검**
- audit 한도를 넓히지 않는다. 시험에 예외 목록·허용 목록을 넣지 않는다. 결과를 보고 돌릴 시드를 고르지 않는다. 사용자의 승인 없이 시험을 느슨하게 하거나 있는 단언을 뒤집지 않는다(굽기가 바뀌어 수·해시를 다시 재는 것은 느슨하게 하는 것이 아니다). 못 맞추면 수치로 보고한다.
- 게임이 그리는 법(`src/main.mjs`의 `react`)을 바꾸면 `src/spar.mjs`도 같이 바꾼다. 소리는 `audio.hear` 하나로 같이 쓴다.

**비용 (사용자 결정 2026-11-24: "알려진 한계를 받아들이고 빨리 합치며 노력도를 낮춥니다. 이 부분은 알아서 개선.")**
- 단계가 카드·시험·점검을 통과하면 남은 "기준보다 나쁜 경우"는 알려진 한계로 적고 합친다. 고침 라운드는 단계마다 많아야 한두 번. 따로의 점검은 사용자가 바랄 때만.
- 에이전트의 노력: 기계적인 일은 medium~high, 구현은 high. xhigh는 쓰지 않는다(사용자가 다시 바라기 전까지).
- 조정자(메인 세션)의 재실행과 화면 확인은 합치기 전에 한 번만(전체 시험 + 화면 한 장).
- 쓸기(시드·격자)는 좁게.
- 한 라운드 스파링을 개발하는 에이전트는 기획 쪽 모델도 허용(Agent 도구의 `model: 'fable'`), 노력은 high까지.
- 에이전트는 모델과 노력도를 지정해 **새로** 띄운다(메시지로 이어 시키면 그때의 메인 세션 모델·노력도로 돈다). 브리프는 파일로 넘긴다.

**일하는 방식 (이 세션에서 굳은 것)**
- 일마다 작업 폴더(`git worktree add --detach <scratchpad>/<name> HEAD`)에서 에이전트가 스테이지하지 않고 고친다 → 조정자가 `git add -N . && git diff --binary`로 받아 본 저장소에 `git apply --3way --index` → 전체 시험 한 번 → 커밋·푸시 → 게시 → `docs/handoff.md` §3과 `docs/pending.md` 갱신 → 사용자에게 한국어로 보고.
- 에이전틱 모션 구현(사용자 지시 2026-11-22): 소스(영상·이미지)나 기술 구현 요청이 오면 ① 기획(기획 쪽 모델, high: 소스 분석, 관절 순서·협응·등급별 차이·잴 것을 문서로, 접촉 시트는 `docs/ref/`) ② 구현(구현 쪽 모델, high) ③ 물리 점검(구현팀의 QC; 따로의 점검은 사용자가 바랄 때).
- 오토 배틀러다: 조작이 없다(게임 화면의 단추는 시험용). 새 기술은 선수 AI(`src/game/brain.mjs`, `ai.mjs`)가 로드아웃(`src/game/techniques.mjs`)에서 고른다.
- 카탈로그 배치: 한 행에 두 개, 390 px에서 가로 스크롤 없음.
- **도구들은 Opus로**(사용자 2026-11-28 "도구들을 opus로 맞춥니다"): 에이전트는 모두 `model: 'opus'`. 기획도 같은 모델. 노력은 구현 high(지정하지 않으면 기본).
- **사용량 한도**: 2026-11-29에 에이전트 셋이 주간 한도(“resets Nov 30, 11pm UTC”)로 멈췄다. 큰 묶음을 띄우기 전에 한도를 염두에 두고, 멈추면 작업 폴더의 변경을 패치로 저장소에 보존한다(§12의 방식).
- **비교가 필요한 빌드는 같은 너비의 애니메이션으로** 카탈로그에 넣는다(사용자 2026-11-30): `node tools/opensheets.mjs <group>` — 카탈로그 대본 하나를 빌드마다(커밋 · 이 checkout · 패치) 리뷰 페이지로 그려 프레임을 잘라 `docs/ref/open/<id>.webm`(그룹마다 같은 크기 193×186). 그룹은 `src/open.clips.mjs`의 `sheet`가 있는 것.
- 컨테이너는 재시작될 수 있다(이 세션에서 세 번): 오래 걸리는 명령은 `setsid nohup`, 에이전트에게는 중간 결과를 보고서 초안에 자주 적게 한다. 재시작되면 작업 폴더의 변경은 대개 남는다 — 패치로 백업하고 에이전트를 SendMessage로 이어 깨운다.

## 3. 아티팩트 (지금의 주소와 다시 게시하는 법)

모두 비공개(사용자만). 게시 이력 전체는 `docs/artifact-history.md`.

| 이름 | 주소 | 현행 | 원본 | 지난 게시 커밋 | 지금 (2026-11-28) |
|---|---|---|---|---|---|
| 한 라운드 스파링 | https://claude.ai/artifact/QSaHbvPFewiH2uLYoWD4t1 | v12 | `spar.html`, `src/spar.mjs`, `src/spar/`, `src/mute.mjs` | e18c54d | 2026-11-29 재게시(단계 S 다시 짜기: 시프트 90° · 파도 옆모습 뒷걸음질) |
| 모션 카탈로그 | https://claude.ai/artifact/GGHUZQ9rFWLoRojwCzaK3N | v47 | `catalog.html`, `src/catalog.mjs` | e18c54d | 2026-11-29 재게시(단계 S 다시 짜기: 시프트 90° · 파도 옆모습 뒷걸음질) |
| 타격음 오디션 | https://claude.ai/artifact/92ZDBLW3TVC2M3XJ6bwgeQ | v3 | `sfx.html`, `src/sfx.mjs`, `src/mute.mjs` | 95a554b | 2026-11-29 재게시(수정 라운드 3 · N2 · N2b · 카탈로그의 시프트 · 파도 질문까지) |
| **미결 카탈로그 (새)** | https://claude.ai/artifact/HybxKJu7LtBsGHs7M1rYpz | v7 | `open.html`, `src/open.mjs`, `src/open.data.mjs`, `src/open.clips.mjs`, `src/open.old.mjs`, `src/open.old.data.mjs`, `docs/ref/open/` | c34fa3e (페이지의 "빌드 c34fa3e+": 인계 커밋 e0e22a6 직전의 작업 트리, 그 사이 바뀐 것은 문서 둘뿐) | 2026-11-30 v7: 멈춘 작업의 질문 8장과 빌드 비교 영상 16개(`tools/opensheets.mjs`), 11-29 채팅 답, 파기 후보 넷 |
| 미결 카탈로그 (옛) | https://claude.ai/artifact/UEM19aKseUxnixVYkrnAzd | v36 | (파일은 11-28에 지움) | 54592a0 | 파기 승인됨(`del-art-pending-old`). 11-28에 읽으면 404이고 아티팩트 목록에 없음: 지울 것 없음 |
| 타격 이펙트 시안 | https://claude.ai/artifact/5tZd5Xyp7iiRxCuftpNwL6 | v9 (11-24) | `fxlab.html`, `src/fxlab.mjs` | 37fb302 | 파기 승인됨(`del-art-fxlab`). 11-28에 읽으면 404이고 목록에 없음: 지울 것 없음(파일은 둠) |

- **다시 게시**: 커밋한 뒤 `node tools/artifact.mjs <page>.html src/<entry>.mjs <out.html> --since <지난 게시 커밋> > <files.json>`(바뀐 파일만 나오고, 없어진 것은 null; `{}`이면 바뀐 것이 없음) → Artifact 도구에 `url`(위 주소), `file_path`(<out.html>), `root`(`pixel-boxer`의 절대 경로), `files`(그 JSON 그대로). `capabilities`는 생략한다(저장된 선언과 db가 유지됨). 처음 게시하는 세션은 먼저 `action: "read"`로 그 주소를 읽어야 하고, "not read as published"로 거절되면 `action: "list", scope: "files"`를 한 번 한 뒤 다시 한다. 페이지 아래의 "빌드 …"가 게시한 커밋을 보여 준다.
- **언제**: 단계를 합칠 때마다, 그리는 법·소리가 바뀔 때마다 스파링을 다시 게시한다(사용자 요청 "개발적 변화가 있을 때마다 자동 업데이트"). 소리를 고치면 오디션도. 카탈로그는 동작이 바뀌면(`SINCE`에 단계와 날짜, 사용자가 본 단계는 `REVIEWED`에).
- **모션 카탈로그의 메모**: 아티팩트 db의 `feedback` 컬렉션, 메모 하나가 문서 하나 `{item, text, at, by}`. `ArtifactData`의 `list`로 읽는다. 인계 시점 27건, 모두 2026-11-22의 것이고 `docs/pending.md`("모션 카탈로그 메모")와 `src/memo.actions.mjs`(줄마다 조치·단계·상태)에 반영되어 있다. 새 메모가 있는지 새 세션이 한 번 확인한다.
- **미결 카탈로그 (새)의 답**: db 문서 `picks/open`(고른 것과 메모), 보낸 기록 `sent`. `ArtifactData`의 `get`으로 읽는다. 형식과 항목 더하는 법은 `docs/open-catalog.md`. "제출"은 이 페이지를 **지켜보는 세션**을 댓글로 깨운다: 새 세션은 `ArtifactComments` 도구로 이 주소를 지켜보기로 등록한다(§8). 11-28의 제출(version 315)은 `docs/answers-2026-11-28.md`와 `src/open.data.mjs`의 `PICKS_1128` · `NOTES_1128`에 그대로 있다(db에도 남아 있으나, 그 카드들은 다음 게시부터 페이지에 질문으로 나오지 않음). 옛 미결 카탈로그의 답 11건(`decisions`)은 모두 `src/open.old.data.mjs`의 `DECIDED`와 `docs/pending.md`에 반영되어 있다.
- 이 계정에는 다른 프로젝트의 아티팩트도 있다(다른 "미결 카탈로그" 둘 포함). 이 프로젝트의 것은 위 표가 전부다. 다른 것은 건드리지 않는다.

## 4. 지금까지 만든 것

게임은 가우시안 스플랫으로 그린 픽셀 복싱 오토 배틀러다. 구조·채널·표·알려진 한계는 `README.md`(1,000줄 남짓)에 있다.

**끝나서 합친 단계**(자세한 것은 `docs/pending.md`의 해당 절과 각 기획 문서)
- 4차·5차 기획의 전부: 실신, 위빙, 바디, 기술 로드아웃, 파도, 다운패링, 블록 & 파이어, 피커부 셸, 타이슨 시프트, 크로스암, 숄더롤 & 카운터, 풀백 3형제.
- 6차 기획(`docs/moves-plan-6.md`): J 타격 이펙트, K 허리 엔진, §2.4B 다운 효과(슬로, 착지 파문, 바닥 고리, ¼ 리플레이), §2.4C 용암·불티, M 자기 팔 점검, N 주먹의 허리(`docs/stage-n.md`), U 과시형 암(도발 넷, 뒷목 잡기), V 맞기와 다운(휘청임, 앞으로 다운, 통나무 · 훅).
- O 팔방 위치 시스템의 기초(`docs/bearing-system-plan.md`; 시합은 아직 쓰지 않음), C0 콤비네이션 데이터와 카탈로그의 기술 줄 일곱(`docs/combos-plan.md`), Y 크로스 카운터(`docs/cross-counter-plan.md`).
- KO를 보여 주는 순서(제 속도 → 이펙트가 꺼진 뒤 슬로 리플레이), 방어 이펙트 시안(`src/render/guard.mjs`), 바닥 고리의 픽셀 진동 시안.
- 트레이닝 체육복(회색 후드, 후드 내림/올림: `src/rig/boxer.mjs` `WEAR`, `tools/bake.mjs --wear`), 소매를 한 단계 밝게(59f35b1).
- 한 라운드 스파링(`docs/spar.md`): 두 선수가 쉬지 않고 움직이는 약속 대련, 네 줄 타임라인(선수마다 기술 줄과 풋워크 줄), 고정 카메라 + 조감·줌.
- 싸움터(54592a0): 링(단색 바닥, 탄성 로프, 로프에 기댐)과 지하 격투장(벽돌·페인트 통, 관중 284명의 호응). `src/world/{ring,ropes,pit,stage}.mjs`, `?arena=underground`.
- 소리(85417ad): `src/game/audio.mjs`를 새로(호흡 "쉭", 가죽 타격, 막기, 피격 음성, 발·바닥·로프, 공, 믹스), 오디션 페이지 `sfx.html`. **아무도 귀로 들어 보지 못했다**(잰 값뿐).

**남은 구현 단계** (사용자가 11-28에 `stage-order` = “이 순서대로”로 정함; 수정 라운드 뒤의 전체 순서 · 그 앞의 `a-screen-ai` · 끝의 스파링 템포와 로프어도프는 §5)
1. N2 도약 훅(`docs/leaping-hook.md`)
2. P 크로스암 세우기(+ 허리 A1·A3의 일부, `docs/waist-more-plan.md`)
3. Q 수비(4 이상 절도 있는 더킹, 플리커 자세의 허리 스웨이, L 해머 패리, 다운패링 궤적, 숄더 롤 연속)
4. R 풋워크와 횡 이동(콩콩 인·아웃, 등급별 횡보, 서클링 기울임, 연속 스텝 대시, 돌아오지 않는 측면 대시; 팔방 위에서), R2(이탈 규칙, 피벗, 스텝백: `docs/source-ab-plan.md`)
5. S 파도와 시프트(팔방 위에서)
6. N3(뒷손 바디 훅, 더블, 앞손 어퍼), N4(콤비네이션의 되감기), V2(바디에 맞을 때의 허리), 콤보 C1~C4(`docs/combos-plan.md`), 소스 C·D(`docs/source-cd-proposal.md`)
7. X 반응 시간 수비 · 능력치 범위 · 블록 지구력
8. Z 최종 통합(카탈로그 전 행 점검, 회피 구간 재측정, 승률 점검 `tools/balance.mjs`, README 마무리)

모션 카탈로그의 메모 27건 가운데 R(5건)·S(2건)·Q(5건)에 걸린 것은 "차례 대기"다(`src/memo.actions.mjs`). 나머지는 반영됨.

## 5. 미결 내역 (새 세션의 브리핑 대상, 2026-11-30)

**이 세션(11-28~30)에서 한 것**(자세한 수치는 `docs/pending.md`의 같은 이름의 절): 수정 라운드 1 · 2 · 3(A~L, O1~O3), 단계 `a-screen-ai`(게임 화면이 시합 엔진과 두 선수 AI로 돎), N2 도약 훅 + N2b(모든 등급에서 뒷발이 뜸), 단계 S 다시 짜기(시프트 90°: 넘어가는 걸음 → 피벗 → 한 걸음, 옆 칸에서 바디 훅; 파도: 옆모습 뒷걸음질, 둘레 4L 1.82 · 5L 2.22 m/s). 실제 카운트 규칙 정리(`docs/count-rules.md`), 시험 60은 비율 시험으로.

**멈춘 작업 셋**(§12): 사용자 지시 11-29 — ① 파도: 방향 고정, 완급 있는 큰 뒤 튀기 두세 번, 한 번에 1.5칸 ② 시프트: 더 낮게 · 한 번에, 훅이 맞으면 같은 방향의 숏어퍼 ③ 숄더 롤: 숙련에 따라 연속 횟수, 앞어깨 하나로 서너 번까지. 셋 다 중간에 멈춤(주간 한도).

**미결 카탈로그 v7의 열린 카드**(원본 `src/open.data.mjs`; 비교 영상은 `src/open.clips.mjs`의 `shift-top` · `shift-side` · `wave-top` · `wave-side` · `roll` · `leap`):
1. **멈춘 작업에서 나온 것**(`wip`): `wip-wave-near`(1.5칸이 되려면 1.25~1.45 m에서 시작 — 주먹 거리 안), `wip-wave-count`(라운드당 22 → 11번, ★ 없음), `wip-shift-upper`(숏 어퍼: 앞손 · 옆구리 ★), `wip-roll-count`(4단계 2 · 5단계 4 ★), `pinned-turn`(맞은 동안 돌기: 반 칸 ★ / 아예 0), `leap-values`(N2b 값), `late-rise-prone`(엎드림 · 옆은 8이면 KO, ★ 없음), `wave-liver`(옆모습에 리버 훅이 명치로, 고침 ★).
2. **단계에서 나온 것**: `screen-cut`(옛 게임 화면에서 뺀 직접 조작 · `?spar` · COUNTER! · 진동 · 3단 사다리), `shift-hook-start` · `shift-hook-target` · `shift-dark`(시프트 90°의 질문 셋; 답 없음 → ★로 만들어 합침).
3. **카탈로그 점검에서 찾은 것 / 지금 정할 것**: `l-sfx`, `sound-mix`(여러 번 답이 없었음).
4. **파기 승인**(§7): `del-session-1130`, `del-ref-open-done`, `del-input-mjs`, `del-wip-patches`.
5. 자유 메모 `free-3`.

**다음 순서**(사용자 `stage-order` = 이 순서대로, 다만 사용자가 지시로 앞당긴 것은 먼저): §12의 멈춘 작업 셋 마무리(카드 답을 받아) → P 크로스암 세우기(`limit-cross-arm-hand` = P에서 손 길 재설계) → Q 수비(숄더 롤 연속은 위에서 앞당김) → R 풋워크(`limit-shins`, 상대의 축 다시 잡기 §4 — 시프트가 막은 상대에게도 옆을 남기려면 필요) → X → 콤보 C1~C4 → N3 · R2 → N4 · V2 → Z; 그 뒤 스파링 템포 · 마무리 · 회피, 로프어도프.

## 6. 알려진 한계 (받아들이고 합친 것; 자세한 수치는 README와 `docs/pending.md`)

**2026-11-24~25에 생긴 것**
- 크로스 카운터(Y): 팔꿈치 높이 1.28~1.30 m, 더 센 잽 28판, 글러브 안의 팔뚝 1건.
- 과시형 암(U): 시드 45에서 글러브가 3.7 cm 안으로. 모션 카탈로그의 도발 설명 글("두 번 까딱", "한 바퀴")이 옛 동작을 말함(고칠 것).
- 통나무 · 훅의 턱(`twist-chin`)은 열려 있음.
- 스파링: 약한 마무리, 맞바꿈이 많음, 피하기가 드묾, 엔진의 `ear` 예외를 돌아감(숄더 롤은 크로스암과 함께만), 기술 줄의 빈 시간 최대 2.45초.
- 링·지하: 위 §5의 것 + 관중 팔이 올라갈 때 잠깐 납작, 휴대폰의 프레임 시간은 재지 못함(소프트웨어 GL에서는 링과 같음).
- 소리: 귀로 들은 적 없음, 로프 소리는 실제 링 시합에서 확인 못 함, 게임·스파링 페이지는 소리를 켠 채 9초 돌려 오류 없음까지만 확인.

**5차 기획부터의 것**
- 파도의 둘레 속도 0.86 m/s(기획 1.9~2.2): 디딘 발이 미끄러지지 못함.
- 훅 실신의 몸 회전 7°(기획 12°), 축 발 바깥날 0.75 cm(기획 0.5).
- 어퍼 실신 카드는 4명 어퍼(프로 어퍼는 실신 기준을 못 넘김).
- 위빙 1·2단계 구간 −11~−10, −11~−9(기획 −17~−14, −12~−10), 여유 1 cm 안팎.
- 바디: 명치는 가드의 뒷팔꿈치가 덮어 바디 스트레이트만 좁은 틈으로 닿음. 바디 스트레이트 63·바디 어퍼 58 N·s(기획 80~90, 60~70). 뒷손 훅 89(기획 95~105).
- 크로스암 가드: 뒷팔이 45~50° 기움(기획 수직 근처). 명치의 틈과 0.74 m 안 숏 훅의 약점은 열리지 않음. 롤 중 왼쪽 옆구리는 열리나 "갈비"가 아니라 "몸통"으로 읽힘. 숄더롤 창 1~3프레임.
- 숄더롤 & 카운터 4단계 반격(68 N·s)이 감지 않은 훅보다 약함. 블록 & 파이어는 같은 순간의 그냥 어퍼보다 느림(기획 순서를 지키느라 기다림).
- 피커부 셸: 팔꿈치가 몸통에 붙지 않음(13~34 cm), 잽이 머리 위로 지나가는 구간 없음, 무릎은 기획의 절반.
- 타이슨 시프트: 상대 앞발 바깥 각 23°/28°(기획 25~30°/30~35°), 엉덩이 회전 1.30/1.52배(기획 1.6), 박자 규칙 없음.
- 풀백 카운터 1~3단계가 기획보다 67~200 ms 느림(스웨이가 길어서).
- 과시형 암 몇 카드의 1프레임 3~5 cm 튐.

## 7. 파기 후보 (사용자의 승인 뒤에만; 미결 카탈로그 (새)의 넷째 묶음)

사용자(2026-11-25): "기존 세션 및 불필요한 artifacts, 채택 되지 않은 assets는 제 승인 후 파기를 진행하겠습니다." 승인 전에는 아무것도 지우지 않는다. 승인은 항목마다 받는다.

**2026-11-30**: 새 파기 후보 넷을 미결 카탈로그 v7의 "파기 승인" 묶음에 올렸다(아래 표의 맨 아래 넷, 모두 보류가 기본). 사용자(11-30): "기존 세션 및 불필요한 artifacts, 채택 되지 않은 assets는 제 승인 후 파기를 진행하겠습니다." 이 프로젝트의 아티팩트는 넷(§3)뿐이고 모두 쓰는 중이라 지울 아티팩트 후보는 없다(계정의 다른 아티팩트는 다른 프로젝트의 것: 건드리지 않음).

**2026-11-28**: 승인된 것은 모두 처리했다(지움 넷, 확인만 하나, 대상이 이미 없던 것 셋 — 아래 표). 남은 파기 후보는 `cleanup-limp-out`(보류)과 시험판 고침뿐이고, 새로 승인을 받을 것은 없다. 지운 파일은 `tests/records.test.mjs` · `tests/open-old.test.mjs`가 없음과 부르는 곳 없음을 지킨다.

| id | 무엇 | 지우는 법 | 비고 |
|---|---|---|---|
| `del-session` | 이전 세션 `session_01Juyi5CipAWs3ncaLCG6BsY`("프로 복서", 2026-11-22~25) | `archive_session`(보관; 되돌릴 수 있음) | 승인됨(11-28). **지울 것 없음**: 11-28에 `get_session`이 "not found". 지금 일하는 세션 `session_01Juyi5G1R8ZdecM2H5ELKbg`는 이 카드의 대상이 아니다(보관하지 않음) |
| `del-art-pending-old` | 옛 미결 카탈로그 아티팩트 | Artifact `delete`(되돌릴 수 없음) | 승인됨(11-28). **지울 것 없음**: 11-28에 읽으면 404, 아티팩트 목록에 없음(이미 지워졌거나 이 계정에서 열 수 없음) |
| `del-art-fxlab` | 타격 이펙트 시안 아티팩트 | Artifact `delete` | 승인됨(11-28). **지울 것 없음**: 읽으면 404, 목록에 없음. 파일 `fxlab.html` · `src/fxlab.mjs`는 둠 |
| `del-code-pending-old` | `pending.html`, `src/pending.mjs`, `src/pending.data.mjs`, `src/pending.numbers.mjs`, `tools/pending.mjs`, `tests/pending.test.mjs`, `docs/pending-catalog.md`, 정해진 항목만 쓰던 클립 29개(`src/clips/`의 파일, `src/clips.data.mjs`의 줄과 그 클립만의 출처 일곱) | 커밋으로 지움 | **지움(11-28)**. 새 미결 카탈로그가 쓰던 것은 먼저 옮김: `src/open.data.mjs`가 읽던 `src/pending.data.mjs`(옛 항목의 글 · 카드 · 기대 수치)는 `src/open.old.data.mjs`로, `src/open.mjs`가 불러 쓰던 `src/pending.mjs`(옛 카드를 돌리는 부분)는 `src/open.old.mjs`로, 그 시험은 `tests/open-old.test.mjs`로. `src/replay.mjs`(게임 · 모션 카탈로그 · 스파링 · `fxlab` · 리뷰가 씀), `src/clips.data.mjs`와 남은 클립 37개, `tools/clips.mjs`는 남김 |
| `cleanup-fx-versions` | 쓰지 않는 이펙트 시안 버전: `src/pending.data.mjs`의 `VERSIONS` · `MIST` · `FX_SCENES`(`fxlab`의 두 열 “전” · “확정”은 둘 다 보이므로 지울 것이 없음; `TUNES`는 이펙트가 아니라 옛 카드의 조정안 값으로 `src/open.old.data.mjs`에 남음) | 커밋으로 지움 | **지움(11-28)**, `del-code-pending-old`와 함께 |
| `cleanup-fx-sweat` | `src/render/fx.mjs`의 관성 땀 `sweat()`(부르는 곳 0, `grep`) | 커밋으로 지움 | **지움(11-28)**, 함수 하나만 |
| `cleanup-limp-out` | 한꺼번에 풀리는 림프 `out` | 커밋으로 지움 | **보류**(사용자 11-28). 시험이 아직 씀 |
| `cleanup-fxlab-now` | `fxlab`의 "지금" 비교 열 | — | 승인됨(11-28). 이미 없음(3dc3c39에서 "전" · "확정" 두 열로 바뀜): 지울 것이 없어 확인만 함 |
| `del-ref-video` | `docs/ref/ground-shake-*` 12개(`back-bare` · `back-light` · `back-shake` · `front-light` · `front-shake`의 `.webm` · `.jpg` 10개, `game-light` · `game-shake`의 `.jpg` 2개)와 그것을 부르던 옛 카드(`fx-ground-shake`의 비교 네 묶음) | 커밋으로 지움 | **지움(11-28)**. `fx-ground-shake`는 "픽셀 진동"으로 정해짐. `ground-ring-game-1/2.jpg`는 목록에 없어 남김(§10) |
| (선택하지 않은 시험판) | `docs/ref/open/patches/`의 고침과 그 영상 | 커밋으로 지움 | **두기**(11-28): 셋 다 정해졌지만 `arm-a`는 다음 동작 단계(`arm-way.also` = 예), `tempo-fast`는 스파링 템포 단계(`spar-tempo` = 엔진 전체)에서 다시 씀. 지우려면 그 단계 뒤에 따로 승인 |

| `del-session-1130` | 이전 세션 `session_01Juyi5G1R8ZdecM2H5ELKbg`("프로 복서", 2026-11-25~30) | `archive_session`(보관; 되돌릴 수 있음) | 승인 대기. 새 세션이 이어받고 §12를 받아 간 것이 확인된 뒤에만 |
| `del-ref-open-done` | `docs/ref/open/`의 `arm-now` · `arm-b` · `lean-now` · `lean-more`(.webm · .jpg 8개)와 `patches/arm-b.patch` · `lean-more.patch`, 그리고 `src/open.clips.mjs`의 `arm` · `lean` 그룹에서 그 clip 줄 | 커밋으로 지움 | 승인 대기. 남길 것: `arm-a`, `tempo-*` |
| `del-input-mjs` | `src/game/input.mjs`(a-screen-ai 뒤 부르는 곳 없음) | 커밋으로 지움 | 승인 대기. `screen-cut`에서 직접 조작을 다시 얹기로 하면 지우지 않음. `ai.mjs`는 시험이 씀 |
| `del-wip-patches` | `docs/wip-2026-11-30/` 전체 | 커밋으로 지움 | 승인 대기. 세 작업을 합치고 시험이 통과한 뒤에만(보고서 내용은 `docs/pending.md`로 옮긴 뒤) |
이전 세션의 스크래치패드(리뷰 시트, 측정 스크립트, 얼린 작업 폴더)는 세션과 함께 사라진다. 승인이 필요 없다(§9에 무엇이 사라지는지).

## 8. 새 세션이 처음 할 일 (사용자 지시 2026-11-30)

1. 이 문서와 `docs/pending.md`의 마지막 절들, `docs/wip-2026-11-30/`의 보고서 셋을 읽는다. `git fetch origin claude/vibrant-ritchie-xornhd` 후 그 브랜치에서 일한다(이 세션의 지정 브랜치가 따로 있어도 이 프로젝트는 이 브랜치). `npm test`를 한 번 돌려 §1.1과 맞는지 본다(`setsid nohup` + 로그).
2. **버전 동기화**: `git log -1`이 이 문서를 마지막으로 고친 커밋(또는 그 뒤의 `docs/pending.md` 기록)과 같은지, §3 표의 아티팩트 판(미결 카탈로그 v7 · 스파링 v12 · 모션 카탈로그 v47 · 오디션 v3)이 `Artifact`의 `list`/`read`와 같은지 확인하고, 다르면 무엇이 다른지 먼저 보고한다. 미결 카탈로그를 `read`하고 `ArtifactComments`로 지켜보기를 등록("제출"이 새 세션을 깨우도록), `ArtifactData`로 `picks/open`을 읽어 v7 이후의 답이 있는지 본다. 세션 제목을 "프로 복서 · 단계 S 다듬기부터"로 한다(`set_session_title`, 사용자가 다르게 정하지 않았으면).
3. **미결 내역을 한국어로 브리핑**한다(§5: 멈춘 작업 셋과 그 카드부터, 숫자와 함께, 짧게; 카탈로그 링크).
4. **가벼운 자체 점검을 제안**한다: 버그와 게임성, 에이전트 10회(Agent 도구 `model: 'opus'`, `effort: 'high'`). **제안이 먼저**, 사용자가 승인하면 띄운다. 한도(§2)를 먼저 확인하고, 각 에이전트는 고치지 않고 찾기만 하며(작업 폴더에서 읽고 돌림) 찾은 것을 재현 스크립트와 함께 보고 → 조정자가 본 저장소에서 다시 돌려 재현된 것만 카탈로그에. 2026-11-25 점검(`docs/audit-2026-11-25.md`)의 나눔을 이번 변경에 맞춰 제안: ① 균형 · 시합 흐름(공격성 · KO · 도발 · 파도 횟수) ② 선수 AI(새 `enter` · 시프트 · 파도 · 로프 규칙) ③ 물리 회귀(넓은 시드; 시프트 90° · 파도 옆모습 · 도약 훅 · 늦은 기상) ④ 카운트 규칙과 KO 처리(서두른 기상, 몸통 다운 주사위) ⑤ 그리기(옆모습 · 90° 자리의 가림, 390 · 1280 폭) ⑥ 싸움터(로프 · 모서리 · 지하) ⑦ 소리(새 사건 `leap` · `collapse`, 음소거) ⑧ 스파링(대진 규칙, 시프트가 안 나오는 것, 빈 시간) ⑨ 게임 화면(a-screen-ai: HUD · 휴식 · 결과 · 성능) ⑩ 페이지와 게시(아티팩트가 커밋과 맞는지, 카탈로그 글, 죽은 링크, 파기 후보 확인).
5. 승인을 받으면 §12의 멈춘 작업 셋을 카드의 답으로 마무리 → 합침 → 게시. 파기는 §7의 표대로, 승인받은 것만.

### 개시 프롬프트 (사용자가 새 세션에 붙여 넣는 것)

```
"프로 복서" 프로젝트를 이전 세션(2026-11-25~30)에서 이어받습니다. 이 세션의 제목은 "프로 복서 · 단계 S 다듬기부터"입니다. 한글 우선 출력 규칙: 답은 한국어가 우선입니다(필요하면 영어를 섞음).

- 저장소 moedisoya13/moedisoya13, 폴더 pixel-boxer/, 브랜치 claude/vibrant-ritchie-xornhd 를 그대로 이어 씁니다(이 브랜치에 커밋 · 푸시 허용. 이 세션에 지정된 다른 브랜치는 쓰지 않습니다).
- 먼저 pixel-boxer/docs/handoff.md 를 끝까지 읽고 그 규칙(§2)을 따르세요. 멈춘 작업 셋은 pixel-boxer/docs/wip-2026-11-30/ 에 있습니다(handoff.md §12).
- 시작 순서(handoff.md §8): ① 브랜치를 받아 npm test 로 상태 확인 ② 버전 동기화 — HEAD · 시험 수 · 아티팩트 판(미결 카탈로그 v7, 스파링 v12, 모션 카탈로그 v47, 오디션 v3)이 handoff.md §1.1 · §3과 맞는지 확인하고, 미결 카탈로그를 읽어 지켜보기 등록 · 저장된 답 확인 ③ 현재 미결 내역을 한국어로 브리핑 ④ 버그와 게임성에 대한 가벼운 자체 점검(에이전트 10회, Opus · high)을 제안 — 제 승인 뒤에 띄웁니다.
- 지우는 일(이전 세션, 아티팩트, 채택되지 않은 자료)은 handoff.md §7의 표대로 제 승인을 받은 것만 진행합니다.
- 브리핑 뒤에 제가 /compact 를 할 예정이니, 그 전에 확인한 상태(HEAD, 시험 수, 아티팩트 판, 받은 답)를 docs/pending.md 에 적고 커밋 · 푸시해 두세요.
```

## 9. 사라지는 것과 다시 만드는 법

- **스크래치패드 전체**: 리뷰 시트, 측정 스크립트, 에이전트 보고서, 얼린 작업 폴더. 필요한 측정 도구는 `tools/`에 있다.
- **옛 미결 카탈로그의 클립을 다시 녹화할 수 없는 출처**: `u1`·`u2`·`v1`·`y1`(에이전트 라운드의 작업 폴더 상태라 커밋이 아님). 녹화된 클립(`src/clips/`)은 저장소에 있으니 재생은 된다. `prem`·`pren`·`prey`는 커밋에서 다시 만들 수 있다: `git archive 8b17869 src tools`, `cd8dbe4`, `bdd9347`.
- **팔뚝 진단의 도구와 기록**(`scratchpad/arm`, `armtools`): 방법과 수치는 `docs/pending.md`에, 비교 영상을 다시 녹화하는 도구는 `tools/openclips.mjs`.
- **사용자가 올린 원본 영상**: 이전 세션들의 업로드에만 있었다. 프레임 단위로 다시 재야 하면 사용자에게 다시 올려 달라고 한다. 접촉 시트는 `docs/ref/`.
- 다시 만들 수 있는 것: 리뷰 시트(`review.html` + Playwright, 장면은 `src/review.mjs`, `&arena=`·`fx=1`·`bearing=1`), 회피 구간(`node tools/windows.mjs --grades --write`), 사건 비교(`node tools/events.mjs --diff`), 무릎(`tools/knees.mjs`), 등급 사다리(`tools/ladder.mjs`, `tools/grades.mjs`), 콤보(`tools/combos.mjs`), 크로스 카운터(`tools/crosscounter.mjs`), 팔방(`tools/bearing.mjs`), 스파링(`node tools/spar.mjs`), 굽기(`node tools/bake.mjs`, `--wear`, `--world`), 옛 클립(`node tools/clips.mjs --write --root …`: 명령은 `src/clips.data.mjs`의 머리말).

## 10. 참고 자료 (`docs/ref/`)

사용자가 올린 영상(1080×1920, 30 fps)의 접촉 시트와 그림.

| 파일 | 내용 | 쓰인 곳 |
|---|---|---|
| `down-parry-counter.jpg` | 다운패링 & 카운터 | §4.2 `parryDown` |
| `pull-counter-3-ways.jpg` | 풀백 3형제(바디샷=리버샷, 뒷손 훅, 스트레이트) | §3, §3.8 `pullCounter` |
| `block-and-fire.jpg` | 리버샷을 팔꿈치로 막고 반격 | §4.3 `blockFire` |
| `wave.jpg` | 파도(알리, 슬릭백 서클링) | §4.1 `wave` |
| `defense-or-a-trap.jpg` | 웅크린 팔꿈치 방어 | §4.5 `shell` |
| `tyson-shift.jpg` | 타이슨 시프트 | §4.4 `shift` |
| `cross-arm-guard.jpg` | 크로스암 가드 정석형(이미지 검색 화면) | §4A |
| `leaping-hook.jpg` | 도약 훅(경기, 코치 시범, 분해 설명) | `docs/leaping-hook.md` (N2) |
| `source-a.jpg`, `source-b.jpg` | 12박 콤비네이션, 원투 뒤의 방어 다섯 | `docs/source-ab-plan.md` (N3, R2) |
| `source-c.jpg`, `source-d.jpg` | 콤비네이션 1-S-5-2-3-2, 연속 백스텝 | `docs/source-cd-proposal.md` |
| `cross-counter.jpg` | 크로스 카운터 | `docs/cross-counter-plan.md` (Y) |
| `bearing-cells.svg` | 팔방의 여덟 칸 | `docs/bearing-system-plan.md` |
| `ground-ring-game-1.jpg`, `-2.jpg` | 바닥 고리: 게임 화면에서 빛으로 그린 고리(예전 항목 `fx-ground-ring-game`의 그림) | 어느 페이지에도 나오지 않음; `tests/open-old.test.mjs`가 남아 있는지만 봄. 파기 목록(§7)에 없어 남김. (비교 영상 `ground-shake-*` 12개는 2026-11-28에 지움: `del-ref-video`) |
| `open/` | 새 미결 카탈로그의 비교 영상과 시험판 고침 | `src/open.clips.mjs` |

## 11. 문서 지도

- `README.md`: 구조, 채널, 표, 페이지와 옵션, 싸움터, 소리, 알려진 한계.
- `docs/pending.md`: 사용자의 지시·결정·보고와 그 처리의 기록(1,000줄 남짓, 날짜순이 아니라 절마다; 최근 것은 2026-11-25의 절들).
- `docs/look-2026-11-26.md`: 카탈로그별 점검(특이사항 · 개선점, 확인된 48건), 스크립트 `docs/look-2026-11-26/`.
- `docs/audit-2026-11-25.md`: 자체 점검의 결과(재현된 38건, 확정 못 한 것), 재현 스크립트 `docs/audit-2026-11-25/`.
- `docs/open-catalog.md`: 새 미결 카탈로그의 형식과 읽는 법. `docs/artifact-history.md`: 게시 이력.
- 기획: `docs/moves-plan-4.md`, `-5.md`, `-6.md`(허리, 이펙트 §2~§2.4C, 단계 K~Z), `docs/skill-motion-plan.md`(숙련도 2차: 풋워크와 공격), `docs/defense-footwork-grades-plan.md`(숙련도 3차: 수비와 풋워크 드릴의 7단계), `docs/leaping-hook.md`, `docs/combos-plan.md`, `docs/source-ab-plan.md`, `docs/source-cd-proposal.md`, `docs/bearing-system-plan.md`, `docs/waist-more-plan.md`, `docs/cross-counter-plan.md`.
- 기록: `docs/stage-n.md`(N의 구현 기록과 한계), `docs/physics-audit.md`(물리 점검이 재는 것), `docs/spar.md`(스파링 페이지). 옛 미결 카탈로그의 기획 `docs/pending-catalog.md`는 2026-11-28에 지움(git 이력: `git show d34913f:pixel-boxer/docs/pending-catalog.md`).
- `docs/game-sketch.md`: 게임 시스템의 스케치(선수 생활의 칩 서른 장, 백·흑 주사위). 기획이 아니다.

## 12. 멈춘 작업 셋 (2026-11-29, 주간 한도로 중간에 멈춤): `docs/wip-2026-11-30/`

사용자 지시(11-29, 그대로는 `docs/pending.md` "사용자 지시 (2026-11-29, 채팅)"). 각 패키지마다 `<id>.patch`(작업 폴더의 변경 전부, `git apply`로 917a247 이후의 HEAD에 깨끗이 얹힘을 확인), `<id>.report.md`(진행 기록 초안), `<id>.brief.md`(지시서), 공통 규칙 `10-common.md` · `30-common.md` · `40-common.md`(그 안의 작업 폴더 경로와 HEAD는 옛 것).

| id | 무엇 | 멈춘 곳 | 이어 가는 법 |
|---|---|---|---|
| `SS2` | 시프트 다듬기: 더 낮게 · 한 번에 흐르는 옆 이동, 훅이 맞으면 앞손 숏 어퍼(옆구리) | 기획 절(`docs/shift-rework-plan.md` §14 — 패치 안), 구현 거의 끝(카드 여섯 점검 0건, 시프트 시험 15개 통과), 전체 시험 · 보고서 마무리 전 | 새 작업 폴더에 패치를 얹고 보고서의 마지막 줄부터. 값이 민감함(이웃 값에서 점검이 깨짐) |
| `SW3` | 파도 다듬기: 방향 고정, 완급 있는 큰 뒤 튀기 두세 번(한 번에 1.5칸), 끊긴 뒤 다시 시작하는 새는 곳 고침 | 기획 §10(`docs/wave-rework-plan.md` — 패치 안), 구현 1차(파도 시험 15개 통과, 시합 횟수 22 → 11), 전체 시험 1차 돌리던 중 | 같음. 시작 거리 1.25~1.45 m의 위험은 카드 `wip-wave-near` |
| `SR` | 숄더 롤 연속: 등급별 횟수, 앞어깨 하나로 안팎 | 기획(`docs/shoulder-roll-plan.md` — 패치 안)과 구현 일부(`show.mjs` · `bout.mjs` · `defense.mjs`의 사슬 카드 쓰던 중) | 같음. 횟수는 카드 `wip-roll-count` |

- 셋은 `src/game/bout.mjs` · `techniques.mjs` · `skill.mjs` · `catalog.mjs`에서 겹친다: 하나씩 합치고(앞의 것을 합친 HEAD 위에 다음 패치를 `git apply --3way`), 겹친 곳은 그 패키지의 에이전트에게 풀게 한다(11-29 SW의 방식). `src/bearing.data.mjs`는 손으로 풀지 말고 `node tools/bearing.mjs --write`.
- 비교 영상: `node tools/opensheets.mjs shift-top shift-side wave-top wave-side roll`(패치를 얹은 빌드를 그림). 합친 뒤 "다듬는 중" 열을 "지금"으로 다시 녹화하거나 그룹을 정리한다.

