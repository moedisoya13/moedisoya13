/* The motion catalogue: every entry is a real bout, looped, with the boxer driven through one piece of footwork, or one
   exchange of punches and defence, by a script of places to be and buttons to press (src/footwork.mjs, src/defense.mjs,
   src/ladder.mjs). Every technique is a row of seven cards, one for each grade (anim/skill.mjs: 1, 2, 3, 4명, 4암, 5명, 5암),
   and the seven of a row keep one clock, so that what is the same in all of them (the other man, his punch, the script) is
   the same to the frame and only the grade differs. One canvas lies behind the page and each card's stage is a window onto
   its own bout; a row is stepped while any card of it is on screen, and only the cards on screen are drawn. An exchange
   starts from a fresh bout every loop, so what each card shows is what its test checks.
   A brilliant defence (game/bout.mjs) is shown again at a quarter of the speed in its own card (src/replay.mjs): its time
   stands still meanwhile, and the row waits for it at the end of the loop. So is a knockdown (docs/moves-plan-6.md §2.4D):
   live at the true speed all the way down, and then, once everything the blow and the landing threw has gone out and he
   is all but still, cut to a closer camera, from above or from the side the blow is seen best from (src/replay.mjs
   viewOf), slowly and briefly from the press of the punch to him falling away, ending before he comes down, what the blow
   threw (its motes or lava, the ripple through him) thrown again as it comes, in the replay's own time; and cut back. A
   card draws its bout between its last two steps, and a replay between the steps it kept, so neither ever shows the same
   picture twice running however slowly it is played. */
import { createRenderer, paletteArray, rgb } from './render/renderer.mjs';
import { createFx } from './render/fx.mjs';
import { blow, met, rippleOf, rippleRow, fallOf, landed, landRipple, groundOf, groundRow, quietOf } from './render/blow.mjs';
import { unpack, fromBase64 } from './render/splats.mjs';
import { floor } from './render/floor.mjs';
import { fk, NAMES } from './rig/skeleton.mjs';
import { RIVAL, dress } from './rig/boxer.mjs';
import { boneMatrices, toWorld } from './anim/pose.mjs';
import { guardPose } from './anim/animator.mjs';
import { step, RULES } from './game/bout.mjs';

import { ENTRIES, freshBout, drive } from './footwork.mjs';
import { DEFENSE, ITEMS as GUARDS, PARRY_DOWN, CROSS_ARM, CROSS_BODY, CROSS_BODY_ROWS, ROLLING, CROSS_LEVELS, ROLL_LEVELS, PULL_WAYS, PULL_COUNTER, BLOCK_FIRE, FIRE_LEVELS, SHELL, SHELL_ROWS, SHELL_LEVELS, CROSS_COUNTER, OUT_COUNTER, OVER_LEVELS } from './defense.mjs';
import { LADDER, STANCES, DIRTY, FOOTWORK, PUNCHES, TECHNIQUES, ENTRY, MOVING, TRICKS, SHOWOFF, TAUNT_ROWS, TAUNTING, BODY_PUNCHES, BODY_LADDER, REAR, REAR_LADDER, WAVE_ROWS, WAVING, SHIFT_ROWS, SHIFT_LEVELS, SHIFTING, WALKING, walkRound, waveCard, LEAP_ROWS, LEAPING } from './ladder.mjs';
import { BODYSHOTS, LIVER_BLOCK } from './bodyshots.mjs';
import { COMBO_ROWS, COMBINATIONS, comboCard, comboStep } from './combos.mjs';
import { LEVELS, LEVEL, CROSS } from './anim/skill.mjs';
import { LINKS, ORDER, skipped } from './phys/chain.mjs';
import { MOVES } from './anim/moves.mjs';
import { H } from './anim/stance.mjs';
import { WINDOWS } from './windows.data.mjs';
import { createReplay, distOf } from './replay.mjs';
import { across, lineAngle, guardOf } from './measure.mjs';
import { attachMemos } from './memo.mjs';
import { ACTIONS, STATES } from './memo.actions.mjs';
import { BEARING } from './bearing.data.mjs';
import { createTracker, track, CELLS, BANDS, cellSaid, bearingOf } from './game/bearing.mjs';
import { SAMPLES, WEAR_SAID } from './samples.data.mjs';

/* What the user has reviewed: the stages whose marks (SINCE, below) are folded away like the rows with nothing new or
   changed. Reviewed 2026-11-24, in chat ("모션: 검토가 끝난 것은 숨기고 변경 및 신규 샘플만"): every stage published before
   that day (J v23, K v25, 2.4B v28, O v33, C0 v34, M v36). Only the marks of a stage not in it are open, with the new samples
   (src/samples.data.mjs) above everything; one control at the top shows the rest, the reviewed marks and then everything. */
const REVIEWED = ['J', 'K', '2.4B', 'O', 'C0', 'M'];
const REVIEWED_SAID = '사용자 11-24 대화: "검토가 끝난 것은 숨기고 변경 및 신규 샘플만"';

const DT = 1 / 60;
// the fouls, as a card names them
const FOUL = { stomp: '발등 밟기', thumb: '안면 잽' };
const JOINT = { drive: '다리', hips: '엉덩이', waist: '허리', trunk: '몸통', shoulder: '어깨', elbow: '팔꿈치' };
const SPAN = 0.3; // seconds of a punch the chain timeline under a rung shows
// what became of the punch, as the card says it
const SAID = { whiff: '빗나감', graze: '스침', block: '막음', parry: '패리', hit: '명중' };
// what met it (a block's part), as the card says it
const MET = { glove: '글러브', forearm: '팔뚝', elbow: '팔꿈치', shoulder: '어깨' };
// a frame count as a card writes it: +4, −3 (a frame before the press: a guess)
const signed = (n, bare) => (n < 0 ? `−${-n}` : bare ? `${n}` : `+${n}`);
// a window of frames as a card writes it: 2–4, or 3 for one frame
const span = w => (w[0] === w[1] ? signed(w[0], true) : `${signed(w[0], true)}–${signed(w[1], true)}`);
const FOOTWORK_STATS = ['pendulum', 'inout', 'stalk', 'side', 'circle', 'turn', 'dash', 'stepjab', 'onetwo'];
// (the dashes each way are dash cards)
const STAT = { bounce: 'stance', dashIn: 'dash', dashSide: 'dash' };
// (the liver block cards have no punch of the other man's to fight round: each loop is a fresh bout all the same)
const byId = Object.fromEntries([...ENTRIES, ...DEFENSE, ...STANCES, ...LADDER, ...DIRTY, ...FOOTWORK, ...ENTRY, ...SHOWOFF, ...TAUNTING, ...BODY_LADDER, ...REAR_LADDER, ...BODYSHOTS, ...LIVER_BLOCK.map(e => Object.assign({}, e, { fresh: true })), ...WAVING, ...PARRY_DOWN, ...CROSS_ARM, ...CROSS_BODY.map(e => Object.assign({}, e, { fresh: true })), ...ROLLING, ...PULL_COUNTER, ...[...BLOCK_FIRE, ...SHELL].map(e => Object.assign({}, e, { fresh: true })), ...SHIFTING, ...WALKING, ...LEAPING, ...CROSS_COUNTER, OUT_COUNTER].map(e => [e.id, e]));

/* ---- what is in the catalogue: parts, and in each the techniques, each a row of seven grades (or, being hit, one card) */
const FOOT_NOTE = {
  bounce: '발이 닿을 때마다 무릎이 짧게 굽었다 펴지며 튕겨 오르고, 머리와 글러브가 한 박자 늦게 따라오고, 체중이 두 발 사이를 시계추처럼 오갑니다. 무릎이 굽는 폭이 등급입니다(1은 0°, 3은 ±5°, 5명은 ±8°). 1은 무릎이 뻣뻣해 발이 캔버스를 떠나지 않고 박자와 무관하게 체중만 옮기며, 2는 상체가 통짜로 오르내리고, 3부터 머리가 움직이고, 4명은 강약 박에 머리가 착지마다 양 끝, 5명은 스윙과 구절과 변주, 암은 박자를 지우고 낮게 구릅니다. 카드 아래는 골반이 오르내린 폭, 머리가 좌우로 오간 폭, 분당 착지입니다.',
  pendulum: '앞발이 들어가고 뒷발이 따라붙고, 앞발로 한 번 흔들고, 뒷발이 빠지고 앞발이 따라 나오고, 뒷발로 한 번 흔듭니다. 자기 박자의 여섯 반박자에 한 번이라 1과 2는 느린 박자만큼 늦고, 암은 착지 간격이 들쭉날쭉합니다. 카드 아래는 한 번 왕복에 걸린 시간과 착지 간격의 변동입니다.',
  inout: '가는 쪽 발이 먼저 움직입니다. 1은 걸음 중에 발이 모이고 틀린 발이 먼저 나가기도 하며 몸이 먼저 쏠리고, 2는 걸음마다 멈추며 발을 붙였다 벌립니다. 5명은 들어가며 앞발이 닿을 때 머리가 바깥(오른쪽)으로 7 cm 빠지고(슬립) 무릎이 굽은 채 남으며, 빠지며 뒷발이 닿을 때 상체가 뒤로 눕고 바로 돌아옵니다(스웨이). 5암은 같은 것을 박자 밖에서, 크기가 들쭉날쭉하게 합니다. 카드 아래는 걸음 중 가장 좁아진 스탠스 폭(평소 대비)입니다.',
  side: '가는 쪽 발이 먼저 벌어지고 반대 발이 간격을 되찾습니다. 1은 발이 모이고, 2는 붙였다 벌리고, 3부터 폭을 지킵니다. 5명·5암은 서클링처럼 걸음마다 얕은 위빙을 합니다. 카드 아래는 가장 좁아진 폭과 두 발의 좌우가 뒤집힌 적이 있는지입니다.',
  circle: '상대를 가운데 두고 호를 그립니다. 1은 가슴이 0.3초 늦게 따라가고, 2와 암은 12°가 벌어지면 한 번에 돌아서고, 3부터 가슴이 계속 상대를 향합니다. 5명은 발이 닿을 때마다 머리가 그 발 쪽으로 얕은 U를 그리고(좌우 10 cm 남짓, 무릎으로 7 cm, 네 걸음에 한 번은 더 깊게) U의 바닥이 발 착지에 옵니다. 그 U가 들어갈 자리를 위해 옆으로 갈 때의 걸음이 느립니다. 5암은 바닥이 착지에서 어긋나고, 크기와 방향이 들쭉날쭉하고, 가끔 앞어깨 페이크가 섞입니다. 카드 아래는 가슴과 상대 사이 각의 최대값입니다.',
  turn: '상대가 옆으로 돌아 나가면 제자리에서 발을 옮겨 정면을 되찾습니다. 1은 늦게, 2와 암은 기다렸다 한 번에, 3부터 작은 피벗을 이어서 따라갑니다. 카드 아래는 정면 오차의 최대값입니다.',
  stalk: '가드를 올린 채 짧은 걸음으로 밀고 들어갑니다. 가드의 모양은 그 등급의 가드입니다(1은 눈을 가리고, 4암·5암은 고전형 크로스암으로 뒷 글러브는 턱 앞, 앞팔은 배 앞). 카드 아래는 걸음 중 가장 좁아진 폭입니다.',
  dash: '한 박자에 크게 빠집니다. 미는 다리 무릎이 두 프레임에 굽었다 펴지며 밀고, 내려서는 다리 무릎이 굽어 받습니다. 1은 가라앉지 않고 선 채로 뛰어 손이 벌어지고 내려서 비틀거리며, 2는 먼저 일어섰다 밀고 납작하게 섭니다. 4암·5암은 미끄러지듯 낮게, 5명은 돌아선 채 내려섭니다. 5명은 턱을 묻고 뒷무릎에 앉으며 상체가 뒤로 누운 채(스웨이) 빠지고, 내려서며 왼쪽으로 한 번 슬립합니다. 5명은 발이 닿는 박자에 대시합니다. 거리는 등급이 바꾸지 않습니다. 카드 아래는 골반이 가장 높이 오르거나 내려간 양과 다시 움직일 수 있기까지의 시간입니다.',
  dashIn: '한 박자에 크게 들어갑니다(상대는 닿지 않는 2.3 m에). 5명·5암은 더킹 대시의 작은 형태입니다: 무릎으로 머리가 가드보다 10 cm 남짓 내려가고 오른쪽(상대 잽의 바깥)으로 비켜서 들어가며, 내려설 때 무릎이 +15° 굽은 채 남아 그 안에 누른 주먹은 감기를 다시 하지 않고 나갑니다. 5암은 크기와 때가 들쭉날쭉합니다. 카드 아래는 골반이 가장 높이 오르거나 내려간 양과 다시 움직일 수 있기까지의 시간입니다.',
  dashSide: '한 박자에 크게 왼쪽으로 빠집니다. 5명·5암은 대시와 위빙이 한 동작입니다: 가는 쪽 반대편에서 밑으로(깊이 10 cm 남짓) 돌아 가는 쪽으로 올라옵니다. 카드 아래는 골반이 가장 높이 오르거나 내려간 양과 다시 움직일 수 있기까지의 시간입니다.',
  stepjab: '들어가며 잽을 칩니다. 1은 서고 나서 늦게, 2는 앞발이 닿은 다음에(발, 주먹), 3은 대본대로, 4명은 잽이 앞발 착지에 닿게, 5명은 두 착지 사이에 닿게 누릅니다. 카드 아래는 잽이 닿은 순간과 가장 가까운 앞발 착지의 차이입니다.',
  onetwo: '들어가며 잽, 뒷발이 따라붙는 박자에 스트레이트. 1은 두 주먹 사이에 한참 서 있고, 2는 발과 주먹을 번갈아 네 박자로, 4명은 두 주먹이 각각 착지에, 5명은 엇박에 닿습니다. 카드 아래는 두 주먹이 닿은 간격(반박자 0.32초 단위)입니다.'
};
const PUNCH_NOTE = {
  jab: '앞손의 짧은 주먹. 앞발이 나가며 앞무릎이 굽었다가 닿을 때 펴집니다. 1은 팔이 몸보다 먼저 나가고, 2는 순서는 맞지만 이음새가 끊기고, 3은 교과서, 4는 다음 관절이 앞 관절의 정점 전에 출발하고, 5는 예비동작 없이 한 동작입니다.',
  cross: '뒷발에서 올라온 회전이 뒷손까지 이어지는 주먹. 뒷무릎이 굽어 장전되고, 뒷발이 돌 때 무릎이 안으로 돌며 펴집니다. 4명은 닿는 순간이 앞발 착지, 5명은 두 착지 사이(엇박)입니다.',
  hook: '팔을 굽혀 가슴에 고정하고 몸통이 휘두르는 주먹. 굽힌 앞무릎에 체중을 싣고, 앞발과 함께 앞무릎이 안으로 돌며 펴집니다. 더 도는 몸은 주먹을 머리 너머로 보내므로 고수의 추가 회전은 조금만 받습니다.',
  upper: '무릎에서 올라오는 주먹. 두 무릎을 굽혀 가라앉았다가 펴며 올라오고, 머리는 주먹과 함께 올라옵니다.',
  hookIn: '중심 간 0.72 m 안(초근거리)에서 파워 버튼은 숏 훅과 숏 어퍼를 번갈아 냅니다. 숏 훅은 팔을 가슴에 붙인 채 골반·가슴을 더 감았다(+22°·+10°) 더 돌리고(−40°·−36°) 두 발이 다 돕니다: 앞발이 안으로 돌며 뒤꿈치가 들리고, 앞무릎이 안으로 돌며 펴져 체중이 뒷발로 넘어갑니다. 훅처럼 휘두르는 길에서 머리에 닿습니다. 0.64 m에서 던집니다. 1은 팔부터 나가고, 2는 이음새가 끊기고, 4·5는 분리가 크고 감기가 짧습니다. 카드 아래는 충격량, 닿기까지, 골반이 돈 각입니다.',
  upperIn: '무릎을 스프링으로 쓰는 어퍼. 두 무릎(뒷무릎이 더)으로 골반이 10 cm 내려가며 손을 허리띠까지 내렸다가, 무릎이 다 펴지며 골반과 함께 손이 턱 밑으로 곧게 올라옵니다(마지막 길이 수직에서 25° 안). 1은 무릎을 쓰지 않고 팔로 퍼 올리고, 2는 바닥에서 0.05초 멈췄다 올라오고, 4는 다음 발 착지에 맞춰 내려가며, 5는 내려가는 구간이 거의 없습니다. 카드 아래는 충격량, 닿기까지, 무릎이 가장 많이 굽은 각입니다.'
};
const MOVE_NOTE = {
  duckIn: '더킹 + 앞 대시. 두 무릎(뒷무릎이 더)으로 내려가며 골반을 뒤꿈치 위로 빼 머리를 곧게 낮추고 오른쪽(상대 잽의 바깥)으로 빼며, 뒷다리가 펴져 1.0 m에서 초근거리(0.67 m 남짓)까지 밀고 들어갑니다. 착지 뒤 0.15초 동안 굽은 무릎이 남아, 그 안에 누른 숏 훅·숏 어퍼는 감긴 채로 나갑니다(4·5는 전부, 3은 절반). 1은 허리로 숙여 바닥을 보고 발이 높이 뜨며 0.8 m에서 멈추고, 2는 숙이고 나서 들어가며, 4는 바깥으로 각을 잡고, 5는 앞발을 축으로 상대 옆구리 쪽으로 돌아 섭니다. 카드 아래는 끝난 거리와 머리가 가장 낮았던 높이입니다.',
  hopPivot: '가드를 풀고(앞손 28 cm, 뒷손 24 cm 내림) 상체를 세운 채 발목으로 튀며, 앞발 볼을 축으로 75° 돌아 상대 정면에서 비켜난 뒤 뒤로 세 번 뜁니다. 마지막 뜀에 손이 가드로 돌아옵니다. 1은 꼿꼿이 서서 뒷걸음질하고 손이 흘러내리며, 2는 작게 뛰고 손이 얼굴에 붙어 있고 45°만 돕니다. 카드 아래는 끝난 거리와 상대가 본 각도입니다.',
  hopCircle: '가드를 풀고 상대를 보면서 옆으로 네 번 뛰어 돕니다(한 번에 원둘레로 16 cm, 바깥으로 12 cm). 5명은 가운데 뜀에서 앞뒤 발이 공중에서 바뀌었다 돌아옵니다. 카드 아래는 끝난 거리와 상대가 본 각도입니다.'
};
const TECH_NOTE = {
  stomp: '발등이 닿는 거리(0.8 m)에서 던지는 훅. 반칙은 4암과 5암에만 있습니다: 코일 동안 앞발을 들어 상대 앞발 위로 가져가 다리 구동과 함께 내려 밟고, 상대는 0.45초 묶입니다. 나머지 등급은 같은 자리에서 반칙 없이 훅만 던집니다.',
  thumb: '잽이 닿은 뒤 글러브를 얼굴에 올려 둔 채 밀어 넣는 반칙. 4암은 대놓고 0.2초, 5암은 0.1초 손목을 돌려 넣고 시치미를 뗍니다. 나머지 등급은 같은 잽을 반칙 없이 칩니다.'
};
/* the show-off's tricks and taunts (anim/show.mjs, docs/moves-plan-4.md §5): what each does, as its row says it */
const TRICK_NOTE = {
  flicker: '허리에 내려 둔 앞손이 아래에서 비스듬히 위로 채찍처럼 올라오는 잽. 어깨는 거의 돌지 않고 팔꿈치가 펴지며 손목이 마지막에 튑니다. 손은 가드가 아니라 허리로 돌아가고, 손이 돌아온 뒤 0.25초 안에 다시 누르면 와인드업 없이 연달아 나갑니다(최대 3번). 4암은 크게 휘두르고 5암은 손목만 씁니다. 나머지 등급은 같은 자리에서 보통 잽을 칩니다. 카드 아래는 첫 번째의 충격량과 닿기까지입니다.',
  pawDown: '상대가 가드를 들고 있을 때, 앞손으로 그 앞 글러브를 위에서 눌러 내리고(꽉 붙은 가드면 다른 글러브도 같이) 뒷손 스트레이트가 그 위로 넘어갑니다. 앞손이 실제로 글러브에 닿아야 치워지고, 치워진 글러브는 0.3초 뒤 돌아옵니다. 나머지 등급의 같은 스트레이트는 가드에 막힙니다. 카드 아래는 스트레이트의 충격량과 누른 뒤 닿기까지입니다.',
  pawUp: '앞손이 밑에서 상대의 뒷 글러브를 들어 올리고(꽉 붙은 가드면 다른 글러브도 같이) 뒷손 어퍼가 그 밑으로 올라옵니다. 맞는 판정이 머리뿐이라 올린 가드 밑으로 턱을 칩니다. 나머지 등급의 같은 어퍼는 가드에 막힙니다.',
  collar: '앞손이 상대 머리 바깥을 돌아 뒷목에 걸리고(글러브가 머리 뒤에 실제로 닿아야 함), 어퍼의 다리 구동과 함께 머리를 앞·아래로 당기는 동안(0.2초) 뒷손 어퍼가 0.03초 기다렸다 올라옵니다. 당기는 쪽은 몸을 뒤로 8° 버티고, 맞힌 뒤 쫓아 들어가지 않습니다. 내려오는 머리와 올라오는 주먹의 속도가 더해집니다. 어퍼가 닿고 0.14초(5암 0.08초) 뒤 놓습니다.',
  elbow: '스트레이트를 상대 머리 바깥(자기 왼쪽)으로 비껴 던지며 파고들고, 다 펴지 않은 팔꿈치가 뒤따라 턱에 닿습니다. 맞는 것은 아래팔 뿌리이고, 주먹이 손목 없이 실린 팔과 몸의 질량으로 칩니다. 4암은 대놓고 팔꿈치를 세우고, 5암은 빗나간 주먹을 거두는 척합니다.'
};
const TAUNT_NOTE = {
  beckon: '앞 글러브를 얼굴 높이로 가드보다 29 cm(5암 23 cm) 앞까지 내밀어 손바닥을 위로 세 번 까딱입니다. 상대가 가까우면 자리가 있는 만큼만 뻗습니다. 도발 중에는 가드가 없고, 어떤 입력으로든 끊깁니다. 시합에서는 서 있는 동안 16반박자마다 굴려(4암 30%, 5암 15%) 손짓·턱 내밀기·풍차 가운데 하나가 나오고, 가드 풀고 멀어지기의 마지막 뜀에도 붙습니다(60%, 40%). 4암은 크고 길게(1.25배), 5암은 작게(0.6배) 합니다. 카드 아래는 도발이 이어진 시간입니다.',
  chinOut: '두 손을 내리고 턱을 내밀어 좌우로 흔듭니다.',
  wind: '두 주먹을 몸 앞에서 반 바퀴 어긋나게 크게 돌려(뒷주먹 2.4바퀴, 앞주먹 2바퀴) 뒷주먹이 볼로 펀치로 이어지는 것을 흉내 냅니다. 상대가 가까우면 자리가 있는 만큼만 돌리고(어깨가 갈 수 없는 등 뒤로는 돌리지 않습니다).',
  shrug: '상대 잽을 슬립으로 피한 직후 두 손을 벌리고 어깨를 올립니다(시합에서는 4암 25%, 5암 40%).',
  tapChin: '맞은 뒤 자기 턱을 뒷 글러브로 톡톡 칩니다(시합에서는 30 N·s 미만으로 맞았을 때 4암 20%, 5암 30%).'
};
const footRow = e => ({
  id: e.id,
  name: e.name,
  en: e.en,
  note: FOOT_NOTE[e.id] || e.note,
  stat: STAT[e.id] || e.id,
  cards: LEVELS.map(lv => (e.id === 'bounce' ? `stance@${lv}` : `${e.id}@${lv}`))
});
/* the plan 5 rows (docs/moves-plan-5.md §3, §4, §4A): the body punches, the rear hook, a clean great one's own techniques,
   the cross-arm guard and the shoulder roll */
const BODY_NOTE = {
  jabBody: '앞손 잽을 명치로. 두 무릎으로 내려가며 같은 잽을 낮게 뻗습니다(팔은 곧게). 상대는 아마추어 자세로 서서 가드를 들고 맞기만 합니다. 카드 아래는 충격량, 닿기까지, 닿는 순간 머리가 가드 높이에서 내려간 거리, 골반이 돈 각입니다.',
  crossBody: '뒷손 스트레이트를 명치로. 두 무릎이 더 깊이 굽어 어깨가 과녁 높이까지 내려가고 팔은 수평으로 뻗습니다. 내려간 머리는 실제로 내려가 있어, 던지는 동안 상대의 잽이 그 위로 지나갈 수 있습니다.',
  hookBody: '앞손 훅을 간으로. 훅은 자기 머리보다 5 cm 넘게 낮게 휘두를 수 없어, 감는 동안 앞무릎으로 내려가고 앞손 쪽 옆구리를 굽혀 같은 높이의 훅을 던집니다. 팔꿈치를 굳혀 가슴에 붙이고 몸통이 휘두르며, 휘두르는 길에서 간에 닿습니다. 1은 무릎 대신 허리를 숙이고 팔을 내려 휘두르며, 2는 내려간 자세에서 멈칫하고 치고, 3은 감는 동안 내려가고, 4명은 발 착지에 맞춰 내려가 얼굴을 보며 치고, 암은 낮은 자세에서 거의 내려가지 않습니다. 프로의 리버 훅은 80 N·s 넘게, 누른 뒤 0.17~0.22초에 닿습니다.',
  upperBody: '초근거리(0.64 m)의 어퍼를 명치로. 숏 어퍼처럼 두 무릎으로 내려갔다가 펴며, 주먹이 허리띠에서 명치로 올라옵니다.',
  hookR: '뒷손 훅. 강타 연타에는 없고, 풀백 뒤의 반격과 숄더 롤 뒤의 반격(다음 단계)이 이 주먹을 이름으로 누릅니다. 여기서는 0.8 m에서 머리로 칩니다. 이 훅에 다운되면 오른쪽으로 쓰러지고, 실신이면 통나무 · 훅의 거울(고개가 오른쪽으로)입니다.'
};
const CLEAN_NOTE = {
  wave: '상대 둘레를 1.6 m 남짓에서 도는 4명·5명의 기술입니다. 몸통(골반 −80°, 가슴 −84°)을 아예 옆으로 돌려 앞어깨가 상대를 가리키게 하고(어깨선이 상대 쪽 선에서 6~7°), 고개만 상대 쪽으로 돌리며(얼굴 12~13° 안), 손은 허벅지 옆에 늘어뜨립니다. 등이 앞서는 뒷걸음질이라 두 발이 두 길(상대 쪽 길과 바깥 길)에서 번갈아 서로를 지나고, 반박자(4명 0.23초, 5명 0.22초에 길고 짧게)마다 한 발이 발끝으로 내려앉으며 그 전에 두 발이 4~6프레임 같이 뜹니다(작은 뜀). 마지막 몇 cm는 1 cm 높이로 스치듯 들어오고, 디딘 발은 미끄러지지 않습니다. 머리는 반박자 넷(5명은 넷~여섯)에 한 번 오르내립니다. 도는 빠르기는 초속 4명 1.8 m, 5명 2.2 m(한 칸에 0.71 · 0.58초)이고, 머리가 정한 칸 수(2~4칸)만큼 돌고 가는 쪽 발로 서서 0.2초 안에 다시 마주 봅니다. 이 카드는 3칸입니다. 4명·5명이 이 기술을 가졌을 때만 타고, 그 밖에는 서클 아웃입니다. 카드 아래는 돈 칸, 달리는 동안의 한 칸 초, 어깨선과 상대 방향 사이의 각입니다.',
  slick: '파도를 타는 중에 프로가 걸어 들어오며 잽을 칩니다. 옆모습에서 상체를 상대 반대쪽(뒷어깨 쪽)으로 옆으로 굽히고(18°) 엉덩이를 바깥 발 위로 옮겨(슬릭백) 잽을 흘려보내고, 발은 같은 빠르기로 계속 갑니다. 걸어 들어오는 잽을 4명은 물결의 60%, 5명은 80% 넘게 빗나가게 하고(서 있는 그에게는 같은 잽이 맞습니다), 서 있는 자리에서 친 잽은 닿지 않습니다. 1.2 m에서 시작한 스트레이트는 머리를 따라와 맞습니다: 파도가 비워 두는 곳입니다. 잽이 올 때 아직 돌고 있도록 이 카드는 4칸입니다(기획의 3칸이면 4명은 서는 중, 5명은 이미 섬). 카드 아래는 잽이 빗나간 거리, 그때 두 사람 사이의 거리, 슬릭백 중의 빠르기(돌던 빠르기의 몇 %)입니다.',
  waveOther: '그의 앞손 쪽(내 오른쪽)으로 돌 때는 몸을 거울로 돌립니다: 골반 +80°, 오른 어깨가 상대를 가리키고, 오른발이 상대 쪽 길, 왼발이 바깥 길로 가서 역시 등이 앞서는 뒷걸음질입니다. 4명은 왼발을 먼저 바깥 길로 물려 마주 섰다가 오른발을 앞으로 돌려 디디며(두 반박자, 0.46초, 그동안 빠르기 절반), 5명은 두 발이 같이 떠서 공중에서 바꿉니다(0.22초). 이 쪽의 옆모습에서 누른 잽은 먼 손이라 파도를 끝내고 나갑니다. 머리가 고를 때 두 쪽이 다 열렸으면 원래 쪽(등이 앞서는 그의 뒷손 쪽)이 네 번에 세 번입니다. 이 카드는 2칸입니다. 카드 아래는 발을 바꿔 서기까지의 초, 어깨선의 각, 한 칸 초입니다.',
  waveCorner: '코너에서 나오기: 그가 코너 대각선 앞 1.0 m에서 막고 서 있고, 한쪽은 로프가 0.6 m 안이라 닫혀 있습니다. 열린 쪽으로 4칸(180°)을 돌아 싸움의 축이 반 바퀴 돌고, 그가 코너 쪽에 섭니다. 머리는 코너에서 4칸, 로프를 따라 3칸, 그 밖에는 2칸(5명은 2~4칸)을 고릅니다. 1.0 m에서 시작해 도는 동안 띠(1.55~1.85 m)로 물러납니다. 카드 아래는 선 자리가 코너에서 떨어진 거리, 돈 칸, 서기까지의 초입니다.',
  parryDown: PARRY_DOWN[0].note,
  blockFire: '가드를 든 채 프로의 리버 훅을 뒷팔꿈치로 막고(§3.4의 팔꿈치 블록), 막은 그 팔로 올려칩니다. 블록 & 파이어를 가진 4명·5명이 막은 뒤 0.25초 안에 강타를 누르면(머리가 k.counter × 작전으로 고름) 막느라 옆구리를 접은 것이 감기라 그 손의 어퍼(0.74 m 안이면 인사이드 어퍼)가 장전된 채(4명 0.7, 5명 1.0) 나갑니다. 주먹은 허리띠 높이에서 팔꿈치가 옆구리를 스치며 출발하고(4명 0.16초, 5명 0.13초), 그쪽 무릎이 펴지며 올라가고, 반대 글러브는 관자놀이에 붙어 있습니다. 상대는 훅을 던지느라 팔이 나와 있어 카운터입니다. 5명은 어퍼가 닿고 0.07초 뒤 반대 손 훅이 따라갑니다(따라 들어가며). 갈비로 온 훅을 앞팔꿈치로 막으면 앞손 훅이 같은 식으로 나갑니다. 카드 아래는 막은 뒤 어퍼가 닿기까지와 그 충격량입니다.',
  shell: '피커부 셸: 가드를 웅크려 올립니다. 두 무릎(4명 +12°/+15°, 5명 +14°/+17°)과 허리(14°)로 내려앉아 머리가 0.18초(5명 0.14초)에 15 cm 남짓 내려가고, 상체를 상대 쪽으로 20° 돌려 세우고, 두 글러브를 광대뼈 앞에, 아래팔을 세웁니다. 프로의 잽이 글러브에 막히면(또는 위로 지나가면) 0.25초 안에 그 자세에서 앞손 훅이 감기 없이 나가고(장전 4명 0.7, 5명 1.0) 이어서 뒷손 바디 어퍼가 따라갑니다. 웅크리고 있는 동안 숨이 초당 최대치의 1.5%씩 듭니다. 5명은 곧은 주먹이 오면 그 손의 반대쪽으로 머리가 4 cm 더 빠집니다. 카드 아래는 셸에 들어간 뒤 0.3초 동안 머리가 내려간 양(서 있을 때의 오르내림 포함), 바닥까지 걸린 시간, 상대 잽의 결과입니다.',
  'shell-hook': '같은 셸로 프로의 앞손 훅(0.85 m)을 받습니다. 광대뼈의 글러브와 세운 아래팔이 머리 옆을 덮어 막고, 몸통으로 온 리버 훅은 내려오는 뒷팔꿈치가 막습니다.',
  'shell-upper': '셸이 비워 두는 곳: 어퍼. 글러브는 광대뼈에, 아래팔은 세워져 있어 밑에서 올라오는 어퍼는 두 팔 사이로 턱에 닿습니다(명치로 오는 바디 스트레이트도 벌어진 두 팔꿈치 사이로 들어옵니다).',
  shift: '타이슨 시프트("THE TYSON SHIFT" 영상, 단계 S에서 다시 짬: docs/shift-rework-plan.md): 한 번 누르면 전부 나갑니다. 뒷손 스트레이트(맞든 막히든 빗나가든 다음으로)의 어깨가 돌아 나갈 때 세 동작으로 그의 앞손 쪽 옆(두 칸, 90°)으로 돌아 들어갑니다. ① 넘어가는 걸음: 뒷발이 앞발 옆을 지나 그의 앞발 바깥에 볼부터 닿고(4 cm 넘게 뜨지 않음, 스탠스가 뒤바뀜, 볼 사이 0.83 m), ② 피벗: 새 앞발(오른발)의 볼 위에서 몸이 돌며 남은 발이 몸 뒤로 돌아 들어와 옆 칸(4명 72°, 5명 76°)에 서고, ③ 새 앞발이 한 걸음 더 바깥으로 딛으며 90°에 섭니다. 옆 칸에 들어선 그 자리에서 왼손 바디 훅(왼쪽이 뒤가 되어 뒷손처럼 골반이 크게 돔)을 누르고, 훅은 그의 앞손 쪽 옆구리로 갑니다(90°에서는 간이 반대편). 훅이 스트레이트 뒤 4명 0.55초, 5명 0.50초에, 오른손 어퍼가 그 뒤 4명 0.23초, 5명 0.23초에 닿고, 앞발을 앞으로 돌려 내며 그 옆에서 오소독스로 돌아옵니다. 내내 무릎과 허리로 낮게(머리가 가드보다 15 cm 넘게), 그를 계속 봅니다(정면 오차 8° 안). 상대는 아마추어로 가드를 들고 맞기만 하고, 막고 서 있으니 따라 돌아 훅은 그의 앞에서 닿습니다(옆은 맞아서 묶인 상대에게만 남음: 셋째 줄). 카드 아래는 ③이 닿을 때 돈 각, 훅이 닿을 때 그가 내준 방위, 첫 주먹 뒤 바디 훅까지, 세 주먹의 충격량입니다.',
  'shift-shell': '같은 시프트를 피커부 셸에서(셸도 가진 선수가 0.3초부터 웅크려 있다가). 이미 내려앉아 있어 다리가 굽은 만큼 ①②가 짧고(4명 0.03초씩, 5명 0.025초씩), 첫 주먹이 닿은 뒤 바디 훅까지가 서서 시작한 것보다 50 ms 넘게 빠릅니다. 셸에서 던지는 스트레이트는 웅크린 무릎에서 나가므로, 무릎과 골반을 더 내리는 것은 그것이 닿은 뒤입니다. 상대는 아마추어 자세에 프로의 가드입니다.',
  'shift-hit': '같은 시프트를 스트레이트가 맞는 상대(3단계, 가드를 내렸다가 누른 뒤 0.15초에 듦)에게. 맞은 동안 그는 한 칸(22.5°) 넘게 돌아간 사람에게는 돌지 못하므로(발이 묶임: 미결 카탈로그의 답 bearing-pinned), 밀려나는 그를 따라 ③까지 90°를 돌고, 훅이 닿을 때도 그의 옆으로 4명 62°, 5명 73° 돌아가 있어 훅이 그의 갈비에 들어갑니다. 옆이 남는 것은 그가 묶였을 때뿐입니다.'
};
/* (the leaping hook, docs/leaping-hook.md: what its cards measured, node tools/leap.mjs --miss; the hook's from the ladder) */
const LEAP_NOTE = {
  leapHook: '도약 훅: 두 무릎으로 내려앉았다가(골반 3 13.7 · 4명 9 · 4암 3.2 · 5명 4.7 · 5암 2.5 cm) 앞으로 튀어 나가며, 앞발이 캔버스를 떠나는 그 밀기로 앞손 훅을 칩니다. 뒷다리가 먼저 밀고 앞다리가 마지막에 밀며 앞발이 볼로 돌고(사슬의 다리), 골반과 허리가 같이 켜지고 가슴이 뒤따릅니다. 앞손은 허리 옆으로 내려갔다가 턱 높이로 올라오며 나갑니다. 뛰어 들어가는 밀기에서 모든 등급의 뒷발이 볼로 캔버스를 차고 뜹니다(2026-11-28 사용자 답: 미끄러지거나 끌리지 않음). 4명 · 5명은 뒷발이 앞발보다 한 프레임 먼저 떠 3~3.5 cm 오르고 두 발이 6~7프레임 같이 뜨며(앞발 4~5 cm), 4암 · 5암은 뒷발이 먼저 뜨되 낮고(2 cm) 두 발이 같이 뜬 것은 4~5프레임, 3은 뛰지 않고 걸어 들어가며(앞발이 먼저 나가 디딘 뒤 닿음) 뒷발이 앞발이 닿기 직전에 차고 떠 가장 작습니다(1.4 cm, 두 발이 같이 뜬 것 2프레임). 앞발이 떠난 직후(1~2프레임) 몸이 2.4~2.8 m/s로 가는 채 닿아 같은 등급 선 훅보다 세고(3 1.08 · 4명 1.22 · 4암 1.24 · 5명 1.21 · 5암 1.29배), 그 가운데 몸이 앞으로 실린 몫(미는 발이 공중일 때만)이 들어 있습니다. 착지는 앞발이 먼저, 스탠스는 그대로입니다. 고르는 기술이라 가진 선수만 쓰고(기본 로드아웃에는 없음), 머리는 잽 사거리 밖(그 등급의 띠)에서 상대가 물러나거나 로프에 몰렸거나 방금 헛쳤거나 가드를 굳혔거나 휘청일 때 고릅니다. 상대는 아마추어로 서서 맞기만 합니다. 카드 아래는 충격량, 내려앉기 시작한 뒤 닿기까지, 두 발이 같이 뜬 프레임과 뒷발이 뜬 높이, 선 자리(상대와의 거리)입니다.',
  'leapHook-miss': '같은 도약 훅을, 그가 내려앉기 시작하고 0.05초에 상대가 뒤로 대시합니다(웅크림을 읽은 것). 사슬이 쏘기 전까지는 따라가지만(그 등급 속도의 1.3배까지), 발이 떠나면 방향도 거리도 바꾸지 못해 다섯 등급 모두 빗나가고(여유 29~64 cm) 가슴이 돌아간 채 내려섭니다. 기획의 "사슬이 쏠 때 대시"는 이 엔진에서 늦습니다: 훅이 쏜 뒤 2~3프레임에 닿아 그때 시작한 대시로는 2~5 cm밖에 못 갑니다(3 · 4암이 맞음). 카드 아래는 같은 숫자입니다.',
  'leapHook-jab': '전설(5명 · 5암)의 쓰임: 1.24 m에서 상대가 잽을 내면 그 다리가 켜질 때 누릅니다(머리는 슬립의 몫 가운데 20%로 고름). 0.10초에 머리가 7~13 cm 내려가지만 잽은 어깨가 끝까지 조준하는 주먹이라 내려간 머리를 따라와 먼저 닿고(45 · 46 N·s), 맞은 순간 도약은 끝납니다. 잽이 빗나가는 등급 · 거리는 아직 없습니다. 카드 아래는 같은 숫자입니다.'
};
const CROSS_NOTE = {
  crossArm: '고전형 크로스암 가드(아치 무어·켄 노턴·포먼). 가드를 올리면 뒷 글러브는 턱 앞에, 앞팔은 배 앞에 가로로 눕히고, 옆으로 서서 앞어깨를 올리고 턱을 당깁니다. 고르는 기술이라 가진 선수만 들고, 기본 로드아웃에서는 4암·5암이 갖습니다(이 줄은 3·4명·5명에게도 줌; 1·2는 가져도 안 나옴). 같은 프로의 스트레이트가 뒷 글러브에 막힙니다. 3은 4암의 모양에 앞팔이 2 cm 낮고 막기만 하며, 4명·5명은 자기 패리, 4암·5암은 해머링 패리입니다. 카드 아래는 블록 충격량과 막은 곳입니다.',
  'crossArm-hook': '같은 가드로 스트레이트와 그 뒤의 앞손 훅을 받습니다. 훅이 출발하면(4암·4명 0.09초, 5암·5명 0.05초, 3은 0.12초 뒤) 뒷 글러브가 0.04초에 걸쳐 귀 위로 올라가 막습니다(웅크린 머리에 훅은 정수리 옆으로 옵니다). 이 움직임이 없으면 다섯 등급 모두 훅에 맞습니다. 어퍼도 이 가드의 뒷 글러브에 막힙니다(4차의 "엇갈린 팔 밑으로 올라오는 어퍼"는 뒤집혔습니다).',
  rollCounter: '스트레이트에 가드를 숄더 롤로 올리고, 굴린 다음 스텝에 뒷손 훅으로 반격합니다. 상체를 뒤로 눕히고 오른쪽으로 꺾으며 체중을 뒷발로 싣고, 앞어깨를 더 올리고 턱을 묻고, 주먹이 닿을 때 가슴이 오른쪽으로 가장 빨리 돕니다. 어깨선이 초당 200° 넘게 돌고 있을 때 앞어깨에 닿으면 굴린 것이고(체력은 블록의 절반), 굴려진 스트레이트는 0.3초 뻗은 채 묶입니다. 구간이 1~3프레임으로 좁아, 이르면 서 있는 어깨에 맞고(블록의 2배) 늦으면 상체를 꺾은 만큼 빗나갑니다. 뒤로 감긴 가슴이 뒷손 훅의 감기라(4 0.7, 5 전부) 뒷다리의 체중이 앞으로 넘어오는 동안(4 0.135초, 5 0.1초) 롤을 풀며 기다렸다 나가고, 상대 팔이 아직 묶여 있어 카운터입니다. 어깨에 닿은 뒤 훅이 머리에 닿기까지 4명·4암 0.22초, 5명·5암 0.17초이고, 4암·5암은 따라 들어갑니다. 중심 간 0.74 m 안이면 훅 대신 뒷손 숏 어퍼입니다. 굴리지 못하면 장전도 카운터도 없습니다. 4명·4암·5명·5암이 이 기술을 가졌을 때만입니다. 카드 아래는 구간, 닿는 순간 글러브와 머리 사이의 여유, 굴린 뒤 훅이 닿기까지와 그 충격량입니다.',
  'crossBody-jab': '크로스암 가드로 프로의 바디 잽을 받습니다. 배 앞에 가로로 누운 앞팔의 팔꿈치가 몸 앞으로 나와 있어 명치를 노린 잽이 거기 걸립니다. 기획이 약점으로 둔 명치의 틈(앞팔 위, 뒷 글러브 아래)은 이 엔진에서 열리지 않습니다: 옆으로 선 몸이라 명치가 상대 선에서 60° 가까이 돌아가 있고, 지름 21 cm 글러브가 앞팔꿈치와 뒷팔꿈치 사이를 지나가지 못합니다. 4 이상은 팔로 받은 다음 턱 앞에 있던 뒷손이 그대로 나가는 반격을 칩니다(먼 거리라 짧은 오버핸드, 감기 4 0.3·5 0.7). 3은 막기만 합니다. 카드 아래는 블록 충격량과 받은 곳, 막은 뒤 반격이 닿기까지와 그 충격량입니다.',
  'crossBody-cross': '같은 가드로 프로의 바디 스트레이트를 받습니다. 웅크린 크로스암의 가슴은 가드보다 낮아 스트레이트가 가슴 위쪽으로 들어오고, 몸 앞에 있는 팔(팔꿈치, 5암은 아래팔, 5명은 글러브)에 막힙니다. 앞어깨는 머리만 지키므로 몸통으로 오는 주먹에는 걸리지 않습니다.',
  'crossBody-liver': '같은 가드로 프로의 리버 훅(0.85 m)을 받습니다. 리버 훅은 그의 오른쪽에서 돌아오는데, 오른쪽 갈비 앞에 놓인 앞 글러브가 먼저 길에 있어 팔꿈치를 내릴 필요 없이 막힙니다(110~127 N·s의 훅이 글러브에). 4 이상은 막은 뒤 0.3초 안에 뒷손 어퍼로 반격합니다(4 0.13초, 5 0.10초 뒤에 닿음).'
};
/* the pull counter (docs/moves-plan-5.md §3.8): the three ways out of a sway back, as the head picks them */
const PULL_NOTE = {
  pullBody: '풀백 3형제는 고르는 기술입니다(3단계 이상의 기본 로드아웃, 일곱 등급 모두 엶). 스웨이 백으로 잽을 흘리고, 잽이 다 뻗어 빗나가는 순간 머리가 반격을 고릅니다: 상대가 0.85 m 안으로 들어와 있으면 뒷손 훅, 아니면 바디를 섞는 확률로 리버 훅, 그 밖에는 스트레이트(가장 흔함). 스웨이가 감아 둔 만큼(1·2는 0, 3은 0.3, 4는 0.7, 5는 1) 감기와 다리 구동을 건너뛰고, 돌아오는 몸이 그 주먹의 감기입니다. 1·2는 스웨이가 끝나고 선 뒤에, 3은 복귀의 80%부터, 4·5는 머리가 선을 벗어난 순간부터 나갈 수 있지만 몸이 돌아오는 만큼(4는 0.12~0.18초, 5는 0.11~0.16초) 기다렸다 나갑니다. ①은 뒷다리가 밀어 체중이 앞발로 넘어가며 앞무릎으로 내려앉고(리버 훅의 감기), 리버 훅의 던지는 거리(0.74 m)까지 들어가 간을 칩니다. 그보다 멀리서는 높게 들어가 뒷팔꿈치에 막힙니다. 카드 아래는 잽이 다 뻗은 뒤 반격이 닿기까지와 그 충격량입니다.',
  pullHook: '② 상대가 0.9 m에서 잽을 치며 들어와 있어(빗나갈 때 중심 간 0.72~0.86 m) 뒷손 훅입니다. 체중이 앞발로 가며 머리가 앞손 쪽 아래로(가드보다 9~10 cm 아래, 낮게 서는 4암·5암은 4~7 cm; 7~11 cm 옆) 들어가고 골반이 감겨 뒷손이 장전됩니다. 1은 숙이지 않고 선 채 팔만 휘두릅니다.',
  pullCross: '③ 뒷다리에 앉은 자세가 그대로 스트레이트의 장전이고 내려가지 않습니다. 4·5는 다른 둘보다 돌아오는 시간이 짧아(0.8배) 가장 빨리 닿습니다. 5는 잽 팔이 돌아가는 것과 같이 들어갑니다.'
};
const graded = (e, note, stat, levels, more) => Object.assign({ id: e.id, name: e.name, en: e.en, note, stat, cards: levels.map(lv => `${e.id}@${lv}`) }, more);
const single = e => ({ id: e.id, name: e.name, en: e.en, single: true });
// (the combinations' cards, src/combos.mjs: each loop a fresh bout)
for (const e of COMBINATIONS) byId[e.id] = e;

/* ---- the eight bearings (docs/bearing-system-plan.md §8.1, stage O): every move that takes a man round the other, a row of
   two. The first is the path his centre took, drawn from above in the frame of the line the other man faced him on as it
   started (his front up, his lead hand on the left: game/bearing.mjs), with the eight cells and the bands round him; it is
   drawn from what tools/bearing.mjs measured into src/bearing.data.mjs, so no bout is fought for it. The second is the card
   itself, the same script, seen from above and from behind the other man as he stood at the start. Nothing here moves
   differently: these are the scripts the other parts show (the walk round him is new: src/ladder.mjs WALKING). */
const BEARING_NEW = '새 부 팔방(단계 O): 위에서 본 길과 돈 칸, 잡은 방위. 동작은 그대로';
// (the rows a later stage moved: the shift built again, stage S, its path before it drawn under the new one: BEARING.before)
const BEARING_CHANGED = { shift: { since: 'changed', stage: 'S', at: '2026-11-29', note: '두 칸(90°): 돈 칸 0.48 → 2.0(4명) · 0.52 → 2.0(5명), 걸린 초 0.30 → 0.57 · 0.22 → 0.52' } };
const BEHIND = Math.PI / 2; // (the camera's yaw behind a man facing back down the canvas: the other man of every card here)
const BEARING_ROWS = [
  { group: '걸음과 대시', move: 'side', level: '3', note: '0.5 m 옆(그의 앞손 쪽)으로 곧게 걷는 카드입니다. 호를 따라 딛지 않아 거리가 조금 벌어지고, 한 걸음은 반 칸이 안 됩니다. 그는 서서 따라 돌아 정면 칸을 내주지 않습니다.' },
  { group: '걸음과 대시', move: 'circle', level: '3', note: '대본이 그를 가운데 두고 43°까지 돌았다가 돌아옵니다(그의 뒷손 쪽으로 먼저). 그림은 바깥 끝까지 가는 처음 1.25초입니다.' },
  { group: '걸음과 대시', move: 'walk', level: '3', note: '새 대본: 스틱을 끝까지 밀어 2초 동안, 1.0 m를 지키며 그의 앞손 쪽으로 걷습니다(자유 걸음, 능력치 50에서 초속 2.3 m). 한 칸에 0.34초로 어느 동작보다 빨리 돌지만, 서 있는 그는 초당 430°까지 따라 돌아 정면 칸을 내주지 않습니다.' },
  { group: '걸음과 대시', move: 'dashSide', level: '3', note: '한 박자에 1.2 m를 옆(그의 뒷손 쪽)으로 갑니다. 거의 한 칸을 돌지만 띠 하나 밖으로 나가고, 그는 그동안 다 따라옵니다.' },
  { group: '걸음과 대시', move: 'turn', level: '3', yaw: -BEHIND, note: '이 줄은 거꾸로입니다: 상대가 카드의 선수 둘레를 초당 64°까지 돌고, 가운데(위가 정면)는 카드의 선수입니다. 정점은 그가 상대를 못 본 각, 곧 정면 오차입니다.' },
  { group: '진입 · 이탈', move: 'hopPivot', level: '3', note: '앞발 볼을 축으로 75° 돌고 뒤로 뜁니다. 제자리 피벗이라 방위는 반 칸만 바뀝니다(돌수록 그를 지나쳐 봅니다).' },
  { group: '진입 · 이탈', move: 'hopCircle', level: '3', note: '옆으로 네 번 뛰어 돌며 밖으로 나갑니다.' },
  { group: '진입 · 이탈', move: 'duckIn', level: '4m', note: '숙여 들어가며 4명·4암은 바깥(+)으로 각을 잡고, 5명·5암은 끝에서 앞발을 축으로 돌아 섭니다(−).' },
  { group: 'L 전용 기술', move: 'shift', level: '4m', note: '단계 S에서 다시 짰습니다: 넘어가는 걸음 → 새 앞발 위의 피벗 → 한 걸음 더로 그의 앞손 쪽 옆 칸 가운데(90°)까지 갑니다. 굵은 선은 ③이 닿을 때까지, 점선은 주먹 둘과 돌아오기, 회색 점선은 다시 짜기 전(22°, 0.72 m)입니다. 서서 따라 도는 상대는 그 사이 25°까지 돌아섭니다.' },
  { group: 'L 전용 기술', move: 'shift', level: '5m', note: '5명도 같은 세 동작으로 90°, 발이 더 빨라 ③까지 0.52초(4명 0.57초)입니다. 회색 점선은 다시 짜기 전(23°, 0.71 m)입니다.' },
  { group: 'L 전용 기술', move: 'wave', level: '4m', note: '1.6 m 밖에서 옆모습의 뒷걸음질로 그의 뒷손 쪽으로 3칸 돌고 섭니다. 한 칸에 0.70초(초속 1.82 m)입니다. 그는 서서 따라 돌아 칸을 내주지 않습니다: 파도는 각을 버는 동작이 아니라 자리를 바꾸는 동작입니다.' },
  { group: 'L 전용 기술', move: 'wave', level: '5m', note: '한 칸에 0.57초(초속 2.22 m)입니다. 물결의 길이는 들쭉날쭉합니다.' },
  { group: 'L 전용 기술', move: 'slick', level: '4m', note: '파도를 타는 중에 그가 걸어 들어와 잽을 칩니다. 상대 반대쪽으로 옆으로 굽혀 흘리고 발은 계속 갑니다(4칸).' },
  { group: 'L 전용 기술', move: 'waveOther', level: '4m', note: '그의 앞손 쪽으로: 몸을 거울로 돌려 오른 어깨가 상대를 가리킨 채 뒷걸음질로 2칸.' },
  { group: 'L 전용 기술', move: 'waveCorner', level: '4m', note: '코너에서 열린 쪽으로 4칸(180°): 싸움의 축이 반 바퀴 돌아 그가 코너 쪽에 섭니다.' }
];
/* (the card of each: its script, seen from above; the walk round him and the wave are made afresh, since a wave card keeps
   the bout it is fighting with it for the slick back's step in: src/ladder.mjs walkRound, waveCard) */
const bearingRow = r => {
  const rows = BEARING_ROWS.filter(x => x.move === r.move),
    id = 'bearing-' + r.move + (rows.length > 1 ? '-' + r.level : ''),
    base = r.move === 'walk' ? walkRound(r.level) : WAVE_ROWS.some(w => w.id === r.move) ? waveCard(WAVE_ROWS.find(w => w.id === r.move), r.level) : byId[`${r.move}@${r.level}`],
    move = BEARING.moves[r.move],
    // (from above, on the man whose frame it is, far enough back for the furthest the other gets from him)
    far = Math.max(...move.levels[r.level].path.map(p => Math.hypot(p[1], p[2]))),
    entry = Object.assign({}, base, { id: `top-${base.id}`, view: { yaw: r.yaw ?? BEHIND, pitch: 1.3, y: 0.3, on: 1 - move.mover, frame: [(far + 0.55) / 0.33, 1] } });
  byId[entry.id] = entry;
  return { id, name: move.name + (rows.length > 1 ? ' ' + LEVEL[r.level].label : ''), en: move.en, note: r.note, stat: 'bearing', mover: move.mover, cards: [entry.id], plan: { move: r.move, level: r.level }, marks: [...(BEARING_CHANGED[r.move] ? [BEARING_CHANGED[r.move]] : []), { since: 'new', stage: 'O', at: '2026-11-23', note: BEARING_NEW }] };
};

/* ---- the eight bearings: the part's two tables, and each row's path from above (src/bearing.data.mjs) */
const PUNCH_SAID = { jab: '잽', cross: '스트레이트', hook: '앞손 훅', upper: '어퍼', hookR: '뒷손 훅', hookBody: '리버 훅', crossBody: '바디 스트레이트' };
const fixed = (x, n = 2) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(n);
const whole = x => (Math.round(x) > 0 ? '+' : Math.round(x) < 0 ? '−' : '') + Math.abs(Math.round(x));
// (a move that goes round and round is said as so many cells a second, and a cell in so many seconds)
const movedSaid = m => (m.rate !== undefined ? { cells: `초당 ${fixed(m.rate / 45)}`, time: `한 칸 ${m.perCell.toFixed(2)}` } : { cells: fixed(m.cells), time: m.time.toFixed(2) });
const bandSaid = m => `${BANDS[m.band[0]].name}→<wbr>${BANDS[m.band[1]].name}`;
function bearingHead() {
  const head = document.createElement('div'),
    items = PARTS.find(P => P.id === 'bearing').groups.flatMap(([, items]) => items),
    lines = [];
  head.className = 'bearing-head';
  // what each move does, grade by grade: grades whose numbers are the same on one line
  for (const [id, mv] of Object.entries(BEARING.moves)) {
    const groups = [];
    for (const [lv, m] of Object.entries(mv.levels)) {
      const said = movedSaid(m),
        key = [said.cells, said.time, bandSaid(m), whole(m.peak), m.window.toFixed(2)].join('|'),
        same = groups.find(g => g.key === key);
      if (same) same.levels.push(lv);
      else groups.push({ key, levels: [lv], m, said });
    }
    const row = items.find(i => i.plan.move === id);
    groups.forEach((g, i) =>
      lines.push(
        `<tr>${i === 0 ? `<th scope="row" rowspan="${groups.length}"><a href="#row-${row.id}">${mv.name}</a></th>` : ''}<td class="lv">${g.levels.length === LEVELS.length ? '전부' : g.levels.map(lv => LEVEL[lv].label).join('·<wbr>')}</td><td class="n">${g.said.cells}</td><td class="n">${g.said.time}</td><td class="band">${bandSaid(g.m)}</td><td class="n">${whole(g.m.peak)}${id === 'turn' ? '*' : ''}</td><td class="n">${g.m.window ? g.m.window.toFixed(2) : '0'}</td></tr>`
      )
    );
  }
  // what each cell is worth with nobody turning, at its middle (pros on both sides, each punch from its own distance)
  const W = BEARING.worth['3'],
    landed = (by, i) =>
      Object.entries(W[by])
        .filter(([, row]) => row[i].type === 'hit' || row[i].type === 'graze')
        .map(([p, row]) => `${PUNCH_SAID[p]} ${Math.round(row[i].J)}`)
        .join(' · ') || '없음',
    cells = [0, 1, 2, 3, 4, -3, -2, -1].map(k => {
      const c = CELLS.find(c => c.k === k),
        i = W.angles.findIndex(a => Math.abs(a - c.at) < 1e-6);
      return `<tr><th scope="row">${cellSaid(k)} ${c.name}</th><td>${landed('me', i)}</td><td>${landed('him', i)}</td></tr>`;
    });
  const still = Object.values(BEARING.moves).every(mv => Object.values(mv.levels).every(m => m.window === 0));
  head.innerHTML = `<figure class="bt"><figcaption>동작마다 돈 칸 <span>상대는 카드의 상대 그대로, 서서 따라 돕니다. 돈 칸은 끝에서(시프트는 ③이 닿을 때), 초는 거기까지(1° 안으로 들어올 때), 정점은 그가 내준 방위의 가장 큰 값, 창은 그것이 22.5°를 넘은 시간(초)${still ? '. 지금은 어느 동작도 한 칸을 잡지 못합니다' : ''}</span></figcaption>
      <table><thead><tr><th scope="col" class="l">동작</th><th scope="col" class="l">등급</th><th scope="col">돈 칸</th><th scope="col">초</th><th scope="col" class="l">띠</th><th scope="col">정점 °</th><th scope="col">창 초</th></tr></thead><tbody>${lines.join('')}</tbody></table>
      <p class="bt-note">* 따라 돌기는 상대가 카드의 선수 둘레를 돌고, 정점은 카드 선수의 정면 오차입니다.</p></figure>
    <figure class="bt"><figcaption>칸의 값 <span>아무도 돌지 않을 때 칸의 가운데에서, 3단계끼리, 주먹마다 제 거리에서 친 결과(N·s). 얻는 것은 가드를 든 그에게 들어가는 내 주먹, 내주는 것은 그의 주먹이 내게 닿는 것</span></figcaption>
      <table class="worth"><thead><tr><th scope="col" class="l">칸</th><th scope="col" class="l">얻는 것</th><th scope="col" class="l">내주는 것</th></tr></thead><tbody>${cells.join('')}</tbody></table></figure>
    <p class="plan-legend"><span><i class="sw path"></i>그 칸까지 간 길</span><span><i class="sw after"></i>그 뒤</span><span><i class="sw tick"></i>0.1초마다(긴 동작은 0.5초마다)</span><span><i class="sw lead"></i><i class="sw rear"></i>앞발 · 뒷발이 닿은 곳</span><span><i class="sw front"></i>처음 그의 정면</span><span><i class="sw facing"></i>끝에서 그의 정면</span><span><i class="sw before"></i>다시 짜기 전(시프트)</span></p>`;
  return head;
}
// a row's first card: the path from above, and its numbers at the card's grade
function planCard(item) {
  const { move, level } = item.plan,
    m = BEARING.moves[move].levels[level],
    said = movedSaid(m),
    card = document.createElement('article');
  card.className = 'card rung plan-card';
  card.setAttribute('role', 'listitem');
  const before = BEARING.before && BEARING.before[move] ? BEARING.before[move][level] : null;
  card.innerHTML = `<div class="stage plan" role="img" aria-label="${item.name} ${LEVEL[level].label}: 위에서 본 길">${planOf(m, before)}</div>
    <div class="info"><h3>위에서 <span class="en">${LEVEL[level].label} · ${BEARING.moves[move].en}</span></h3>
      <div class="feet stats"><span>돈 칸 <b>${said.cells}</b></span><span><b>${said.time}</b> 초</span></div>
      <div class="feet stats"><span>정점 <b>${whole(m.peak)}</b>°</span><span>창 <b>${m.window.toFixed(2)}</b> 초</span></div>
      <div class="feet stats"><span>${bandSaid(m)}</span><span><b>${m.d[0].toFixed(2)}</b>→<b>${m.d[1].toFixed(2)}</b> m</span></div>${before ? `<div class="feet stats"><span>전 <b>${fixed(before.cells)}</b> 칸</span><span><b>${before.time.toFixed(2)}</b> 초 · <b>${before.d[1].toFixed(2)}</b> m</span></div>` : ''}</div>`;
  return card;
}
/* The path from above: the other man in the middle, his front up and his lead hand to the left, the eight cells out to the
   edges of the picture and the rings of the bands; the man's centre (bold to where the numbers are taken, then thin), a dot
   every tenth of a second (every half in a long move), his feet where they came down, and the other man's front as it
   started and as it ended. Lines
   and dots keep their width in pixels however wide the card is, and the writing is the page's, laid over it. */
function planOf(m, before) {
  const S = 100,
    far = Math.max(1.25, ...m.path.map(p => Math.hypot(p[1], p[2])), ...m.feet.map(f => Math.hypot(f[1], f[2]))) + 0.3,
    H = far,
    Wd = far * 1.25,
    big = Math.hypot(Wd, H),
    // (metres in that frame: x round to his lead hand, to the left; y ahead of him, up)
    P = (x, y) => [-x * S, -y * S],
    round = (deg, r) => P(r * Math.sin((deg * Math.PI) / 180), r * Math.cos((deg * Math.PI) / 180)),
    xy = q => `${q[0].toFixed(1)},${q[1].toFixed(1)}`,
    // (writing kept inside the picture however narrow it is)
    pct = q => `left:${Math.min(95, Math.max(5, ((q[0] + Wd * S) / (2 * Wd * S)) * 100)).toFixed(2)}%;top:${Math.min(94, Math.max(6, ((q[1] + H * S) / (2 * H * S)) * 100)).toFixed(2)}%`,
    dot = (q, cls) => `<path class="${cls}" d="M${xy(q)}h0.01"/>`,
    line = (a, b, cls) => `<path class="${cls}" d="M${xy(a)}L${xy(b)}"/>`,
    // (the edge of the picture, along a bearing)
    rim = deg => {
      const a = (deg * Math.PI) / 180;
      return Math.min(Math.abs(Math.sin(a)) > 1e-6 ? Wd / Math.abs(Math.sin(a)) : Infinity, Math.abs(Math.cos(a)) > 1e-6 ? H / Math.abs(Math.cos(a)) : Infinity);
    },
    upto = m.path.filter(p => p[0] <= m.mark + 1e-6),
    after = m.path.filter(p => p[0] >= m.mark - 1e-6),
    out = [];
  CELLS.forEach((c, i) => out.push(`<polygon class="sec${i % 2 ? ' odd' : ''}" points="0,0 ${Array.from({ length: 10 }, (_, j) => xy(round(c.at - 22.5 + j * 5, big))).join(' ')}"/>`));
  CELLS.forEach(c => out.push(line(round(c.at + 22.5, 0.3), round(c.at + 22.5, big), 'edge')));
  BANDS.filter(b => b.to < big).forEach(b => out.push(`<circle class="ring" r="${b.to * S}"/>`));
  // (him: his head, his shoulders turned with his chest 38 degrees to his right, his front as it started, and as it ended)
  out.push(`<ellipse class="body" rx="${0.24 * S}" ry="${0.09 * S}" transform="rotate(38)"/><circle class="body head" r="${0.1 * S}"/>`);
  out.push(line(round(0, 0.14), round(0, 0.55), 'front'), line(round(m.end, 0.14), round(m.end, 0.45), 'facing'));
  // (a row a later stage moved: the path as it was before, to where its numbers were taken, under the new one)
  if (before) out.push(`<polyline class="before" points="${before.path.filter(p => p[0] <= before.mark + 1e-6).map(p => xy(P(p[1], p[2]))).join(' ')}"/>`);
  out.push(`<polyline class="after" points="${after.map(p => xy(P(p[1], p[2]))).join(' ')}"/><polyline class="path" points="${upto.map(p => xy(P(p[1], p[2]))).join(' ')}"/>`);
  const every = m.mark > 2 ? 0.5 : 0.1;
  for (const p of upto) if (p[0] > 0 && Math.abs(p[0] / every - Math.round(p[0] / every)) < 0.02 / (every * 10)) out.push(dot(P(p[1], p[2]), 'tick'));
  for (const f of m.feet) out.push(dot(P(f[1], f[2]), 'foot ' + (f[3] === 'L' ? 'lead' : 'rear')));
  if (upto.length) out.push(dot(P(upto[0][1], upto[0][2]), 'start'), dot(P(upto[upto.length - 1][1], upto[upto.length - 1][2]), 'mark'));
  const labels = CELLS.map(c => `<span class="k" style="${pct(round(c.at, Math.max(0.9, rim(c.at) - 0.14)))}">${cellSaid(c.k)}</span>`).concat(
    // (along the line behind him, a little to his lead hand's side, clear of the cell's number; the narrow ones only on a wide page)
    BANDS.filter(b => b.from < far - 0.15).map(b => {
      const from = Math.max(b.from, 0.62);
      return `<span class="band${b.to - from < 0.2 ? ' thin' : ''}" style="${pct(round(166, (from + Math.min(b.to, far)) / 2))}">${b.name}</span>`;
    })
  );
  return `<svg viewBox="${-Wd * S} ${-H * S} ${2 * Wd * S} ${2 * H * S}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${out.join('')}</svg>${labels.join('')}`;
}

const FX_NOTE = '이펙트: 예전 색의 입자가 맞은 몸의 반대쪽 면에서 타격 방향으로 나가고, 흰 번쩍임 대신 닿은 점에서 파문이 퍼짐';
// (a knockdown's own, plan 6 §2.4B and §2.4C: what its cards show now besides)
const DOWN_NOTE = '이펙트: 입자 대신 용암 덩이와 불티를 빠르게 두 번 잇달아. 덩이는 머리가 뜨겁고 꼬리로 갈수록 식은 여러 색으로 날다가 숯처럼 검게 식고, 불티는 깜빡이며 떠다니다 꺼짐. 흰 번쩍임 대신 파문, 캔버스에 닿는 곳에서 두 번째 파문과 바닥의 큰 고리 파문. 쓰러짐은 제 속도로 끝까지, 이펙트가 다 꺼진 뒤 조감 또는 옆에서 다가간 슬로 리플레이(주먹을 누른 때부터 쓰러지기 전까지)';
/* ---- what is new or changed since the catalogue was last published as the user reviewed it (version 22, commit 14594d1),
   by row, each mark with the stage that made it and the day it was published (stage, at; a row two stages changed has a
   mark each, the later first): measured, not guessed. A mark of a stage in REVIEWED is folded away (top of this file).
   A row is changed where a card of it moved (every joint of both men compared frame by frame
   with the scripts at 14594d1: the cards listed moved more than 1 mm, the waist of plan 6 stage K turning what the chest used
   to) or where what it exists to show is drawn otherwise (the being-hit and knockdown cards: the blow's effect of stage J,
   and the knockdown's own effect, its lava and its replay, §2.4B and §2.4C).
   No punch's events changed (node tools/events.mjs --diff is empty), and the rows that are new are the eight
   bearings' (stage O of docs/bearing-system-plan.md: marked where they are made, bearingRow) and the combinations' (stage C0 of
   docs/combos-plan.md: each combination a technique of its own). The note says what changed. */
const SINCE = {
  // new: the leaping hook (docs/leaping-hook.md, stage N2), three rows; what its cards measured (node tools/leap.mjs --miss)
  /* changed again (N2b, the user's answer of 2026-11-28: the rear foot leaves the canvas going in): node tools/leap.mjs --miss,
     its rear columns; the hit and the miss rows' other numbers moved no further than the impulses below */
  leapHook: [
    { since: 'changed', stage: 'N2b', at: '2026-11-28', note: '뒷발이 밀기에서 캔버스를 차고 뜸(3 · 4명 · 4암 · 5명 · 5암: 앞발이 닿기 전 뒷발이 뜬 프레임 2 · 8 · 6 · 8 · 7, 높이 1.4 · 3.1 · 2.1 · 3.6 · 2.1 cm, 두 발이 같이 뜬 프레임 2 · 7 · 5 · 6 · 4). 암의 뒷발 끌림(0.8~0.9 cm 높이로 4.6~5.1 cm 미끄러짐)과 3의 "뛰지 않음"(뒷발이 앞발이 닿은 뒤에야 뜸)을 바꿈. 충격량 94 · 133 · 123 · 142 · 147 N·s 그대로(±0.4)' },
    { since: 'new', stage: 'N2', at: '2026-11-28', note: '3 · 4명 · 4암 · 5명 · 5암: 94 · 133 · 123 · 142 · 147 N·s(선 훅의 1.08 · 1.23 · 1.24 · 1.21 · 1.29배), 내려앉기 시작한 뒤 0.35 · 0.25 · 0.25 · 0.18 · 0.18초에 닿음, 두 발이 뜬 프레임 0 · 5 · 0 · 5 · 0' }
  ],
  'leapHook-miss': [
    { since: 'changed', stage: 'N2b', at: '2026-11-28', note: '같은 밀기: 뒷발이 캔버스를 차고 뜸(위 줄과 같음). 빗나간 여유는 그대로' },
    { since: 'new', stage: 'N2', at: '2026-11-28', note: '내려앉기 시작하고 0.05초에 뒤로 대시: 다섯 등급 모두 빗나감(여유 43 · 52 · 64 · 30 · 29 cm)' }
  ],
  'leapHook-jab': { since: 'new', stage: 'N2', at: '2026-11-28', note: '1.24 m의 잽: 5명 · 5암 모두 잽이 먼저 닿음(도약이 끊김)' },
  /* new: the combinations (docs/combos-plan.md §9.1, stage C0), each a row of its own; what its cards measured (node
     tools/combos.mjs --cards; 3 · 4명 · 5명) */
  '1-2': { since: 'new', stage: 'C0', at: '2026-11-23', note: '닿음 사이 233 · 200 · 183 ms, 든 가드에 잽 6 · 49 · 44, 스트레이트 22 · 25 · 26 N·s' },
  '1-1-2': { since: 'new', stage: 'C0', at: '2026-11-23', note: '잽 → 잽 200 · 200 · 267 ms에 둘째 잽 0 · 1 · 53 N·s(같은 손: 앞 잽이 멈춘 가드 앞에서 출발), 스트레이트 22 · 24 · 26 N·s로 막힘(가드 없으면 99 · 105 · 105)' },
  '1-2-3': [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.4 cm)' },
    { since: 'new', stage: 'C0', at: '2026-11-23', note: '스트레이트 → 훅 283 · 233 · 233 ms, 훅이 81 · 111 · 123 N·s로 막힘(가드 없으면 100 · 106 · 112)' }
  ],
  '1-2-3-2': [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 4.6 cm)' },
    { since: 'new', stage: 'C0', at: '2026-11-23', note: '끝 스트레이트 22 · 9 · 28 N·s로 막힘(0.91 · 0.89 · 0.91 m). 붙은 채로(0.66~0.67 m, 가드 없음) 17 · 18 · 106: 길게 치기는 C2에서' }
  ],
  '1-6-3-2': [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.5 cm); 5암의 훅이 막히며 83 → 82 N·s' },
    { since: 'new', stage: 'C0', at: '2026-11-23', note: '어퍼 56 · 58 · 93, 훅 42 · 88 · 96, 끝 스트레이트 20 · 10 · 12 N·s로 막힘(가드 없으면 어퍼 21 · 75 · 100, 훅 97 · 123 · 136)' }
  ],
  '2-3-2': [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.4 cm)' },
    { since: 'new', stage: 'C0', at: '2026-11-23', note: '0.86 m에서. 훅 51 · 101 · 117 N·s로 막힘, 끝 스트레이트 8 · 11 · 10(발 박기와 길게 치기는 C2에서)' }
  ],
  chain: [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.7 cm)' },
    { since: 'new', stage: 'C0', at: '2026-11-23', note: '훅 → 어퍼 283 · 250 · 233 ms, 어퍼 61 · 77 · 79 N·s로 막힘' }
  ],
  /* new: the cross counter (docs/cross-counter-plan.md §7.1, stage Y); what its cards measured (node tools/crosscounter.mjs; 3 ·
     4명 · 4암 · 5명 · 5암) */
  crossCounter: { since: 'new', stage: 'Y', at: '2026-11-24', note: '구간 +3~+4 · +1~+4 · +1~+4 · +1~+4 · +1~+4, 잽이 2.8 · 3.2 · 1.6 · 2.4 · 1.8 cm로 빗나가고 +9에 96 · 100 · 106 · 107 · 122 N·s, 카운터(스트레이트 88 · 93 · 101 · 105 · 112). 뒷손이 넘어가는 높이는 상대 잽이 뻗어 올 자리에서 읽고, 머리는 잽이 지나간 뒤에야 앞으로 들어갑니다. 잽이 조준까지 5스텝 넘게 걸리면(1 · 2단계의 잽), 조준 뒤 2스텝째부터, 또 3단계가 조준이 굳기 전에 누르면 보통 스트레이트' },
  'crossCounter-off': { since: 'new', stage: 'Y', at: '2026-11-24', note: '3단계가 +1에 누르면 조준이 굳기 전이라 보통 스트레이트가 나가고 들어가는 머리에 잽 61 N·s(선 채 46)에 끊김. +6에 누르면 잽이 이미 이겨 보통 스트레이트가 나가고 잽 45 N·s에 끊김' },
  'out-counter': { since: 'new', stage: 'Y', at: '2026-11-24', note: '4명의 크로스 카운터(구간 끝 +4에 누름) 89 N·s에 잽을 내던 선수가 실신(통나무)' },
  /* changed: the show-off dirty fighter's taunts (plan 6 §3.4 N18-N23, stage U: the joints of both men compared frame by
     frame with the scripts before it, the cards listed moved more than 1 mm; cm are the most a joint moved) */
  beckon: { since: 'changed', stage: 'U', at: '2026-11-25', cards: ['1', '2', '3', '4m', '4a', '5m', '5a'], note: '앞 글러브를 얼굴 높이로 가드보다 29 cm(5암 23) 앞까지 내밀어 세 번 까딱임; 도발하는 손은 자리가 있는 만큼만 뻗어 상대 머리·몸통에서 5 cm 넘게 떨어지고, 대시로 들어오면 가드 올리듯 급히 거두며, 끊기면 제 빠르기로 가드로 돌아옴. 카드는 1.0 → 1.2 m에서 시작(다른 등급은 그 거리의 보통 동작; U; 관절 최대 44.5 cm)' },
  chinOut: { since: 'changed', stage: 'U', at: '2026-11-25', cards: ['4a', '5a'], note: '두 손을 다 늘어뜨리고(팔꿈치 155° 넘게) 0.5초 넘게 머리 30 cm 안에 글러브가 없음; 끊기면 늘어뜨린 손이 몸과 함께 천천히 돌아옴(U; 관절 최대 59.9 cm)' },
  wind: { since: 'changed', stage: 'U', at: '2026-11-25', cards: ['4a', '5a'], note: '두 주먹이 반 바퀴 어긋나게 두 바퀴씩 돎(630° 넘게, 두 글러브 20 cm 넘게 떨어짐); 도발하는 손은 자리가 있는 만큼만 뻗어 상대 머리·몸통에서 5 cm 넘게 떨어지고, 대시로 들어오면 가드 올리듯 급히 거두며, 끊기면 제 빠르기로 가드로 돌아옴, 0.80 m 안에서는 뒷주먹만 돎(U; 관절 최대 44.9 cm)' },
  /* changed: the rocked man, the knockdown's legs, the twisted knockout (plan 6 N24-N26, stage V: the joints of both men
     compared frame by frame with the scripts before it, the cards listed moved more than 1 mm; cm are the most a joint moved) */
  cross: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 35.6 cm)' },
  hook: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['1', '2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 8.3 cm)' },
  upper: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 31.5 cm)' },
  stomp: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 10.3 cm)' },
  thumb: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.1 cm)' },
  stepjab: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.1 cm)' },
  pawDown: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4a', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 16.6 cm)' },
  pawUp: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 8.3 cm)' },
  elbow: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['1', '4a', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.5 cm)' },
  tapChin: [
    { since: 'changed', stage: 'U', at: '2026-11-25', cards: ['4a', '5a'], note: '턱에서 12 · 9 cm 뺐다가 세 번 치고 칠 때마다 고개가 끄덕임; 도발하는 손은 자리가 있는 만큼만 뻗어 상대 머리·몸통에서 5 cm 넘게 떨어지고, 대시로 들어오면 가드 올리듯 급히 거두며, 끊기면 제 빠르기로 가드로 돌아옴(U; 관절 최대 39.1 cm)' },
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.8 cm)' }
  ],
  parryDown: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4m', '5m'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 14.6 cm); 5명의 스트레이트 56 → 57 N·s' },
  pullCross: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['1', '2', '3', '4m', '4a', '5m'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 27.3 cm)' },
  blockFire: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4m', '5m'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 29.3 cm); 4명의 어퍼 77 → 76, 5명의 훅 134 → 136 · 131 → 127, 어퍼 90 → 88 N·s' },
  shell: { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4m', '5m'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 9 cm); 4명의 훅이 한 프레임 일찍 95 → 99 N·s' },
  'shell-hook': { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4m', '5m'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.3 cm)' },
  'shell-upper': { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4m', '5m'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.3 cm)' },
  // changed: the waist (stage K)
  dashSide: { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['5m', '5a'], note: '5명·5암의 대시 중 U자 위빙을 허리가 돌림(머리·글러브 최대 0.42·0.71 cm, 허리 6.2°·8.4°)' },
  circle: { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['5m', '5a'], note: '5명·5암의 걸음마다 위빙을 허리가 돌림(최대 0.64·0.42 cm, 허리 6.8°·6.0°)' },
  side: { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['5m', '5a'], note: '5명·5암의 걸음마다 위빙을 허리가 돌림(최대 0.48·0.20 cm)' },
  dash: { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['5a'], note: '5암의 어깨 페인트를 허리가 돌림(최대 0.63 cm, 허리 7.7°)' },
  dashIn: { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['5a'], note: '5암의 어깨 페인트를 허리가 돌림(최대 0.42 cm, 허리 7.5°)' },
  inout: { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['5a'], note: '5암의 어깨 페인트를 허리가 돌림(최대 0.48 cm, 허리 7.9°)' },
  turn: { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['5a'], note: '5암의 어깨 페인트를 허리가 돌림(최대 0.24 cm, 허리 6.0°)' },
  bounce: { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['5a'], note: '5암의 어깨 페인트를 허리가 돌림(최대 0.22 cm, 허리 6.0°)' },
  onetwo: [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 32.5 cm); 4암의 잽 41 → 42 N·s' },
    { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['5a'], note: '5암의 어깨 페인트를 허리가 돌림(최대 0.11 cm)' }
  ],
  wave: [
    { since: 'changed', stage: 'S', at: '2026-11-29', cards: ['4m', '5m'], note: '옆모습 뒷걸음질로 다시 짬: 어깨선 6~7°, 초속 1.82 · 2.22 m(한 칸 0.70 · 0.57초, 전 1.49 · 1.58초), 3칸 135°에서 서고 마주 섬(2.20 · 1.85초)' },
    { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['4m', '5m'], note: '파도의 흔들림과 어깨 페인트를 허리가 돌림(최대 0.37·0.54 cm, 허리 4.0°·9.3°)' }
  ],
  slick: [
    { since: 'changed', stage: 'S', at: '2026-11-29', cards: ['4m', '5m'], note: '옆모습에서 바깥으로 옆굽힘(18°), 발은 계속 감(슬릭백 중 빠르기 100%), 걸어 들어오는 잽이 6.4 · 1.0 cm로 빗나감(전 4.1 · 1.0 cm); 4칸' },
    { since: 'changed', stage: 'K', at: '2026-11-22', cards: ['4m', '5m'], note: '파도의 흔들림을 허리가 돌림(최대 0.37·0.54 cm)' }
  ],
  waveOther: { since: 'new', stage: 'S', at: '2026-11-29', note: '거울 옆모습(오른 어깨가 상대), 발 바꿔 서기 4명 0.46 · 5명 0.22초, 2칸 90°에서 섬(1.72 · 1.30초)' },
  waveCorner: { since: 'new', stage: 'S', at: '2026-11-29', note: '코너(로프에서 0.30 · 0.70 m)에서 열린 쪽으로 4칸 182°(2.55 · 2.10초), 그가 코너 쪽에' },
  // changed: his own glove kept out of his other arm (plan 6 stage M: the joints of both men compared frame by frame with the
  // scripts before it, the cards listed moved more than 1 mm; cm are the most a joint moved)
  slip: { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['4m', '4a', '5m', '5a'], note: '슬립의 앞 글러브가 뒷팔을 지나지 않게 8 cm만 감(관절 최대 1.4 · 6.8 · 15.5 · 10.4 cm)' },
  'slip-cross': { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['4m', '4a', '5m', '5a'], note: '슬립의 앞 글러브가 뒷팔을 지나지 않게 8 cm만 감(최대 1.3 · 6.3 · 12.4 · 9.2 cm)' },
  counter: [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['1', '2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 29 cm)' },
    { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['4m', '4a', '5m', '5a'], note: '슬립의 앞 글러브가 뒷팔을 지나지 않게 8 cm만 감(최대 15.5 cm); 5명·5암의 카운터 103 → 104, 112 → 111 N·s' }
  ],
  shrug: [
    { since: 'changed', stage: 'U', at: '2026-11-25', cards: ['4a', '5a'], note: '두 손을 크게 벌리고(글러브 사이 87 · 70 cm) 어깨를 올림, 앞손을 뒤로 빼지 않음; 도발하는 손은 자리가 있는 만큼만 뻗어 상대 머리·몸통에서 5 cm 넘게 떨어지고, 대시로 들어오면 가드 올리듯 급히 거두며, 끊기면 제 빠르기로 가드로 돌아옴(U; 관절 최대 39.6 cm)' },
    { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['4m', '4a', '5m', '5a'], note: '앞선 슬립의 앞 글러브가 뒷팔을 지나지 않게(최대 15.2 cm)' }
  ],
  duck: { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['4m', '4a', '5a'], note: '자기 글러브가 다른 팔 안으로 들지 않게 풀이가 천천히 밀어냄(최대 2.7 cm)' },
  roll: { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['4m', '4a', '5a'], note: '자기 글러브가 다른 팔 안으로 들지 않게 풀이가 천천히 밀어냄(최대 6.2 cm)' },
  parry: { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['1', '2', '4a', '5a'], note: '자기 글러브가 다른 팔 안으로 들지 않게 풀이가 천천히 밀어냄(최대 7.7 cm)' },
  block: { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['4m', '4a', '5a'], note: '자기 글러브가 다른 팔 안으로 들지 않게 풀이가 천천히 밀어냄(최대 3.1 cm)' },
  guard: { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['2', '4m', '4a', '5a'], note: '자기 글러브가 다른 팔 안으로 들지 않게 풀이가 천천히 밀어냄(최대 1.9 cm)' },
  stalk: { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['4m', '4a', '5a'], note: '자기 글러브가 다른 팔 안으로 들지 않게 풀이가 천천히 밀어냄(최대 3.4 cm)' },
  collar: [
    { since: 'changed', stage: 'U', at: '2026-11-25', cards: ['4a', '5a'], note: '당기는 목에 몸을 뒤로 버티고 어퍼가 0.03초 기다렸다 닿음: 40프레임에 4암 94 → 102, 5암 105 → 115 N·s, 맞힌 뒤 쫓아가지 않음(U; 관절 최대 46.5 cm)' },
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 32.7 cm)' },
    { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['4a', '5a'], note: '자기 글러브가 다른 팔 안으로 들지 않게 풀이가 천천히 밀어냄(최대 1.5 cm)' }
  ],
  'block-elbow': { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['2', '4a', '5a'], note: '2단계 두 팔 블록의 아래팔이 서로를 지나지 않고 나란히 내려옴(10.1 cm; 전에는 글러브가 서로의 아래팔을 지남)' },
  'block-liver': [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4a', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.4 cm)' },
    { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['2', '4a', '5a'], note: '2단계 두 팔 블록의 아래팔이 나란히 내려옴(11.9 cm)' }
  ],
  crossArm: { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['3', '4m', '4a', '5m', '5a'], note: '크로스암으로 드나드는 길: 앞손이 뒷팔 위로 돌아 들어감(최대 4.2 cm). 가드를 잡은 동안 글러브가 팔에 6.0 → 0 cm' },
  'crossArm-hook': [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['3', '4a', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.2 cm)' },
    { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['3', '4m', '4a', '5m', '5a'], note: '크로스암으로 드나드는 길(최대 4.2 cm)' }
  ],
  // (rows two stages changed: a mark each, the later first; N's cards are those it moved more than the mark's millimetre)
  'crossBody-jab': [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 11.8 cm)' },
    { since: 'changed', stage: 'N', at: '2026-11-24', cards: [], note: '크로스 바디의 회전 일부를 허리가(0.4 cm)' },
    { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['3', '4m', '4a', '5m', '5a'], note: '크로스암으로 드나드는 길(최대 4.7 cm)' }
  ],
  'crossBody-cross': [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4m', '4a', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.2 cm)' },
    { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['3', '4m', '4a', '5m', '5a'], note: '크로스 바디의 회전 일부를 허리가(막힘 15 → 14 등 1 N·s 안, 5명은 1 → 9 N·s로 막혀 그 뒤 자리가 달라짐)' },
    { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['3', '4m', '4a', '5m', '5a'], note: '크로스암으로 드나드는 길(최대 4.7 cm)' }
  ],
  'crossBody-liver': [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 31.5 cm)' },
    { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['3', '4m', '4a', '5m', '5a'], note: '크로스암으로 드나드는 길(최대 5.7 cm)' }
  ],
  rollCounter: [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 39.6 cm); 5명의 반격 뒷손 훅 138 → 137 N·s(N과의 조합)' },
    { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['4m', '4a', '5m', '5a'], note: '반격의 뒷손 훅에 허리(N): 4명·4암 68 → 85·84, 5명·5암 128·131 → 138·142 N·s' },
    { since: 'changed', stage: 'M', at: '2026-11-23', cards: ['4m', '4a', '5m', '5a'], note: '크로스암으로 드나드는 길(M)' }
  ],
  // changed: the Tyson shift built again, two cells (90 degrees) round him in three movements (stage S: docs/shift-rework-plan.md)
  shift: [
    { since: 'changed', stage: 'S', at: '2026-11-29', cards: ['4m', '5m'], note: '두 칸(90°): 세 동작(넘어가는 걸음 → 새 앞발 위의 피벗 → 한 걸음 더), 옆 칸에서 바디 훅, 갈비로. ③에서 22 → 90°, 0.72 → 0.76 m, 바디 훅 367 → 550 ms(4명) · 300 → 500 ms(5명)' },
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['4m'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 5.8 cm); 4명의 숏 어퍼가 막히며 62 → 57 N·s' },
    { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['4m', '5m'], note: '숏 어퍼의 U자 길(N): 가드에 막히며 통과하는 것이 4명 22 → 62, 5명 32 → 50 N·s, 그 뒤의 자리가 달라짐(최대 15.1 · 14.6 cm)' }
  ],
  // changed: the waist in four punches (plan 6 stage N: the memos on hookIn, hookR, upperIn and the flicker; cards moved more
  // than 1 mm, joints compared frame by frame with the scripts before it; N·s are the cards' blows before → after)
  hookIn: [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 10.8 cm)' },
    { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['1', '2', '3', '4m', '4a', '5m', '5a'], note: '허리가 골반보다 먼저 감겼다 풀리며 침: 2단계 36 → 43, 3단계 47 → 60, 4명·4암 55·59 → 73·74, 5명·5암 57·65 → 78·86 N·s, 닿는 때는 그대로' }
  ],
  hookR: [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['1', '2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 25.4 cm)' },
    { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['1', '2', '3', '4m', '4a', '5m', '5a'], note: '허리로 12° 감았다가 17° 돌려 침: 2단계 55 → 66, 3단계 89 → 96 N·s(가슴 799 → 1076 °/s). 4명·4암은 117·114 → 113·112(알려진 한계)' }
  ],
  upperIn: [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 27.5 cm)' },
    { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['1', '2', '3', '4m', '4a', '5m', '5a'], note: '무릎을 더 굽혀 내려갔다가 U자로 올라옴: 2단계 55 → 60, 3단계 90 → 95, 4명·4암 97 → 102·101, 5명·5암 108·109 → 114 N·s' }
  ],
  flicker: [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['5m'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 0.1 cm)' },
    { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['4a', '5a'], note: '5암의 허리가 먼저 튀고 주먹이 채찍처럼 따라옴: 세 번 20 · 9 · 8 → 23 · 22 · 9 N·s(4암 23 · 16 → 24 · 17)' }
  ],
  pullHook: [
    { since: 'changed', stage: 'V', at: '2026-11-24', cards: ['1', '2', '3', '4m', '4a', '5m', '5a'], note: '맞은 사람이 휘청여 팔이 느리게 늘어지고 무릎이 꺾임(V; 관절 최대 29.8 cm)' },
    { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['1', '2', '3', '4m', '4a', '5m', '5a'], note: '반격의 뒷손 훅에 허리(N): 2단계 60 → 73, 4명·4암 85·86 → 89·90 N·s; 3단계 77 → 76, 5명 123 → 121(알려진 한계)' }
  ],
  'shift-shell': [
    { since: 'changed', stage: 'S', at: '2026-11-29', cards: ['4m', '5m'], note: '두 칸(90°): 세 동작, 옆 칸에서 바디 훅. 바디 훅 300 → 483 ms(4명) · 250 → 450 ms(5명)' },
    { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['4m', '5m'], note: '숏 어퍼의 U자 길(N): 가드에 막히며 통과 22 → 44, 13 → 30 N·s' }
  ],
  // new: the Tyson shift at a man the straight lands on (stage S: what is left him of his side while he is stunned)
  'shift-hit': { since: 'new', stage: 'S', at: '2026-11-29', cards: ['4m', '5m'], note: '맞은 상대에게: 훅이 닿을 때 그의 옆으로 4명 62° · 5명 73°' },
  jabBody: { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['4m', '5m', '5a'], note: '몸통 잽의 회전 일부를 허리가 돌림(N, 기획 §1.4: 관절 최대 1.2 cm, 세기는 1 N·s 안)' },
  crossBody: { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['3', '4m', '4a', '5m', '5a'], note: '크로스 바디의 회전 일부를 허리가 돌림(N, §1.4): 4명·4암 59·70 → 60·71, 5명·5암 76·77 → 79 N·s' },
  upperBody: { since: 'changed', stage: 'N', at: '2026-11-24', cards: ['4m', '4a', '5m'], note: '바디 어퍼의 회전 일부를 허리가 돌림(N, §1.4): 5명 80 → 79, 5암 91 → 90 N·s(받아들인 대가)' },
  // changed: the blow's effect (stage J)
  'hit-jab': { since: 'changed', stage: 'J', at: '2026-11-22', note: FX_NOTE },
  'hit-cross': [
    { since: 'changed', stage: 'V', at: '2026-11-24', note: '맞은 뒤 휘청임(V): 느리게 늘어지는 팔과 꺾이는 무릎(관절 최대 26.8 cm)' },
    { since: 'changed', stage: 'J', at: '2026-11-22', note: FX_NOTE }
  ],
  'hit-hook': [
    { since: 'changed', stage: 'V', at: '2026-11-24', note: '맞은 뒤 휘청임(V): 느리게 늘어지는 팔과 꺾이는 무릎(관절 최대 4.8 cm)' },
    { since: 'changed', stage: 'J', at: '2026-11-22', note: FX_NOTE }
  ],
  'hit-upper': { since: 'changed', stage: 'J', at: '2026-11-22', note: FX_NOTE },
  'stagger': [
    { since: 'changed', stage: 'V', at: '2026-11-24', note: '휘청임의 단서(V): 팔이 느리게 늘어지고(초당 600° 안), 무릎이 꺾이며 안으로 돌고, 발 하나가 나가 받침(관절 최대 27.5 cm); 훅 81 → 83 N·s' },
    { since: 'changed', stage: 'J', at: '2026-11-22', note: FX_NOTE }
  ],
  'down-back': [
    { since: 'changed', stage: 'V', at: '2026-11-24', note: '다운(V): 엉덩이 인대를 일찍 걸고 누운 뒤 다리 인대가 쉼, 일어날 때 발목이 누운 것보다 더 구르지 않음(관절 최대 60.2 cm)' },
    { since: 'changed', stage: '2.4B', at: '2026-11-23', note: DOWN_NOTE }
  ],
  'down-knee': [
    { since: 'changed', stage: 'V', at: '2026-11-24', note: '다운(V): 엉덩이 인대를 일찍 걸고 누운 뒤 다리 인대가 쉼, 일어날 때 발목이 누운 것보다 더 구르지 않음(관절 최대 10.5 cm)' },
    { since: 'changed', stage: '2.4B', at: '2026-11-23', note: DOWN_NOTE }
  ],
  'down-side': [
    { since: 'changed', stage: 'V', at: '2026-11-24', note: '다운(V): 엉덩이 인대를 일찍 걸어 대개 엎드려 눕고 엎드린 데서 일어남(받아들인 것), 누운 뒤 다리 인대가 쉼(관절 최대 177.9 cm)' },
    { since: 'changed', stage: '2.4B', at: '2026-11-23', note: DOWN_NOTE }
  ],
  'down-front': [
    { since: 'changed', stage: 'V', at: '2026-11-24', note: '다운(V): 엉덩이 인대를 일찍 걸고 누운 뒤 다리 인대가 쉬어, 다리가 찢어지거나 무릎이 뒤집히지 않고 누운 다리가 가라앉음(관절 최대 80 cm)' },
    { since: 'changed', stage: '2.4B', at: '2026-11-23', note: DOWN_NOTE }
  ],
  'out-twist': [
    { since: 'changed', stage: 'V', at: '2026-11-24', note: '실신 · 통나무 · 훅(V): 턱 23.1°, 비틀린 쓰러짐(관절 최대 32.4 cm; 턱의 깊이 `twist-chin`은 아직 열림)' },
    { since: 'changed', stage: '2.4B', at: '2026-11-23', note: DOWN_NOTE }
  ],
  'out-log': { since: 'changed', stage: '2.4B', at: '2026-11-23', note: DOWN_NOTE },
  'out-limp': [
    { since: 'changed', stage: 'V', at: '2026-11-24', note: '다운(V): 엉덩이 인대를 일찍 걸고 누운 뒤 다리 인대가 쉼, 일어날 때 발목이 누운 것보다 더 구르지 않음(관절 최대 6.2 cm)' },
    { since: 'changed', stage: '2.4B', at: '2026-11-23', note: DOWN_NOTE }
  ],
  'body-solar': { since: 'changed', stage: 'J', at: '2026-11-22', note: FX_NOTE },
  'body-liver': { since: 'changed', stage: 'J', at: '2026-11-22', note: FX_NOTE },
  'body-ribs': { since: 'changed', stage: 'J', at: '2026-11-22', note: FX_NOTE },
  'down-liver': { since: 'changed', stage: '2.4B', at: '2026-11-23', note: DOWN_NOTE }
};
const SINCE_SAID = { new: '새', changed: '바뀜' };
/* What has nothing new or changed, or only what the user has reviewed, is folded away (the user's rules: only what moved is
   open, and of that only what is not reviewed yet): a row or a card on its own shows its name alone, with this button to open
   it; a link to it (the contents, the list of changes) opens it; and one control at the top opens the rest, the reviewed
   marks and then everything (data-seen: a row whose marks are all reviewed). A folded card's stage has no size, so it is
   neither stepped nor drawn. */
const FOLD = '<button type="button" class="fold" aria-expanded="false">펼치기</button>';
function unfold(el, open) {
  if (!el || !(el.classList.contains('folded') || el.dataset.unfolded)) return;
  el.classList.toggle('folded', !open);
  el.dataset.unfolded = open ? '1' : '';
  const button = el.querySelector('button.fold');
  if (button) (button.textContent = open ? '접기' : '펼치기'), button.setAttribute('aria-expanded', String(open));
}
function folding() {
  document.addEventListener('click', ev => {
    const button = ev.target.closest && ev.target.closest('button.fold');
    if (button) return unfold(button.closest('.item, .card'), button.getAttribute('aria-expanded') !== 'true');
    const link = ev.target.closest && ev.target.closest('a[href^="#row-"]');
    if (link) unfold(document.getElementById(link.getAttribute('href').slice(1)), true);
  });
  for (const button of document.querySelectorAll('[data-open]'))
    button.addEventListener('click', () => {
      const level = button.dataset.open;
      for (const other of document.querySelectorAll('[data-open]')) other.setAttribute('aria-pressed', String(other === button));
      for (const el of document.querySelectorAll('.item, .card')) unfold(el, level === 'all' || (level === 'seen' && el.dataset.seen === '1'));
    });
  if (location.hash.startsWith('#row-')) unfold(document.getElementById(location.hash.slice(1)), true);
}

/* the cross counter (docs/cross-counter-plan.md §7.1, stage Y): a technique, carried by the cards' boxer from 3 up (game/
   techniques.mjs crossCounter, src/defense.mjs CROSS_COUNTER), and a pro's two presses out of his window */
const OVER_NOTE = {
  crossCounter:
    '상대의 잽이 나오는 순간 뒷손 스트레이트를 잽 팔 위로 넘겨 얼굴에 꽂습니다. 슬립 뒤 카운터는 빠지고 나서 치지만 이것은 한 동작입니다: 잽의 조준이 굳는 스텝에 머리가 왼쪽(잽의 안쪽)으로 그 등급 슬립의 빠르기로 빠지고, 뒷글러브는 머리를 따라가지 않고 제자리에서 위 · 바깥으로 올라 그의 팔 위로 넘어가며, 뒤로 감지 않습니다(머리를 빼는 것이 감기). 잽이 다 뻗어 있는 동안 닿아 카운터(1.8배)가 되고, 늦게 닿으면 보통의 타격입니다. 3은 몸통이 도는 것을 보고 누르고, 4·5는 일찍 눌러도 조준이 굳기를 기다립니다. 4암·5암은 더 붙어 낮게 들어갑니다. 카드 아래는 구간(잽을 누른 뒤 프레임), 잽이 빗나간 거리, 닿은 때(잽을 누른 뒤 프레임)와 그때 잽 팔이 어깨에서 나와 있던 길이, 충격량과 값(카운터면 1.8배)입니다.',
  'crossCounter-off':
    '같은 장면에서 3단계가 구간 밖에 누릅니다. 이르면(잽의 조준이 굳기 전) 크로스 카운터가 아니라 보통 스트레이트가 나가 잽이 앞으로 들어가는 머리를 따라와 닿고, 늦으면(조준 뒤 2스텝째부터) 잽이 이미 이겨 역시 보통 스트레이트가 나가다 끊깁니다. 어느 쪽이든 잽에 맞고 숨은 이미 썼습니다. 카드 아래는 누른 프레임, 맞은 잽의 충격량입니다.'
};
const OVER_ROWS = [
  graded({ id: 'crossCounter', name: '크로스 카운터', en: 'The cross counter' }, OVER_NOTE.crossCounter, 'over', OVER_LEVELS),
  { id: 'crossCounter-off', name: '크로스 카운터 · 때를 놓침', en: 'The cross counter, mistimed', note: OVER_NOTE['crossCounter-off'], stat: 'over', cards: ['crossCounter-early@3', 'crossCounter-late@3'] }
];

const PARTS = [
  {
    id: 'footwork',
    part: '풋워크',
    note: '모든 기술은 다섯 단계이고, 4와 5에는 깔끔한 정도(명)와 더티 복싱(암) 두 갈래가 있어 일곱 장이 두 장씩 놓입니다. 일곱 장은 같은 대본을 한 시계로 돌리므로, 다른 것은 그리로 가는 몸뿐입니다. 발자국의 노란색은 앞발, 파란색은 뒷발이고, L 카드의 빨간 등불은 강박(앞발 착지)에 켜집니다.',
    groups: [
      ['박자', ['bounce', 'pendulum']],
      ['직선', ['inout', 'stalk', 'dash', 'dashIn']],
      ['좌우', ['side', 'circle', 'turn', 'dashSide']],
      ['주먹과 함께', ['stepjab', 'onetwo']]
    ].map(([group, ids]) => [group, ids.map(id => footRow(ENTRIES.find(e => e.id === id)))])
  },
  {
    id: 'defense',
    part: '수비',
    note: '상대는 일곱 장 모두 같은 프로(3단계)이고 같은 순간에 같은 주먹을 던집니다. 수비하는 쪽은 그 등급 자기 구간의 가운데에서 누르고(구간은 tools/windows.mjs로 잰 값), 피했는지 막았는지는 글러브와 머리의 실제 접촉입니다. 아슬아슬하게 피하고 0.4초 안에 장전된 카운터가 나간 수비는 그 카드에서만 1/4 속도로 다시 보여 줍니다.',
    groups: [
      ...['피하기', '막기', '카운터'].map(group => [group, GUARDS.filter(i => i.group === group).map(i => ({ id: i.id, name: i.name, en: i.en, note: i.note, stat: i.id, cards: LEVELS.map(lv => `${i.id}@${lv}`) })).concat(group === '카운터' ? OVER_ROWS : [])]),
      // (the pull counter: a technique, game/techniques.mjs, every grade's; the cards name the way, no dice)
      ['풀백 3형제', PULL_WAYS.map(w => graded(w, PULL_NOTE[w.id], 'pulled', LEVELS))]
    ]
  },
  {
    id: 'punches',
    part: '주먹',
    note: '차이는 데미지 배율이 아니라 관절이 움직이는 순서와 협응, 리듬에서 나옵니다. 충격량은 곱해 준 값이 아니라 그렇게 던진 결과이고, 막대는 관절마다 출발에서 정점까지, 세로선은 닿은 순간, 시간은 누른 뒤부터입니다. 머리는 닿는 순간 머리가 자기 가드 자리에서 선 밖으로 벗어난 거리, 골반은 가장 많이 돈 각입니다.',
    groups: [
      ['주먹', PUNCHES.filter(p => !p.inside).map(p => ({ id: p.id, name: p.name, en: p.en, note: PUNCH_NOTE[p.id], stat: 'rung', cards: LEVELS.map(lv => `${p.id}@${lv}`) }))],
      ['초근거리', PUNCHES.filter(p => p.inside).map(p => ({ id: p.id, name: p.name, en: p.en, note: PUNCH_NOTE[p.id], stat: 'rung', knee: p.id === 'upperIn', cards: LEVELS.map(lv => `${p.id}@${lv}`) }))],
      ['뒷손 훅', REAR.map(p => graded(p, BODY_NOTE[p.id], 'rung', LEVELS))],
      ['암의 기술', TECHNIQUES.map(t => ({ id: t.id, name: t.name, en: t.en, note: TECH_NOTE[t.id], stat: 'foul', cards: LEVELS.map(lv => `${t.id}@${lv}`) }))]
    ]
  },
  {
    id: 'combos',
    part: '콤비네이션',
    note: '콤비네이션 하나가 기술 한 줄입니다. 순서와 쓰임은 expertboxing.com의 글 「7 Basic Boxing Combinations」에서, 시간과 양은 엔진에서 왔습니다. 번호는 정통 자세의 것입니다: 1 잽, 2 스트레이트, 3 앞손 훅, 4 뒷손 훅, 5 앞손 어퍼, 6 뒷손 어퍼. 카드는 머리를 거치지 않고 박자를 이름으로 누릅니다. 첫 주먹은 그 등급이 주먹을 누르는 때에(주먹 줄의 카드와 같이), 다음 주먹은 앞 주먹이 닿은 뒤 등급의 간격(잽 뒤, 강타 사이, 어퍼 앞이 다름)에 닿도록, 그 카드에서 그 주먹이 닿기까지 걸린 시간(잰 값)만큼 먼저 누릅니다. 사슬이 아직 받지 않으면 받는 첫 순간에 누릅니다. 상대는 모든 카드에서 프로(3)이고, 가드를 든 채 서서 맞기만 하며, 밀리면 제자리로 걸어 돌아옵니다. 다 던지면 처음 자리로 걸어 나옵니다. 등급은 아는 콤비네이션만 카드가 있습니다(1은 원투와 체인, 2는 셋을 더, 3부터 전부). 카드 아래는 박자마다 번호, 앞 주먹이 닿은 뒤 닿기까지(ms, 맞은 순간의 멈춤 포함), 충격량, 결과이고, 맨 아래는 첫 누름에서 끝 닿음까지, 쓴 숨(최대치의 %), 다 끝난 뒤 두 사람 중심 사이의 거리입니다. 앞손 어퍼(5, 1-2-5-2), 가볍게 · 다 실어 던지기와 페이크, 같은 손 잇기(더블 훅, 훅 언더), 발 박기와 길게 치는 끝 스트레이트는 다음 단계(C1~C3)의 것이라 아직 없고, 지금은 모든 주먹이 세게 나갑니다.',
    groups: [
      ['글의 콤비네이션', COMBO_ROWS.filter(r => r.id !== 'chain').map(r => graded(r, r.note, 'combo', r.levels))],
      ['체인', COMBO_ROWS.filter(r => r.id === 'chain').map(r => graded(r, r.note, 'combo', r.levels))]
    ]
  },
  {
    id: 'body',
    part: '바디샷',
    note: '몸통도 맞는 곳입니다. 허리에서 가슴까지를 공 다섯 개로 잇고, 닿은 점을 가슴이 보는 방향으로 읽어 간(그의 오른쪽), 명치(정면), 갈비(왼쪽)로 나눕니다. 몸통은 체력을 머리의 60%만 깎고 숨을 깎으며(간이 가장 많이), 실신은 없습니다. 바디 주먹은 기술이 아니라 기본 동작이고 시합에서는 머리가 콤비네이션의 주먹마다 고릅니다. 몸통은 가드 글러브가 아니라 팔꿈치와 아래팔이 막습니다. 주먹 줄의 상대는 아마추어 자세로 서서 맞기만 하고, 막기 줄의 상대는 프로입니다.',
    groups: [
      ['바디 주먹', BODY_PUNCHES.map(p => graded(p, BODY_NOTE[p.id], 'rung', LEVELS, { drop: true, knee: !!p.inside }))],
      ['맞는 곳', BODYSHOTS.filter(e => !e.level && e.group === '맞기').map(single)],
      ['팔꿈치 블록', [BODYSHOTS.find(e => e.item === 'block-elbow'), LIVER_BLOCK[0]].map(e => graded({ id: e.item, name: e.name, en: e.en }, e.note, 'met', LEVELS))],
      ['리버 다운', BODYSHOTS.filter(e => e.liver).map(single)]
    ]
  },
  {
    id: 'clean',
    part: 'L 전용 기술',
    note: '4명과 5명만 여는 기술입니다. 조작이 없는 오토배틀러라 기본 동작이 아닌 것은 선수가 로드아웃에 갖고 머리가 고르는 기술이고(game/techniques.mjs), 카드는 기술을 이름으로 불러 머리의 주사위를 거치지 않습니다. 한 줄에 4명과 5명 두 장입니다.',
    groups: [
      ['파도', WAVE_ROWS.map(r => graded(r, CLEAN_NOTE[r.id], r.id === 'slick' ? 'slick' : r.id === 'wave' ? 'wave' : r.id, ['4m', '5m']))],
      ['다운패링 카운터', [graded({ id: 'parryDown', name: '다운패링 카운터', en: 'Down parry and counter' }, CLEAN_NOTE.parryDown, 'parryDown', ['4m', '5m'])]],
      ['블록 & 파이어', [graded({ id: 'blockFire', name: '블록 & 파이어', en: 'Block and fire' }, CLEAN_NOTE.blockFire, 'fired', FIRE_LEVELS)]],
      ['피커부 셸', SHELL_ROWS.map(r => graded(r, CLEAN_NOTE[r.id], 'shell', SHELL_LEVELS))],
      ['타이슨 시프트', SHIFT_ROWS.map(r => graded(r, CLEAN_NOTE[r.id], 'shift', SHIFT_LEVELS))]
    ]
  },
  {
    id: 'leap',
    part: '기술',
    note: '선수가 로드아웃에 갖고 머리가 고르는 기술 가운데 명 전용 · 암 전용이 아닌 것입니다. 카드는 기술을 이름으로 불러 머리의 주사위를 거치지 않고, 루프마다 새 시합에서 다시 칩니다. 등급 표기는 L/D입니다.',
    groups: [['도약 훅', LEAP_ROWS.map(r => graded(r, LEAP_NOTE[r.id], 'leap', r.levels))]]
  },
  {
    id: 'cross',
    part: '크로스암 가드 · 숄더 롤',
    note: '크로스암 가드와 숄더 롤은 고르는 기술입니다. 카드의 선수는 등급과 함께 그 기술을 받고, 상대는 프로입니다. 크로스암은 주사위가 없어 가진 선수의 가드가 늘 그 모양이고(몸통으로 온 주먹을 그 팔로 받으면 4 이상은 뒷손으로 반격), 숄더 롤은 머리가 스트레이트의 다리가 발사되는 순간 고르고 굴린 다음 스텝에 뒷손 훅으로 반격합니다. 카드는 반격을 머리처럼 누릅니다. 수비 줄의 4암·5암 카드도 이 가드입니다.',
    groups: [
      ['크로스암 가드', ['crossArm', 'crossArm-hook'].map(id => CROSS_ARM.find(e => e.item === id)).map(e => graded({ id: e.item, name: e.name, en: e.en }, CROSS_NOTE[e.item], 'met', CROSS_LEVELS))],
      ['크로스암 · 바디', CROSS_BODY_ROWS.map(r => graded(r, CROSS_NOTE[r.id], 'crossed', CROSS_LEVELS))],
      ['숄더 롤 & 카운터', [graded({ id: 'rollCounter', name: '숄더 롤 & 카운터', en: 'The shoulder roll and counter' }, CROSS_NOTE.rollCounter, 'rolled', ROLL_LEVELS)]]
    ]
  },
  {
    id: 'showoff',
    part: '과시형 암',
    note: '4암과 5암은 과시형입니다. 앞손을 허리에 내리고(진자처럼 흔들림) 상체를 뒤로 눕히고 턱을 내밀며, 가드는 고전형 크로스암(뒷 글러브는 턱 앞, 앞팔은 배 앞)이고, 막 올린 가드는 턱 앞에서 출발해 뒷손으로 내려찍는 패리입니다(수비의 4암·5암 카드). 버튼을 누르면 조건이 맞을 때 시드에서 나온 확률로 기술이 바뀌고, 동작이 없을 때와 특정 순간에 도발합니다. 카탈로그는 기술과 도발을 지정해서 돌립니다. 일곱 장 가운데 기술은 4암·5암에만 있고, 나머지 등급은 같은 자리에서 같은 버튼의 보통 동작을 합니다. 상대는 프로입니다.',
    groups: [
      ['기술', TRICKS.map(t => ({ id: t.id, name: t.name, en: t.en, note: TRICK_NOTE[t.id], stat: 'trick', cards: LEVELS.map(lv => `${t.id}@${lv}`) }))],
      ['도발', TAUNT_ROWS.map(t => ({ id: t.id, name: t.name, en: t.en, note: TAUNT_NOTE[t.id], stat: 'taunt', cards: LEVELS.map(lv => `${t.id}@${lv}`) }))]
    ]
  },
  {
    id: 'moving',
    part: '진입 · 이탈',
    note: '들어갈 때는 머리를 주먹 선 밑으로 낮춰 파고들고, 나올 때는 가드를 풀고 발목으로 튀어 사거리 밖으로 나갑니다. 어디까지 가는지는 시합이 정하고, 카드는 루프마다 새 시합에서 다시 칩니다. 상대는 프로이고 서 있기만 합니다.',
    groups: [['진입 · 이탈', MOVING.map(m => ({ id: m.id, name: m.name, en: m.en, note: MOVE_NOTE[m.id], stat: 'moving', cards: LEVELS.map(lv => `${m.id}@${lv}`) }))]]
  },
  {
    id: 'bearing',
    part: '팔방',
    note: '그가 바라보는 쪽(그의 정면)을 위로 두고 그의 둘레를 여덟 칸으로 나눕니다: 정면 0, 그의 앞손 쪽(그의 왼쪽, 바깥)으로 +1 +2 +3, 등 뒤 4, 뒷손 쪽(안)으로 −1 −2 −3. 칸은 45°씩이고 경계를 4° 넘어야 바뀌며, 거리는 여섯 띠입니다. 동작마다 숫자가 둘입니다: 돈 칸(동작이 시작할 때 그의 정면선에서 내가 그의 둘레로 돈 각 ÷ 45°: 내 발이 한 일)과 잡은 방위(그의 틀에서 내가 있는 곳: 그가 못 따라와 내준 것), 그리고 그것이 한 칸(22.5°) 넘게 남은 시간(창). 숫자는 tools/bearing.mjs가 카드의 대본을 실제로 돌려 잰 값이고, 동작은 하나도 바뀌지 않았습니다. 줄마다 왼쪽은 위에서 본 길, 오른쪽은 같은 대본의 카드(그의 뒤 위에서)입니다.',
    head: true,
    groups: [...new Set(BEARING_ROWS.map(r => r.group))].map(group => [group, BEARING_ROWS.filter(r => r.group === group).map(bearingRow)])
  },
  {
    id: 'hurt',
    part: '맞기와 다운',
    note: '맞는 반응과 다운은 등급을 매기지 않습니다. 충격량과 그 방향이 만드는 것이고, 등급이 바꾸는 것은 맞기 직전의 자세뿐입니다. 한 장씩 놓습니다. 실신은 주먹마다 다릅니다: 스트레이트는 통나무, 훅은 고개가 돌아간 통나무, 어퍼는 들렸다가 천천히 풀리는 림프입니다.',
    groups: [
      ['맞기', DEFENSE.filter(e => !e.level && e.group === '맞기').map(single)],
      ['다운', DEFENSE.filter(e => !e.level && e.group === '다운' && !e.out).map(single)],
      ['실신', [...DEFENSE.filter(e => !e.level && e.out), OUT_COUNTER].map(single)]
    ]
  }
];
/* ---- the new samples (src/samples.data.mjs): above the parts, a row each, its cards the script it names as the row it is
   in has it, each card dressed as it says (wear: what the men wear, as the game's ?wear= says it); a new row until it is
   taken out of the list */
const rowOf = id => PARTS.flatMap(P => P.groups.flatMap(([, items]) => items)).find(i => i.cards && i.cards.includes(id));
const sampleRow = sm => {
  const from = sm.script ? rowOf(sm.script) : null,
    cards = from
      ? (sm.wear || ['']).map((w, k) => {
          const id = `sample-${sm.id}-${k}`;
          byId[id] = Object.assign({}, byId[sm.script], { id, wear: w, say: WEAR_SAID[w] ?? w });
          return id;
        })
      : [];
  return { id: `sample-${sm.id}`, name: sm.name, en: sm.en || '', note: sm.note, stat: from ? from.stat : null, knee: from && from.knee, drop: from && from.drop, cards, sample: true, marks: [{ since: 'new', stage: '샘플', at: sm.at, note: sm.say }] };
};
PARTS.unshift({
  id: 'samples',
  part: '새 샘플',
  note: SAMPLES.length ? '줄의 동작이 바뀐 것이 아니라 새로 보여 드리는 것입니다. 한 줄의 카드는 같은 대본을 한 시계로 돌리고, 다른 것은 카드에 적힌 것(입은 옷)뿐입니다.' : '아직 없습니다.',
  groups: [...new Set(SAMPLES.map(sm => sm.group || '새 샘플'))].map(group => [group, SAMPLES.filter(sm => (sm.group || '새 샘플') === group).map(sampleRow)])
});
/* Each row's marks (SINCE, a bearing row's or a sample's own), those of a stage not reviewed first: the row is open if it has
   one (its mark, its note and its cards' marks are theirs), folded with its reviewed marks under it if it has only those
   (seen), and folded with nothing if it has none. */
const reviewed = m => REVIEWED.includes(m.stage);
for (const P of PARTS)
  for (const [, items] of P.groups)
    for (const item of items) {
      const marks = [].concat(SINCE[item.id] || item.marks || []),
        fresh = marks.filter(m => !reviewed(m)),
        seen = marks.filter(reviewed),
        lead = fresh.length ? fresh : seen;
      Object.assign(item, {
        marks: [...fresh, ...seen],
        since: lead.length ? (lead.some(m => m.since === 'new') ? 'new' : 'changed') : null,
        open: fresh.length > 0,
        seen: !fresh.length && seen.length > 0,
        sinceCards: lead.some(m => m.cards) ? [...new Set(lead.flatMap(m => m.cards || []))] : null
      });
    }
const day = at => (/^\d{4}-(\d\d)-(\d\d)$/.test(at || '') ? `${+at.slice(5, 7)}-${at.slice(8)}` : '');
// a row's marks as its heading writes them: the stage and its day, then what changed; a reviewed one says so
const marksSaid = item => item.marks.map(m => `<p class="since-note${reviewed(m) ? ' seen' : ''}"><b class="stage">${esc(m.stage)} · ${day(m.at)}${reviewed(m) ? ' · 검토함' : ''}</b> ${esc(m.note)}</p>`).join('');

/* ---- the page, written from the parts (so the page and the bouts cannot disagree about what is in the catalogue): the
   contents first, a link to every part and every row (and to each row that is new or changed, with what changed), and each
   row's heading carrying its anchor (row-<id>) and its mark */
const main = document.getElementById('catalog'),
  ROWS = [], // { item, ids }
  badge = s => (s ? `<span class="since ${s}">${SINCE_SAID[s]}</span>` : ''),
  // (a row's mark: open, or, its marks all reviewed, one that shows only once the row is opened)
  badgeOf = i => (i.open ? badge(i.since) : i.seen ? `<span class="since ${i.since} seen">${SINCE_SAID[i.since]}</span>` : ''),
  esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
function contents() {
  const toc = document.getElementById('toc'),
    all = PARTS.flatMap(P => P.groups.flatMap(([, items]) => items)),
    open = all.filter(i => i.open),
    seen = all.filter(i => i.seen),
    // (what is open, stage by stage, as its first mark not reviewed says: "N 단계에서 바뀐 13줄"; and the new samples)
    by = new Map();
  for (const i of open.filter(i => !i.sample)) {
    const m = i.marks[0],
      k = `${m.stage} 단계에서 ${i.since === 'new' ? '새로 든' : '바뀐'}`;
    by.set(k, (by.get(k) || 0) + 1);
  }
  const samples = open.filter(i => i.sample).length,
    said = [...[...by].map(([k, n]) => `${k} ${n}줄`), ...(samples ? [`새 샘플 ${samples}줄`] : [])].join(' · ') || '새로 바뀐 줄 없음';
  document.getElementById('shown').innerHTML = `<b>보이는 것</b> ${esc(said)}. 검토가 끝난 변경 ${seen.length}줄(${REVIEWED.join('·')}; ${esc(REVIEWED_SAID)})과 바뀌지 않은 줄은 접어 두었습니다.`;
  toc.innerHTML = `<h2 class="toc-title">차례</h2>
    <p class="legend"><span>${badge('new')}${badge('changed')} 아직 검토하지 않은 단계가 들이거나 바꾼 줄(단계 · 게시한 날, 바뀐 카드에 표시)</span><span><span class="since changed seen">검토함</span> 검토가 끝난 단계(${REVIEWED.join('·')})의 표시: 그 줄은 접혀 있고, 위의 "검토한 변경까지"로 펼칩니다</span></p>
    <details class="changes" open><summary>이번에 볼 것: ${esc(said)}</summary>
      <ul>${open.map(i => `<li>${badge(i.since)}<a href="#row-${i.id}">${i.name}</a><span>${esc(i.marks.filter(m => !reviewed(m)).map(m => m.note).join(' / '))}</span></li>`).join('')}</ul></details>
    <ol class="toc-parts">${PARTS.map(P => `<li><a class="toc-part" href="#part-${P.id}">${P.part}</a><ul class="toc-rows">${P.groups.flatMap(([, items]) => items).map(i => `<li><a href="#row-${i.id}">${i.name}${i.open ? badge(i.since) : ''}</a></li>`).join('')}</ul></li>`).join('')}</ol>`;
}
contents();
for (const P of PARTS) {
  const head = document.createElement('h2');
  head.className = 'part';
  head.id = `part-${P.id}`;
  head.textContent = P.part;
  main.append(head);
  const note = document.createElement('p');
  note.className = 'part-note';
  note.textContent = P.note;
  main.append(note);
  if (P.head) main.append(bearingHead());
  for (const [group, items] of P.groups) {
    const section = document.createElement('section');
    section.innerHTML = `<h2>${group}</h2>`;
    const singles = items.filter(i => i.single),
      rows = items.filter(i => !i.single);
    if (singles.length) {
      const grid = document.createElement('div');
      grid.className = 'grid';
      for (const i of singles) grid.append(singleCard(byId[i.id], i));
      section.append(grid);
      ROWS.push(...singles.map(i => ({ item: Object.assign({}, i, { stat: 'single' }), ids: [i.id] })));
    }
    for (const item of rows) {
      const block = document.createElement('div');
      block.className = 'item' + (item.open ? ' since-' + item.since : ' folded'); // (a row with nothing new or changed, or only what is reviewed, is folded away: its name alone, until it is asked for)
      block.dataset.item = item.id;
      if (item.seen) block.dataset.seen = '1';
      block.id = `row-${item.id}`;
      block.innerHTML = `<div class="item-head"><h3>${item.name}${badgeOf(item)} <span class="en">${item.en}</span>${item.open ? '' : FOLD}</h3>${marksSaid(item)}<p>${item.note}</p></div><div class="row7" role="list"></div>`;
      if (item.plan) block.lastElementChild.append(planCard(item));
      for (const id of item.cards) block.lastElementChild.append(gradeCard(byId[id], item));
      section.append(block);
      ROWS.push({ item, ids: item.cards });
    }
    main.append(section);
  }
}
folding();
// (a thread of notes under every row and every card on its own: src/memo.mjs)
attachMemos({
  items: ROWS.map(({ item }) => ({
    id: item.id,
    name: item.name || byId[item.id].name,
    host: item.single ? document.getElementById(`row-${item.id}`).querySelector('.info') : document.getElementById(`row-${item.id}`)
  })),
  line: document.getElementById('memo-store'),
  toc: id => document.querySelector(`#toc .toc-rows a[href="#row-${id}"]`),
  // (and what is being done about each row's notes: src/memo.actions.mjs)
  actions: ACTIONS,
  states: STATES
});
shownAsLD(document.body);
// (opened at a row's address: the page is written by now, so go there; the browser's own jump came before it was)
if (location.hash && document.getElementById(location.hash.slice(1))) document.getElementById(location.hash.slice(1)).scrollIntoView();

/* On the page the two branches of grades 4 and 5 read L (명, clean) and D (암, dirty); the data keeps 명 and 암.
   A Korean particle after the letter follows how it is said: L ends in a consonant (엘), D in a vowel (디). */
function asLD(s) {
  const after = { L: { 는: '은', 와: '과', 가: '이', 를: '을' }, D: { 은: '는', 과: '와', 이: '가', 을: '를' } },
    swap = (ld, j = '') => ld + (after[ld][j] || j);
  return s
    .replace(/([45])명(은|는|과|와|이|가|을|를)?/g, (_, n, j) => n + swap('L', j))
    .replace(/([45·])암(은|는|과|와|이|가|을|를)?/g, (_, n, j) => n + swap('D', j))
    .replace(/· 명/g, '· L')
    .replace(/· 암/g, '· D')
    .replace(/\((명|암)\)/g, (_, w) => (w === '명' ? '(L)' : '(D)'))
    .replace(/(^|[\s,(])암(은|는|과|와|의|에)/g, (_, b, j) => b + swap('D', j));
}
function shownAsLD(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (/[명암]/.test(n.nodeValue)) n.nodeValue = asLD(n.nodeValue);
  for (const el of root.querySelectorAll('[aria-label], [title]'))
    for (const k of ['aria-label', 'title']) if (el.hasAttribute(k)) el.setAttribute(k, asLD(el.getAttribute(k)));
}

// a card of a row: the grade, and the numbers its technique is told by
function gradeCard(e, item) {
  const level = LEVEL[e.level],
    card = document.createElement('article'),
    beat = level.side === 'm' ? `<span class="lamp beat" data-beat title="강박"></span>` : '';
  card.className = 'card rung';
  card.setAttribute('role', 'listitem');
  card.dataset.entry = e.id;
  let stats = '';
  const pair = (a, b) => `<div class="feet stats"><span>${a}</span>${b ? `<span>${b}</span>` : ''}</div>`;
  switch (item.stat) {
    // (a combination: a line a beat, src/combos.mjs)
    case 'combo':
      stats = comboCard(e);
      break;
    case 'stance':
      stats = pair('골반 <b data-hips>–</b> cm', '머리 <b data-head>–</b> cm') + `<div class="feet"><span class="lamp lead" data-lamp="L"></span><span class="lamp rear" data-lamp="R"></span>${beat}<span class="pace">분당 <b data-pace>–</b>보</span></div>`;
      break;
    case 'pendulum':
      stats = pair('왕복 <b data-a>–</b> 초', '변동 <b data-b>–</b>');
      break;
    case 'inout':
    case 'stalk':
      stats = pair('최소 폭 <b data-a>–</b>%');
      break;
    case 'side':
      stats = pair('최소 폭 <b data-a>–</b>%', '교차 <b data-b>–</b>');
      break;
    case 'circle':
    case 'turn':
      stats = pair('정면 오차 <b data-a>–</b>°');
      break;
    case 'dash':
      stats = pair('골반 <b data-a>–</b> cm', '<b data-b>–</b> ms');
      break;
    case 'stepjab':
      stats = pair('착지–타격 <b data-a>–</b> ms');
      break;
    case 'onetwo':
      stats = pair('두 주먹 <b data-a>–</b> h');
      break;
    case 'slip':
    case 'slip-cross':
    case 'duck':
    case 'roll':
    case 'pull': {
      const w = WINDOWS[item.id] && WINDOWS[item.id][e.level];
      const second = { slip: '여유 <b data-a>–</b>', 'slip-cross': '여유 <b data-a>–</b>', pull: '거리 <b data-a>–</b>', duck: '못 봄 <b data-a>–</b> ms', roll: '총 <b data-a>–</b> ms' }[item.id];
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair(`<b>${w && w.to !== null ? signed(w.to) : '–'}</b> f까지`, second) + (item.id === 'duck' || item.id === 'roll' ? pair('무릎 몫 <b data-knee>–</b>%') : '');
      break;
    }
    case 'parry': {
      const w = WINDOWS.parry[e.level];
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair(`<b>${signed(w.from, true)}–${signed(w.to, true)}</b> f`, '손 <b data-a>–</b> cm');
      break;
    }
    case 'block':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('<b data-a>–</b> N·s', '가드 <b data-b>–</b> ms');
      break;
    case 'guard':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('밀림 <b data-a>–</b> cm', '간격 <b data-b>–</b> cm');
      break;
    case 'counter':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('<b data-a>–</b> ms', '<b data-b>–</b> N·s');
      break;
    case 'moving':
      stats = pair('끝 거리 <b data-a>–</b> m', e.move === 'duckIn' ? '머리 <b data-b>–</b> cm' : '각도 <b data-b>–</b>°');
      break;
    case 'rung': {
      // (the joints from the canvas up, a joint it holds still greyed; a waist it does not turn is not shown)
      const skip = skipped(MOVES[e.punch].chain);
      stats = `<div class="chain">${ORDER.filter(l => l !== 'waist' || !skip.includes(l)).map(l => `<span class="row${skip.includes(l) ? ' off' : ''}"><i>${JOINT[l]}</i><span class="lane"><b data-bar="${LINKS.indexOf(l)}"></b></span></span>`).join('')}<span class="hit-at" data-at></span></div>
        <div class="feet result"><span><b data-blow>–</b> N·s</span><span class="pace"><b data-ms>–</b> ms</span></div>` + (item.knee ? pair('무릎 <b data-knee>–</b>°', '골반 <b data-turn>–</b>°') : pair('머리 <b data-off>–</b> cm', '골반 <b data-turn>–</b>°')) + (item.drop ? pair('머리 하강 <b data-drop>–</b> cm') : '') + (beat ? `<div class="feet stats">${beat}<span>닿은 박자 <b data-on>–</b></span></div>` : '');
      break;
    }
    case 'foul':
      stats = pair(`${level.side === 'a' ? FOUL[e.foul] : '반칙 없음'}`, level.side === 'a' ? '<b data-fj>–</b> N·s' : '') + pair('<span data-fat></span>') + pair('주먹 <b data-blow>–</b> N·s');
      break;
    case 'trick':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair(level.vary ? item.name : '보통 주먹', '<b data-blow>–</b> N·s') + pair('<b data-ms>–</b> ms');
      break;
    case 'taunt':
      stats = pair(level.stance.show ? item.name : '도발 없음', '<b data-a>–</b> 초');
      break;
    // (plan 5: a block that says what met it; the shoulder roll; the wave and its slick back; the down parry)
    case 'met':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('<b data-a>–</b> N·s', '<b data-b>–</b>');
      break;
    // (the roll & counter: the window and the room it leaves, and from the roll to the rear hook landing, and how hard)
    case 'rolled':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair(`<b>${e.window ? span(e.window) : '–'}</b> f`, '여유 <b data-a>–</b> cm') + pair('훅까지 <b data-c>–</b> ms', '<b data-b>–</b> N·s');
      break;
    // (the cross-arm guard against a punch to the body: how hard, what met it; and its counter, how soon after, how hard)
    case 'crossed':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('<b data-a>–</b> N·s', '<b data-b>–</b>') + pair(CROSS[e.level] && CROSS[e.level].counter ? '반격 <b data-c>–</b> ms' : '반격 없음', CROSS[e.level] && CROSS[e.level].counter ? '<b data-d>–</b> N·s' : '');
      break;
    // (the wave, side on: docs/wave-rework-plan.md §8.3)
    case 'wave':
      stats = pair('<b data-a>–</b> 칸', '한 칸 <b data-b>–</b> 초') + pair('어깨선 <b data-c>–</b>°');
      break;
    case 'slick':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('여유 <b data-a>–</b>', '거리 <b data-b>–</b> m') + pair('빠르기 <b data-c>–</b>%');
      break;
    case 'waveOther':
      stats = pair('바꿔 서기 <b data-a>–</b> 초', '어깨선 <b data-b>–</b>°') + pair('한 칸 <b data-c>–</b> 초');
      break;
    case 'waveCorner':
      stats = pair('코너에서 <b data-a>–</b> m', '<b data-b>–</b> 칸') + pair('<b data-c>–</b> 초');
      break;
    case 'parryDown':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair(`<b>${span(e.window)}</b> f`, '반격 <b data-a>–</b> ms') + pair('<b data-b>–</b> N·s');
      break;
    case 'pulled':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('<b data-a>–</b> ms', '<b data-b>–</b> N·s');
      break;
    // (the cross counter: its window, or the frame a mistimed one was pressed on; the jab's miss; when it landed and how far out
    // the jab's arm was then; the impulse and what it was worth)
    case 'over': {
      const w = WINDOWS.crossCounter && WINDOWS.crossCounter[e.level];
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair(e.off ? `누름 <b>${signed(e.answer, true)}</b> f` : `<b>${w && w.from !== null ? `${signed(w.from, true)}–${signed(w.to, true)}` : '–'}</b> f`, '잽 <b data-a>–</b>') + pair('닿음 <b data-b>–</b> f', '팔 <b data-c>–</b> cm') + pair('<b data-d>–</b> N·s', '값 <b data-e>–</b>');
      break;
    }
    // (block and fire: from the block to the uppercut landing, and how hard; the shell: how far down his head goes, how soon)
    case 'fired':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('막은 뒤 <b data-a>–</b> ms', '<b data-b>–</b> N·s');
      break;
    case 'shell':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('머리 <b data-a>–</b> cm', '<b data-b>–</b> ms');
      break;
    // (the eight bearings: the cell the man going round is in now, in the other man's frame, the bearing, and the band)
    case 'bearing':
      stats = pair('칸 <b data-a>–</b>', '<b data-b>–</b>°') + pair('띠 <b data-c>–</b>');
      break;
    // (the leaping hook: the blow, from his starting down to it, the frames both feet were off the canvas and how high the rear
    // one went, where he stood)
    case 'leap':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('<b data-a>–</b>', '<b data-b>–</b> ms') + pair('공중 <b data-c>–</b>', '끝 <b data-d>–</b> m');
      break;
    /* (the Tyson shift, stage S: how far round he is as ③ comes down, the bearing the other man has let him keep as the body hook
       gets there, the first punch to the body hook, and the three punches' impulses) */
    case 'shift':
      stats = `<div class="feet result"><span class="tag" data-tag>–</span></div>` + pair('③ <b data-a>–</b>°', '훅 때 옆 <b data-b>–</b>°') + pair('바디 훅까지 <b data-c>–</b> ms', '<b data-d>–</b> N·s');
      break;
  }
  // (a card of a changed row that came out otherwise than it did: its own mark)
  const changed = item.sinceCards && item.sinceCards.includes(e.level);
  if (changed) card.classList.add('changed');
  card.innerHTML = `<div class="stage" role="img" aria-label="${item.name} ${level.label} 애니메이션"><span class="replay" hidden>리플레이</span>${changed ? '<span class="mark">바뀜</span>' : ''}</div>
    <div class="info"><h3>${e.say !== undefined ? `${esc(e.say)} <span class="en">${level.label} · ${level.name}</span>` : `${level.label} <span class="en">${level.name}</span>`}</h3>${stats}${beat && FOOTWORK_STATS.includes(item.stat) ? `<div class="feet">${beat}<span>강박</span></div>` : ''}</div>`;
  return card;
}
// a card on its own (being hit, going down), its anchor and its mark with it
function singleCard(e, item = {}) {
  const card = document.createElement('article');
  card.className = 'card' + (item.open ? ' since-' + item.since : ' folded');
  card.dataset.entry = e.id;
  if (item.seen) card.dataset.seen = '1';
  card.id = `row-${e.id}`;
  card.innerHTML = `<div class="stage" role="img" aria-label="${e.name} 애니메이션"><span class="replay" hidden>리플레이</span></div>
    <div class="info"><h3>${e.name}${badgeOf(item)} <span class="en">${e.en}</span>${item.open ? '' : FOLD}</h3>${item.marks ? marksSaid(item) : ''}<p>${e.note}</p>
      ${e.status ? `<div class="feet result"><span class="tag">${e.status}</span></div>` : `<div class="feet result"><span class="tag" data-tag>–</span><span class="pace"><b data-blow>–</b> N·s</span></div>`}${e.out ? `<div class="feet stats"><span>머리가 닿기까지 <b data-a>–</b> s</span></div>` : ''}${e.liver ? `<div class="feet stats"><span>무릎이 닿기까지 <b data-a>–</b> s</span></div>` : ''}</div>`;
  return card;
}

/* What each man of a card wears: a card's wear as the game's ?wear= says it ('training': both men; 'training,none': each corner
   his own, the first man's first; '' or none: as they are; src/main.mjs). */
const wearsOf = w => {
  const each = (w || '').split(',').map(x => (x.trim() === 'none' ? '' : x.trim()));
  return [each[0], each.length > 1 ? each[1] : each[0]];
};
async function load() {
  const manifest = await (await fetch('assets/manifest.json')).json();
  const splats = async part => unpack(fromBase64(await (await fetch('assets/' + part.file)).text()), part);
  // (the boxer as he is, and only the outfits a card wears: rig/boxer.mjs WEAR, assets/manifest.json wear)
  const worn = [...new Set(Object.values(byId).flatMap(e => (e.wear ? wearsOf(e.wear) : [])).filter(Boolean))];
  for (const w of worn) if (!manifest.wear || !Object.hasOwn(manifest.wear, w)) throw new Error(`no outfit called ${w}`);
  const [boxer, ...suits] = await Promise.all([splats(manifest.boxer), ...worn.map(w => splats(manifest.wear[w]))]);
  return { manifest, boxer, suits: Object.fromEntries(worn.map((w, i) => [w, suits[i]])) };
}

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const flash = el => {
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
};

function start({ manifest, boxer, suits = {} }) {
  const canvas = document.getElementById('view'),
    R = createRenderer(canvas),
    bind = fk(guardPose()),
    tiles = floor(3.2, [0.6, 0]),
    meshes = { boxer: R.mesh(boxer, manifest.boxer.count), floor: R.mesh(tiles.rows, tiles.count) },
    palettes = [paletteArray(manifest.palette), paletteArray(manifest.palette.map((hex, i) => RIVAL[i] ?? hex))],
    mats = new Float32Array(NAMES.length * 12);
  // (a man in an outfit: its mesh, and his colours with the suit's in place of the trunks', rig/boxer.mjs dress)
  for (const w in suits) meshes['boxer-' + w] = R.mesh(suits[w], manifest.wear[w].count);
  const dressed = (w, i) => (w ? { mesh: meshes['boxer-' + w], palette: paletteArray(dress(manifest.palette, i, w)) } : { mesh: meshes.boxer, palette: palettes[i] });
  let speed = 1,
    prints = true,
    last = 0,
    ground = new Float32Array(12),
    ink = new Float32Array(rgb(manifest.palette[0]));

  const q = (el, s) => el.querySelector(s);
  const makeCell = (entry, item) => {
    const el = document.querySelector(`[data-entry="${entry.id}"]`),
      fx = createFx();
    const cell = {
      entry,
      item,
      el,
      stage: q(el, '.stage'),
      tag: q(el, '[data-tag]'),
      replayTag: q(el, '.replay'),
      lamps: { L: q(el, '[data-lamp="L"]'), R: q(el, '[data-lamp="R"]') },
      beat: q(el, '[data-beat]'),
      out: Object.fromEntries(['a', 'b', 'c', 'd', 'pace', 'blow', 'ms', 'hips', 'head', 'on', 'fj', 'fat', 'off', 'turn', 'knee', 'drop'].map(k => [k, q(el, `[data-${k}]`)])),
      bars: [...el.querySelectorAll('[data-bar]')],
      at: q(el, '[data-at]'),
      exchange: entry.punch !== undefined || !!entry.fresh,
      fx,
      mesh: R.mesh(fx.rows, 0, true),
      // (what a blow throws off each man, apart from the rest: kept off his own silhouette, render/blow.mjs)
      motes: [0, 1].map(() => {
        const m = createFx();
        return { fx: m, mesh: R.mesh(m.rows, 0, true) };
      }),
      ripples: [null, null],
      falls: [null, null], // a man knocked down, until he comes down on the canvas (render/blow.mjs: fallOf)
      ground: null, // and the ring through the canvas from where he did
      again: null, // what a replay throws again, apart from what the live bout threw (made the first time it is needed)
      bones: [new Float32Array(R.maxBones * 12), new Float32Array(R.maxBones * 12)],
      replay: createReplay({ yaw: () => cell.cam.yaw }),
      shown: null, // what is being drawn, while a replay plays

      cam: { target: [0.45, entry.view.y ?? (entry.level ? 0.95 : entry.punch !== undefined ? 0.85 : 0.52), 0], yaw: entry.view.yaw, pitch: entry.view.pitch, dist: 5.4 },
      worn: wearsOf(entry.wear).map(dressed), // (each man's mesh and colours: as he is, or what the card dresses him in)
      shake: 0,
      t: 0
    };
    return cell;
  };
  const rows = ROWS.map(r => ({ item: r.item, cells: r.ids.map(id => makeCell(byId[id], r.item)), acc: 0 }));
  const cells = rows.flatMap(r => r.cells);
  for (const cell of cells) reset(cell);

  function reset(cell) {
    cell.bout = freshBout(cell.entry);
    cell.t = 0;
    cell.m = { track: [], plants: [], up: { L: false, R: false }, halves: undefined, press: null, most: 0, landedAt: undefined };
    cell.replay.reset();
    cell.shown = null;
    cell.ripples = [null, null];
    cell.falls = [null, null];
    cell.ground = null;
  }
  function tell(cell, text, blow) {
    if (!cell.tag) return;
    cell.tag.textContent = text;
    flash(cell.tag);
    if (blow !== undefined && cell.out.blow) cell.out.blow.textContent = blow === null ? '–' : String(Math.round(blow));
  }
  const put = (cell, k, v) => cell.out[k] && (cell.out[k].textContent = v);

  /* One step of one card: the bout, and the numbers under it. A card past the end of its loop (waiting for the rest of the
     row) stands in its guard. */
  function tick(cell) {
    const { entry, item } = cell,
      bout = cell.bout,
      [a, b] = bout.fighters,
      m = cell.m,
      over = cell.exchange && cell.t >= entry.loop - 1e-9,
      controls = over ? [{}, {}] : drive(entry, bout, cell.t, DT);
    cell.t += DT;
    step(bout, controls, DT);
    b.hp = 1000; // he is here to be stood in front of, not beaten
    if (!entry.hurt) a.hp = 1000;
    const r = a.animator.rhythm,
      newHalf = m.halves !== undefined && r.halves !== m.halves;
    for (const e of bout.events) {
      const by = e.type === 'parry' ? e.on : e.who;
      // (rolled off the shoulder, pressed down: said as such)
      if (by === 1 && SAID[e.type]) tell(cell, e.down && e.type !== 'parry' ? (e.out ? '실신' : '다운') : e.roll ? '굴림' : e.type === 'parry' && e.down ? '눌러 내림' : SAID[e.type] + (e.brilliant ? '!' : ''), e.J);
      // (a defence found brilliant after the event it was: the counter decides it)
      if (e.type === 'brilliant' && e.who === 0 && cell.tag) tell(cell, SAID[e.of] + '!');
      /* the blow itself, as the game shows it (render/blow.mjs): sparks sized by its impulse off the far side of what it
         struck, a ripple through him from where it landed, and the picture shaken */
      if (e.type === 'hit') {
        const k = Math.min(1.6, e.J / 85);
        blow(cell.motes[e.on].fx, e, bout.fighters[e.on]);
        cell.ripples[e.on] = rippleOf(e, bout.fighters[e.on]);
        cell.shake = e.down ? 5 : 1 + 2.5 * k;
        if (fallOf(e)) cell.falls[e.on] = fallOf(e);
      } else if (e.type === 'block') (met(cell.fx, e), (cell.shake = 1));
      else if (e.type === 'parry') (met(cell.fx, e), (cell.shake = 2));
      measureEvent(cell, e, a, b);
    }
    // (where a knocked-down man first comes down on the canvas: a second ripple through him, and a ring through the canvas)
    cell.falls.forEach((fall, i) => {
      const at = landed(fall, bout.fighters[i]);
      if (at) (cell.ripples[i] = landRipple(fall, bout.fighters[i], at)), (cell.ground = groundOf(fall, at));
    });
    // (the step kept for a replay, and whether one starts: a knockdown's once all of this has gone out, src/replay.mjs)
    if (cell.replay.watch(bout, DT, quietOf(cell.motes.map(m => m.fx), cell.ripples, cell.ground)) && cell.replayTag) (cell.replayTag.textContent = cell.replay.kind === 'fall' ? '리플레이' : '리플레이 ¼'), (cell.replayTag.hidden = false);
    cell.shake *= 0.82;
    // (the strong beat: his lead foot coming down)
    if (cell.beat && newHalf && r.landed === 'L') flash(cell.beat);
    // (a foot coming down, in footwork: its lamp, its print, and the time for the pace)
    if (newHalf && r.landed && !cell.exchange) {
      if (cell.lamps[r.landed]) flash(cell.lamps[r.landed]);
      m.plants.push(cell.t);
      if (m.plants.length > 8) m.plants.shift();
      const joint = r.landed === 'L' ? 'LeftFoot' : 'RightFoot';
      if (prints) cell.fx.print(toWorld(a.place, a.pose.at[joint], 1), a.yaw + (r.landed === 'L' ? -0.2 : -0.8), r.landed === 'L' ? [40, 40, 39, 25, 24] : [41, 41, 25, 25, 24], 1.5);
    }
    if (newHalf) (m.landings = m.landings || []).push({ t: cell.t, foot: r.landed });
    m.halves = r.halves;
    measureStep(cell, a, b);
  }

  // the numbers each card is told by, as the bout goes
  function measureEvent(cell, e, a, b) {
    const { item, entry } = cell,
      m = cell.m;
    switch (item.stat) {
      case 'slip':
      case 'slip-cross':
        if (e.type === 'whiff' && e.who === 1) put(cell, 'a', `${(e.margin * 100).toFixed(1)} cm`);
        if (e.type === 'hit' && e.who === 1) put(cell, 'a', '맞음');
        break;
      case 'pull':
        if (e.type === 'pull') m.gap0 = Math.hypot(b.x - a.x, b.z - a.z);
        break;
      case 'block':
        if (e.type === 'block' && e.who === 1) (put(cell, 'a', String(Math.round(e.J))), (m.blocked = { t: cell.t, hand: e.hand === 'L' ? 'R' : 'L', base: m.gloveRest }));
        break;
      case 'guard':
        if (e.type === 'block' && e.who === 1 && m.x0 === undefined) m.x0 = [a.x, a.z];
        break;
      case 'counter':
        if (e.type === 'whiff' && e.who === 1) m.whiff = cell.t;
        if (e.type === 'hit' && e.who === 0 && m.whiff !== undefined) put(cell, 'a', String(Math.round((cell.t - m.whiff) * 1000))), put(cell, 'b', String(Math.round(e.J)));
        break;
      case 'dash':
        if (e.type === 'dash') m.dashAt = cell.t;
        break;
      case 'stepjab':
        if (e.type === 'hit' && e.who === 0 && e.name === 'jab') (m.jabAt = cell.t), (m.done = false);
        break;
      case 'onetwo':
        if (e.type === 'hit' && e.who === 0 && e.name === 'jab') m.jabAt = cell.t;
        if (e.type === 'hit' && e.who === 0 && e.name === 'cross' && m.jabAt !== undefined) put(cell, 'a', ((cell.t - m.jabAt) / H).toFixed(2));
        break;
      case 'rung':
        if (e.type === 'punch' && e.who === 0 && e.name === entry.punch) (m.press = cell.t), (m.most = 0), (m.lo = m.hi = undefined), (m.landed = false);
        if (e.who === 0 && e.type === 'hit') m.landed = true;
        if (e.who === 0 && ['hit', 'graze', 'whiff', 'block'].includes(e.type) && a.action && a.action.chain) {
          const c = a.action.chain,
            pct = x => `${Math.max(0, Math.min(100, (x / SPAN) * 100)).toFixed(1)}%`;
          put(cell, 'blow', e.J === undefined ? '–' : String(Math.round(e.J)));
          put(cell, 'ms', m.press === null ? '–' : String(Math.round((cell.t - m.press) * 1000)));
          const guard = guardOf(entry.level),
            side = MOVES[entry.punch].hand === 'R' ? 1 : -1;
          put(cell, 'off', (side * (across(a, b, a.points.head) - guard.head) * 100).toFixed(1));
          put(cell, 'drop', ((guard.headY - a.points.head[1]) * 100).toFixed(1));
          put(cell, 'turn', String(Math.round(m.most)));
          if (cell.out.on) {
            const u = a.animator.rhythm.u,
              from = Math.min(u, 1 - u);
            put(cell, 'on', from <= 0.12 ? '정박' : from >= 0.3 ? '엇박' : '–');
          }
          cell.bars.forEach(bar => {
            const i = +bar.dataset.bar,
              on = c.fired[i] >= 0;
            bar.style.left = on ? pct(c.fired[i]) : '0';
            bar.style.width = on ? `max(3px, ${pct(Math.max(0, c.peakAt[i] - c.fired[i]))})` : '0';
          });
          cell.at.style.setProperty('--at', String(Math.max(0, Math.min(1, (cell.t - (m.press ?? cell.t)) / SPAN))));
          cell.at.classList.add('on');
        }
        break;
      case 'single':
        // (knocked out cold: from the blow to his head on the canvas; down from the liver: to his knee on it)
        if ((entry.out || entry.liver) && e.type === 'hit' && e.who === 1 && (e.down || entry.liver)) m.downAt = cell.t;
        break;
      case 'met':
        // (the last block of the exchange: how hard, and what met it)
        if (e.type === 'block' && e.who === 1) put(cell, 'a', String(Math.round(e.J))), put(cell, 'b', MET[e.part] || e.part || '–');
        if (e.type === 'hit' && e.who === 1) put(cell, 'a', String(Math.round(e.J))), put(cell, 'b', '맞음');
        break;
      case 'rolled':
        // (rolled off his shoulder, and the counter after it: on the bout's clock, as tests/show.test.mjs times it)
        if (e.type === 'block' && e.who === 1) (put(cell, 'a', e.margin === undefined ? '–' : (e.margin * 100).toFixed(1))), e.roll && m.rollAt === undefined && (m.rollAt = cell.bout.t);
        if (e.who === 0 && ['hit', 'block', 'whiff', 'graze'].includes(e.type) && m.rollAt !== undefined && !m.said) (m.said = true), put(cell, 'c', String(Math.round((cell.bout.t - m.rollAt) * 1000))), put(cell, 'b', e.J === undefined ? '–' : String(Math.round(e.J))), tell(cell, (e.type === 'hit' && e.counter ? '카운터 ' : '') + SAID[e.type]);
        break;
      case 'crossed':
        if (e.type === 'block' && e.who === 1 && m.blockAt === undefined) (m.blockAt = cell.bout.t), put(cell, 'a', String(Math.round(e.J))), put(cell, 'b', MET[e.part] || e.part || '–');
        if (e.type === 'hit' && e.who === 1) put(cell, 'a', String(Math.round(e.J))), put(cell, 'b', '맞음');
        if (e.who === 0 && ['hit', 'block', 'whiff', 'graze'].includes(e.type) && m.blockAt !== undefined && !m.said) (m.said = true), put(cell, 'c', String(Math.round((cell.bout.t - m.blockAt) * 1000))), put(cell, 'd', e.J === undefined ? '–' : String(Math.round(e.J))), tell(cell, '반격 ' + SAID[e.type]);
        break;
      case 'slick':
        if ((e.type === 'whiff' || e.type === 'hit' || e.type === 'graze') && e.who === 1) put(cell, 'a', e.type === 'whiff' && e.margin !== undefined ? `${(e.margin * 100).toFixed(1)} cm` : '맞음'), put(cell, 'b', Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)), m.slickSaid = true;
        break;
      case 'parryDown':
        // (on the bout's clock, as tests/clean.test.mjs times it: the moments held at a blow are not counted)
        if (e.type === 'parry' && e.on === 1 && e.down) m.downAt = cell.bout.t;
        if (e.type === 'hit' && e.who === 0 && m.downAt !== undefined && !m.said) (m.said = true), put(cell, 'a', String(Math.round((cell.bout.t - m.downAt) * 1000))), put(cell, 'b', String(Math.round(e.J)));
        break;
      case 'over': {
        // (the jab's miss, or what it did to him; his punch: the frame after the jab's press it got there, the jab's arm then,
        // the impulse, and what it was worth: the counter's gain only while the arm was out, game/bout.mjs CROSSING)
        if (e.type === 'punch' && e.who === 1 && m.jabAt === undefined) m.jabAt = cell.bout.t;
        if (e.type === 'whiff' && e.who === 1) put(cell, 'a', `${(e.margin * 100).toFixed(1)} cm`);
        if ((e.type === 'hit' || e.type === 'graze') && e.who === 1) put(cell, 'a', `맞음 ${Math.round(e.J)}`);
        if (e.type === 'hit' && e.who === 0 && m.jabAt !== undefined && !m.said) {
          m.said = true;
          const arm = Math.hypot(...[0, 1, 2].map(i => b.points.L[i] - b.points.LS[i]));
          put(cell, 'b', `+${Math.round((cell.bout.t - m.jabAt) / DT)}`), put(cell, 'c', String(Math.round(arm * 100))), put(cell, 'd', String(Math.round(e.J))), put(cell, 'e', String(Math.round(e.J * (e.counter ? 1.8 : 1))));
          tell(cell, e.counter ? '카운터' : SAID.hit);
        }
        break;
      }
      case 'pulled':
        // (from the jab all the way out, as it goes by him, to his counter landing: on the bout's clock, as tests/body.test.mjs)
        if (e.type === 'whiff' && e.who === 1 && m.extAt === undefined) m.extAt = cell.bout.t;
        if (e.who === 0 && ['hit', 'block', 'whiff', 'graze'].includes(e.type) && m.extAt !== undefined && !m.said) (m.said = true), put(cell, 'a', String(Math.round((cell.bout.t - m.extAt) * 1000))), put(cell, 'b', e.J === undefined ? '–' : String(Math.round(e.J))), tell(cell, SAID[e.type] + (e.part === 'elbow' || e.part === 'forearm' ? ` (${MET[e.part]})` : ''));
        break;
      case 'fired':
        // (from the elbow block to the uppercut landing: on the bout's clock, as tests/clean.test.mjs times it)
        if (e.type === 'block' && e.on === 0 && (e.part === 'elbow' || e.part === 'forearm') && m.blockAt === undefined) m.blockAt = cell.bout.t;
        if (e.who === 0 && ['hit', 'block', 'whiff', 'graze'].includes(e.type) && m.blockAt !== undefined && !m.said) (m.said = true), put(cell, 'a', String(Math.round((cell.bout.t - m.blockAt) * 1000))), put(cell, 'b', e.J === undefined ? '–' : String(Math.round(e.J))), tell(cell, SAID[e.type] + (e.counter ? ' (카운터)' : ''));
        break;
      case 'shift':
        /* (from the shift's start: each of its three punches as it got there, on the bout's clock, as tests/clean.test.mjs times
           it; as the body hook gets there, the bearing the other man has let him keep, in his frame now) */
        if (e.type === 'shift' && e.who === 0) (m.shiftAt = cell.bout.t), (m.got = []), (m.third = false);
        if (e.who === 0 && ['hit', 'block', 'whiff', 'graze'].includes(e.type) && m.got && m.got.length < 3) {
          m.got.push({ t: cell.bout.t, J: e.J });
          put(cell, 'd', m.got.map(g => (g.J === undefined ? '–' : String(Math.round(g.J)))).join(' · '));
          if (m.got.length === 2) put(cell, 'c', String(Math.round((m.got[1].t - m.got[0].t) * 1000))), put(cell, 'b', String(Math.round(bearingOf(a, b)))), tell(cell, '바디 훅 ' + SAID[e.type] + (MET[e.part] && e.part !== 'glove' ? ` (${MET[e.part]})` : ''));
        }
        break;
      case 'leap':
        // (from his starting down, on the bout's clock, as tools/leap.mjs times it: the blow, or by how much it missed)
        if (e.type === 'leap' && e.who === 0 && e.phase === 'off') m.leapOff = cell.bout.t;
        if (e.type === 'leap' && e.who === 0 && e.phase === 'down') m.leapDown = cell.bout.t;
        if (e.who === 0 && e.name === 'leapHook' && ['hit', 'block', 'whiff', 'graze'].includes(e.type) && !m.said) {
          m.said = true;
          put(cell, 'a', e.type === 'whiff' ? `여유 ${e.margin === null ? '–' : (e.margin * 100).toFixed(1)} cm` : `${e.J === undefined ? '–' : Math.round(e.J)} N·s`);
          put(cell, 'b', m.leapFrom === undefined ? '–' : String(Math.round((cell.bout.t - m.leapFrom) * 1000)));
          tell(cell, SAID[e.type] + (e.air ? ' (공중)' : ''));
        }
        // (and the jab under which a legend goes, if it lands on him first)
        if (e.who === 1 && e.type === 'hit' && !m.said) (m.said = true), put(cell, 'a', `잽 ${Math.round(e.J)} N·s`), tell(cell, '잽에 맞음');
        break;
      case 'shell':
        // (crouched into it: where his head was then; and what became of the other man's punch)
        if (e.type === 'shell' && e.who === 0) (m.shellAt = cell.bout.t), (m.shellY = a.points.head[1]), (m.shellLow = a.points.head[1]), (m.shellLowAt = cell.bout.t);
        if (e.who === 1 && ['hit', 'block', 'whiff', 'graze'].includes(e.type) && !m.told) (m.told = true), tell(cell, SAID[e.type] + (e.type === 'block' && MET[e.part] ? ` (${MET[e.part]})` : ''));
        break;
      case 'trick':
        if (e.type === 'punch' && e.who === 0 && m.press === null) m.press = cell.t;
        if (e.who === 0 && ['hit', 'block', 'whiff', 'graze'].includes(e.type) && !m.said) (m.said = true), put(cell, 'blow', e.J === undefined ? '–' : String(Math.round(e.J))), put(cell, 'ms', m.press === null ? '–' : String(Math.round((cell.t - m.press) * 1000))), tell(cell, SAID[e.type] + (e.part === 'elbow' ? ' (팔꿈치)' : ''));
        break;
      case 'taunt':
        if (e.type === 'taunt' && e.who === 0) m.tauntAt = cell.t;
        break;
      case 'foul':
        if (e.who === 0 && e.type === 'foul') (put(cell, 'fj', String(Math.round(e.J))), put(cell, 'fat', m.landedAt === undefined ? '주먹 전' : `주먹 뒤 ${Math.round((cell.t - m.landedAt) * 1000)} ms`));
        if (e.who === 0 && e.type === 'hit' && e.name === entry.punch) (put(cell, 'blow', String(Math.round(e.J))), (m.landedAt = cell.t));
        break;
    }
  }
  function measureStep(cell, a, b) {
    const { item, entry } = cell,
      m = cell.m,
      every = Math.round(cell.t / DT) % 20 === 0,
      feet = () => {
        const L = a.pose.at.LeftToeBase,
          Rt = a.pose.at.RightToeBase;
        return { w: Math.hypot(L[0] - Rt[0], L[2] - Rt[2]), x: L[0] - Rt[0] };
      };
    /* (a duck's and a weave's knees: how far the hips went down over how far the head did, from where they were as it
       started: the knees' share of it, tools/knees.mjs) */
    if (item.stat === 'duck' || item.stat === 'roll') {
      const hy = a.pose.at.Hips[1] * a.pose.stretch,
        y = a.points.head[1];
      if (a.action && a.action.name === item.stat) {
        if (m.kneeFrom === undefined) m.kneeFrom = { hy: m.kneeWas ? m.kneeWas.hy : hy, y: m.kneeWas ? m.kneeWas.y : y, hips: 0, head: 0 };
        m.kneeFrom.hips = Math.max(m.kneeFrom.hips, m.kneeFrom.hy - hy);
        m.kneeFrom.head = Math.max(m.kneeFrom.head, m.kneeFrom.y - y);
      } else if (m.kneeFrom && !m.kneeSaid) (m.kneeSaid = true), put(cell, 'knee', m.kneeFrom.head > 0.02 ? String(Math.round((100 * Math.max(0, m.kneeFrom.hips)) / m.kneeFrom.head)) : '–');
      if (!a.action) m.kneeWas = { hy, y };
    }
    switch (item.stat) {
      case 'combo':
        comboStep(cell, a, b);
        break;
      case 'bearing': {
        // (where he is round the other man, with the margin the cells change by: game/bearing.mjs)
        const tr = (m.tr = m.tr || createTracker()),
          p = track(tr, cell.bout).men[item.mover];
        if (Math.round(cell.t / DT) % 6 === 0) put(cell, 'a', cellSaid(p.cell)), put(cell, 'b', `${Math.round(p.beta) < 0 ? '−' : '+'}${Math.abs(Math.round(p.beta))}`), put(cell, 'c', BANDS[p.band].name);
        break;
      }
      case 'leap': {
        /* (his starting down; the frames both balls of his feet were off the canvas (half a centimetre: a planted ball is held
           on it, tools/leap.mjs REAR_UP) between the lead foot leaving and coming down, and how high his rear foot went before
           the lead foot was down: it kicks off in the drive, the user's answer of 2026-11-28; where he stood once it was over) */
        if (a.leap && a.leap.t >= 0 && m.leapFrom === undefined) m.leapFrom = cell.bout.t - a.leap.t;
        const up = S => a.pose.at[S + 'ToeBase'][1] - 0.03;
        if (a.leap && a.leap.t >= 0 && m.leapDown === undefined && cell.bout.stop <= 0) {
          m.rear = Math.max(m.rear || 0, up('Right'));
          if (m.leapOff !== undefined && up('Left') > 0.005 && up('Right') > 0.005) m.both = (m.both || 0) + 1;
          put(cell, 'c', `${m.both || 0} f · 뒷발 ${((m.rear || 0) * 100).toFixed(1)} cm`);
        }
        if (m.leapFrom !== undefined && !a.leap && !m.ended) (m.ended = true), put(cell, 'd', Math.hypot(a.x - b.x, a.z - b.z).toFixed(2));
        break;
      }
      case 'shift':
        // (how far round him he is as ③ comes down: degrees off the line the other man faced him on as it started, the bout's)
        if (m.shiftAt !== undefined && !m.third && a.shift && a.shift.moves[2].down) (m.third = true), put(cell, 'a', String(Math.round(a.shift.turned)));
        break;
      case 'shell':
        // (how far down his head went in the first 0.3 s, and when it got within a centimetre of the bottom)
        if (m.shellAt !== undefined && !m.shellSaid) {
          const y = a.points.head[1];
          if (y < m.shellLow - 0.01) (m.shellLow = y), (m.shellLowAt = cell.bout.t);
          if (cell.bout.t - m.shellAt >= 0.3) (m.shellSaid = true), put(cell, 'a', ((m.shellY - m.shellLow) * 100).toFixed(1)), put(cell, 'b', String(Math.round((m.shellLowAt - m.shellAt) * 1000)));
        }
        break;
      case 'taunt':
        if (m.tauntAt !== undefined && m.tauntLen === undefined && !(a.action && MOVES[a.action.name].taunt)) (m.tauntLen = cell.t - m.tauntAt), put(cell, 'a', m.tauntLen.toFixed(2));
        break;
      case 'single': {
        // (his head on the canvas; from the liver, the lower of his knees on it)
        const low = entry.liver ? Math.min(...['LeftShin', 'RightShin'].map(k => toWorld(a.place, a.pose.at[k], 1)[1])) : a.points.head[1];
        if (m.downAt !== undefined && m.headDown === undefined && low < (entry.liver ? 0.12 : 0.16)) (m.headDown = cell.t - m.downAt), put(cell, 'a', m.headDown.toFixed(2));
        break;
      }
      case 'wave':
      case 'waveOther':
      case 'waveCorner':
      case 'slick': {
        /* (the wave, side on: how far round him since it began, in cells; how long a cell takes him while he goes, from half a
           second in to his slowing to his stop; the line across his shoulders off the line to him as he goes, at the most; how
           long his feet took to swap over, turned the other way; where he stopped, from the corner; and, lying off a jab, how
           much of his speed round him he kept) */
        const wv = a.wave,
          th = Math.atan2(a.z - b.z, a.x - b.x),
          body = a.animator.wave;
        if (wv && m.th === undefined) (m.th = th), (m.went = 0), (m.from = cell.bout.t), (m.sh = 0), (m.top = 0), (m.least = Infinity);
        if (m.th === undefined) break;
        if (wv) (m.went += Math.atan2(Math.sin(th - m.th), Math.cos(th - m.th))), (m.th = th);
        const t = cell.bout.t - m.from,
          going = !!wv && wv.stopped === null;
        if (going && t >= 0.5 && Math.abs(wv.v) > 0.5 * wv.wv.speed) m.rate = [m.rate ? m.rate[0] : [t, m.went], [t, m.went]];
        if (going && body && body.open > 0.95) {
          const l = [a.points.LS[0] - a.points.RS[0], a.points.LS[2] - a.points.RS[2]],
            d = Math.abs(((((Math.atan2(l[0], l[1]) - Math.atan2(b.x - a.x, b.z - a.z)) * 180) / Math.PI + 540) % 360) - 180);
          m.sh = Math.max(m.sh, Math.min(d, 180 - d));
        }
        if (going && body && body.open > 0.95 && m.swap === undefined) m.swap = t;
        if (wv && wv.stopped !== null && m.stopAt === undefined) (m.stopAt = t), (m.corner = Math.hypot(RULES.half - Math.abs(a.x), RULES.half - Math.abs(a.z)));
        if (wv) (m.top = Math.max(m.top, cell.bout.t < 2.2 ? Math.abs(wv.v) : 0)), body && body.slicked && (m.least = Math.min(m.least, Math.abs(wv.v)));
        if (!every) break;
        const cells = Math.abs(m.went) / (Math.PI / 4),
          perCell = m.rate && m.rate[1][0] > m.rate[0][0] + 0.2 ? Math.PI / 4 / (Math.abs(m.rate[1][1] - m.rate[0][1]) / (m.rate[1][0] - m.rate[0][0])) : null;
        if (item.stat === 'wave') put(cell, 'a', cells.toFixed(1)), perCell && put(cell, 'b', perCell.toFixed(2)), m.sh && put(cell, 'c', m.sh.toFixed(0));
        else if (item.stat === 'waveOther') m.swap !== undefined && put(cell, 'a', m.swap.toFixed(2)), m.sh && put(cell, 'b', m.sh.toFixed(0)), perCell && put(cell, 'c', perCell.toFixed(2));
        else if (item.stat === 'waveCorner') m.corner !== undefined && put(cell, 'a', m.corner.toFixed(2)), put(cell, 'b', cells.toFixed(1)), m.stopAt !== undefined && put(cell, 'c', m.stopAt.toFixed(2));
        else if (m.least < Infinity && m.top) put(cell, 'c', String(Math.round((m.least / m.top) * 100)));
        break;
      }
      case 'stance': {
        m.track.push([a.pose.at.Hips[1] * a.pose.stretch, across(a, b, a.points.head)]);
        if (m.track.length > 240) m.track.shift();
        if (m.track.length >= 120 && every) {
          const span = k => Math.max(...m.track.map(x => x[k])) - Math.min(...m.track.map(x => x[k]));
          put(cell, 'hips', (span(0) * 100).toFixed(1));
          put(cell, 'head', (span(1) * 100).toFixed(1));
          if (m.plants.length >= 4) put(cell, 'pace', String(Math.round(((m.plants.length - 1) / (m.plants[m.plants.length - 1] - m.plants[0])) * 60)));
        }
        break;
      }
      case 'pendulum': {
        const l = m.landings || [];
        if (l.length >= 8 && every) {
          const gaps = l.slice(-13).slice(1).map((x, i, all) => x.t - (i ? all[i - 1].t : l.slice(-13)[0].t)),
            mean = gaps.reduce((s, g) => s + g, 0) / gaps.length,
            sd = Math.sqrt(gaps.reduce((s, g) => s + (g - mean) ** 2, 0) / gaps.length);
          put(cell, 'a', (mean * 6).toFixed(2));
          put(cell, 'b', (sd / mean).toFixed(2));
        }
        break;
      }
      case 'inout':
      case 'stalk':
      case 'side': {
        const f = feet();
        if (m.w0 === undefined && cell.t > 0.15) m.w0 = f.w;
        if (m.w0 !== undefined) {
          m.wMin = Math.min(m.wMin ?? 9, f.w / m.w0);
          if (f.x < -0.02) m.crossed = true;
        }
        if (every && m.wMin !== undefined) (put(cell, 'a', String(Math.round(m.wMin * 100))), put(cell, 'b', m.crossed ? '있음' : '없음'));
        break;
      }
      case 'circle':
      case 'turn': {
        const off = Math.abs(wrap(Math.atan2(b.x - a.x, b.z - a.z) - a.yaw)) * (180 / Math.PI);
        if (cell.t > 0.3) m.faceMax = Math.max(m.faceMax || 0, off);
        if (every && m.faceMax !== undefined) put(cell, 'a', String(Math.round(m.faceMax)));
        break;
      }
      case 'dash': {
        const y = a.pose.at.Hips[1] * a.pose.stretch;
        if (m.dashAt === undefined) m.y0 = m.y0 === undefined ? y : m.y0 + (y - m.y0) * 0.05;
        else {
          const d = y - m.y0;
          if (Math.abs(d) > Math.abs(m.dy || 0)) m.dy = d;
          if (m.free === undefined && !a.action) m.free = cell.t - m.dashAt;
        }
        if (every && m.dy !== undefined) put(cell, 'a', `${m.dy > 0 ? '+' : ''}${(m.dy * 100).toFixed(1)}`), m.free !== undefined && put(cell, 'b', String(Math.round(m.free * 1000)));
        break;
      }
      case 'stepjab': {
        // the nearest lead foot coming down to the jab landing, before or after it (after: the jab came first)
        const l = (m.landings || []).filter(x => x.foot === 'L');
        if (m.jabAt !== undefined && l.length && (cell.t - m.jabAt > 0.4 || m.done)) {
          if (!m.done) {
            const near = l.reduce((best, x) => (Math.abs(x.t - m.jabAt) < Math.abs(best.t - m.jabAt) ? x : best));
            put(cell, 'a', `${m.jabAt - near.t >= 0 ? '+' : ''}${Math.round((m.jabAt - near.t) * 1000)}`);
            m.done = true;
          }
        }
        break;
      }
      case 'pull':
        if (m.gap0 !== undefined && !a.action && m.after === undefined) (m.after = Math.hypot(b.x - a.x, b.z - a.z) - m.gap0), put(cell, 'a', `${m.after >= 0 ? '+' : ''}${(m.after * 100).toFixed(1)} cm`);
        break;
      case 'duck': {
        // how long he could not see him: his head bowed more than fifteen degrees further than it is in his guard
        const H0 = a.pose.at.Head,
          N = a.pose.at.Neck1,
          bow = Math.atan2(Math.hypot(H0[0] - N[0], H0[2] - N[2]), H0[1] - N[1]) * (180 / Math.PI);
        if (!a.action) m.bow0 = bow;
        else if (a.action.name === 'duck' && m.bow0 !== undefined) m.duck = (m.duck || 0) + (bow - m.bow0 > 15 ? DT : 0);
        if (!a.action && m.duck !== undefined && !m.said) (put(cell, 'a', String(Math.round(m.duck * 1000))), (m.said = true));
        break;
      }
      case 'roll':
        if (a.action && a.action.name === 'roll') m.roll = a.action.t;
        else if (m.roll !== undefined && !m.said) (put(cell, 'a', String(Math.round(m.roll * 1000))), (m.said = true));
        break;
      case 'parry': {
        // how far the gloves go out from his face to meet it
        const reach = Math.max(...['L', 'R'].map(k => Math.hypot(...a.points[k].map((v, i) => v - a.points.head[i]))));
        if (!a.cover) m.rest = reach;
        else if (m.rest !== undefined) m.reach = Math.max(m.reach || 0, reach - m.rest);
        if (every && m.reach !== undefined) put(cell, 'a', (m.reach * 100).toFixed(1));
        break;
      }
      case 'block': {
        // how long until the glove that was hit is back where it was on his face
        const dist = k => Math.hypot(...a.points[k].map((v, i) => v - a.points.head[i]));
        if (!m.blocked) m.gloveRest = { L: dist('L'), R: dist('R') };
        else if (m.back === undefined && cell.t - m.blocked.t > 0.03) {
          const k = Object.keys(m.blocked.base).reduce((x, y) => (Math.abs(dist(y) - m.blocked.base[y]) > Math.abs(dist(x) - m.blocked.base[x]) ? y : x));
          if (Math.abs(dist(k) - m.blocked.base[k]) < 0.015 || cell.t - m.blocked.t > 0.8) (m.back = cell.t - m.blocked.t), put(cell, 'b', String(Math.round(m.back * 1000)));
        }
        break;
      }
      case 'guard':
        if (a.cover) {
          const g = Math.hypot(...a.points.L.map((v, i) => v - a.points.R[i])) - 0.2;
          m.gap = m.gap === undefined ? g : m.gap + (g - m.gap) * 0.1;
        }
        if (every) {
          if (m.gap !== undefined) put(cell, 'b', Math.max(0, m.gap * 100).toFixed(1));
          if (m.x0) put(cell, 'a', (Math.hypot(a.x - m.x0[0], a.z - m.x0[1]) * 100).toFixed(1));
        }
        break;
      case 'moving': {
        // where he ends (centre to centre), and on the way in how low his head went; or the angle he ends at, seen from the
        // other man, off where he started
        if (a.action && a.action.name === entry.move) {
          m.going = true;
          m.low = Math.min(m.low ?? 9, a.points.head[1]);
          if (m.a0 === undefined) m.a0 = Math.atan2(a.z - b.z, a.x - b.x);
        } else if (m.going && !m.said) {
          m.said = true;
          put(cell, 'a', Math.hypot(a.x - b.x, a.z - b.z).toFixed(2));
          put(cell, 'b', entry.move === 'duckIn' ? (m.low * 100).toFixed(0) : String(Math.round(Math.abs(wrap(Math.atan2(a.z - b.z, a.x - b.x) - m.a0)) * (180 / Math.PI))));
        }
        break;
      }
      case 'rung':
        // (the most the knees bend, either of them: the inside uppercut's spring)
        if (item.knee && a.action && a.action.chain && a.pose.knee) m.knee = Math.max(m.knee || 0, ...['L', 'R'].map(k => (a.pose.knee[k] ? a.pose.knee[k].flex : 0)));
        if (item.knee && a.action && a.action.chain && m.knee) put(cell, 'knee', String(Math.round(m.knee)));
        if (m.press !== null && a.action && a.action.chain) {
          const guard = guardOf(entry.level),
            turn = Math.sign(MOVES[a.action.name].links.hips.yaw),
            d = wrap(lineAngle(a.pose, 'LeftLeg', 'RightLeg') - guard.hips);
          m.most = Math.max(m.most, (-turn * d * 180) / Math.PI);
          /* (right up close the hook lands before the hips are round past where they are in his guard: what its card says is
             how far they swung, from the wind-up to the contact) */
          if (item.id === 'hookIn' && !m.landed) (m.lo = Math.min(m.lo ?? d, d)), (m.hi = Math.max(m.hi ?? d, d)), (m.most = ((m.hi - m.lo) * 180) / Math.PI);
        }
        break;
    }
  }

  /* A row: its cards step together, so the same moment of the script is in all of them. A card that is replaying is not
     stepped (its time stands still); an exchange starts again, all of it, once every card has played its loop. */
  function stepRow(row) {
    const ex = row.cells[0].exchange;
    if (ex && row.cells.every(c => c.t >= c.entry.loop - 1e-9 && !c.replay.playing)) row.cells.forEach(reset);
    for (const cell of row.cells) if (!cell.replay.playing) tick(cell);
  }

  function theme() {
    // the canvas has no transparency: what it paints round the stages is the page's own colour
    const bg = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).map(Number);
    ground = new Float32Array([0, 1, 2, 3].flatMap(() => [bg[0] / 255, bg[1] / 255, bg[2] / 255]));
  }
  const onScreen = box => !(box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth || box.width < 8);
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000 || 0) * speed;
    last = now;
    const dpr = Math.min(devicePixelRatio || 1, 3),
      w = Math.max(1, Math.round(canvas.clientWidth * dpr)),
      h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) (canvas.width = w), (canvas.height = h);
    const grid = R.resize(h / Math.max(2, Math.round(dpr * 2.5))); // about two and a half screen pixels to an art pixel
    if (Math.round(now / 500) !== Math.round((now - 17) / 500)) theme();
    R.begin();
    for (const row of rows) {
      const boxes = row.cells.map(c => c.stage.getBoundingClientRect());
      if (!boxes.some(onScreen)) continue;
      row.acc += elapsed;
      let steps = 0;
      while (row.acc >= DT && steps++ < 6) (row.acc -= DT), stepRow(row);
      if (steps > 6) row.acc = 0;
      row.cells.forEach((cell, i) => {
        const box = boxes[i];
        // (a replay plays on in real time whether or not the row is being stepped, throwing again what its steps threw)
        if (cell.replay.playing) (cell.shown = cell.replay.next(elapsed) || null), again(cell, cell.replay.crossed);
        else cell.shown = null;
        if (cell.replayTag && !cell.replay.playing && !cell.replayTag.hidden) cell.replayTag.hidden = true;
        if (!onScreen(box)) return;
        draw(cell, box, dpr, grid, elapsed, Math.min(1, row.acc / DT));
      });
    }
    R.end({ hall: ground, ink });
    requestAnimationFrame(frame);
  }
  /* What a replay throws again as it comes to the steps that threw it: the blows' motes and sparks and the ripples, and the
     second ripple and the ring where a falling man came down, into a set of its own (so that what the live bout threw stays
     as it was, to go on from when the replay is over). The first step of a replay starts it afresh. */
  function again(cell, crossed) {
    if (!crossed.length) return;
    if (!cell.again) {
      const set = () => {
        const f = createFx();
        return { fx: f, mesh: R.mesh(f.rows, 0, true) };
      };
      cell.again = { sparks: set(), motes: [set(), set()], ripples: [null, null], ground: null };
    }
    const A = cell.again;
    if (cell.replay.started) (A.ripples = [null, null]), (A.ground = null);
    for (const step of crossed) {
      for (const e of step.events) {
        if (e.type === 'hit') (blow(A.motes[e.on].fx, e, step.men[e.on]), (A.ripples[e.on] = rippleOf(e, step.men[e.on])));
        else met(A.sparks.fx, e);
      }
      if (step.landed) {
        const { fall, landing } = step.landed;
        A.ripples[fall.on] = landRipple(fall, step.men[fall.on], landing);
        A.ground = groundOf(fall, landing);
      }
    }
  }
  function draw(cell, box, dpr, grid, elapsed, between) {
    // (live, between its last two steps; in a replay, what it shows, and what it throws again, on in its own time)
    const live = cell.replay.live(between),
      men = cell.shown ? cell.shown.men : live ? live.men : cell.bout.fighters,
      fx = cell.shown && cell.again ? cell.again : cell,
      time = cell.shown ? cell.replay.moved : elapsed,
      layers = [],
      shadows = [];
    men.forEach((f, i) => {
      R.packBones(boneMatrices(f.pose, bind, f.place, mats, 0), cell.bones[i]);
      shadows.push({ x: f.x + f.pose.at.Hips[2] * Math.sin(f.yaw), z: f.z + f.pose.at.Hips[2] * Math.cos(f.yaw), yaw: f.yaw, long: 0.3, wide: 0.24 });
    });
    cell.mesh.update(cell.fx.rows, cell.fx.update(cell.shown ? 0 : elapsed, shadows, 22));
    for (const m of cell.motes) m.mesh.update(m.fx.rows, m.fx.update(cell.shown ? 0 : elapsed));
    if (cell.again) for (const m of [cell.again.sparks, ...cell.again.motes]) m.mesh.update(m.fx.rows, m.fx.update(cell.shown ? time : 0));
    // (each man's ripple, held to the part it started from, and the ring through the canvas, on in the same time as the motes)
    const waves = men.map((f, i) => {
      const r = fx.ripples[i];
      if (!r) return null;
      r.age += time;
      return rippleRow(r, f) || (fx.ripples[i] = null);
    });
    if (fx.ground) fx.ground.age += time;
    const ring = groundRow(fx.ground) || (fx.ground = null);
    layers.push(
      { mesh: meshes.floor, palette: palettes[0], mask: 0.5, ground: ring },
      // (the shadows and the prints on the canvas ride the ring through it, never lit by it)
      { mesh: cell.mesh, palette: palettes[0], mask: 0.6, ground: ring && [...ring.slice(0, 6), 0] },
      { mesh: cell.worn[0].mesh, bones: cell.bones[0], palette: cell.worn[0].palette, mask: 1, wave: waves[0], silhouette: 1 },
      { mesh: cell.worn[1].mesh, bones: cell.bones[1], palette: cell.worn[1].palette, mask: 1, wave: waves[1], silhouette: 2 },
      // (what a blow threw off each man is never seen over him: it shows first at his outline)
      ...(cell.shown && cell.again ? cell.again : cell).motes.map((m, i) => ({ mesh: m.mesh, palette: palettes[0], mask: 0.6, outside: i + 1 }))
    );
    if (cell.shown && cell.again) layers.push({ mesh: cell.again.sparks.mesh, palette: palettes[0], mask: 0.6 });
    const ease = 1 - Math.exp(-elapsed * 4),
      rect = { x: Math.round((box.left * dpr) / grid.scale), y: Math.round(((innerHeight - box.bottom) * dpr) / grid.scale), w: Math.round((box.width * dpr) / grid.scale), h: Math.round((box.height * dpr) / grid.scale) },
      [a, b] = men,
      // (an exchange is framed on the two of them, close; footwork on the boxer whose feet these are; or on the man the card
      // says: the eight bearings', on the man round whom the other goes)
      mine = cell.entry.view.on !== undefined ? 1 - cell.entry.view.on : cell.exchange ? 0.5 : 0.6,
      // (a knockdown's replay: cut to its own camera, closer, and pushed in a little as it goes; the live one waits as it was)
      view = cell.shown && cell.replay.view;
    if (!view) {
      cell.cam.target[0] += (a.x * mine + b.x * (1 - mine) - cell.cam.target[0]) * ease;
      cell.cam.target[2] += (a.z * mine + b.z * (1 - mine) - cell.cam.target[2]) * ease;
    }
    // far enough back that both men are in the picture from the feet up, whatever shape the window is
    // (or as much as the card asks for: the eight bearings' cards, seen from above)
    const [near, wide] = cell.entry.view.frame || (cell.entry.level ? [3.4, 2.1] : cell.exchange ? [3.3, 2.5] : [5.2, 3.6]);
    cell.cam.dist = Math.max(near, wide / (2 * Math.tan((19 * Math.PI) / 180) * (rect.w / rect.h)));
    const jolt = !cell.shown && cell.shake > 0.3 ? [Math.sin(cell.t * 97) * cell.shake, Math.cos(cell.t * 83) * cell.shake * 0.6] : null,
      camera = view ? { target: view.target, yaw: view.yaw, pitch: view.pitch, dist: distOf(view, cell.cam.dist, rect.w / rect.h, cell.replay.progress) } : cell.cam;
    R.cell(rect, { camera, layers, shake: jolt });
  }

  for (const button of document.querySelectorAll('[data-speed]'))
    button.addEventListener('click', () => {
      speed = Number(button.dataset.speed);
      for (const other of document.querySelectorAll('[data-speed]')) other.setAttribute('aria-pressed', String(other === button));
    });
  const toggle = document.getElementById('prints');
  toggle.addEventListener('click', () => {
    prints = !prints;
    toggle.setAttribute('aria-pressed', String(prints));
  });
  // (for looking at the page from a script: every row, or those of the items named, stepped on by so many seconds at once)
  globalThis.__catalog = { cells, rows, renderer: R, advance: (sec, only) => rows.filter(row => !only || only.includes(row.item.id)).forEach(row => { for (let i = 0; i < Math.round(sec / DT); i++) stepRow(row); }) };
  theme();
  document.getElementById('loading').hidden = true;
  requestAnimationFrame(frame);
}

load().then(start).catch(error => {
  console.error(error);
  document.getElementById('loading').textContent = '불러오지 못했습니다: ' + error.message;
});
