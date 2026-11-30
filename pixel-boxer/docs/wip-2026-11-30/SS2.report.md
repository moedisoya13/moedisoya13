# SS2 보고서 초안 — 타이슨 시프트 다듬기 (진행 중)

작업 폴더: /tmp/claude-0/-home-user/0ddee029-531a-5582-a358-233bd0899ba0/scratchpad/fix/wt-SS2/pixel-boxer (HEAD f934c87, 시작 때 깨끗함)
스크래치: /tmp/claude-0/-home-user/0ddee029-531a-5582-a358-233bd0899ba0/scratchpad/ss2 , 그림: /tmp/pixel-boxer-audit/SS2/

## 진행 기록
- [시작] 브리프 SS2 · 40/30/10-common · 지난 SS 보고서 읽음.
- [기준 잼] HEAD에서 카드 여섯(probe: /tmp/claude-0/-home-user/0ddee029-531a-5582-a358-233bd0899ba0/scratchpad/ss2/probe.mjs, 결과 /tmp/pixel-boxer-audit/SS2/probe-before.json):
  - 4명: 가드 머리 1.566 · 골반 0.888 → 가장 낮을 때 머리 1.260 · 골반 0.615(훅 때 1.265 · 0.616). 5명: 1.568 · 0.889 → 1.272 · 0.625.
  - 중심(시합의 f.x,z)의 옆 속도 봉우리: 4명 셋(0.217 s 4.55 m/s, 0.300 s 3.99, 0.517 s 3.02; 골 0.283 s 3.00 = ① 닿음), 5명 둘(0.200 5.09, 0.267 4.58). 맞은 카드 4명 셋 · 5명 셋.
  - 무게중심 옆 속도: 스트레이트가 반대로 −2.7 m/s(0.067 s), ① 동안 골반이 남은 왼발 쪽으로 0.25 m 처짐(애니메이터 bend: 공중 2 cm의 오른발이 "디딤"으로 셈, 왼무릎 29° · 오른무릎 0 → 왼쪽으로 기움) → ② 시작에 7.3 m/s로 몰려감(4명 0.317 s, 5명 0.300 s 8.1). 이것이 "마디".
  - 90°(86°)에 닿는 때: 4명 0.550 · 5명 0.483 s(누른 뒤). 훅(스트레이트 뒤) 4명 0.550 · 5명 0.500 s.
  - 시프트 시험 13개 10 s.
- [기획] docs/shift-rework-plan.md §14 "2026-11-29 사용자 지시로 바뀜" 씀(읽기 · 까닭 셋 · 시험 삼아 잰 값 · 숏 어퍼 자리의 셈 · 시험).
  - 까닭: ① 오른무릎 풀기 → 골반이 왼발 쪽 0.27 m로 처졌다 몰림, ② 네 점 pchip의 골, ③ 닻이 ① 동안 멈췄다 따라붙음.
  - 시험 삼아(무릎 안 풂 + flow [0.3,0.6,0.8] + 닻 늘 따라감): 여섯 카드 한 봉우리, 머리 4명 1.19 · 5명 1.15, 골반 0.55 · 0.50, 86° 0.500 · 0.450 s, 훅 0.533 · 0.500 s; 시프트 시험 12/13(셸 카드 상대 제 글러브 4.8 cm).
  - 숏 어퍼 셈: 훅 순간 왼어깨(1.03 m 높이) → 턱 0.78 m, 가슴 0.59 m; 훅에 접힌 0.1 s 뒤 턱 0.62 m. 기본 겨눔 턱, 못 닿으면 옆구리.
- [구현 1차] shift.mjs: flowOf/pathAt(flow), 오른무릎 안 풂, shiftUpper도 웅크림을 넘겨받음. skill.mjs: flow [0.3,0.6,0.8], short {go,load,next,breath}. bout.mjs: 닻 늘 따라감(shiftFits 지움), strike의 hit에서 f.shift.landed 기록, 훅이 맞으면 shiftUpper → upperIn(short.next 뒤), loadOf에 shiftUpper. moves.mjs: shiftUpper(왼손 lift, upperIn 거울, 회전 반).
  - 숏 어퍼 없이(short null) 점검: 셸 4명 상대 제 글러브 4.8 cm 하나 → upperIn load 0.8이면 upperGo 0.11~0.15 모두 0건(sweep2).
  - 숏 어퍼 머리 겨눔 첫 시도: 여섯 카드 모두 훅 맞음 → 숏 어퍼 나감(글러브에 막힘 27~83 N·s), 점검: 상대 제 글러브 2.3~6.9 cm, 내 왼글러브가 그의 왼팔에 9 cm(한도 8). 몸통 겨눔(ribs [1.8,-45])은 맞음 21~41 N·s.
  - 4암 · 5암 상대면 훅이 막힘(팔뚝 · ribs block) → 숏 어퍼 없음(시험 재료).
  - sweep3 돌리는 중(머리/ribs/solar × go × load × next, upperIn load 0.8): /tmp/pixel-boxer-audit/SS2/sweep3.jsonl
- [숏 어퍼 점검 찾기] sweep3~5(머리 · ribs · solar × go · load · next · then): 0건 없음. 걸리는 것은 거의 상대의 "his own glove in his other arm"(오른손 어퍼가 그의 글러브에 막힌 뒤 0.1~0.3 s, 그의 가드는 두 글러브가 서로 팔에 닿아 있는 자세(깊이 0.0)라 한 번 밀리면 2 cm를 넘음)와 solar 겨눔의 내 왼글러브가 그의 왼팔에 8~11 cm. 몸통 맞기는 접힘(foldUp)만 있고 rocked가 아님.
  - loadOf: 숏 어퍼 뒤 오른손 어퍼의 감기 = short.then(숏 어퍼가 무릎을 써 버림). 
  - sweep6: 무작위 120개(시드 11) 돌리는 중.
- [원인 찾음] 상대의 제 글러브 문제: 몸통 숏 어퍼가 맞으면 경직이 새로 매겨지며(덮어씀: 30 N·s면 0.14 s) 훅이 남긴 0.3 s가 짧아짐 → 오른손 어퍼가 그가 다시 가드를 맞받는(meet) 때에 막혀 두 글러브가 맞붙은 그의 가드에서 한 글러브가 다른 팔로 2~5 cm. HEAD에서는 어퍼가 훅의 경직 안에 막혀 0.8 cm(여유 1.2 cm). → 오른손 어퍼를 숏 어퍼 바로 뒤(경직 안)에 닿게 하는 쪽을 sweep8로 봄.
- [정함] (sweep12) shiftUpper zone ribs spot [1.6,-45] level {}, short { go 0.06, load 0.8, next 0.03, then 0.8, breath 6 }, upperIn load 0.7 → 0.8(숏 어퍼 없이도: sweep2). 점검 0건(카드 여섯 1752프레임), 시프트 시험 15개 통과.
  - 이웃 값은 깨짐(민감): spot [1.7,-45] 7건, [1.9,-45]·[2.0,-45]·[1.8,-40] 3건(내 왼글러브가 그의 왼어깨 공에 8.1~8.7 cm), next 0.08~0.13이면 상대의 제 글러브 2~5 cm.
  - 오른손 어퍼는 숏 어퍼 뒤 0.117~0.133 s(기획 §14.4의 0.23/0.20 못 지킴: 늦으면 상대 가드 문제). 훅 → 오른손 어퍼 4명 0.233 → 0.283 s.
  - 카드 사건(누른 뒤): shift@4m 0.633 훅 hit 177 body · 0.800 숏 hit 29 body · 0.917 어퍼 block 58 / shift@5m 0.583 · 0.733 hit 24 · 0.850 block 67 / hit@4m 146 ribs · 29 body · 어퍼 hit 66 / hit@5m 177 · 37 · hit 60 / shell@4m 179 solar · 숏 block 12 glove · 52 / shell@5m 211 · 20 glove · 43.
  - probe.mjs 버그 고침(bout.events는 스텝마다 비워짐: slice(n0)가 사건을 빠뜨렸음 → sweep의 "숏 어퍼 없음" 일부는 이 탓).
