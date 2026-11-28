# 다운 카운트: 실제 복싱 규칙과 이 게임의 시합 엔진

2026-11-28 사용자 답(`docs/answers-2026-11-28b.md`)의 `late-rise` 메모 "카운트다운에 대한 실제 복싱 룰을 먼저 확인해주세요"에 따라 정리한 것이다.
게임의 시합 엔진은 `src/game/match.mjs`(카운트, 늦은 기상, 서두른 기상)와 `src/game/bout.mjs`(`getUp`, `legsGo`, `collapse`)다.

**출처를 어떻게 보았나.** 이 세션에서는 웹 페이지를 직접 열 수 없었다(문서를 여는 도구가 `abcboxing.com`, `en.wikipedia.org` 같은 곳에 닿지 못함: 네트워크 설정에서 막힘). 아래는 웹 검색의 결과 요약이 각 페이지에서 인용한 문장으로 확인한 것이고, 출처마다 번호를 달았다. 요약에서도 확인하지 못한 것은 **"출처 확인 못 함"**으로 적었다. 규칙 원문을 다시 볼 때는 [1] · [2] · [8]부터.

## 1. 실제 규칙 (쉬운 말로)

### 1.1 프로: 미국 ABC 통일 규칙, WBC · WBA · IBF · WBO

- **카운트는 1초 간격이다.** 시간 기록원이 1초를 신호하고, 심판이 1부터 10까지 소리 내어 세며 한 초마다 손(팔을 내리는 동작)으로 보여, 쓰러진 선수가 카운트를 알 수 있게 한다. 공식 카운트는 심판의 것이다 [4][5][6].
- **카운트의 시작.** 다운이 나면 심판은 먼저 상대를 중립 코너로 보내고, 시간 기록원이 세던 수를 이어받아 센다 [7].
- **의무 8카운트.** 다운된 선수는 바로 일어나도 심판이 8까지 세기 전에는 싸움을 잇지 못한다. 카운트는 누워서 받아도, 서서 받아도 된다 [1][2][9][10].
- **스탠딩 8카운트(서 있는 선수에게 세는 것)는 없다** [1][2]. 아마추어와 다른 점이다(1.2).
- **10 전에 일어서면.** 심판은 그 선수가 계속 싸울 수 있는지 본다. 싸울 수 있다고 보면 바로 두 선수에게 다시 싸우라고 한다("Box") [11][12][5]. 심판은 두 선수 사이에 서서 상태를 확인할 수 있고 [12], 쓰러진 선수가 위험하다고 보면 카운트를 멈추고 시합을 끝낼 수 있다 [7]. 일어났어도 싸울 수 없다고 보면(눈이 풀림, 휘청임, 지시에 답하지 못함) 심판이 끝낸다 [13].
  - 심판이 글러브를 닦아 주며 "계속할래?" 묻거나 "앞으로 걸어와 봐"라고 하는 것: 흔히 보는 진행이지만 규칙 문장으로는 **출처 확인 못 함**.
- **10까지 일어나지 못하면 KO**다 [4][13]. 실제 경기의 "10초"는 재 보면 10초가 안 되는 일이 많다는 연구가 있다 [14].
- **일어났다가 맞지 않고 곧바로 다시 쓰러지면, 심판은 멈춘 데서 카운트를 이어 센다**(처음부터 다시 세지 않음) [7][12][15][16]. 그래서 8에 일어났다가 다시 쓰러지면 9, 10으로 KO가 된다.
- **3녹다운 룰(한 라운드 3번 다운이면 TKO)은 ABC 통일 규칙에도 WBC 타이틀전에도 없다** [1][2]. IBF · WBA · WBC · WBO 타이틀전에는 없다는 정리가 있으나 [17], WBA에는 있다는 글도 있어 출처가 엇갈린다 [3][18]. 미국의 일부 주는 타이틀전이 아닌 시합에 아직 둔다 [3].
- **종은 다운된 선수를 구하지 않는다(save by the bell 없음).** ABC 통일 규칙은 마지막 라운드를 포함해 어느 라운드에서도 종이 구하지 않는다고 하고, 다운 중에 종이 울려도 심판은 카운트를 이어 간다 [1]. WBC도 "어느 라운드에서도 종이 다운된 선수를 구하지 않는다" [2].
- **다운이란.** WBC: 몸의 세 곳이 캔버스에 닿으면 다운이고, 로프가 막아 쓰러지지 않은 것도 다운으로 센다 [2].
- **주마다 다를 수 있다.** 미국의 주 체육위원회는 ABC 통일 규칙을 고치거나 더해 쓸 수 있다 [1][3].

### 1.2 아마추어: IBA(올림픽 복싱의 규칙을 정해 온 국제 연맹)

- **카운트는 1초 간격**이고, 심판이 손으로 한 초씩 보인다 [8].
- **의무 8카운트.** 주먹에 맞아 다운되면 선수가 그 전에 준비가 됐어도, 라운드가 끝났어도 심판이 8까지 세기 전에는 시합이 이어지지 않는다 [8].
- 싸울 수 있으면 8까지, 싸울 수 없으면 10까지 센다. 10까지 세면 KO 패 [8].
- **8에 일어났다가 더 맞지 않고 다시 쓰러지면** 심판은 8에서 10까지 이어 세거나 바로 시합을 멈출 수 있다 [8].
- 아마추어에서는 서 있는 선수에게도 카운트를 준다(스탠딩 카운트)는 정리가 있다 [3]. 한 라운드 몇 번 · 한 시합 몇 번 카운트를 받으면 멈춘다는 횟수 한도(옛 AIBA의 "한 라운드 3번 · 한 시합 4번")는 **출처 확인 못 함**.

### 1.3 요점

| 물음 | 프로(ABC · WBC 등) | 아마추어(IBA) |
|---|---|---|
| 카운트 간격 | 1초 | 1초 |
| 의무 8카운트 | 있음 | 있음(라운드가 끝나도) |
| 10 전에 서서 싸울 준비를 보이면 | 인정, 심판이 계속 싸울 수 있는지 봄 | 8까지 센 뒤 봄 |
| 다시 쓰러지면(맞지 않고) | 멈춘 데서 이어 셈 | 8에서 10까지 이어 세거나 멈춤 |
| 3녹다운 | 없음(WBA는 출처 엇갈림, 일부 주는 비타이틀전에 있음) | 횟수 한도: 출처 확인 못 함 |
| 종이 구함 | 없음(어느 라운드도) | 없음(카운트는 라운드를 넘겨도 8까지) |
| 서두른 기상 | 규칙에 따로 없음. 10 전에 서서 준비가 됐으면 그만 | 같음 |

## 2. 지금 엔진과 다른 점

엔진은 휴대폰의 1분 라운드에 맞춰 시간을 줄였다: 카운트 한 수가 0.6초(`MATCH.count`)라 10이 끝나는 때가 다운 뒤 6.0초다. 일어나는 동작은 사람의 실제 빠르기(등에서 2.3초, 엎드림 2.3초, 옆 2.4초, 무릎 1.15초: `src/anim/moves.mjs`)라, 실제 시합보다 늦게 일어나기 시작한 사람이 10에 닿기 쉽다.

| 항목 | 실제 | 지금 엔진 (2026-11-28 O1 뒤) |
|---|---|---|
| 카운트 간격 | 1초 | 0.6초(라운드도 3분이 아니라 60초) |
| 카운트를 언제부터 | 상대를 중립 코너로 보낸 뒤, 시간 기록원의 수를 이어받음 | 쓰러진 순간부터. 상대는 2.1 m 안이면 떨어져 기다림 |
| 일어나는 동안 | 카운트는 계속 감. 10 전에 서 있어야 함 | 일어나기 시작하면 숫자를 더 부르지 않음(A의 규칙). 대신 "일어나기 시작한 수 + 기상 길이가 10이 끝나는 때를 넘는가"로 늦음을 미리 정함 |
| 늦음의 기준 | 심판이 "10"을 부르기 전 | 10이 **끝나는** 때(6.0초). "10을 부르는 때"(5.4초)가 실제에 가까움(사용자 답 `late-rise` keep: 그대로 둠) |
| 의무 8카운트 | 있음 | **없음**: 4에 일어나도 다 서는 대로 싸움을 이음 |
| 서두른 기상 | 규칙에 없음(10 전에 준비가 되면 그만) | **새**(O1): 등에서 늦게 일어나기 시작하면, 앉아 뒷무릎을 당겨 넣기까지는 제 빠르기로, 거기서 가드까지를 10이 끝나기 전에 서도록 필요한 만큼 빠르게(1.75배까지, 기상 의지가 0.6보다 적으면 그만큼 덜). 엎드림 · 옆 · 무릎은 서두르지 않음. 아래 3 |
| 일어선 뒤 | 심판이 싸울 수 있는지 봄 | 다 서면 바로 싸움. 늦으면 휘청임 0.8초 → 무릎 다운 → 0.9초 뒤 KO(I, 사용자 답 `late-rise` keep) |
| 다시 쓰러지면(맞지 않고) | 멈춘 데서 이어 셈 → 10이면 KO | 숫자를 더 부르지 않고 0.9초 뒤 KO(결과는 같은 KO) |
| 일어났어도 못 싸움 | 심판이 끝냄(KO · TKO) | 휘청임 → 다시 쓰러짐 → KO로만 나타남. 심판이 서 있는 사람을 보고 끝내는 일은 없음 |
| 실신 | 심판이 세지 않고 바로 끝낼 수 있음(안전) | 10까지 세고 KO |
| 몸통 다운 | 머리 다운과 같은 카운트 | **새**(O1, 사용자 답 `body-count` dice): 머리 다운과 같은 의지 주사위. 전에는 몸통 다운은 언제나 8에 일어났음 |
| 3녹다운 | ABC · WBC 타이틀전에 없음 | **있음**: 한 라운드 3번이면 TKO(`MATCH.tko`). 다시 쓰러짐은 세지 않음 |
| 종이 구함 | 없음 | 카운트 중에는 라운드 시계가 멈춰 카운트가 종을 넘지 않음. 종이 구하지 않는다는 결과는 같지만, 그만큼 라운드가 길어짐 |
| 스탠딩 카운트 | 프로 없음 · 아마추어 있음 | 없음 |
| 무엇이 다운인가 | 발 말고 몸이 캔버스에 닿음(WBC: 세 곳), 로프가 막아 줌도 다운 | 맞아서 체력이 다하면 쓰러짐. 로프 다운은 없음 |

바꾸지 않은 것(사용자가 정하지 않음, 이 문서는 고르지 않음): 의무 8카운트, "10을 부르는 때" 기준, 다시 쓰러지면 이어 세기, 3녹다운, 실신에 세지 않기, 카운트 중 라운드 시계. 바꾸려면 `docs/pending.md`의 열린 질문으로.

## 3. 서두른 기상 (O1, 사용자 답 `late-rise-test`: "8에 일어나도 자세만 서둘러 갖추면 인정합니다")

실제 규칙의 "10 전에 서서 싸울 준비를 보이면 인정"을 엔진의 말로 옮긴 것이다(`match.mjs`의 `MATCH.hurry`, `hurryOf`; `bout.mjs`가 그 동작의 시계를 그만큼 빨리 돌림).

- 일어나기 시작한 수 n에서 10이 끝나기까지 남은 시간은 (10 − (n − 1)) × 0.6초. 기상이 그보다 길면 서두른다.
- **무엇을 서두르나: "자세를 갖추는" 끝 부분.** 등에서 일어나는 기상(2.3초)의 처음 1.1초(누운 자세에서 몸을 빼 앉고, 뒷무릎을 몸 밑으로 당겨 넣기까지)는 제 빠르기로 하고, 거기서 무릎을 거쳐 가드를 갖추기까지(1.2초)를 남은 시간에 **딱 맞을 만큼** 빠르게 한다. 8에 시작하면 1.8초가 남으므로 끝 부분을 1.71배로.
- 왜 끝 부분만: 기상 전체를 같은 비율로 빠르게 해 보니 1.25~1.35배에서 "중력보다 빨리 떨어짐"(지키는 점검, 1.5 g)이 깨졌다(카드 1.54 g, 시합 대본 2.5~2.6 g: 뒷무릎을 당겨 넣을 때 무릎이 한 프레임에 12~15 cm 휙 돌아 무게중심이 꺼짐 — 서두르지 않아도 있는 움직임). 끝 부분만 빠르게 하면 1.1~2배에서 깨끗했다(다운 카드, 그리고 8 · 9에 일어나는 시합 대본). 그래서 한도는 1.75배.
- 그 한도를 다 쓰는 것은 기상 의지(다운 때 카운트 주사위에 쓴 값: 맷집 · 스태미나, 다운할수록 0.8배씩, 지칠수록 덜)가 0.6 이상일 때이고, 그보다 적으면 비례해 덜 빠르다. 기본 능력치의 선수는 첫 다운에 맑은 몸이면 0.65, 두 번째나 지쳤으면 0.45~0.52쯤(시합 쓸기에서 본 값).
- 서둘러도 10이 끝나기 전에 못 서면(너무 늦게 시작 · 남은 게 너무 적음) 전처럼 휘청임 → 다시 쓰러짐 → KO.
- 그래서 지금 엔진에서: **8에 등으로** 일어나기 시작한 사람은 의지 0.57 이상이면 서둘러 10이 끝날 때 가드를 갖추고 싸움을 잇는다. 그보다 적으면 늦다. 9는 언제나 늦다(이 주사위로는 9에 일어나는 일이 없지만 시험이 확인함). 7 이하와 무릎 다운(1.15초)은 서두를 일이 없다.
- **엎드림 · 옆에서 8은 서둘러 주지 못했다(늦음 → KO).** 엎드림(2.3초)은 8에서 끝 1.25초를 1.67배로 해야 하는데, 다운 카드(down-front)에서 1.667배부터 일어선 뒤 한 프레임 "넘어질 자세"가 나왔다(1.2~1.66배는 깨끗: 여유가 없음). 옆(2.4초)은 잴 다운 카드가 없다. 둘 다 기상 동작의 끝을 다시 짜야 하는 일이라 열린 것으로 남긴다.

## 출처

검색 결과 요약이 인용한 페이지(이 세션에서 직접 열지 못함):

1. Association of Boxing Commissions, Unified Rules of Boxing — https://www.abcboxing.com/?p=1676 (사본: https://aorp.wildapricot.org/Resources/Documents/Rules%20and%20Regulations/unifiedrulesofboxing.pdf)
2. WBC Rules for Championship Fights (2009~2017판) — https://wbcboxing.com/downloads/WBC_RULES_FOR_CHAMPIONSHIP_FIGHTS_SYNTHESIZED-2016.pdf , https://wbcboxing.com/downloads/WBC-SYNTHESIZED-RULES-FOR-CHAMPIONSHIP-BOUTS-AL-2017.pdf
3. Boxing Insider, boxing rules by state / title fight differences — https://www.boxinginsider.com/almanac/boxing-rules-by-state-title-fight-differences/ (그리고 첫 검색의 요약)
4. Wisconsin Administrative Code SPS 192 — https://docs.legis.wisconsin.gov/document/administrativecode/SPS%20192.61(12)
5. Code of Massachusetts Regulations 523 CMR 15.10 — https://regulations.justia.com/states/massachusetts/523-cmr/title-523-cmr-15-00/section-15-10
6. Oregon OAR 230-120-0560 — https://oregon.public.law/rules/oar_230-120-0560
7. Ohio Administrative Code 3773-2-02 (ABC Uniform Championship Rules를 받아들임) — https://codes.ohio.gov/ohio-administrative-code/rule-3773-2-02
8. IBA Technical & Competition Rules (2024년 3월 3일 시행) — https://www.iba.sport/wp-content/uploads/2023/04/20240303-IBA-Technical-Competition-Rules-v7-clean.pdf (2023판: https://www.iba.sport/wp-content/uploads/2022/02/20230209-IBA-Technical-Competition-Rules.pdf)
9. Code of Maryland Regulations 09.14.06.11 — https://regulations.justia.com/states/maryland/title-09/subtitle-14/chapter-09-14-06/section-09-14-06-11
10. North Carolina Administrative Code 14B NCAC 10 .0503 — https://regulations.justia.com/states/north-carolina/title-14b/chapter-10/section-0500/section-10-0503
11. California Code of Regulations, Title 4, § 349 (Method of Counting over a Boxer Who is down) — https://law.cornell.edu/regulations/california/4-CCR-349
12. Idaho Administrative Code 24.02.01.802 · 803 — https://regulations.justia.com/states/idaho/24/24-02-01/section-24-02-01-803
13. DAZN, What is the difference between a knockout and a technical knockout — https://www.dazn.com/en-US/news/boxing/what-is-the-difference-between-a-knockout-and-a-technical-knockout/16wz1s8wjehc61kb8enhc9zduu
14. Wikipedia, Long count — https://www.wikipedia.org/wiki/Long_count
15. Virginia Administrative Code 18VAC120-40-340 — https://law.lis.virginia.gov/admincode/title18/agency120/chapter40/section340/
16. Georgia Rules 85-4-.24 — https://regulations.justia.com/states/georgia/department-85/chapter-85-4/rule-85-4-24/
17. BoxRec wiki, Three knockdown rule — https://boxrec.com/wiki/index.php/Three_knockdown_rule
18. Wikipedia, KO (WBA 타이틀전의 3녹다운) — https://www.wikipedia.org/wiki/KO
