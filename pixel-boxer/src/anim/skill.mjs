/* How well a boxer does a thing. Every move has seven grades: five levels of skill, and at the top two of them two ways of
   being that good, clean (명) or dirty (암).
     1   입문      just started: the joints go in the wrong order, the arm before the body, the timing all over the place
     2   아마추어  out of the book: the order is right, but each joint waits for the one before to finish, so the pushes
                   do not add up, and the habits of a beginner are still there to see
     3   프로      the textbook, as the moves are written (moves.mjs): each joint takes over as the one below passes its peak
     4명 일류      clean and strong: each joint is already going before the one below peaks, the peaks arrive together at
                   the contact, nothing shows before it, and the hand is home again at once
     4암 일류      the same body, and dirty with it: a glove left over the face, a foot on the instep, where a referee
                   might not see them
     5명 전설      a legend of another era: no wind-up at all, the whole chain one movement, relaxed until the instant it
                   snaps, and back before the other man has seen it
     5암 전설      the same, and dirty the way only a man who has done it for twenty years can be: the foul folded so far into
                   the punch that it is part of it
   Clean is rhythm: a clean boxer's feet keep a beat you could dance to, and his punches are timed on it (or, a legend's,
   just off it, where the other man's beat is not). Dirty is the back-room fight: the beat is rubbed out, the feet drag and
   lurch, the head rolls low, and every punch has something else in it.
   None of this is a multiplier on damage. The grade changes how the joints fire and how the body is held, and the punch
   that comes out of that is whatever the physics makes it (phys/chain.mjs, game/bout.mjs): a beginner's punch is weaker
   and slower because of how it is thrown.

   A boxer's sheet of skills names a grade for each move, and one for his footwork (`stance`: the guard, the bounce, the
   head, the way he travels); whatever it leaves out is `all`, or a pro's.

   chain: what it does to the kinetic chain (see chain.mjs)
     order    which joints the throw starts with, and which each one hands on to: [start, next] (left out: the legs first,
              each joint to the one above), written for the five joints of the chain: the waist of a punch that turns it is
              put in by chain.mjs, set off with the trunk (or with the hips: the punch's chain.waist.from)
     early    a joint hands on once its push has dropped to this share of what it started with (0 is at its peak speed; more
              is sooner, so the next joint's push overlaps its own), a number for each joint, legs first
     lag      and then waits this many seconds more (a joint that hands on late), the same
     damp     how much each joint runs past its end and back: under the written 0.62 it snaps, over it it sags (one number
              for all of them, or one each: the trunk's is the recoil of the body, how it springs back off the turn)
     amp      how far each joint turns, times what is written: legs, hips, trunk, shoulder, elbow (and the waist as the trunk,
              unless a sixth number says; early, lag and damp the same)
     waist    the share of a punch's turn of the waist that his waist makes on its own, ahead of his chest (1 unless said):
              the rest his chest turns with itself, as one piece with it (a beginner turns all of a piece, an amateur
              mostly apart)
     coil     the wind-up, times what is written (a wind-up that sets the arm, a hook's or an uppercut's, never under 0.9 of
              it: that much is mechanics, not a tell); least: seconds of wind-up even a punch written with none has
     hold     seconds the punch stays out once it has got there (a dirty one stays for its foul)
     spent    out of an inside hook stopped by what it met, how far driven out his legs are taken up by the next punch of that
              hand, at the most, and still (0 unless said: from rest; game/bout.mjs begin)
     shown    how much of the wind-up's movement shows, times what is written (what sets the arm is always all there)
     back     how fast it comes home, times; backLag: how long each joint waits to start home, times
     firm     how solid the arm and the wrist are at the instant of contact: the share of the weight behind the fist that
              stays behind it (a beginner's give; a great puncher's are a little more than solid, the whole arm set)
     spring   a punch that comes up out of the knees (moves.mjs: chain.spring, the inside uppercut): { down: its wind-up, the
              way down into the knees, times what is written, in place of coil; pause: seconds held at the bottom before
              the legs let go (the spring broken); wait: he waits for his next foot to come down (half a beat at most) and
              goes down with the landing, the squash of it and the knees one movement }
   form: how the rest of the body is held while the punch goes (each 0 in the textbook unless said)
     guard    the other hand: dropped (1 is a beginner's, all the way to the chest), or kept tighter (negative)
     chin     up and out (1), or tucked (negative)
     over     leaning in after it, the weight over the front foot
     tell     the wind-up shown: the hand drawn back and the elbow out before it goes
     dirty    0 clean; 1 the punch's foul, done in the open (moves.mjs: foul), 2 the same, small, passed off as an accident
     lively   how much of the bounce goes on under the punch (the textbook's 0.35)
     dip      metres the hips sink into the knees as the hips fire (negative), on a raised cosine; late: seconds later than
              that; a beginner instead stands up out of it as the arm goes out (positive)
     drop     a foot that is in the air when the punch starts is put down at once (a drop step), and the body unfolds out of
              the dip as the trunk and shoulder go (st, a share of his height)
     sep      degrees the shoulders stay behind the hips as the hips turn (the stretch across the trunk: X-factor)
     off      metres the head is taken off the line of the punch by the time it lands (negative: it follows the fist onto the
              line); with: what moves it, 'trunk' (as the trunk turns), 'hips' (with the hips, before the glove has left
              the guard), 'legs' (first of all, with the legs and the wind-up)
     tuck     degrees the punching shoulder is turned in and the head tilted onto it, the shoulder up to the chin
     look     how much of a turn of the shoulders the eyes take back to stay on the other man (the textbook's 0.9)
     bend     degrees of side bend a hook or an uppercut is thrown with (the head going down to the side the weight goes to)
     exit     how he comes out of it: 'stumble' (off balance, the feet come together), 'flat' (back the way it went, then
              stands flat for a beat), null (back into the guard and the bounce), 'roll' (the head moved on, under, to the
              other side), 'angle' (that, and a step off to the side, turned back in)
     beat     where on his beat the punch lands: 'on' (the contact on a foot coming down), 'off' (halfway between two), or
              null (wherever it lands)
     level    the way down to a punch to the body (anim/body.mjs: lower; the table is above LEVEL, DOWN_*)
   vary: the tricks a press may turn into (a show-off's, 4암 and 5암 only: anim/show.mjs, choose): { jab, power: [[trick,
         chance], ...] }; the fouls (thumb, stomp) are two of them, and a dirty grade's punch is clean unless one comes up
   stance: how he stands and moves when he is not doing anything else (each 1, or 0, in the textbook unless said)
     bounce, hop, rock, lag   the bounce, the foot snapped off the canvas, the weight's pendulum, how much the head and the
              gloves ride the bounce behind the hips: times what is written
     knee     degrees the knees bend through, either way, bouncing on the spot (the textbook's 5.4: the hips go up and down
              with them; a beginner's are stiff, a legend's the most supple)
     accent   [lead, rear]: how deep the landing on each foot squashes (a strong beat and a weak one)
     swing    the share of a cycle the half beat that starts on the lead foot takes (0.5 is even)
     jitter   each half beat is this much longer or shorter than the last, at random (no beat to speak of)
     tempo    'phrase': the tempo changes through a phrase of sixteen half beats (and stops, once, dead)
     drag     how much of a step is a slide along the canvas instead of a lift off it
     flat     the heels stay down (no rise onto the balls of the feet)
     hips lean yaw gap shoulder   metres up, degrees forward, degrees square to the other man, metres between the feet
              (closer, negative), degrees the lead shoulder is hunched up
     guard    { y: metres the hands are held higher, apart: metres wider, elbow: how far out, chin: degrees down, lead:
              [x, y, z] the lead hand put out, loose: the hands let go soft }
     look     the eyes' share of a turn of the shoulders, as in form
     head     the head's own movement: { A: metres to either side, D: metres it dips passing the middle, T: half beats a
              swing to one side and back takes, beat: 'free' (its own time, seconds = T x 0.32), 'locked' (an end at each
              lead foot), 'phrase' (the legend's phrase), 'roll' (low and loose, free of the beat), level: { every: half
              beats (or seconds, free), depth: metres, lean: degrees } } | null
     travel   { cycle: the travelling beat, times; lean: degrees he leans into it, the body ahead of the feet; lurch: metres
              he carries on past when he stops; halting: how nearly each step comes to a stop }
     flourish 'nervous' (shifting his feet), 'clean' (the five), 'dirty' (the two) | null
     paw      metres the lead hand reaches out, now and then, to find the range (a heavy, dirty man's)
     travel also: order (the chance the wrong foot steps first), width (the share of his stance kept in the middle of a
              step: under 1, the feet come together), face (seconds his chest is behind the other man going round him),
              pivot (degrees he lets him get round before he turns, all at once)
     legend   a legend's movement (anim/legend.mjs, docs/moves-plan-4.md §12): the head and the knees part of the shape of
              going anywhere. null below 5. { beat: the bottom of each U, and the slip, on a foot coming down (clean) or
              not (dirty: loose); weave: [metres the head goes to either side of the middle as each foot comes down (a third
              of it the hips over the feet), metres it goes down under it on the knees]; deep: [every so many landings,
              metres down] (clean), deepLean: degrees of waist in a deep one; slip: metres the head goes outside as the
              lead foot lands stepping in; knee: degrees the knees stay bent going in; sway: degrees the trunk lies back as
              the rear foot lands stepping out; dash: { in: [knees, degrees, at the bottom; metres off to his right; knees
              left bent at the end], back: [degrees of sway, metres of the slip on landing], side: [metres down, seconds
              the U takes, metres across] }; loose (dirty): { off: half beats a U is off its landing, at most; size:
              [least, most] times; flip: the chance it goes the other way; skip: the chance a landing brings nothing; feint:
              the chance of a feint of the lead shoulder; shoulder: degrees of it } }
     show     a show-off's stance (anim/show.mjs, docs/moves-plan-4.md §5.1): null but at 4암 and 5암. { drop: [x, y, z] metres
              the lead hand is let down to the waist, swing: [metres it swings, a second, every: seconds between big swings (0:
              it never stops), big: times] (the rear hand stays where a guard's is, at the chin), lean: degrees leant back, chin: degrees
              the chin is pushed out, shoulder: degrees the lead shoulder is hunched up, roll: degrees it is turned in; taunt:
              the chance of a taunt { idle: every 16 half beats standing, evade: just after a punch has missed him, hit: just
              after one under 30 N·s has landed, hop: on the last hop moving away }, and long: how long a taunt lasts, times
              the plan's, size: how big (all but what a taunt writes whole: moves.mjs) }
   evade: how he gets his head out of the way (anim/evade.mjs; each 0 or 1 in the textbook unless said)
     flinch   seconds he flinches before anything of the evasion starts; wince: how much of a beginner's flinch shows (the
              gloves up in front of his own eyes, the head jerked back and turned away)
     out hold back   the going, the time out there and the way back, times what is written
     move     how far the head is taken, times what is written (the hips, trunk and head; the hands and feet are their own)
     delay    { head, trunk, hips, feet, hands }: seconds after the press each group of joints starts reading the curve
     scale    the same groups: how much of what is written each does
     pause    seconds held at each corner of a weave (a beginner's and an amateur's go in pieces)
     cut      when a punch may start out of it: 'end' (once it is over), 'return' (four fifths of the way back), 'clear' (from
              the moment the head is off the line)
     load     how much of the next punch's wind-up the evasion's end has done already (the hand it leaves wound up:
              evade.mjs LOADED), 0..1
     look lively   as in form, while it goes
     exit     how he comes out of it: 'stumble' (a foot put out to catch himself, the hands late), 'flat' (stands flat a
              beat), null, 'angle' (stepped off to the side and turned back in)
     beat     'on': the way back is over on a foot coming down (the animator times his beat to it)
     follow   seconds after the press he waits out there at most for the other man's arm to start home (0: he does not)
     cross    degrees the way back carries the head over to the other side, under a shallow U
     in low   metres a dirty man goes in toward him as he goes off the line, and stays down
     knee     a duck's and a weave's way down: { share: how much of the knees he uses, times the pro's (evade.mjs: WRITTEN,
              knee: the knees' share of the head going down in the pro's), depth: how far down the head goes, times the
              pro's }. A beginner's knees are stiff and he bows; a legend goes down on knees that were bent already
     just     metres: a great one's head goes no further than this clear of where the committed punch is going (0: as far
              as the move goes)
   cover: how he covers up (the guard, the block, the parry)
     arrive   seconds the gloves take to get most of the way into the guard (63%)
     hands body   channels added to the written guard (moves.mjs: cover) when it is up
     lively head look   the bounce, the head's own movement and the eyes, behind it
     meet     { scale, add }: the gloves put out to meet a punch (a parry), times what is written, and what is added
     block    { brace (how far a blocked punch drives the gloves in and the body back, times), open (metres the hands are
              knocked apart), settle (how quickly the guard is back, times), go (degrees the trunk turns away with the punch,
              and metres the head goes back, the instant before it lands: riding it), lean (degrees leant into it, braced),
              meet (metres the glove goes out to take it early, and degrees the shoulder rolls it off) }
     back     how quickly the parrying hand comes home, times; load, hand: the punch a parry leaves wound up, and which hand
              ('other', 'same'), q: how far the shoulder of that punch is already out
     cross    the cross-arm guard of the grades whose default loadout carries it (4암 and 5암), null elsewhere: nothing reads
              the guard off this any more. Whether a man holds one is his loadout's (game/techniques.mjs: crossArm; game/
              bout.mjs: crossOf), and the shape is his grade's from CROSS below, from 3 up (docs/moves-plan-5.md §4A.8)
     hammer   the same guard's parry, the rear fist hammered down on the glove coming in (CROSS[grade].hammer; block.push:
              metres the arm that took it drives on in, a legend's)
   dash: how he dashes (each 0 in the textbook unless said)
     upright  he does not sink into it (nor lean into it): stood up, the hands thrown open; rise: metres more he comes up
     prep     metres he stands up first, before he pushes
     drag     how much of it is a slide along the canvas; low: metres he stays down after it
     land     'stumble' | 'flat' | null | 'angle'; turn: degrees he lands turned; bend: metres the rear knee is bent on landing
     extra    seconds after it before he can do anything else
   entry: how he ducks in under the punches (moves.mjs: duckIn; each the textbook's unless said)
     waist    how much of the way down is the waist and not the knees (1: a bow, the knees all but stiff); look: degrees
              the eyes go down (to the canvas)
     seam     seconds he stops between going down and going in (two movements)
     step     metres the lead foot is lifted as it goes; stop: metres short of where it was going he stops (centre to
              centre, more than the textbook's); rise: seconds at which the head is up again (null: as written)
     angle    degrees he turns out to the side as he lands, on the way in (an angle taken off his line); pivot: degrees he
              turns on the ball of the lead foot at the end, round to the other man's side, and the metres he goes round
     load     how much of the wind-up of a punch thrown out of the end of it is done already (the knees left bent): 0..1
   away: how he gets out of range with the guard let go of (moves.mjs: hopPivot, hopCircle)
     hop      how much he bounces off his ankles (times the textbook's, which is 1.4 times his bounce on the spot); 0: he
              walks back flat on his heels
     drop     how far the hands are let down, times the textbook's (28 cm the lead, 24 the rear); 0: they stay up at his
              face; slide: they slide down without his meaning it
     pivot    degrees he pivots off the line (hopPivot)
     accent   a strong beat and a weak one in the hops (a clean great one's)
     shuffle  his feet change over once in the air in the middle hop (a legend's)
     jitter   the hops keep no beat, each this much longer or shorter (a dirty one's)
     upright  degrees further back the trunk is held than the textbook's; together: how far the feet come together, 0..1 */
import { LEVEL3 } from './body.mjs';
export const LEVELS = ['1', '2', '3', '4m', '4a', '5m', '5a'];

// the legs set the hips and the arm off together, and each goes its own way: the arm does not wait for the trunk, so it gets
// there before the body has turned behind it
const ARM_FIRST = [[0], { 0: [1, 3], 1: [2], 2: [], 3: [4], 4: [] }];

const TEXTBOOK_TRAVEL = { cycle: 1, lean: 0, lurch: 0, halting: 0, order: 0, width: 1, face: 0, pivot: 0 };
const TEXTBOOK_STANCE = {
  bounce: 1, knee: 5.4, hop: 1, rock: 1, lag: 1, accent: [1, 1], swing: 0.5, jitter: 0, tempo: null, drag: 0, flat: false,
  hips: 0, lean: 0, yaw: 0, gap: 0, shoulder: 0,
  guard: { y: 0, apart: 0, elbow: 0, chin: 0, lead: [0, 0, 0], loose: 0 },
  look: 0.9,
  head: { A: 0.022, D: 0, T: 4, beat: 'free' },
  travel: TEXTBOOK_TRAVEL,
  flourish: null,
  paw: 0,
  legend: null,
  show: null
};
const stance = more => Object.assign({}, TEXTBOOK_STANCE, more, { guard: Object.assign({}, TEXTBOOK_STANCE.guard, more.guard), travel: Object.assign({}, TEXTBOOK_STANCE.travel, more.travel) });
const TEXTBOOK_FORM = { guard: 0, chin: 0, over: 0, tell: 0, dirty: 0, lively: 0.35, dip: -0.015, late: 0, drop: false, sep: 3, off: 0.03, with: 'trunk', tuck: 0, look: 0.9, bend: 0, exit: null, beat: null };
const form = more => Object.assign({}, TEXTBOOK_FORM, more);
// (the pro's evasion is the curve as written: textbook marks it so that nothing re-times it at all)
const GROUPS0 = { head: 0, trunk: 0, hips: 0, feet: 0, hands: 0 },
  GROUPS1 = { head: 1, trunk: 1, hips: 1, feet: 1, hands: 1 };
const TEXTBOOK_EVADE = { textbook: true, knee: { share: 1, depth: 1 }, flinch: 0, wince: 0, out: 1, hold: 1, back: 1, move: 1, delay: GROUPS0, scale: GROUPS1, pause: 0, cut: 'return', load: 0.3, look: 0.9, lively: 0.35, exit: null, beat: null, follow: 0, cross: 0, in: 0, low: 0, just: 0 };
const evade = more => Object.assign({}, TEXTBOOK_EVADE, { textbook: false }, more, { delay: Object.assign({}, GROUPS0, more.delay), scale: Object.assign({}, GROUPS1, more.scale) });
const TEXTBOOK_COVER = { textbook: true, arrive: 1 / 22, hands: {}, body: {}, lively: 1, head: 1, look: null, meet: { scale: 1, add: {} }, block: { brace: 1, open: 0, settle: 1, go: null, lean: 0, meet: null }, back: 1, load: 0.3, hand: 'other', q: 0 };
const cover = more => Object.assign({}, TEXTBOOK_COVER, { textbook: false }, more, { meet: Object.assign({}, TEXTBOOK_COVER.meet, more.meet), block: Object.assign({}, TEXTBOOK_COVER.block, more.block) });
const TEXTBOOK_DASH = { upright: false, rise: 0, prep: 0, drag: 0, low: 0, land: null, turn: 0, bend: 0, extra: 0 };
const dash = more => Object.assign({}, TEXTBOOK_DASH, more);
const TEXTBOOK_ENTRY = { waist: 0, look: 0, seam: 0, step: 0.02, stop: 0, rise: null, angle: 0, pivot: [0, 0], load: 0.5 };
const entry = more => Object.assign({}, TEXTBOOK_ENTRY, more);
const TEXTBOOK_AWAY = { hop: 1, drop: 1, slide: false, pivot: 75, accent: false, shuffle: false, jitter: 0, upright: 0, together: 0 };
const away = more => Object.assign({}, TEXTBOOK_AWAY, more);

// a legend's movement (anim/legend.mjs): clean, on his beat; dirty, off it, never the same twice, a shoulder feinted in it
const LEGEND_CLEAN = { beat: true, weave: [0.07, 0.05], deep: [4, 0.085], deepLean: 4, slip: 0.07, knee: 10, sway: 5, dash: { in: [24, 0.04, 15], back: [8, 0.06], side: [0.11, 0.38, 0.05] }, loose: null };
const LEGEND_DIRTY = Object.assign({}, LEGEND_CLEAN, { beat: false, weave: [0.065, 0.055], deepLean: 0, loose: { off: 0.4, size: [0.5, 1.3], flip: 0.3, skip: 0.15, feint: 0.2, shoulder: 9 } });

/* a show-off's stance (anim/show.mjs, docs/moves-plan-4.md §5.1): the lead hand let down to the waist, swinging, leant back with
   the chin out and the lead shoulder up; a great dirty fighter big and blatant about it, a legend all but still and then one big
   swing, and his taunts the shorter and smaller (§5.4) */
const SHOW_4A = { drop: [0.03, -0.33, 0], swing: [0.06, 1.1, 0, 1], lean: 6, chin: 6, shoulder: 5, roll: 3, taunt: { idle: 0.3, evade: 0.25, hit: 0.2, hop: 0.6 }, long: 1.25, size: 1 };
const SHOW_5A = { drop: [0.02, -0.31, 0.01], swing: [0.012, 0.8, 2.6, 4], lean: 6, chin: 4, shoulder: 4, roll: 2, taunt: { idle: 0.15, evade: 0.4, hit: 0.3, hop: 0.4 }, long: 1, size: 0.75 };

/* The cross-arm guard (anim/show.mjs: crossGuard; docs/moves-plan-5.md §4A), the classic one (Archie Moore, Ken Norton,
   Foreman): the rear glove up at the chin, the lead forearm laid across the belly, side on behind the lead shoulder. The head
   is the rear glove's and the lead shoulder's, the body the lead forearm's. It is a technique a man carries or does not
   (game/techniques.mjs: crossArm; by default 4암 and 5암 carry it), and what it is like is his grade's, from 3 up:
     L R      [x, y, z, elbow]: each hand moved from where the textbook's covered guard holds it (moves.mjs: cover). The lead
              hand is locked to the chest as it is (`lock`: it is the trunk's, not the head's), laid across the belly, the
              elbow at the lead side; the rear one stays with the head, the glove at the chin
     pole     which way each elbow points, as the chest sees it (the lead one out and down at his side, the rear one down and in)
     lean chin turn   degrees forward, the chin down, the head turned to the rear hand's side, behind the lead shoulder
     close    [yaw, twist] degrees the trunk and the chest are turned further to his right: side on, the lead shoulder at him
     knee     degrees both knees bend further; shoulder: metres the lead shoulder is shrugged up, the chin behind it
     arrive   seconds the guard takes to get most of the way up (in place of his grade's cover.arrive)
     parry    what a guard put up fresh does with a jab: 'block' (it takes it, a pro's), 'meet' (his grade's parry, from the
              chin: the clean great ones'), 'hammer' (the rear fist brought down on it: hammer, the dirty great ones')
     ear      seconds after a lead hook starts (its wind-up) that the rear glove goes up and back to the ear, over 0.04 s (`to`,
              metres: back, up, out to his right: up past the temple, where a hook thrown down at a crouched man comes)
     sag      metres the lead forearm gives each time a blow lands on it, and is back in 0.3 s; lively, head: the bounce and the
              head's own movement under it, times (a clean great one's head keeps his beat, smaller: his chin stays down)
     counter  a punch to his body taken on his arms with it up (§4A.6): the counter it opens, the rear uppercut (right up
              close the inside one; further off, the short overhand: the rear glove goes straight over from his chin, the
              cross), `load` of its wind-up done already (the rear hand is at his chin, set); a pro's opens none
   A great dirty fighter's is the bigger and higher (the lead forearm the higher: less room under the rear glove), a legend's
   tighter and lower; a pro's is a great one's, the lead forearm a little lower, slower up, and nothing done with it but
   taking punches; the clean great ones hold the dirty ones' shapes and parry as they always do. */
const CROSS_4A = { L: [-0.2, -0.39, -0.1, 0], R: [0.05, -0.065, -0.005, -0.3], lock: 1, pole: { L: [1, -0.7, 0.4], R: [0.2, -1, 0.2] }, lean: 6, chin: 10, turn: -6, close: [-8, -6], knee: 6, shoulder: 0.05, arrive: 0.045, parry: 'hammer', ear: 0.09, to: [-0.1, 0.13, -0.07], sag: 0.02, lively: 1, head: 1, counter: { load: 0.3 } };
const CROSS_5A = Object.assign({}, CROSS_4A, { L: [-0.2, -0.425, -0.11, 0], R: [0.055, -0.05, -0.03, -0.3], lean: 7, chin: 12, close: [-6, -4], knee: 7, shoulder: 0.04, arrive: 0.035, ear: 0.05, sag: 0.01, head: 0.3, counter: { load: 0.7 } });
/* (the hammer: up to the cheekbone from the chin, and down onto the jab's line, a great dirty fighter's swung, a legend's the
   wrist let fall: { up, rise: metres up and seconds, down, fall: metres down and seconds, out: metres out in front as it
   comes down, across: to his left, back: seconds into the guard }) */
const HAMMER_4A = { up: 0.06, rise: 0.05, down: 0.25, fall: 0.07, out: 0.16, across: 0.12, back: 0.15 };
const HAMMER_5A = { up: 0.04, rise: 0.04, down: 0.1, fall: 0.06, out: 0.12, across: 0.1, back: 0.12 };
CROSS_4A.hammer = HAMMER_4A;
CROSS_5A.hammer = HAMMER_5A;
export const CROSS = {
  3: Object.assign({}, CROSS_4A, { L: [CROSS_4A.L[0], CROSS_4A.L[1] - 0.02, CROSS_4A.L[2], 0], arrive: 0.06, parry: 'block', hammer: null, ear: 0.12, sag: 0.04, lively: 0.5, counter: null }),
  '4m': Object.assign({}, CROSS_4A, { arrive: 0.04, parry: 'meet', hammer: null, head: 0.4 }),
  '4a': CROSS_4A,
  // (a legend's guard is held 2 cm lower all the time, skill.mjs stance.guard.y: his lead forearm is held up the more, level)
  '5m': Object.assign({}, CROSS_5A, { L: [CROSS_5A.L[0], CROSS_5A.L[1] + 0.035, CROSS_5A.L[2], 0], R: CROSS_5A.R, arrive: 0.03, parry: 'meet', hammer: null, head: 0.4 }),
  '5a': CROSS_5A
};
/* The shoulder roll (anim/show.mjs: shoulderRoll; docs/moves-plan-5.md §4A.4): at a cross coming at his head, in `set`
   seconds he lies back (`lean`), bends away to his right (`side`), sits on his rear leg (`knee`, and the hips `back` metres),
   shrugs the lead shoulder `shoulder` metres more into the punch's way and buries the chin behind it, the rear glove tucked
   in (`tuck`); and from `lag` seconds in he turns his chest further away (`turn`: [yaw, twist] degrees to his right, over
   `go` seconds), so that it is turning hardest as the punch meets the shoulder; held `hold`, and unwound over `home`. A
   great one's is the big roll, the lead forearm lifted `lift` metres off his belly as he goes (his left ribs open); a
   legend's turns less and quicker, as far as it has to. Only 4 and 5 have it, meaning it (game/techniques.mjs: rollCounter).
   (The plan's roll starts as the cross's shoulder fires; here that is about 25 ms before it lands, too late for anything, so
   the head has it start four frames or so before, as a slip does.)
   counter: the roll & counter (§4A.7), a power press meant as rollCounter once a punch has been rolled off the shoulder: the
   rear hook (right up close, the rear uppercut), the chest turned away behind the shoulder its wind-up, `load` of it done
   already (a great one's 0.7, a legend's all of it), and `wait` seconds of the weight coming forward off the rear leg before it
   goes (the rear foot onto its ball, the rear elbow up, the arm set): it lands 0.22 s (4) and 0.16 s (5) after the shoulder
   met the punch. The roll is let go of over `unwind` seconds as it does, and a dirty one goes in after it `in` metres. */
const ROLL_4 = { turn: [-10, -10], set: 0.05, lag: 0.03, go: 0.1, hold: 0.04, home: 0.16, lean: 6, side: -20, knee: [-8, 10], back: 0.02, shoulder: 0.05, chin: 6, lift: 0.06, tuck: [-0.05, -0.06], counter: { load: 0.7, wait: 0.135, unwind: 0.14, in: 0 } };
const ROLL_4A = Object.assign({}, ROLL_4, { counter: Object.assign({}, ROLL_4.counter, { in: 0.04 }) });
const ROLL_5A = Object.assign({}, ROLL_4, { turn: [-6, -7], go: 0.07, hold: 0.06, side: -18, lift: 0, tuck: [-0.02, -0.06], counter: { load: 1, wait: 0.1, unwind: 0.12, in: 0.06 } });
// (a clean legend stands taller in it, his head over his feet: he bends the further away to get his head behind the shoulder)
const ROLL_5M = Object.assign({}, ROLL_5A, { side: -22, tuck: [-0.05, -0.06], counter: Object.assign({}, ROLL_5A.counter, { in: 0 }) });
export const ROLL = { '4m': ROLL_4, '4a': ROLL_4A, '5m': ROLL_5M, '5a': ROLL_5A };

/* The cross counter (anim/over.mjs: the body; moves.mjs crossOver; game/bout.mjs: when it goes; docs/cross-counter-plan.md §3,
   §6.1; stage Y), the rear straight thrown over a jab as it comes, the head off inside it in the same movement, from 3 up
   (game/techniques.mjs crossCounter):
     wait     a great one and a legend wait for the jab's aim to be set before anything moves (pressed early, the punch waits
              for it: the bout's), a pro goes on the step he presses
     go       seconds the head takes to go off the line, his grade's slip's going (evade.out of the written 0.1 s): no quicker
     in low   metres a dirty man goes in toward him once the jab has gone by (anim/over.mjs), and down as he goes
     elbow    how much of the rear elbow's lift (re, 1 level with the shoulder) and of its pole (below) he puts in
     tuck     degrees the rear shoulder is turned in to the chin as the arm goes
     step     [across to his left, ahead] metres the lead foot is pushed on its ball as the weight comes onto it
     exit     how he comes out: 'back' (the way he came), 'low' (back and down to his left), 'stay' (the glove left on the face
              his grade's hold, and back from there), 'angle' (a half step off to his left, turned back in)
     head     how much of the slip's far point the head goes off by (1: all of it; a pro's a little less, the cross's own turn
              taking it on across at once, no quicker in a frame than his slip; a great one's a little further, his chain pulling
              it back onto the jab's way sooner; a dirty one's, in on him, less. This is how far a great one goes, as far as he
              has to: the plan's run-time stop at a margin (its `just`, as a slip's) is not built, each grade's share puts the jab's
              miss in its band from the middle of his window)
     out      metres the rear glove is taken out to his right as it goes up off his guard: the overhand's arc, how wide. How high
              it goes is not his grade's: it is read off the other man's arm, whatever it is doing (over.mjs overRaise, CLEAR),
              at the least RISE up
     lead     [x, y, z] metres the lead glove is put further out of the rear elbow's way as the head goes (a dirty man's, in on
              him: his rear elbow comes over where his lead glove is)
     pole     which way the rear elbow is pointed as the hand goes up, as the chest sees it (out, up, ahead; out mirrored to his
              right), turned up and in as the shoulder sends it (over.mjs POLE), his grade's way of bringing it over (the
              elbow is not read off the other man's arm: over.mjs overElbow) */
const OVER_3 = { wait: false, go: 0.1, in: 0, low: 0, elbow: 0.8, tuck: 3, step: [0.035, 0.05], exit: 'back', head: 0.95, out: 0.1, pole: [0.3, 0.9, 0] };
const OVER_4M = Object.assign({}, OVER_3, { wait: true, go: 0.07, elbow: 0.9, tuck: 4, exit: 'low', head: 1.15, out: 0.13, pole: [0.4, 0.9, 0.4] });
const OVER_4A = Object.assign({}, OVER_4M, { go: 0.075, in: 0.04, low: 0.01, step: [0.03, 0.07], exit: 'stay', head: 0.9, out: 0.1, lead: [0.06, 0, 0], elbow: 1, pole: [0.2, 0.9, 0.4] });
const OVER_5M = Object.assign({}, OVER_4M, { go: 0.055, elbow: 0.9, tuck: 6, exit: 'angle', head: 1.1, out: 0.22, lead: [0.06, 0, 0] });
const OVER_5A = Object.assign({}, OVER_5M, { go: 0.062, in: 0.08, low: 0.01, step: [0.03, 0.08], exit: 'stay', head: 0.9, out: 0.24, lead: [0.06, 0, 0], elbow: 1, pole: [0.3, 0.9, 0.4] });
export const OVER = { 3: OVER_3, '4m': OVER_4M, '4a': OVER_4A, '5m': OVER_5M, '5a': OVER_5A };

/* the tricks a show-off's press may turn into (anim/show.mjs: choose, docs/moves-plan-4.md §5.2), each button's, the table's
   bottom row first: [trick, chance] */
const VARY_4A = { jab: [['thumb', 0.2], ['flicker', 0.35]], power: [['pawUp', 0.15], ['pawDown', 0.25], ['collar', 0.3], ['elbow', 0.2], ['stomp', 0.3]] };
const VARY_5A = { jab: [['thumb', 0.15], ['flicker', 0.5]], power: [['pawUp', 0.2], ['pawDown', 0.3], ['collar', 0.3], ['elbow', 0.15], ['stomp', 0.25]] };

/* the elbow block (cover.low, docs/moves-plan-5.md §3.4; anim/body.mjs: coverLow): his guard up and a punch coming at his
   body, the elbow on that side is brought down over it `delay` seconds after he could have seen where it was going (from when
   the joint that steers it fired: game/bout.mjs; null: he never does), over `time` seconds: the glove `drop` metres down and
   `in` back toward him, so that the elbow comes down to his side, the trunk bent `side` degrees down over it and that knee
   `knee` degrees more. both: both arms, whatever is coming (he cannot tell which side it is), each glove drawn `mid` metres
   in toward the middle ([lead, rear], 0.1 each if left out: anim/body.mjs); turn: degrees the trunk turns off
   it as it comes, to take it glancing; after: metres both gloves are let down once a blow has landed on his body (his head
   left open). The textbook's is the pro's, and every guard's that does not say. Whoever holds the cross-arm guard (cover.cross
   on) does not bring an elbow down at all: his lead forearm is across his belly already (show.mjs); a dirty great one or
   legend without it brings it down as the clean one of his grade does, off the beat (docs/moves-plan-5.md §3.4, second
   edition) */
const LOW_1 = { delay: null, after: 0.12 };
/* (an amateur's both arms: his gloves are held together at his face, and drawn the whole 0.1 in toward the middle as they
   come down, each would go through the other's forearm: they come down all but straight, side by side, each forearm in front
   of its own side of his belly, his head as open as it was) */
const LOW_2 = { delay: 0.17, both: true, drop: 0.22, mid: [0.03, 0.02], in: 0.1, side: 0, knee: 6, time: 0.1, turn: 0, after: 0 };
const LOW_3 = { delay: 0.1, both: false, drop: 0.12, in: 0.1, side: 8, knee: 10, time: 0.1, turn: 0, after: 0 };
const LOW_4M = { ...LOW_3, delay: 0.07, drop: 0.06, turn: 4 };
const LOW_5M = { ...LOW_3, delay: 0.05, drop: 0.08, side: 12, time: 0.08 };
const LOW_4A = LOW_4M;
const LOW_5A = LOW_5M;
TEXTBOOK_COVER.low = LOW_3;

/* the way down to a punch to the body (form.level, docs/moves-plan-5.md §3.7; anim/body.mjs: lower, LEVEL3 the pro's): how far
   down (`depth`, times the punch's written level change, moves.mjs level), how much of it is the knees (`knee`, times; the
   waist bows for the rest), where the eyes go (`look`, degrees down), when it starts to show (`show`, seconds after the press),
   over how long (`down`, seconds; the punch's wind-up if not said), a stop at the bottom before the punch (`seam`), and how
   quickly he comes up out of it (`up`). A beginner bows to it, the knees stiff, his eyes on the belly he is going to hit (his
   other hand falls away as it does on every punch of his: form.guard); an amateur goes down, stops, and then throws (two
   movements); a pro goes down in his wind-up; a clean great one starts it as the punch at the head with the same hand would
   start (the first `show` of it is the same: the glove at head height) and keeps his eyes on the face, and so does a legend;
   a dirty one stands low already and goes down less. The way down is read by the man it is coming at from the moment it shows
   (game/bout.mjs: seen; anim/body.mjs: coverLow) */
const DOWN_1 = { depth: 0.65, knee: 0.4, look: 10, up: 0.35 };
const DOWN_2 = { depth: 0.87, knee: 0.6, seam: 0.05, up: 0.25 };
const DOWN_4M = { depth: 1.15, look: -3, show: 0.05 };
const DOWN_4A = { depth: 0.85 };
const DOWN_5M = { look: -3, show: 0.05 };
const DOWN_5A = { depth: 0.85, look: -3, show: 0.05 };
TEXTBOOK_FORM.level = LEVEL3;

/* the wave (anim/wave.mjs; docs/wave-rework-plan.md, first docs/moves-plan-5.md §4.1): a clean great one's and a clean
   legend's way round the other man, side on to him and walking backwards, the hands let down by his thighs, the head rising
   and falling over four half beats. Only 4명 and 5명 have it (`wave` on their lines); any other grade asked for it circles out.
     speed    metres a second round him (the plan's 1.8 and 2.2, and two centimetres a second more, so that what is measured of
              him going round is at least that: anim/wave.mjs waveTravel)
     half     seconds a half beat (one foot down to the next); swing: a legend's long half beat over his short one (1: even)
     air      seconds both feet are off the canvas before each comes down (the hop); stand: of a half beat at the least a foot
              is down before it leaves again
     lift     metres a foot in the air is up as it goes by the other; hop: as it leaves the canvas in the hop; kick: degrees
              its heel is kicked up on the way; heel: degrees his heels are up, on his toes; skim: [metres, metres up] the last
              of a foot's way in along the canvas, a centimetre off it (the slick back's slide)
     turn     { hips, chest: degrees side on from the line to the other man; waist: degrees it turns against the legs, a walk's;
              open: degrees the hips follow the way he really goes, out of the band and back }; upright, chin: degrees
     hands    { near, far }: [out, up, ahead] metres where the wrists hang by his thighs, as his chest sees it (up: as he stands;
              the near hand is the one on the near lane's side); sway: metres they swing with his steps; lag: seconds a legend's waist and hands are
              behind his feet
     head     the head's wave: { halves (half beats a wave), depth (metres down at the bottom), top (metres over his guard's
              height at the top) }
     mirror   turning side on the other way: { time (seconds his feet take to swap lanes), speed (of his speed, while they do),
              air (together, in the air: a legend's; or one after the other, squared up first), lift (seconds before he is up) }
     slick    the slick back: { eta: seconds before a punch would get there that he goes, side: degrees over to the side away
              from the other man, back: metres the hips go back over the far foot, knee: degrees of its knee, go, home: seconds,
              just: metres clear of a committed punch's way he goes, and no further }
     jab      how much of a jab's wind-up is done already thrown out of the wave (the hand comes up from where it hangs);
              load: and out of a slick back
     shoulder degrees of a lead shoulder feint; loose: a legend's, his own dice: { halves: [least, most] half beats a wave of
              his head's, depth: [least, most] metres, shoulder: the chance of a shoulder feint in one } */
const WAVE_4M = {
  speed: 1.82, half: 0.23, swing: 1, air: 0.095, stand: 0.3, lift: 0.06, hop: 0.015, kick: 6, heel: 14, skim: [0.06, 0.01],
  turn: { hips: -80, chest: -84, waist: 4, open: 6 }, upright: 12, chin: 4,
  hands: { near: [0.24, 0.88, 0.07], far: [0.25, 0.89, 0.07] }, sway: 0.05, lag: 0,
  head: { halves: 4, depth: 0.12, top: 0.01 },
  mirror: { time: 0.46, speed: 0.5, air: false, lift: 0 },
  slick: { eta: 0.2, side: 18, back: 0.13, knee: 16, go: 0.1, home: 0.15, just: 0.06 }, jab: 0.5, load: 0.5, shoulder: 0, loose: null
};
const WAVE_5M = Object.assign({}, WAVE_4M, {
  speed: 2.22, half: 0.22, swing: 1.15, air: 0.11, lift: 0.1, hop: 0.025, kick: 14, skim: [0.08, 0.01],
  turn: { hips: -80, chest: -84, waist: 6, open: 6 },
  hands: { near: [0.24, 0.87, 0.07], far: [0.25, 0.88, 0.07] }, sway: 0.08, lag: 1.5 / 60,
  head: { halves: 4, depth: 0.11, top: 0 },
  mirror: { time: 0.22, speed: 0.8, air: true, lift: 0.04 },
  slick: Object.assign({}, WAVE_4M.slick, { just: 0.03 }), load: 0.7, shoulder: 3, loose: { halves: [4, 6], depth: [0.09, 0.12], shoulder: 0.25 }
});

/* the down parry and counter (anim/clean.mjs: patDown; docs/moves-plan-5.md §4.2): a clean great one's and a clean legend's
   guard put up fresh as a technique of its own (game/techniques.mjs: parryDown, his head's to pick; it does not take the
   place of the parry he puts up otherwise). The rear glove goes out in front of his chin and comes down on the glove coming
   in; only a glove it comes down on is pressed down (game/bout.mjs), and the counter goes from the hand that pressed it, from
   where it is. Only 4명 and 5명 have it (`pat` on their lines).
     set      seconds the rear glove takes out to where it waits; at: [x, y, z] where that is (the rear hand's channels, from
              the open guard's: in front of his chin, above the line a glove comes in on); elbow: its elbow lifted out so (and
              so the elbow is up behind the cross thrown from there, over the jab he has pressed down)
     lead     [x, y, z] metres the lead glove is put back toward the temple, out of the way, as the guard comes up (a legend's
              less: his counter is that hand's jab, and a jab is not thrown from behind his ear)
     go       seconds before the glove coming in would be on it that it starts down (timed to the glove, and to the arm
              throwing it: game/bout.mjs patView)
     down     metres it comes down, over `fall` seconds, `out` metres on as it does (drawn in toward his chest, the elbow
              the pivot; a legend's the wrist only)
     hold     seconds it keeps the glove pressed down after it met it; back: seconds it takes home (after that, or once the
              punch it is thrown into is out)
     presses  the punches it presses down: a jab (4명), a jab or a cross (5명); anything else, a guard asked for it blocks
     counter  the punch it opens (bout.mjs: what a power punch is in the opening): 'cross' (the hand that pressed it, `load` of
              its wind-up done, waiting out `hold` first) or 'jab' (5명: the lead hand's jab at once, `jab` of its wind-up done
              (none: a legend's jab has none to do), and the pressing hand's cross, `load` of it done, pressed `follow`
              seconds after the contact)
     stun     seconds the man pressed down is tied up (moves.mjs: patted; he is not knocked back) */
const PAT_4M = { set: 0.04, at: [-0.005, 0.175, 0.15], elbow: 0.38, lead: [0.1, 0.04, -0.03], go: 0.06, down: 0.16, fall: 0.07, out: -0.12, hold: 0.14, back: 0.15, presses: ['jab'], counter: 'cross', load: 0.7, jab: 0, follow: 0, stun: 0.35 };
const PAT_5M = Object.assign({}, PAT_4M, { set: 0.035, lead: [0.06, 0.03, -0.05], down: 0.09, fall: 0.07, out: -0.06, hold: 0.18, presses: ['jab', 'cross'], counter: 'jab', load: 1, jab: 0, follow: 0.16 });

/* block and fire (anim/clean.mjs: fireBody; docs/moves-plan-5.md §4.3; game/techniques.mjs blockFire, his head's to pick): a
   clean great one's and a clean legend's counter off the elbow block. A hook to his body met by his elbow (or forearm) with
   his guard up, and a power press meant as it within `within` seconds of that: the arm that blocked it fires, from where the
   block left it (game/bout.mjs: fired).
     within   seconds after the block that the press is the technique's (after that, or with nothing blocked, the chain)
     inside   metres centre to centre inside which the rear hand's is the inside uppercut, the lead hand's the inside hook
     load     how much of the punch's wind-up and leg drive the crunch of the block has done already (phys/chain.mjs preload)
     wait     seconds the hand takes off his side before it goes: the blocked elbow brushing past his ribs, the fist turning
              over at his belt, the bend at his side starting to come out (on top of what is left of the wind-up)
     up, knee the knee on that side driven `knee` degrees straighter than his guard's over `up` seconds once it goes (the
              punch's own hips and trunk turn it through: moves.mjs upper); low: metres the fist is down at his belt as it
              waits
     other    the other glove kept to his temple all through ([x, y, z] metres from where his guard holds it)
     follow   seconds after the first lands that a legend's other hand's hook goes (null: it does not; the bout presses it,
              as a legend's cross after his down parry's jab) */
const FIRE_4M = { within: 0.25, inside: 0.74, load: 0.7, wait: 0.16, up: 0.2, knee: -4, low: 0.08, other: [0, 0.04, -0.08], follow: null };
const FIRE_5M = Object.assign({}, FIRE_4M, { load: 1, wait: 0.13, up: 0.15, follow: 0.07 });

/* the peek-a-boo shell (anim/clean.mjs: shellBody; docs/moves-plan-5.md §4.5; game/techniques.mjs shell, his head's to pick): a
   clean great one's and a clean legend's guard put up crouched. Down on both knees and over at the waist behind the gloves at
   his face, the forearms up and down: the jab, the cross and the hook go into his gloves, the liver hook onto his rear elbow,
   and the crouch is the wind-up of what he throws out of it. Only 4명 and 5명 have it (`shell` on their lines).
     down     seconds to get down into it (a sine's ease); up: to come up out of it once it is over (held while the punch he
              throws out of it is still wound up)
     knees    [lead, rear] degrees more of each knee; waist: degrees over at the waist; chin: degrees tucked; square: degrees
              turned to face him square (the lead shoulder drawn back)
     lead, rear   [x, y, z] metres on each glove's channels (x to his left), as far as he is in it: to his cheekbones
     elbow    how far out the elbows are lifted; pole: [out, down, back] where the elbows point (the chest's terms, out mirrored
              for the rear arm): down, under the gloves
     low      [x, y, z] metres more on the glove over a punch coming at his body (the rear for the liver, the lead for the
              ribs: his elbow block, anim/body.mjs coverLow, brought down to where they are now he is crouched); open: metres
              the hands are kept further apart than a guard's brings them together over the pit of his stomach (the gap
              there: a straight to it comes in between his elbows)
     cost     share of all his breath a second it takes to hold
     within   seconds after a punch has gone over him or into his gloves that a power press meant as it is his counter: the
              lead hook (the inside one inside `inside` metres), `load` of its wind-up done, waiting `wait` seconds; and the
              rear body uppercut pressed `follow` seconds after the hook has got there, `loadBody` of its wind-up done. chase:
              how far he goes in after the man his hook moves (as a dirty one goes in after anything that lands), for the body
              uppercut to reach him
     u        a legend's: metres his hips go down and back up in a shallow U while he holds it, once every `period` seconds;
              away: metres his head goes the other way from the hand of a punch thrown at him (null: neither) */
const SHELL_4M = { down: 0.18, up: 0.2, knees: [12, 15], waist: 14, chin: 0, square: 20, lead: [0.04, 0.04, -0.12], rear: [-0.05, 0.05, -0.08], elbow: 0, pole: [0.3, -1, 0], low: [-0.02, -0.14, -0.02], open: 0.3, chase: 0.7, cost: 0.015, within: 0.25, inside: 0.74, load: 0.7, wait: 0.05, follow: 0.03, loadBody: 0.7, u: null, period: 0.8, away: null };
const SHELL_5M = Object.assign({}, SHELL_4M, { down: 0.14, knees: [14, 17], load: 1, loadBody: 0.7, follow: 0.03, chase: 0.5, rear: [-0.08, 0.07, -0.1], u: null, away: 0.04 });

/* the Tyson shift (anim/shift.mjs; docs/shift-rework-plan.md, which takes the place of docs/moves-plan-5.md §4.4 for it;
   game/techniques.mjs shift, his head's to pick): a clean great one's and a clean legend's. The rear hand's straight, and with
   its shoulder the feet go round the other man two cells (90 degrees) to his lead-hand side in three movements: ① the rear
   foot walked through past the lead one, to come down outside the other man's lead foot (the stance changed over); ② the
   foot left behind brought round behind the new lead foot, the body turning on that foot's ball (the pivot), into the cell at
   his side; ③ the new lead foot one step further round as the lead hand's hook to the body (thrown like a rear hand's) winds,
   the other foot drawn in on its ball behind it; then the rear hand's uppercut out of the knees, and back round onto the lead
   foot. Only 4명 and 5명 have it (`shift` on their lines).
     with, off    when the rear foot leaves the canvas: as the straight's shoulder fires ('shoulder': the punch and the step one
                  movement), or once it has got there ('arrived'), and not before `off` seconds after the press
     steps        the three movements, in turn: [① the rear foot, ② the other, ③ the new lead foot], each { air: seconds
                  in the air, lift: metres it clears the canvas by at the most, wait: seconds after the one before is down
                  that it goes (the weight onto the foot that has come down), lag: how late the foot goes along its way
                  (eased over u^(1+lag): a long step's foot is not out past what his leg reaches before his body is) }
     path         where his centre is as each of the three comes down: [degrees round the other man from the line he faced him
                  on as it started (to his lead hand), metres centre to centre]; wherever the other man is as he goes, on a
                  smooth curve through them from where he started, and no further than `most` metres from there
     feet         where each foot comes down, [metres to his right, ahead] of where his centre is going, in the terms of facing
                  the other man from there: lead (the new lead foot, the right, as ② comes down: ① puts it there), trail (the
                  other, as ② comes down), third (the right, as ③ comes down) and drawn (the left, drawn in on its ball once
                  ③ is down, over `draw` seconds: it pushes the body hook from there)
     long         metres at the most between the balls of his feet as ①, ②, ③ come down and once it is drawn (no wider than
                  his legs take; the other foot's spot is brought in to it)
     press        degrees round him past which, ② down, the bout presses the body hook (the side cell's edge, 67.5, and its
                  margin): it is pressed by where he is, not by the clock; not there within `late` seconds of ③ coming down,
                  it is not pressed and he comes back round
     follow       metres his centre follows the other man on, once ③ is down, if he goes on back
     down         [from, to] seconds after the rear foot goes over which he goes down into the crouch (at once out of the shell);
                  knees: [left, right] degrees more; sink: metres the hips are let down besides; first: out of the shell,
                  { knees, sink } until the straight has got there (it is thrown from the shell's crouch); seat: [metres the
                  hips go back once he sets off, and more as ② goes]; waist: degrees over; square: degrees the hips are
                  turned, the stance changed over
     hand         [x, y, z] metres on each glove's channels (the other way for the right) as he goes in: drawn in to his chest
     pivot        degrees each foot is turned as the stance changes over, the right in the air in ①, the left in ② ([left,
                  right]); the foot down meanwhile turns on its ball with him
     upper        seconds after the hook got there that the uppercut gets there; upperGo: when it is pressed; load: how much of
                  the uppercut's wind-up the crouch has done
     shell        seconds shorter ① and ② each are out of the peek-a-boo shell, crouched already (the legs bent: the body hook
                  the sooner)
     back         seconds to come back round into his own stance (the lead foot round to the front past the rear, which turns
                  on its ball and is drawn as far as it must be, the lead foot `lift` metres off the canvas at the most), from
                  `backAt` seconds after the uppercut got there; end: [nearest, furthest] metres from the other man he ends;
                  turn: degrees further round him at the end (a legend's, outside the other man's lead side)
     read         a legend does not start it into a punch on its way at him (it would be a counter) */
const SHIFT_4M = { with: 'shoulder', off: 0, steps: [{ air: 0.19, lift: 0.02, wait: 0, lag: 1 }, { air: 0.18, lift: 0.02, wait: 0.02 }, { air: 0.1, lift: 0.02, wait: 0.01 }], path: [[34, 0.83], [72, 0.8], [90, 0.76]], feet: { lead: [0, 0.19], trail: [-0.15, -0.25], third: [0.05, 0.19], drawn: [-0.2, -0.24] }, long: [0.84, 0.6, 0.7, 0.55], press: 71.5, late: 0.15, most: 1.7, follow: 0.15, draw: 0.1, down: [0, 0.2], knees: [30, 34], first: { knees: [24, 28], sink: 0.05 }, sink: 0.11, seat: [0.11, 0], waist: 14, square: 26, hand: [-0.04, -0.08, -0.06], pivot: [60, 60], upper: 0.23, upperGo: 0.13, load: 0.7, shell: 0.03, back: 0.25, backAt: 0.02, lift: 0.025, end: [0.72, 0.8], turn: 0, read: false };
const SHIFT_5M = Object.assign({}, SHIFT_4M, { steps: [{ air: 0.18, lift: 0.015, wait: 0, lag: 1 }, { air: 0.17, lift: 0.02, wait: 0.015 }, { air: 0.08, lift: 0.02, wait: 0.01 }], path: [[36, 0.82], [76, 0.78], [90, 0.76]], long: [0.86, 0.6, 0.7, 0.55], down: [0, 0.16], upper: 0.2, upperGo: 0.12, load: 0.7, shell: 0.025, back: 0.18, backAt: 0, turn: 8, read: true });

/* The leaping hook (도약 훅: anim/leap.mjs; docs/leaping-hook.md §2.3; game/techniques.mjs leapHook, his head's to pick): down
   onto the knees, out of them forward off the ground with the lead hand's hook let go of by the last push, the feet down again
   under him in his own stance. A pro's (the coach's: he steps in rather than leaps, his rear foot kicking off only as the lead
   one comes down), a clean great one's and a dirty one's, and
   both legends' (`leap` on their lines); a beginner and an amateur have none (a press named so is the hook). Times are seconds
   after he starts down (the wait for his moment, `with`, left out).
     with, wait     when he starts down: 'step' and 'beat' on his next foot coming down (half a beat at most, wait), 'off' at
                    once, between his beats, 'roll' with his rolling head at its low on his lead side (wait at most)
     down, dip      seconds down into the crouch, and metres his hips go down (no more than 4.14 t^2: 1.3 g down, 2.4 to stop)
     lean, side     degrees he curls forward and bends to the lead side, down in it; hz, hx: metres his hips go ahead and to
                    his left (over the lead foot); hp: the eyes kept up on the other man
     coil           degrees the hips, the waist and the chest are wound to his left down in it (the hook's wind-up)
     hand           [x, y, z] metres the lead glove goes from the guard as he goes down (down by his hip: a dirty man's to his thigh)
     push           when the rear leg drives (the bottom of the crouch); fire: when the punch's chain fires (the lead leg's drive)
     rearOff, off   when the rear foot and the lead foot leave the canvas; land: when the lead foot comes down, rearLag after it
                    the rear. The rear foot kicks off the canvas in the drive at every grade (the user's answer, 2026-11-28):
                    before the lead foot leaves for those who leap off it, and, a pro's, who steps, the lead foot out first,
                    as the lead foot is coming down
     lift           [lead, rear] metres each foot clears the canvas by, at most (the rear: a clean great one's and legend's
                    3 to 3.5 cm, a dirty one's 2, a pro's 1.6)
     speed          metres a second his centre is going as the lead foot leaves the canvas (gathered evenly from the start)
     end            metres from the other man, centre to centre, that his centre stops at (the leap is set for it as the chain
                    fires, from where the other man is then and `read` of where he is going: the share of how fast he is
                    backing off, times 0.06 s); from: [nearest, furthest] metres he goes from (his head's band)
     load           how much of the next power punch's wind-up the knees he lands on have done, pressed within 0.15 s of the
                    lead foot coming down
     back           seconds after the lead foot comes down that he is back up in his guard */
const LEAP_3 = { with: 'step', wait: 0.32, down: 0.24, dip: 0.12, lean: 22, side: 4, hz: 0.05, hx: 0.03, hp: -6, coil: [10, 6, 4], hand: [0.06, -0.2, -0.04], push: 0.24, fire: 0.3, rearOff: 0.3, off: 0.24, land: 0.34, rearLag: 0.08, lift: [0.02, 0.016], speed: 1.6, end: 0.84, from: [1.1, 1.25], read: 0, load: 0, back: 0.44 };
const LEAP_4M = { with: 'beat', wait: 0.32, down: 0.15, dip: 0.085, lean: 20, side: 6, hz: 0.05, hx: 0.03, hp: -6, coil: [10, 10, 4], hand: [0.06, -0.24, -0.1], push: 0.15, fire: 0.2, rearOff: 0.205, off: 0.225, land: 0.325, rearLag: 0.03, lift: [0.04, 0.03], speed: 2.4, end: 0.7, from: [1.22, 1.45], read: 0.5, load: 0.5, back: 0.3 };
const LEAP_4A = Object.assign({}, LEAP_4M, { with: 'roll', wait: 0.2, dip: 0.06, lean: 20, side: 8, hand: [0.08, -0.26, -0.12], fire: 0.195, rearOff: 0.2, off: 0.22, land: 0.29, keep: 0.325, rearLag: 0.04, lift: [0.025, 0.02], speed: 2.7, end: 0.7, from: [1.23, 1.45], back: 0.34 });
const LEAP_5M = Object.assign({}, LEAP_4M, { with: 'off', wait: 0, down: 0.1, dip: 0.04, lean: 14, side: 6, hand: [0.05, -0.22, -0.1], push: 0.1, fire: 0.125, rearOff: 0.13, off: 0.15, land: 0.25, lift: [0.05, 0.035], speed: 2.6, end: 0.7, from: [1.18, 1.38], read: 1, load: 0.8, back: 0.26 });
const LEAP_5A = Object.assign({}, LEAP_5M, { with: 'roll', wait: 0.2, dip: 0.035, lean: 14, side: 8, hand: [0.08, -0.26, -0.12], rearOff: 0.13, off: 0.15, land: 0.217, keep: 0.25, rearLag: 0.04, lift: [0.025, 0.02], speed: 2.8, end: 0.7, from: [1.17, 1.37], back: 0.3 });

export const LEVEL = {
  1: {
    grade: 1, side: null, name: '입문', label: '1',
    chain: { order: ARM_FIRST, lag: [0.03, 0.03, 0, 0, 0], damp: 0.95, amp: [0.3, 0.45, 0.4, 1, 1], waist: 0, coil: 1.8, least: 0.08, back: 0.6, backLag: 2.4, firm: 0.75, spring: { down: 1.3 } },
    form: form({ guard: 1, chin: 1, over: 2.5, tell: 1, lively: 0, dip: 0.015, sep: 0, off: -0.02, with: 'trunk', look: 0.25, exit: 'stumble', level: DOWN_1 }),
    // stiff and square on, flat on his feet, the hands low and the chin up, his weight shifting about off the beat
    // (his knees locked: his hips as high as his legs will go with his feet still on the canvas)
    stance: stance({ bounce: 0, knee: 0, hop: 0, rock: 0.15, lag: 0, jitter: 0.12, flat: true, hips: 0.015, lean: -7, yaw: 10, gap: -0.04, guard: { y: -0.06, apart: 0.04, elbow: 0.25, chin: -6 }, look: 0.25, head: null, travel: { cycle: 1.35, lean: 6, lurch: 0.05, order: 0.5, width: 0.45, face: 0.3, pivot: 6 }, flourish: 'nervous' }),
    evade: evade({ knee: { share: 0.2, depth: 0.8 }, flinch: 0.07, wince: 1, out: 1.45, hold: 2, back: 1.6, move: 1.25, delay: { trunk: 0.05, hips: 0.05, feet: 0.05 }, pause: 0.12, cut: 'end', load: 0, look: 0.25, lively: 0, exit: 'stumble' }),
    cover: cover({ arrive: 0.11, hands: { ly: 0.075, lz: 0.01, lx: 0.02, rx: -0.02, le: 0.4, re: 0.4 }, body: { lean: -6, hw: 20, yaw: 15 }, lively: 0, head: 0, look: 0.25, meet: { add: { lz: 0.13, rz: 0.1, lx: 0.06, rx: -0.06, le: 0.5, re: 0.35, lean: -8, hw: 15 } }, block: { brace: 1.5, open: 0.06, settle: 0.4 }, back: 0.45, load: 0, low: LOW_1 }),
    dash: dash({ upright: true, land: 'stumble', extra: 0.35 }),
    // (a bow, the foot up high, short of where he meant to be, and up again at once; he walks back flat and upright, the
    // hands sliding down, the feet coming together)
    entry: entry({ waist: 0.75, look: 20, step: 0.08, stop: 0.12, rise: 0.2, load: 0 }),
    away: away({ hop: 0, drop: 0.45, slide: true, pivot: 0, upright: 6, together: 0.5 })
  },
  2: {
    grade: 2, side: null, name: '아마추어', label: '2',
    chain: { lag: [0.01, 0, 0, 0, 0], damp: 0.66, amp: [0.8, 0.8, 0.8, 1, 1], waist: 0.6, coil: 1.3, least: 0.035, back: 0.8, backLag: 1.5, firm: 0.86, spring: { down: 1.22, pause: 0.05 } },
    form: form({ guard: 0.4, chin: 0.35, over: 0.35, tell: 0.4, lively: 0.15, dip: -0.005, late: 0.05, sep: 0, off: 0, look: 0.6, exit: 'flat', level: DOWN_2 }),
    // a small, even bounce, all of a piece: the head and the gloves go up and down with the hips
    stance: stance({ bounce: 0.45, knee: 4, hop: 0.4, rock: 0.4, lag: 0.3, hips: 0.01, lean: -3, yaw: 4, guard: { y: 0.01, elbow: 0.1 }, look: 0.6, head: null, travel: { cycle: 1.15, halting: 0.7, width: 0.75, face: 0.08, pivot: 9 } }),
    evade: evade({ knee: { share: 0.55, depth: 0.85 }, flinch: 0.03, out: 1.3, hold: 1.2, back: 0.9, move: 1.15, delay: { head: 0.06, hips: 0.05, feet: 0.05 }, pause: 0.04, cut: 'end', load: 0, look: 0.6, lively: 0, exit: 'flat' }),
    cover: cover({ arrive: 0.07, hands: { ly: 0.025, lx: -0.012, rx: 0.012, le: 0.15, re: 0.15 }, body: { lean: -3 }, lively: 0.45, head: 0, look: 0.6, meet: { add: { ry: -0.08, rz: 0.04, re: 0.2 } }, block: { brace: 1.2, settle: 0.6 }, back: 0.65, load: 0, low: LOW_2 }),
    dash: dash({ prep: 0.02, land: 'flat', extra: 0.32 }),
    // (down, and then in: two movements; small hops with the hands stuck at his face, and half a pivot)
    entry: entry({ waist: 0.3, seam: 0.05, step: 0.04, load: 0 }),
    away: away({ hop: 0.5, drop: 0, pivot: 45 })
  },
  3: {
    grade: 3, side: null, name: '프로', label: '3', leap: LEAP_3,
    chain: {},
    form: form({}),
    // the textbook's bounce, and the head starting to move: off the line and back, in its own time
    stance: stance({}),
    evade: TEXTBOOK_EVADE,
    cover: TEXTBOOK_COVER,
    dash: TEXTBOOK_DASH,
    entry: TEXTBOOK_ENTRY,
    away: TEXTBOOK_AWAY
  },
  '4m': {
    grade: 4, side: 'm', name: '일류 · 명', label: '4명', wave: WAVE_4M, pat: PAT_4M, fire: FIRE_4M, shell: SHELL_4M, shift: SHIFT_4M, leap: LEAP_4M,
    /* (his waist turns as far as it is written to and no further, the sixth of amp: what a great one turns further than a pro
       is his chest. Given his chest's too, the rear hook out of his roll (docs/moves-plan-6.md §3.3 N15) wound its waist far
       enough to knock his own lead glove out of its way faster than the audit allows, 3.7 m/s in a frame at rollCounter@4명) */
    chain: { early: [0.25, 0.25, 0, 0, 0], damp: [0.6, 0.6, 0.56, 0.6, 0.6], amp: [1.1, 1.15, 1.1, 1, 1, 1], coil: 0.55, shown: 0.65, back: 1.12, backLag: 1, firm: 1.08, spring: { down: 0.6, wait: true } },
    form: form({ guard: -0.3, chin: -0.5, lively: 0.5, dip: -0.03, drop: true, sep: 7, off: 0.07, with: 'hips', tuck: 4, look: 1, bend: 4, exit: 'roll', beat: 'on', level: DOWN_4M }),
    // strong and weak, the lead foot's landing the heavy one; the head an end on every lead foot, under in between
    stance: stance({ bounce: 1.15, knee: 6.2, lag: 1.1, accent: [1.3, 0.8], guard: { chin: 4 }, look: 1, head: { A: 0.045, D: 0.025, T: 4, beat: 'locked', level: { every: 8, depth: 0.07, lean: 5 } } }),
    evade: evade({ knee: { share: 1.1, depth: 1.05 }, out: 0.7, hold: 0.8, back: 0.6, move: 0.93, delay: { feet: 0.017, trunk: 0.017, head: 0.033 }, cut: 'clear', load: 0.7, look: 1, lively: 0.5, beat: 'on', cross: 5, just: 0.006 }),
    cover: cover({ arrive: 0.04, hands: { lx: -0.012, rx: 0.012, le: -0.08, re: -0.08 }, body: { hp: 3 }, look: 1, meet: { scale: 0.7, add: { hx: 0.03, twist: -5 } }, block: { brace: 0.8, go: [6, 0.04] }, back: 1.5, load: 0.7, hand: 'other', low: LOW_4M }),
    dash: dash({}),
    // (in at an angle, the eyes on him; the hops on the beat, strong and weak, the hands down to the waist)
    entry: entry({ angle: 15, load: 1 }),
    away: away({ accent: true, drop: 1.3 })
  },
  '4a': {
    grade: 4, side: 'a', name: '일류 · 암', label: '4암', vary: VARY_4A, leap: LEAP_4A,
    /* (his legs taken up 0.3 of the way driven out, at the most, after an inside hook stopped by what it met: spent; from
       rest, his long hook out of it landed a frame later and lighter than it did, in 40 of 224 moments; taken up as the hook
       left them, its elbow flipped round under the arm, 56 degrees in a frame, in 5 of 162 moments of the inside chain; and
       half driven out, 75 to 78 degrees in the first frame of its wind-up at a man side-stepping the other way, 82 of 280
       moments of a side-step sweep, the arm sent from his chest to beside his head in that frame) */
    chain: { early: [0.25, 0.25, 0, 0, 0], damp: [0.6, 0.6, 0.56, 0.6, 0.6], amp: [1.1, 1.15, 1.1, 1, 1, 1], coil: 0.55, shown: 0.65, back: 1.05, backLag: 1, firm: 1.08, hold: 0.1, spent: 0.3, spring: { down: 0.6, wait: true } },
    form: form({ guard: -0.2, chin: -0.4, over: 0.15, dirty: 1, lively: 0.5, dip: -0.03, drop: true, sep: 7, off: 0.07, with: 'hips', tuck: 4, look: 1, bend: 4, exit: 'roll', level: DOWN_4A }),
    // the beat rubbed out: low and heavy, the feet dragged and lurching, the head rolling low in its own time
    stance: stance({ bounce: 0.45, knee: 2.4, hop: 0.6, rock: 0.8, jitter: 0.25, drag: 0.6, hips: -0.03, travel: { width: 0.95, face: 0.1, pivot: 8 }, look: 1, head: { A: 0.055, D: 0.04, T: 4, beat: 'roll', level: { every: 2.6, depth: 0.08, lean: 5 } }, show: SHOW_4A }),
    evade: evade({ knee: { share: 1.1, depth: 1.05 }, out: 0.75, hold: 0.8, back: 0.8, move: 0.95, delay: { feet: 0.017, trunk: 0.017, head: 0.033 }, cut: 'clear', load: 0.7, look: 1, lively: 0.3, in: 0.04, low: 0.02, just: 0.008 }),
    cover: cover({ arrive: 0.045, cross: CROSS_4A, hammer: HAMMER_4A, look: 1, meet: { scale: 0.7, add: { hx: 0.03, twist: -5 } }, block: { brace: 0.6, settle: 1.2 }, back: 1.5, load: 0.7, hand: 'other', low: LOW_4A }),
    dash: dash({ drag: 1, low: 0.02, extra: 0.16 }),
    entry: entry({ angle: 15, load: 1 }),
    away: away({ jitter: 0.25, drop: 1.2 })
  },
  '5m': {
    grade: 5, side: 'm', name: '전설 · 명', label: '5명', wave: WAVE_5M, pat: PAT_5M, fire: FIRE_5M, shell: SHELL_5M, shift: SHIFT_5M, leap: LEAP_5M,
    chain: { early: [0.4, 0.4, 0, 0, 0], damp: [0.6, 0.6, 0.5, 0.6, 0.6], amp: [1.15, 1.25, 1.18, 1, 1], coil: 0.2, shown: 0.55, back: 1.15, backLag: 1, firm: 1.2, spring: { down: 0.4 } },
    form: form({ guard: -0.4, chin: -0.6, lively: 0.7, dip: -0.04, drop: true, sep: 11, off: 0.1, with: 'legs', tuck: 6, look: 1, bend: 6, exit: 'angle', beat: 'off', level: DOWN_5M }),
    // the lightest feet: a swung beat, a phrase that quickens, stops dead and breaks out into something
    // (and going anywhere, the head and the knees are the shape of it, on his beat: a slower travelling beat, room for a U)
    stance: stance({ bounce: 1.1, knee: 7.7, hop: 1.3, rock: 1.1, lag: 1.25, swing: 0.58, tempo: 'phrase', guard: { y: -0.02, loose: 1 }, look: 1, head: { A: 0.045, D: 0.025, T: 4, beat: 'phrase', level: { depth: 0.07, lean: 5 } }, flourish: 'clean', travel: { cycle: 1.9 }, legend: LEGEND_CLEAN }),
    evade: evade({ knee: { share: 1.15, depth: 1.1 }, out: 0.55, hold: 0, back: 0.6, move: 0.9, delay: { trunk: 0.017, head: 0.033 }, cut: 'clear', load: 1, look: 1, lively: 0.7, follow: 0.3, exit: 'angle', just: -0.008 }),
    cover: cover({ arrive: 0.03, hands: { ly: -0.02, lx: 0.015, rx: -0.015 }, look: 1, meet: { scale: 0.45, add: { hx: 0.04, twist: -8 } }, block: { brace: 0.7, settle: 1.5, meet: [0.04, 12] }, back: 1.8, load: 1, hand: 'same', q: 0.3, low: LOW_5M }),
    dash: dash({ land: 'angle', turn: 9, bend: 0.04 }),
    // (round on the ball of the lead foot at the end, at his side, wound up; a shuffle in the middle hop, the pivot one with
    // the hop)
    entry: entry({ pivot: [30, 0.12], load: 1 }),
    away: away({ shuffle: true, drop: 1.2 })
  },
  '5a': {
    grade: 5, side: 'a', name: '전설 · 암', label: '5암', vary: VARY_5A, leap: LEAP_5A,
    chain: { early: [0.4, 0.4, 0, 0, 0], damp: [0.6, 0.6, 0.5, 0.6, 0.6], amp: [1.15, 1.25, 1.18, 1, 1], coil: 0.25, shown: 0.55, back: 1.12, backLag: 1, firm: 1.2, hold: 0.08, spring: { down: 0.4 } },
    form: form({ guard: -0.3, chin: -0.5, over: 0.1, dirty: 2, lively: 0.7, dip: -0.04, drop: true, sep: 11, off: 0.1, with: 'legs', tuck: 6, look: 1, bend: 6, exit: 'angle', level: DOWN_5A }),
    // lower still and always rolling, the lead shoulder up and the lead hand in his eyes, the beat nowhere
    stance: stance({ bounce: 0.35, knee: 1.9, hop: 0.5, rock: 0.8, lag: 1.1, jitter: 0.25, drag: 0.7, hips: -0.04, show: SHOW_5A, travel: { width: 0.95, face: 0.1, pivot: 8, cycle: 1.9 }, look: 1, head: { A: 0.06, D: 0.05, T: 4, beat: 'roll', level: { every: 1.9, depth: 0.08, lean: 5 } }, flourish: 'dirty', legend: LEGEND_DIRTY }),
    evade: evade({ knee: { share: 1.15, depth: 1.1 }, out: 0.62, hold: 0, back: 0.73, move: 0.92, delay: { trunk: 0.017, head: 0.033 }, cut: 'clear', load: 1, look: 1, lively: 0.3, follow: 0.3, in: 0.06, low: 0.02, just: 0.015 }),
    cover: cover({ arrive: 0.035, cross: CROSS_5A, hammer: HAMMER_5A, look: 1, meet: { scale: 0.45, add: { hx: 0.04, twist: -8 } }, block: { brace: 0.6, lean: 4, settle: 1.2, push: 0.04 }, back: 1.8, load: 1, hand: 'other', low: LOW_5A }),
    dash: dash({ drag: 1, low: 0.02 }),
    entry: entry({ pivot: [30, 0.12], load: 1 }),
    away: away({ jitter: 0.25, drop: 1.2 })
  }
};
for (const [id, level] of Object.entries(LEVEL)) level.id = id;

// the grade a boxer throws a move at: his sheet of skills names one for the move, or for everything, or he is a pro (a sheet
// may hold a grade itself, as well as a grade's name: a measurement made on a grade with something held still, say)
export const levelOf = (skills, move) => {
  const named = skills && (skills[move] || skills.all);
  return (typeof named === 'object' ? named : LEVEL[named || '3']) || LEVEL[3];
};
