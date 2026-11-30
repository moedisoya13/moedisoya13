/* The recorded comparisons of the open-questions catalogue (open.html, src/open.mjs): each a short video of one build of
   the game, recorded beside the others of its group over the same frames, the same crop and the same size, so that the
   page can stand them side by side at one width on one clock. tools/openclips.mjs records them into docs/ref/open/.
     GROUPS  { [group id]: { say (one line: what is compared), scene (what was run), fps, frames, w, h (pixels of every
               clip of the group), clips: [{ id, say (the build's name on the card), file (docs/ref/open/<id>.webm),
               poster (docs/ref/open/<id>.jpg), patch (docs/ref/open/patches/<name>.patch, or null: this checkout),
               measure (one line of what was measured on this build, or '') }] } }
   A group with no clips yet is shown as waiting. */
export const GROUPS = {
  arm: { say: '체육복의 오른 팔뚝: 지금 / A 자세를 고침 / B 그릴 때만 앞으로', scene: '게임(index.html?auto&seed=7&wear=training, 1280×720)의 1030~1228프레임: 가드를 내린 채 잽, 옆걸음, 잽, 옆걸음, 끝에 가드를 올림. 두 선수 둘레로 자름. A는 자세가 바뀌어 시합이 조금 달리 흐름(플레이어 자리 최대 22 cm, 카메라도 조금)', fps: 20, frames: 67, w: 360, h: 400, clips: [
      { id: 'arm-now', say: '지금', file: 'docs/ref/open/arm-now.webm', poster: 'docs/ref/open/arm-now.jpg', patch: null, measure: '팔뚝이 보이는 몫 평균 0.27, 최소 0.00' },
      { id: 'arm-a', say: 'A 자세를 고침', file: 'docs/ref/open/arm-a.webm', poster: 'docs/ref/open/arm-a.jpg', patch: 'docs/ref/open/patches/arm-a.patch', measure: '팔뚝이 보이는 몫 평균 0.50, 최소 0.40' },
      { id: 'arm-b', say: 'B 그릴 때만 앞으로', file: 'docs/ref/open/arm-b.webm', poster: 'docs/ref/open/arm-b.jpg', patch: 'docs/ref/open/patches/arm-b.patch', measure: '팔뚝이 보이는 몫 평균 0.52, 최소 0.17' }
    ] },
  lean: { say: '로프에 기댐: 지금(약 7°) / 크게', scene: '링(index.html?auto&spar&seed=3, 1280×720, 상대는 서 있기만): 1초부터 3.2초 동안 뒤로 걸어 로프에 기대어(약 2.2초 눌림) 놓음, 45~330프레임. 옆에서 보는 게임 카메라, 그의 둘레로 자름', fps: 20, frames: 96, w: 380, h: 400, clips: [
      { id: 'lean-now', say: '지금', file: 'docs/ref/open/lean-now.webm', poster: 'docs/ref/open/lean-now.jpg', patch: null, measure: '상체가 곧게 서는 데까지(가드에서 7.4° 뒤로), 로프 눌림 9.6 cm' },
      { id: 'lean-more', say: '크게', file: 'docs/ref/open/lean-more.webm', poster: 'docs/ref/open/lean-more.jpg', patch: 'docs/ref/open/patches/lean-more.patch', measure: '8.1° 뒤로 젖힘(가드에서 15.5°), 로프 눌림 12.4 cm' }
    ] },
  tempo: { say: '스파링의 동작 사이 회복: 지금 / 줄임', scene: '스파링(spar.html, 390×844) 대련 #7, 종이 울린 뒤 첫 6초; 시합 화면과 네 줄 타임라인으로 자름. 대본을 빌드마다 다시 짜므로 첫 공방 뒤로는 다른 라운드', fps: 20, frames: 120, w: 390, h: 620, clips: [
      { id: 'tempo-now', say: '지금', file: 'docs/ref/open/tempo-now.webm', poster: 'docs/ref/open/tempo-now.jpg', patch: null, measure: '초당 기술 빨강 2.28 · 파랑 2.03, 가장 긴 틈 0.67초, 56.6초에 KO' },
      { id: 'tempo-fast', say: '줄임', file: 'docs/ref/open/tempo-fast.webm', poster: 'docs/ref/open/tempo-fast.jpg', patch: 'docs/ref/open/patches/tempo-fast.patch', measure: '초당 기술 빨강 2.88 · 파랑 1.75, 가장 긴 틈 0.82초, 58.6초에 KO' }
    ] }
};

/* (2026-11-30: the builds of the stopped stage-S work, side by side with what was before and what is merged; recorded by
   tools/opensheets.mjs from the catalogue's own scripts drawn on the contact-sheet page, a group's `sheet`; a clip's `build`:
   null this checkout, { commit }, or { patch } this checkout with one of docs/wip-2026-11-30/) */
const W = 'docs/wip-2026-11-30/',
  clip = (id, say, build, measure = '') => ({ id, say, file: `docs/ref/open/${id}.webm`, poster: `docs/ref/open/${id}.jpg`, patch: null, build, measure });
Object.assign(GROUPS, {
  'shift-top': { say: '타이슨 시프트(4L, 스트레이트를 막은 상대), 위에서 본 팔방: 다시 짜기 전 / 지금 / 다듬는 중', scene: '카드 shift@4m, 0.45~1.45초', sheet: { entry: 'shift@4m', from: 0.45, to: 1.45, fps: 20, q: 'bearing=1' }, fps: 20, frames: 21, w: 193, h: 186, clips: [
      clip('shift-top-before', '다시 짜기 전(두 걸음, 약 22°)', { commit: '7e6ba89' }),
      clip('shift-top-now', '지금(세 마디로 90°)', null),
      clip('shift-top-wip', '다듬는 중(낮게 · 한 번에 · 숏 어퍼, 미완성)', { patch: W + 'SS2.patch' })
    ] },
  'shift-side': { say: '타이슨 시프트(4L), 카드의 카메라: 다시 짜기 전 / 지금 / 다듬는 중', scene: '카드 shift@4m, 0.45~1.45초', sheet: { entry: 'shift@4m', from: 0.45, to: 1.45, fps: 20, q: '' }, fps: 20, frames: 21, w: 193, h: 186, clips: [
      clip('shift-side-before', '다시 짜기 전', { commit: '7e6ba89' }),
      clip('shift-side-now', '지금', null),
      clip('shift-side-wip', '다듬는 중(미완성)', { patch: W + 'SS2.patch' })
    ] },
  'wave-top': { say: '파도(4L), 위에서 본 팔방: 다시 짜기 전 / 지금(옆모습 뒷걸음질) / 다듬는 중(큰 뒤 튀기, 한 번에 1.5칸)', scene: '카드 wave@4m, 0.2~2.6초', sheet: { entry: 'wave@4m', from: 0.2, to: 2.6, fps: 15, q: 'bearing=1' }, fps: 15, frames: 37, w: 193, h: 186, clips: [
      clip('wave-top-before', '다시 짜기 전', { commit: '7e6ba89' }),
      clip('wave-top-now', '지금(뒷걸음질)', null),
      clip('wave-top-wip', '다듬는 중(큰 뒤 튀기, 미완성)', { patch: W + 'SW3.patch' })
    ] },
  'wave-side': { say: '파도(4L), 카드의 카메라: 다시 짜기 전 / 지금 / 다듬는 중', scene: '카드 wave@4m, 0.2~2.6초', sheet: { entry: 'wave@4m', from: 0.2, to: 2.6, fps: 15, q: '' }, fps: 15, frames: 37, w: 193, h: 186, clips: [
      clip('wave-side-before', '다시 짜기 전', { commit: '7e6ba89' }),
      clip('wave-side-now', '지금', null),
      clip('wave-side-wip', '다듬는 중(미완성)', { patch: W + 'SW3.patch' })
    ] },
  roll: { say: '숄더 롤 & 카운터(4L): 지금 / 다듬는 중(앞어깨 하나로 연속)', scene: '카드 rollCounter@4m, 0.2~1.6초', sheet: { entry: 'rollCounter@4m', from: 0.2, to: 1.6, fps: 20, q: '' }, fps: 20, frames: 29, w: 193, h: 186, clips: [
      clip('roll-now', '지금', null),
      clip('roll-wip', '다듬는 중(미완성)', { patch: W + 'SR.patch' })
    ] },
  leap: { say: '도약 훅(4D): N2 / 지금(N2b, 뒷발이 뜸)', scene: '카드 leapHook@4a, 0.3~1.0초', sheet: { entry: 'leapHook@4a', from: 0.3, to: 1.0, fps: 30, q: '' }, fps: 30, frames: 22, w: 193, h: 186, clips: [
      clip('leap-n2', 'N2(뒷발 끌림)', { commit: '0c52470' }),
      clip('leap-now', '지금(N2b)', null)
    ] }
});
