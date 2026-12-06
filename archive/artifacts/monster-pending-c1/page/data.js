/* 몬스터 미결 사항 카탈로그의 내용. 근거: docs/HANDOFF.md(H2), docs/units/monsters.md.
   그림은 out/monster_handoff/ 에서 함께 게시한다(units/monsters/compare.py, page_media.py로 만듦). */
"use strict";

const VERSION = { id: "H2", label: "quad-splat-game · 인계 H2 · 2026-12-05 · 미결 카탈로그 C1 (2판: 상어 폐기)" };

const LEDE = "지금까지 몬스터 스케치에서 답이 남은 것을 한곳에 모았습니다. 범고래 수인·달팽이 사냥꾼의 지금 모델과, 비교가 필요한 것은 같은 너비·같은 축척의 애니메이션을 나란히 넣었습니다. 고르고 메모한 뒤 맨 아래(또는 화면 아래 막대)의 [응답 제출]을 누르면 한 번에 저장되고, 다음 세션의 Claude가 그대로 읽습니다. 상어 수인은 폐기했습니다(2026-12-05). 그래서 8번 문항은 없습니다.";

const GROUPS = [
  { id: "orca", kicker: "뮤턴트 A형 · 키 1.55 m", title: "범고래 수인",
    lede: "짧은 다리(0.26)와 검정 전투 부츠, 겨드랑이까지 몸에서 뗀 지느러미, 짧은 꼬리 끝의 꼬리지느러미(뼈 3개로 따로 움직임). 도끼를 치켜들어 대각선으로 내려칩니다.",
    shots: [
      { wide: true, items: [ { src: "orca/views.png", plain: true, label: "네 방향", cap: "대기 자세, 눈높이. 누르면 원래 크기로 열립니다." } ] },
      { items: [
        { src: "orca/walk.gif", label: "걷기", cap: "정면에서 비스듬히." },
        { src: "orca/hit.gif", label: "때리기", cap: "치켜듦 → 대각선 내려치기 → 돌아옴." },
      ] },
    ] },
  { id: "snail", kicker: "뮤턴트 B형 · 눈 꼭대기까지 1.86 m", title: "달팽이 사냥꾼 수인",
    lede: "머리 덩어리 없이 옷깃 위에 눈자루 두 개와 입만 있습니다(말씀하신 캐릭터의 조형 원리만 사용). 옛 사냥 복장, 지팡이처럼 짚는 엽총, 큰 군용 배낭.",
    shots: [
      { wide: true, items: [ { src: "snail/views.png", plain: true, label: "네 방향", cap: "대기 자세, 눈높이. 누르면 원래 크기로 열립니다." } ] },
      { items: [
        { src: "snail/walk.gif", label: "걷기", cap: "총 → 발 → 발의 세 박자." },
        { src: "snail/hit.gif", label: "때리기", cap: "몸을 돌리며 총을 낮게 가로질러 후려침." },
      ] },
    ] },
  { id: "common", kicker: "두 마리 함께", title: "크기·표현·순서",
    lede: "두 마리에 함께 걸리는 것과 다음 순서입니다." },
];

const QUESTIONS = [
  /* ---------------- 범고래 */
  { id: "h1", group: "orca", num: "1", title: "범고래: 지난 지시를 맞게 읽었나요",
    ctx: "\"겨드랑이까지 찢어 무기를 잘 휘두를 수 있게\"를 지느러미를 겨드랑이까지 몸에서 떼어 팔처럼 쓰라는 뜻으로 읽었습니다. 다리 0.26(키 1.55 m)과 검정 부츠는 제 제안입니다.",
    options: [
      { id: "A", label: "맞다, 이대로", now: true, text: "" },
      { id: "B", label: "고칠 것이 있다", text: "메모에 적어 주세요." },
    ], placeholder: "예: 다리를 조금 더 길게 / 부츠는 갈색" },
  { id: "h2", group: "orca", num: "2", title: "범고래: 정면에서 지느러미가 얇은 막대로 보임",
    ctx: "넓은 면이 옆을 향해 정면에서 가늘게 보이고, 벌어진 폭이 키의 0.59(사진 상어는 0.40)입니다.",
    options: [
      { id: "A", label: "넓은 면이 앞에서 보이게 돌린다", rec: true, text: "정면에서도 노 모양 지느러미로 읽힙니다. 휘두르는 동작은 그대로." },
      { id: "B", label: "덜 벌려 몸 가까이에", text: "틈은 남기고 폭만 줄입니다." },
      { id: "C", label: "지금대로", now: true, text: "" },
    ] },
  { id: "h3", group: "orca", num: "3", title: "범고래: 꼬리지느러미 뼈",
    ctx: "뿌리 경첩과 좌우 엽에 뼈를 넣었습니다. 아래는 같은 축척·같은 너비로 나란히 놓은 뒷모습입니다(걷기 두 번 → 때리기). 걸을 때 엽 끝이 뿌리보다 약 2프레임 늦게 움직이고, 때린 뒤 V자로 말렸다가 가라앉습니다.",
    shots: [ { wide: true, items: [ { src: "compare_fluke.gif", label: "왼쪽 이전 · 오른쪽 지금", cap: "뒤(방위 150°)에서 본 같은 동작." } ] } ],
    options: [
      { id: "A", label: "이대로", rec: true, now: true, text: "때린 뒤의 말림이 잘 읽힙니다." },
      { id: "B", label: "걸을 때 더 크게 펄럭이게", text: "지금은 엽 끝이 약 7 cm 움직입니다." },
      { id: "C", label: "고칠 것이 있다", text: "메모에 적어 주세요." },
    ] },
  { id: "h4", group: "orca", num: "4", title: "범고래: 해부 습작에 남은 주황",
    ctx: "남은 것은 모두 디자인 선택입니다: 가로 미소(범고래 입은 원래 세로로 주둥이를 따라감), 엉덩이와 꼬리 근육 뿌리가 같은 자리, 사람 어깨식 지느러미 뿌리, 숨구멍 없음, 짧은 꼬리 줄기, 긴 지느러미. 몸통 휨 관절과 턱 경첩은 이미 고쳤습니다.",
    shots: [ { wide: true, items: [ { src: "orca/anatomy.png", plain: true, label: "해부 습작", cap: "파랑 뼈대 · 빨강 근육 · 초록 게임용 뼈대와 관절 구슬 · 주황 어색한 곳. 누르면 원래 크기로 열립니다." } ] } ],
    options: [
      { id: "A", label: "디자인 선택으로 두고 그대로", rec: true, text: "스케치 단계에서는 읽힘이 우선입니다." },
      { id: "B", label: "숨구멍만 더한다", text: "머리 뒤에 작은 구멍 하나. 비용이 작습니다." },
      { id: "C", label: "다른 것도 고친다", text: "번호를 메모에 적어 주세요." },
    ] },

  /* ---------------- 달팽이 */
  { id: "h5", group: "snail", num: "5", title: "달팽이: 눈자루 굵기",
    ctx: "말씀대로 배치는 그대로 두고 굵기를 절반으로 줄였습니다(밑동 반지름 44 → 23 mm, 구슬 50 → 36 mm). 아래는 같은 축척·같은 너비로 나란히 놓은 걷기입니다.",
    shots: [ { wide: true, items: [ { src: "compare_stalks.gif", label: "왼쪽 이전 · 오른쪽 지금", cap: "정면에서 비스듬히(방위 35°), 같은 걷기." } ] } ],
    options: [
      { id: "A", label: "지금(가는 눈자루)", rec: true, now: true, text: "60° 게임 시점에서도 2~3픽셀로 끊기지 않습니다. 더 가늘면 끊길 수 있습니다." },
      { id: "B", label: "그 중간", text: "밑동 반지름 약 32 mm." },
      { id: "C", label: "이전(굵은 눈자루)", text: "" },
    ] },
  { id: "h6", group: "snail", num: "6", title: "달팽이: 입",
    ctx: "깃 바로 위 낮은 살 둔덕에 폭 17 cm의 입 틈이 있습니다. 이 크기에서는 몇 픽셀짜리 선이고 움직이지 않습니다.",
    options: [
      { id: "A", label: "이대로", now: true, text: "" },
      { id: "B", label: "더 크게, 때릴 때 벌어지게", rec: true, text: "뼈 하나를 더합니다. 때리기의 순간이 얼굴 쪽에서도 읽힙니다." },
    ] },
  { id: "h7", group: "snail", num: "7", title: "달팽이: 옷·총·배낭",
    ctx: "격자 트위드 재킷, 녹색 조끼와 짙은 녹색 깃, 무릎 아래에서 여민 바지, 갈색 각반, 붉은 뾰족 구두, 지팡이처럼 짚는 2연발 엽총(약 870 mm), 올리브색 군용 배낭. 배낭 말고는 모두 제 제안입니다.",
    options: [
      { id: "A", label: "이대로", rec: true, now: true, text: "" },
      { id: "B", label: "바꿀 것이 있다", text: "메모에 적어 주세요." },
    ] },

  /* ---------------- 공통 */
  { id: "h9", group: "common", num: "9", title: "두 마리의 크기",
    ctx: "같은 축척·같은 너비로 나란히 걷는 모습입니다.",
    shots: [ { wide: true, items: [ { src: "compare_lineup.gif", label: "같은 축척", cap: "범고래 1.55 m · 달팽이 1.86 m(눈 꼭대기)." } ] } ],
    options: [
      { id: "A", label: "이대로", rec: true, now: true, text: "" },
      { id: "B", label: "바꾼다", text: "원하는 크기를 메모에 적어 주세요." },
    ] },
  { id: "h10", group: "common", num: "10", title: "유혈 표현 수위",
    ctx: "범고래는 사진 수준입니다: 입 둘레에 뭉친 피, 배로 흐른 가는 줄 몇 개, 얼룩 몇 개.",
    options: [
      { id: "A", label: "지금 수준", rec: true, now: true, text: "" },
      { id: "B", label: "입가에만 조금", text: "" },
      { id: "C", label: "없음", text: "" },
    ] },
  { id: "h11", group: "common", num: "11", title: "게임 시점",
    ctx: "기획에서 아직 정하지 않은 것입니다(60° 쿼터뷰 또는 탑다운). 범고래 입의 처리, 달팽이 눈자루의 굵기처럼 여러 판단이 이 답을 기다립니다.",
    options: [
      { id: "A", label: "60° 쿼터뷰", rec: true, text: "지금 스케치의 게임 시점 후보가 이것이라, 바로 맞춰 볼 수 있습니다." },
      { id: "B", label: "탑다운", text: "" },
      { id: "C", label: "나중에 정한다", text: "" },
    ] },
  { id: "h12", group: "common", num: "12", title: "다음 순서",
    ctx: "새 세션은 미결 사항 정리와 가벼운 자체 점검으로 시작합니다. 그 뒤의 순서입니다.",
    options: [
      { id: "A", label: "이 답을 반영해 뮤턴트를 마무리한 뒤 트롤", rec: true, text: "트롤은 지난번에 \"뮤턴트가 정리된 뒤\"로 정하셨습니다." },
      { id: "B", label: "플레이어 유닛 먼저", text: "헬멧·손·부츠 발자국의 미검증 작업분을 마무리합니다." },
      { id: "C", label: "머신 먼저", text: "예시와 다리 수를 메모에 적어 주세요." },
      { id: "D", label: "뮤턴트를 더 만든다", text: "동물과 역할을 메모에 적어 주세요." },
    ] },
  { id: "h13", group: "common", num: "13", title: "같은 종의 변형",
    ctx: "참고 사진에서는 같은 종 세 마리가 고개 기울기·입 벌림·얼룩만 다릅니다.",
    options: [
      { id: "A", label: "cook 전에 정한다", rec: true, text: "지금은 종마다 한 마리만 다듬습니다." },
      { id: "B", label: "지금부터 종마다 셋", text: "자세와 색만 바꾸는 변형이라 비용은 작습니다." },
    ] },
  { id: "h14", group: "common", num: "14", title: "머신과 아이콘",
    ctx: "머신(체계를 벗어난 대인 살상 병기, 족보행)의 예시와 다리 수, 사망·기술 때 보여 줄 아이콘의 내용이 기획에 없습니다. 아는 만큼만 적어 주세요.",
    noteLabel: "메모 (머신의 예시·다리 수, 아이콘의 내용)",
    options: [] },
];
