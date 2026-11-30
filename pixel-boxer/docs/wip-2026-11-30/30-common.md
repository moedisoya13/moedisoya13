# 단계 S 다시 짜기 공통 (2026-11-29)
먼저 /tmp/claude-0/-home-user/0ddee029-531a-5582-a358-233bd0899ba0/scratchpad/fix/briefs/10-common.md를 읽는다(규칙 그대로; 그 안의 "다른 패키지 H~K"와 HEAD 값은 옛 것). 바뀐 것:
- HEAD는 11694e1(수정 라운드 1~3, a-screen-ai, N2 · N2b, 카탈로그 갱신까지). 지금 `npm test`: **599개 모두 통과**(시험 60은 O1이 비율 시험으로 바꿨고 4~5분 걸림). 끝날 때도 모두 통과해야 한다.
- 사용자 지시와 답: `docs/pending.md` 끝의 "사용자 지시 (2026-11-28 밤, 채팅)", `docs/answers-2026-11-28.md`, `docs/answers-2026-11-28b.md`. 미결 카탈로그에 이 단계의 질문 다섯(`shift-hook-start` · `shift-hook-target` · `shift-dark` · `wave-read` · `wave-other-side`)을 올렸고 답이 아직 없다: **답이 없으면 기획의 기본값(★)대로 만든다.** 답이 오면 조정자가 메시지로 알린다.
- 같은 HEAD에서 둘이 동시에 돈다: SS(타이슨 시프트, `docs/shift-rework-plan.md`)와 SW(파도 · 슬릭백, `docs/wave-rework-plan.md`). 둘 다 `src/anim/animator.mjs` · `skill.mjs` · `src/game/bout.mjs` · `brain.mjs` · `techniques.mjs` · 카탈로그를 만질 수 있다: 자기 동작의 부분만, 새 코드는 될 수 있으면 자기 파일(시프트는 `src/anim/shift.mjs`, 파도는 새 `src/anim/wave.mjs` 등)에, 바꾼 남의 줄은 보고서의 "겹침"에.
- 이것은 "에이전틱 모션 구현"의 ② 구현과 ③ 물리 점검(구현팀의 QC)이다. 기획 문서가 구현 문서다. 기획의 숫자는 목표값: 못 맞추면 가장 가까운 값과 수치로 보고. 점검 한도는 하나도 넓히지 않는다.
- 리뷰 시트(PNG)는 /tmp/pixel-boxer-audit/<패키지>/sheets/에만(저장소에 그림 없음). 오래 걸리는 명령은 `setsid nohup … > 로그 2>&1 &`(컨테이너가 재시작될 수 있음: 중간 결과를 보고서 초안에 자주 적어 둔다).
- 끝에 `node tools/audit.mjs` · `node tools/feel.mjs` · `node tools/balance.mjs`(24판) 전 · 후, `docs/spar.md` 수치는 조정자가 다시 잰다. 전체 `npm test` 한 번.
