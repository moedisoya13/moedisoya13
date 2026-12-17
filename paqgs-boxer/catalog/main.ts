// The catalogue of changes (tools/catalog/build.mjs builds its data): each item's variants played side by side by the
// game's own runtime (src/splat.ts, src/rig.ts), one camera and one frame for all; frame-by-frame angles; and a verdict
// per variant (adopt, hold, redo, a note) kept in the page's store (the artifact's `db`, collection `verdicts`, one
// document per item and variant), which is read back before the next round of work.
import * as THREE from 'three';
import { loadMeshSplats } from '../src/splat';
import { Rig } from '../src/rig';

type MetricKey = 'armL' | 'armR' | 'waist';
interface Per {
  clip: string; splats: string; v: number; frames: number; fps: number;
  events: { t: number; name: string; type: string }[];
  blows: { name: string; hand: string; from: number; lands: number; fastest: number; path: number; elbow: number }[];
  said: Record<string, number> | null;
  metrics: Record<MetricKey, number[]>; most: Record<MetricKey, [number, number]>;
}
interface Variant { id: string; label: string; note: string; flag: Record<string, string>; grad: boolean; made: string | null; per: Record<string, Per> }
interface Item { id: string; title: string; date: string; commit: string; what: string; look: string; ask?: string; focus: [number, number] | null; view: string; fighters: string[]; variants: Variant[]; notes: string[] }
interface Catalog { built: string; commit: string; items: Item[]; sizes: Record<string, number> }
interface Clip { frames: { move: number[]; q: number[][] }[] }
interface Verdict { item: string; variant: string; verdict: string | null; memo: string; scene: { fighter: string; frame: number; view: string; mode: string }; at: string }

{
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  const VIEWS: Record<string, { label: string; yaw: number; pitch: number }> = {
    front: { label: '앞', yaw: 0, pitch: 6 }, q34: { label: '3/4', yaw: 38, pitch: 10 }, side: { label: '옆', yaw: -90, pitch: 6 },
    back: { label: '뒤', yaw: 180, pitch: 10 }, top: { label: '위', yaw: 180, pitch: 72 },
  };
  const MODES: [string, string][] = [['paint', '칠'], ['gray', '회색'], ['strain', '살 늘어남']];
  const SPEEDS = [0.25, 0.5, 1];
  const METRICS: [MetricKey, string][] = [['armL', '앞손(왼)이 어깨대 뒤로 간 각'], ['armR', '뒷손(오른)이 어깨대 뒤로 간 각'], ['waist', '허리 꼬임 (가슴 − 골반)']];
  const LIMIT = 45;
  const VERDICTS: [string, string][] = [['adopt', '✓ 채택'], ['hold', '‖ 보류'], ['redo', '↺ 다시']];
  const BLOW: Record<string, string> = { jab: '잽', cross: '크로스', hook: '훅' };
  const COLORS = ['--v1', '--v2', '--v3'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let cat: Catalog | null = null;
  const st = { item: '', fighter: '', frame: 0, playing: !reduced, speed: 0.5, loop: true, view: 'back', mode: 'paint', yaw: 180, pitch: 10, zoom: 1, hidden: [] as string[], drafts: {} as Record<string, string> };

  // ── loading, with the bytes counted (the runtime's loader fetches by URL: those already here are handed over) ──────────
  const got = new Map<string, ArrayBuffer>();
  const fetch0 = window.fetch.bind(window);
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const b = got.get(u);
    return b ? Promise.resolve(new Response(b.slice(0))) : fetch0(input, init);
  }) as typeof fetch;
  async function grab(url: string, tick: (n: number) => void) {
    const r = await fetch0(url);
    if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
    const rd = r.body.getReader(), parts: Uint8Array[] = [];
    let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tick(value.length); }
    let all = new Uint8Array(n), o = 0;
    for (const p of parts) { all.set(p, o); o += p.length; }
    if (url.endsWith('.b64.txt')) {                                     // (the splats' gzip, as text: back to bytes)
      const t = atob(new TextDecoder().decode(all).trim()), b = new Uint8Array(t.length);
      for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
      all = b;
    }
    got.set(url, all.buffer);
  }
  const BIN = '.bin.gz.b64.txt';                                         // (tools/catalog/build.mjs)
  const clips = new Map<string, Clip>();
  const loadedSplats = new Set<string>();

  // ── the renderer: one canvas, a pane per variant ─────────────────────────────────────────────────────────────────────
  const cv = $<HTMLCanvasElement>('cv'), stage = $('stage');
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setClearColor(0x8b8b8b);
  } catch (e) { fail('이 브라우저에서 WebGL을 열 수 없어 3D 화면을 그릴 수 없습니다.'); }

  interface Pane { v: Variant; per: Per; rig: Rig; scene: THREE.Scene; cam: THREE.PerspectiveCamera; centre: THREE.Vector3; shown: number; com: THREE.Object3D; ring: THREE.Object3D; line: THREE.Line }
  let panes: Pane[] = [];
  const rigs = new Map<string, Rig>();
  let dirty = true;

  /** the catalogue's own views of the runtime's material: grey, the skin's strain, and the discs held rigid (format 1) */
  function patch(mat: THREE.ShaderMaterial, grad: boolean) {
    const rep = (s: string, a: string, b: string) => { if (!s.includes(a)) throw new Error('셰이더에서 바꿀 자리를 찾지 못함: ' + a); return s.split(a).join(b); };
    let vs = mat.vertexShader, fs = mat.fragmentShader;
    vs = rep(vs, 'uniform float uScale;', 'uniform float uScale; uniform float uGrad; varying vec2 vS;');
    vs = rep(vs, 'skinWeight + skinGradU', 'skinWeight + skinGradU * uGrad');
    vs = rep(vs, 'skinWeight + skinGradV', 'skinWeight + skinGradV * uGrad');
    vs = rep(vs, 'vec4 wp = meshSplatWorld(M, au, av);', `vec4 wp = meshSplatWorld(M, au, av);
  { float r0 = uR * uScale; vec3 eu = au / (length(axU) * r0), ev = av / (length(axV) * r0);
    float a = dot(eu, eu), b = dot(eu, ev), c = dot(ev, ev), m = 0.5 * (a + c), d = sqrt(max(0.25 * (a - c) * (a - c) + b * b, 0.0));
    vS = vec2(sqrt(m + d), sqrt(max(m - d, 0.0))); }`);
    fs = rep(fs, 'uniform vec3 uKeyDir;', 'uniform vec3 uKeyDir; uniform float uMode; varying vec2 vS;');
    fs = rep(fs, 'vec3 col = toLinear(textureLod(uAtlas, vTex, 0.0).rgb);', `vec3 col = toLinear(textureLod(uAtlas, vTex, 0.0).rgb);
  if (uMode > 0.5) col = vec3(0.36);
  if (uMode > 1.5) { float rr = clamp((vS.x - 1.3) / 0.6, 0.0, 1.0), bb = clamp((0.8 - vS.y) / 0.4, 0.0, 1.0);
    col = mix(col, vec3(0.80, 0.05, 0.03), rr); col = mix(col, vec3(0.03, 0.15, 0.85), bb * (1.0 - rr)); }`);
    mat.vertexShader = vs; mat.fragmentShader = fs;
    mat.uniforms.uGrad = { value: grad ? 1 : 0 };
    mat.uniforms.uMode = { value: 0 };
    mat.needsUpdate = true;
  }
  function setMode(p: Pane) {
    const m = MODES.findIndex(([k]) => k === st.mode);
    (p.rig.mat.uniforms.uMode as { value: number }).value = m;
    (p.rig.mat.uniforms.uLit as { value: number }).value = m === 0 ? 0 : 1.3;
  }

  function floorOf(scene: THREE.Scene, c: THREE.Vector3) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.MeshBasicMaterial({ color: 0x7e7e7e }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(c.x, -0.003, c.z); scene.add(disc);
    const grid = new THREE.GridHelper(3, 12, 0x6e6e6e, 0x747474); grid.position.set(c.x, -0.002, c.z); scene.add(grid);
  }
  function comMarks(scene: THREE.Scene) {
    const red = 0xd7263d;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.028, 0.045, 32), new THREE.MeshBasicMaterial({ color: red, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; scene.add(ring);
    const com = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), new THREE.MeshBasicMaterial({ color: red, depthTest: false }));
    com.renderOrder = 10; scene.add(com);
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: red, depthTest: false, transparent: true, opacity: 0.7 }));
    line.renderOrder = 10; scene.add(line);
    return { com, ring, line };
  }

  const tmp = new THREE.Vector3();
  function poseTo(p: Pane, i: number) {
    if (p.shown === i) return;
    const f = (clips.get(p.per.clip) as Clip).frames[i];
    p.rig.frame(f.move, f.q);
    const c = p.rig.centreOfMass(tmp);
    p.com.visible = p.ring.visible = p.line.visible = !!c;
    if (c) {
      p.com.position.copy(c); p.ring.position.set(c.x, 0.001, c.z);
      p.line.position.set(c.x, 0, c.z); p.line.scale.set(1, c.y, 1);
    }
    p.shown = i;
  }

  function frames() { return Math.max(1, ...panes.map((p) => p.per.frames)); }
  function range(): [number, number] {
    const it = item(), n = frames();
    return st.loop && it?.focus ? [Math.min(it.focus[0], n - 1), Math.min(it.focus[1], n - 1)] : [0, n - 1];
  }

  /** the panes' grid: one row on a wide screen; two columns on a narrow one, each pane a little taller than wide */
  function layout() {
    const n = Math.max(1, panes.filter((p) => !st.hidden.includes(p.v.id)).length || (item()?.variants.length ?? 1) - st.hidden.length);
    if (stage.clientWidth >= 640) return { cols: n, rows: 1, h: 0 };
    const cols = Math.min(n, 2), rows = Math.ceil(n / cols);
    return { cols, rows, h: rows * Math.round((stage.clientWidth / cols) * 1.35) };
  }
  function shape() {
    const L = layout(), want = L.h ? `${L.h}px` : '';
    if (stage.style.height !== want) stage.style.height = want;
    const lab = $('labels');
    lab.style.gridTemplateColumns = `repeat(${L.cols},minmax(0,1fr))`; lab.style.gridTemplateRows = `repeat(${L.rows},minmax(0,1fr))`;
    dirty = true;
  }
  function draw() {
    if (!renderer) return;
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    const pr = renderer.getPixelRatio();
    if (cv.width !== Math.round(W * pr) || cv.height !== Math.round(H * pr)) renderer.setSize(W, H, false);
    renderer.setScissorTest(true);
    const show = panes.filter((p) => !st.hidden.includes(p.v.id)), L = layout(), pw = W / L.cols, ph = H / L.rows;
    const yaw = (st.yaw * Math.PI) / 180, pitch = (st.pitch * Math.PI) / 180;
    // (far enough that a fighter fits: 2.3 m tall and 1.4 m across, whatever the pane's shape; the zoom on top)
    const t = Math.tan((15 * Math.PI) / 180), dist = st.zoom * Math.max(1.15 / t, 0.7 / (t * (pw / ph)));
    show.forEach((p, i) => {
      poseTo(p, Math.min(Math.floor(st.frame), p.per.frames - 1));
      const x = (i % L.cols) * pw, y = H - (Math.floor(i / L.cols) + 1) * ph;
      renderer!.setViewport(x, y, pw, ph); renderer!.setScissor(x, y, pw, ph);
      p.cam.aspect = pw / ph; p.cam.updateProjectionMatrix();
      p.cam.position.set(p.centre.x + dist * Math.sin(yaw) * Math.cos(pitch), p.centre.y + dist * Math.sin(pitch), p.centre.z + dist * Math.cos(yaw) * Math.cos(pitch));
      p.cam.lookAt(p.centre);
      renderer!.render(p.scene, p.cam);
    });
    if (show.length < L.cols * L.rows) { const x = (show.length % L.cols) * pw, y = H - (Math.floor(show.length / L.cols) + 1) * ph; renderer.setViewport(x, y, pw, ph); renderer.setScissor(x, y, pw, ph); renderer.clear(); }
  }

  // ── time ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  let last = performance.now();
  function loop(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (st.playing && panes.length) {
      const [a, b] = range();
      st.frame += dt * 60 * st.speed;
      if (st.frame > b + 0.999 || st.frame < a) st.frame = a + ((st.frame - a) % (b - a + 1) + (b - a + 1)) % (b - a + 1);
      dirty = true;
    }
    if (dirty) { draw(); showFrame(); dirty = false; }
    requestAnimationFrame(loop);
  }

  // ── the page ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const item = () => cat?.items.find((i) => i.id === st.item) ?? null;
  function fail(msg: string) { const e = $('err'); e.hidden = false; e.textContent = msg; }

  function renderItems() {
    if (!cat) return;
    $('items').innerHTML = cat.items.map((it, n) => `<button type="button" class="card" data-id="${esc(it.id)}" aria-current="${it.id === st.item}">
      <span class="t">${cat!.items.length - n}. ${esc(it.title)}</span><span class="d">${esc(it.date)} · ${esc(it.commit)}</span>
      <span class="vs">${it.variants.map((v, i) => `<span class="vchip"><i class="dot" style="background:var(${COLORS[i]})"></i>${esc(v.label)}${mark(it.id, v.id)}</span>`).join('')}</span></button>`).join('');
  }
  function mark(it: string, v: string) {
    const d = verdicts.get(`${it}--${v}`);
    if (!d?.verdict) return '';
    const t = VERDICTS.find(([k]) => k === d.verdict);
    return t ? ` <span class="mark ${esc(d.verdict)}">${esc(t[1])}</span>` : '';
  }

  function renderHead() {
    const it = item()!;
    $('ititle').textContent = it.title;
    $('iwhat').textContent = it.what;
    $('fighters').innerHTML = it.fighters.map((f) => `<button type="button" data-f="${esc(f)}" aria-pressed="${f === st.fighter}">${esc(f)}</button>`).join('');
    const [a, b] = it.focus ?? [0, 0];
    $('loopbtn').textContent = it.focus ? `볼 구간 ${a}–${b}` : '처음부터 끝';
    $('loopbtn').setAttribute('aria-pressed', String(st.loop && !!it.focus));
    $('ilook').textContent = it.look;
    const ask = $('iask'); ask.hidden = !it.ask; ask.textContent = it.ask ?? '';
    $('inotes').innerHTML = it.notes.map((n) => `<li>${esc(n)}</li>`).join('');
    $('imadelist').innerHTML = it.variants.map((v) => `<li><b>${esc(v.label)}</b>: ${v.made ? `<code>${esc(v.made)}</code>` : '저장소 기록(' + esc(it.commit) + ' 무렵)의 클립 그대로'}</li>`).join('');
    renderTable();
  }

  function renderTable() {
    const it = item()!;
    const rows = it.fighters.flatMap((f) => it.variants.map((v) => {
      const p = v.per[f], h = p.blows.find((b) => b.name === 'hook');
      return `<tr><td>${esc(f)}</td><td>${esc(v.label)}</td><td>${p.most.armL[0].toFixed(0)}°</td><td>${p.most.armR[0].toFixed(0)}°</td><td>${p.most.waist[0].toFixed(0)}°</td><td>${h ? `${h.fastest.toFixed(1)} m/s · ${(h.path * 100).toFixed(0)} cm` : ''}</td></tr>`;
    }));
    $('itable').innerHTML = `<thead><tr><th>인물</th><th>변형</th><th>앞손 최대</th><th>뒷손 최대</th><th>허리 최대</th><th>훅 최고 속도 · 궤도</th></tr></thead><tbody>${rows.join('')}</tbody>`;
  }

  function renderCards() {
    const it = item()!;
    $('cards').style.gridTemplateColumns = `repeat(auto-fit,minmax(${it.variants.length > 2 ? 250 : 300}px,1fr))`;
    $('cards').innerHTML = it.variants.map((v, i) => {
      const p = v.per[st.fighter], h = p.blows.find((b) => b.name === 'hook'), key = `${it.id}--${v.id}`;
      const flag = v.flag[st.fighter];
      return `<article class="vcard" style="--c:var(${COLORS[i]})" data-key="${esc(key)}">
        <h3><i class="dot" style="background:var(${COLORS[i]})"></i>${esc(v.label)}</h3>
        <p class="note">${esc(v.note)}</p>
        ${flag ? `<p class="flag">${esc(flag)}</p>` : ''}
        <ul class="nums">
          <li><span>앞손이 어깨대 뒤로 간 최대</span><b>${p.most.armL[0].toFixed(0)}° <small>(${p.most.armL[1]})</small></b></li>
          <li><span>뒷손 최대</span><b>${p.most.armR[0].toFixed(0)}° <small>(${p.most.armR[1]})</small></b></li>
          <li><span>허리 꼬임 최대</span><b>${p.most.waist[0].toFixed(0)}° <small>(${p.most.waist[1]})</small></b></li>
          ${h ? `<li><span>훅 주먹 최고 속도 · 궤도</span><b>${h.fastest.toFixed(1)} m/s · ${(h.path * 100).toFixed(0)} cm</b></li>` : ''}
          ${p.v < 2 ? '<li><span>splat</span><b>형식 1</b></li>' : ''}
        </ul>
        <div class="verdict" role="group" aria-label="${esc(v.label)} 판정">${VERDICTS.map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="false">${t}</button>`).join('')}</div>
        <div class="memo"><input id="memo-${esc(key)}" type="text" maxlength="400" placeholder="한 줄 메모 (지금 장면과 함께 저장)" aria-label="${esc(v.label)} 메모"><button type="button" data-save>저장</button></div>
        <div class="saved" aria-live="polite"></div>
      </article>`;
    }).join('');
    for (const el of $('cards').querySelectorAll<HTMLElement>('.vcard')) {
      const key = el.dataset.key!, inp = el.querySelector('input')!;
      inp.value = st.drafts[key] ?? verdicts.get(key)?.memo ?? '';
      inp.addEventListener('input', () => { st.drafts[key] = inp.value; });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(key, {}); });
      el.querySelector('[data-save]')!.addEventListener('click', () => save(key, {}));
      for (const b of el.querySelectorAll<HTMLButtonElement>('.verdict button')) b.addEventListener('click', () => {
        const cur = verdicts.get(key)?.verdict;
        save(key, { verdict: cur === b.dataset.v ? null : b.dataset.v! });
      });
    }
    renderVerdicts();
  }

  function renderLabels() {
    const it = item()!;
    shape();
    $('labels').innerHTML = it.variants.map((v, i) => st.hidden.includes(v.id) ? '' : `<div><span class="tag"><i class="dot" style="background:var(${COLORS[i]})"></i>${esc(v.label)}</span>${v.flag[st.fighter] ? '<span class="flag">규칙에 걸린 변형: 비교용</span>' : ''}</div>`).join('');
  }

  function renderLegend() {
    const it = item()!;
    $('legend').innerHTML = it.variants.map((v, i) => `<button type="button" data-v="${esc(v.id)}" aria-pressed="${!st.hidden.includes(v.id)}"><i class="dot" style="background:var(${COLORS[i]})"></i>${esc(v.label)}</button>`).join('');
  }

  function renderTicks() {
    const n = frames(), it = item()!;
    $<HTMLInputElement>('frame').max = String(n - 1);
    const seen = new Set<string>(), out: string[] = [];
    it.variants.forEach((v, i) => {
      if (st.hidden.includes(v.id)) return;
      for (const e of v.per[st.fighter].events) {
        const k = `${e.t}:${e.name}`; if (seen.has(k)) continue; seen.add(k);
        out.push(`<span style="left:${(e.t / Math.max(1, n - 1)) * 100}%;color:var(${COLORS[i]})">${esc(BLOW[e.name] ?? e.name)}</span>`);
      }
    });
    $('ticks').innerHTML = out.join('');
    const band = $('band');
    if (it.focus) { band.hidden = false; band.style.left = `${(it.focus[0] / (n - 1)) * 100}%`; band.style.width = `${((Math.min(it.focus[1], n - 1) - it.focus[0]) / (n - 1)) * 100}%`; } else band.hidden = true;
  }

  function showFrame() {
    const i = Math.floor(st.frame), n = frames();
    $<HTMLInputElement>('frame').value = String(i);
    $('ftext').textContent = `프레임 ${i} / ${n - 1} · ${(i / 60).toFixed(2)} s`;
    for (const ph of document.querySelectorAll<SVGLineElement>('.chart .ph')) { const x = xOf(i, +ph.dataset.w!); ph.setAttribute('x1', String(x)); ph.setAttribute('x2', String(x)); }
    $('play').textContent = st.playing ? '멈춤' : '재생';
  }

  // ── charts ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const PAD = { l: 34, r: 8, t: 8, b: 20 };
  const xOf = (f: number, w: number) => PAD.l + (f / Math.max(1, frames() - 1)) * (w - PAD.l - PAD.r);
  function renderCharts() {
    const it = item()!, host = $('charts');
    host.innerHTML = METRICS.map(([k, t]) => `<div class="chart" data-k="${k}"><h3>${esc(t)}</h3><svg role="img" aria-label="${esc(t)}, 프레임별"></svg><div class="tip" hidden></div></div>`).join('');
    for (const el of host.querySelectorAll<HTMLElement>('.chart')) {
      const k = el.dataset.k as MetricKey, svg = el.querySelector('svg')!, tip = el.querySelector<HTMLElement>('.tip')!;
      const drawOne = () => {
        const w = svg.clientWidth, h = svg.clientHeight, n = frames();
        const vis = it.variants.map((v, i) => ({ v, i })).filter(({ v }) => !st.hidden.includes(v.id));
        const all = vis.flatMap(({ v }) => v.per[st.fighter].metrics[k]);
        const lo = Math.min(k === 'waist' ? 0 : -30, Math.floor(Math.min(...all) / 15) * 15), hi = Math.max(60, Math.ceil(Math.max(...all) / 15) * 15);
        const y = (d: number) => PAD.t + ((hi - d) / (hi - lo)) * (h - PAD.t - PAD.b);
        const g: string[] = [];
        for (let d = lo; d <= hi; d += hi - lo > 90 ? 30 : 15) g.push(`<line class="${d === 0 ? 'ax0' : 'ax'}" x1="${PAD.l}" x2="${w - PAD.r}" y1="${y(d)}" y2="${y(d)}"/><text x="${PAD.l - 4}" y="${y(d) + 4}" text-anchor="end">${d}°</text>`);
        if (it.focus) g.push(`<rect x="${xOf(it.focus[0], w)}" y="${PAD.t}" width="${xOf(Math.min(it.focus[1], n - 1), w) - xOf(it.focus[0], w)}" height="${h - PAD.t - PAD.b}" fill="var(--accent)" opacity="0.07"/>`);
        g.push(`<line class="lim" x1="${PAD.l}" x2="${w - PAD.r}" y1="${y(LIMIT)}" y2="${y(LIMIT)}"/><text x="${w - PAD.r}" y="${y(LIMIT) - 4}" text-anchor="end">${LIMIT}° 문턱</text>`);
        for (let f = 0; f < n; f += 20) g.push(`<text x="${xOf(f, w)}" y="${h - 4}" text-anchor="middle">${f}</text>`);
        for (const { v, i } of vis) {
          const m = v.per[st.fighter].metrics[k];
          g.push(`<path d="${m.map((d, f) => `${f ? 'L' : 'M'}${xOf(f, w).toFixed(1)},${y(d).toFixed(1)}`).join('')}" fill="none" stroke="var(${COLORS[i]})" stroke-width="2" stroke-linejoin="round"/>`);
        }
        g.push(`<line class="hv" x1="0" x2="0" y1="${PAD.t}" y2="${h - PAD.b}" visibility="hidden"/>`);
        g.push(`<line class="ph" data-w="${w}" x1="${xOf(Math.floor(st.frame), w)}" x2="${xOf(Math.floor(st.frame), w)}" y1="${PAD.t}" y2="${h - PAD.b}"/>`);
        svg.innerHTML = g.join('');
        const frameAt = (ev: PointerEvent) => { const r = svg.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round(((ev.clientX - r.left - PAD.l) / (r.width - PAD.l - PAD.r)) * (n - 1)))); };
        svg.onpointermove = (ev) => {
          const f = frameAt(ev), x = xOf(f, w), hv = svg.querySelector('.hv')!;
          hv.setAttribute('x1', String(x)); hv.setAttribute('x2', String(x)); hv.setAttribute('visibility', 'visible');
          tip.hidden = false; tip.style.left = `${x}px`; tip.style.top = `${PAD.t + 24}px`;
          tip.textContent = `프레임 ${f}: ` + vis.map(({ v }) => { const d = v.per[st.fighter].metrics[k][f]; return `${v.label} ${d === undefined ? '–' : d.toFixed(0) + '°'}`; }).join(' · ');
        };
        svg.onpointerleave = () => { tip.hidden = true; svg.querySelector('.hv')?.setAttribute('visibility', 'hidden'); };
        svg.onclick = (ev) => { st.frame = frameAt(ev as PointerEvent); st.playing = false; dirty = true; };
      };
      drawOne();
      (el as HTMLElement & { redraw?: () => void }).redraw = drawOne;
    }
  }
  const chartsRO = new ResizeObserver(() => { for (const el of document.querySelectorAll<HTMLElement & { redraw?: () => void }>('.chart')) el.redraw?.(); });
  chartsRO.observe($('charts'));

  // ── choosing ───────────────────────────────────────────────────────────────────────────────────────────────────────
  let token = 0;
  async function select(itemId: string, fighter?: string) {
    if (!cat) return;
    const it = cat.items.find((i) => i.id === itemId) ?? cat.items[0];
    const changed = it.id !== st.item;
    st.item = it.id;
    st.fighter = fighter && it.fighters.includes(fighter) ? fighter : it.fighters.includes(st.fighter) ? st.fighter : it.fighters[0];
    if (changed) {
      const v = VIEWS[it.view] ?? VIEWS.q34; st.view = it.view in VIEWS ? it.view : 'q34'; st.yaw = v.yaw; st.pitch = v.pitch;
      st.hidden = []; st.loop = !!it.focus;
      if (it.focus) st.frame = it.focus[0];
    }
    renderItems(); renderHead(); renderLegend(); renderViews();
    const my = ++token;
    // what is not here yet, with its size
    const need: string[] = [];
    for (const v of it.variants) {
      const p = v.per[st.fighter];
      if (!clips.has(p.clip) && !got.has(p.clip)) need.push(p.clip);
      if (!loadedSplats.has(p.splats)) for (const e of ['.json', BIN, '_atlas.webp']) { const u = `data/splats/splats_${p.splats}${e}`; if (!got.has(u) && !need.includes(u)) need.push(u); }
    }
    const total = need.reduce((s, u) => s + (cat!.sizes[u] ?? 0), 0);
    let have = 0;
    const box = $('load'), txt = $('loadtxt'), bar = $('loadbar');
    const say = () => { txt.textContent = `불러오는 중 ${(have / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB`; bar.style.width = `${total ? (100 * have) / total : 100}%`; };
    if (need.length) { box.hidden = false; say(); }
    try {
      await Promise.all(need.map((u) => grab(u, (n) => { have += n; say(); })));
      for (const u of need) if (u.startsWith('data/clips/')) { clips.set(u, JSON.parse(new TextDecoder().decode(got.get(u)!))); got.delete(u); }
      const assets = await Promise.all(it.variants.map((v) => loadMeshSplats(v.per[st.fighter].splats, 'data/splats/', BIN)));
      for (const v of it.variants) { const s = v.per[st.fighter].splats; loadedSplats.add(s); for (const e of ['.json', BIN, '_atlas.webp']) got.delete(`data/splats/splats_${s}${e}`); }
      if (my !== token) return;
      panes = it.variants.map((v, i) => {
        const per = v.per[st.fighter], key = `${it.id}/${v.id}/${st.fighter}`;
        let rig = rigs.get(key);
        if (!rig) { rig = new Rig(assets[i]); patch(rig.mat, v.grad); rigs.set(key, rig); }
        const scene = new THREE.Scene();
        scene.add(rig.root);
        // (the camera's middle: where the hips are over the clip, a little above them)
        const fr = (clips.get(per.clip) as Clip).frames, meta = assets[i].meta, hips = meta.ref.hips;
        const centre = new THREE.Vector3(hips[0] + fr.reduce((s, f) => s + f.move[0], 0) / fr.length, meta.ref.head[1] * 0.56, hips[2] + fr.reduce((s, f) => s + f.move[2], 0) / fr.length);
        floorOf(scene, centre);
        const m = comMarks(scene);
        const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
        const p: Pane = { v, per, rig, scene, cam, centre, shown: -1, ...m };
        setMode(p);
        return p;
      });
      box.hidden = true;
      $('err').hidden = true;
    } catch (e) {
      box.hidden = true;
      fail('불러오지 못했습니다: ' + (e instanceof Error ? e.message : String(e)));
      return;
    }
    renderLabels(); renderTicks(); renderCards(); renderCharts();
    dirty = true;
  }

  function renderViews() {
    $('views').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<button type="button" data-k="${k}" aria-pressed="${k === st.view}">${v.label}</button>`).join('');
    $('modes').innerHTML = MODES.map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === st.mode}">${t}</button>`).join('');
    $('speeds').innerHTML = SPEEDS.map((s) => `<button type="button" data-s="${s}" aria-pressed="${s === st.speed}">${s}×</button>`).join('');
    $('strainkey').hidden = st.mode !== 'strain';
  }

  // ── verdicts: the page's store ─────────────────────────────────────────────────────────────────────────────────────
  type DocSnap = { id: string; exists: boolean; data(): Record<string, unknown> | undefined; metadata: { fromCache: boolean } };
  type DB = {
    collection(p: string): { onSnapshot(n: (s: { docs: DocSnap[]; metadata: { fromCache: boolean } }) => void, e?: (x: { code: string }) => void): () => void };
    doc(p: string): { set(d: Record<string, unknown>): Promise<void> };
  };
  let db: DB | null = null, canWrite = false;
  const verdicts = new Map<string, Verdict>();
  const writing = new Map<string, Promise<void>>();
  function dbSay(s: string) { $('dbstate').textContent = s; }
  function renderVerdicts() {
    for (const el of document.querySelectorAll<HTMLElement>('.vcard')) {
      const d = verdicts.get(el.dataset.key!);
      for (const b of el.querySelectorAll<HTMLButtonElement>('.verdict button')) { b.setAttribute('aria-pressed', String(d?.verdict === b.dataset.v)); b.disabled = !canWrite; }
      el.querySelector<HTMLButtonElement>('[data-save]')!.disabled = !canWrite;
      el.querySelector('.saved')!.textContent = d ? `저장됨 ${d.at} · ${d.scene.fighter} · 프레임 ${d.scene.frame} · ${VIEWS[d.scene.view]?.label ?? d.scene.view} · ${MODES.find(([k]) => k === d.scene.mode)?.[1] ?? d.scene.mode}` : '';
    }
    renderItems();
  }
  const stamp = () => { const d = new Date(), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  function save(key: string, change: { verdict?: string | null }) {
    if (!db || !canWrite) return;
    const [itId, vId] = key.split('--'), prev = verdicts.get(key);
    const inp = document.getElementById(`memo-${key}`) as HTMLInputElement | null;
    const body: Verdict = {
      item: itId, variant: vId, verdict: 'verdict' in change ? change.verdict ?? null : prev?.verdict ?? null, memo: (inp?.value ?? prev?.memo ?? '').trim().slice(0, 400),
      scene: { fighter: st.fighter, frame: Math.floor(st.frame), view: st.view, mode: st.mode }, at: stamp(),
    };
    if (prev && prev.verdict === body.verdict && prev.memo === body.memo) return;
    const run = (writing.get(key) ?? Promise.resolve()).then(async () => {
      try { await db!.doc(`verdicts/${key}`).set(body as unknown as Record<string, unknown>); delete st.drafts[key]; }
      catch (e) {
        const code = (e as { code?: string }).code;
        if (code === 'invalid_argument') { canWrite = false; dbSay('이 화면에서는 판정을 저장할 수 없습니다(쓰기 권한 없음).'); }
        else dbSay('저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.');
        renderVerdicts();
      }
    });
    writing.set(key, run);
    verdicts.set(key, body); renderVerdicts();
  }
  async function connect() {
    const c = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
    if (!c?.use) { dbSay('판정 저장소가 없는 화면입니다(아티팩트로 열면 저장됩니다). 버튼은 꺼져 있습니다.'); renderVerdicts(); return; }
    dbSay('판정 저장소에 연결하는 중…');
    const slow = setTimeout(() => dbSay('판정 저장소가 아직 답하지 않습니다. 저장한 판정이 늦게 보일 수 있습니다.'), 10000);
    try { db = (await c.use('db')) as DB | null; } catch { db = null; }
    if (!db) { clearTimeout(slow); dbSay('이 화면에서는 판정 저장소를 쓸 수 없습니다. 버튼은 꺼져 있습니다.'); renderVerdicts(); return; }
    canWrite = true;
    db.collection('verdicts').onSnapshot((s) => {
      verdicts.clear();
      for (const d of s.docs) if (d.exists) verdicts.set(d.id, d.data() as unknown as Verdict);
      if (!s.metadata.fromCache) { clearTimeout(slow); dbSay('판정은 이 페이지의 저장소에 남고, 다음 작업을 시작할 때 읽습니다.'); }
      renderVerdicts();
    }, (e) => { clearTimeout(slow); dbSay(`판정 저장소 연결이 끊겼습니다(${e.code}). 새로 열어 주세요.`); });
  }

  // ── input ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  $('items').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.card'); if (b) location.hash = b.dataset.id!; });
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== st.item) select(h); });
  $('fighters').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-f]'); if (b) select(st.item, b.dataset.f); });
  $('play').addEventListener('click', () => { st.playing = !st.playing; dirty = true; });
  $('frame').addEventListener('input', (e) => { st.frame = +(e.target as HTMLInputElement).value; st.playing = false; dirty = true; });
  $('loopbtn').addEventListener('click', () => { if (!item()?.focus) return; st.loop = !st.loop; $('loopbtn').setAttribute('aria-pressed', String(st.loop)); dirty = true; });
  $('speeds').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-s]'); if (b) { st.speed = +b.dataset.s!; renderViews(); } });
  $('views').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-k]'); if (!b) return; st.view = b.dataset.k!; st.yaw = VIEWS[st.view].yaw; st.pitch = VIEWS[st.view].pitch; renderViews(); dirty = true; });
  $('modes').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-k]'); if (!b) return; st.mode = b.dataset.k!; panes.forEach(setMode); renderViews(); dirty = true; });
  $('zin').addEventListener('click', () => { st.zoom = Math.max(0.25, st.zoom * 0.8); dirty = true; });
  $('zout').addEventListener('click', () => { st.zoom = Math.min(2.5, st.zoom * 1.25); dirty = true; });
  $('legend').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-v]'); if (!b) return;
    const id = b.dataset.v!, h = st.hidden.includes(id);
    if (!h && item()!.variants.length - st.hidden.length <= 1) return;   // (one stays)
    st.hidden = h ? st.hidden.filter((x) => x !== id) : [...st.hidden, id];
    renderLegend(); renderLabels(); renderTicks(); renderCharts(); dirty = true;
  });
  // turning the camera: drag across (and up and down with a mouse); the wheel comes nearer
  let drag: { x: number; y: number; id: number } | null = null;
  stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; stage.setPointerCapture(e.pointerId); stage.style.cursor = 'grabbing'; });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    st.yaw -= (e.clientX - drag.x) * 0.4;
    if (e.pointerType === 'mouse') st.pitch = Math.max(-10, Math.min(85, st.pitch + (e.clientY - drag.y) * 0.3));
    drag.x = e.clientX; drag.y = e.clientY; st.view = ''; renderViews(); dirty = true;
  });
  const up = () => { drag = null; stage.style.cursor = ''; };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', (e) => { e.preventDefault(); st.zoom = Math.max(0.25, Math.min(2.5, st.zoom * Math.exp(e.deltaY * 0.001))); dirty = true; }, { passive: false });
  addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).closest('input,textarea')) return;
    if (e.key === ' ') { e.preventDefault(); st.playing = !st.playing; dirty = true; }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { st.playing = false; st.frame = Math.max(0, Math.min(frames() - 1, Math.floor(st.frame) + (e.key === 'ArrowRight' ? 1 : -1))); dirty = true; }
  });
  new ResizeObserver(shape).observe(stage);

  // ── start (a republished page comes back where it was) ─────────────────────────────────────────────────────────────
  const hot = (window as unknown as { claude?: { hot?: { snapshot(f: () => unknown): void; ready?(f: (d: unknown) => void): void; data?: unknown } } }).claude?.hot;
  hot?.snapshot(() => ({ item: st.item, fighter: st.fighter, frame: Math.floor(st.frame), view: st.view, mode: st.mode, speed: st.speed, drafts: st.drafts }));
  async function start(d: unknown) {
    const s = (d ?? {}) as Partial<typeof st>;
    if (s.mode && MODES.some(([k]) => k === s.mode)) st.mode = s.mode;
    if (s.speed && SPEEDS.includes(s.speed)) st.speed = s.speed;
    if (s.drafts && typeof s.drafts === 'object') st.drafts = s.drafts;
    try {
      const r = await fetch0('data/catalog.json');
      if (!r.ok) throw new Error(String(r.status));
      cat = (await r.json()) as Catalog;
    } catch (e) { $('built').textContent = ''; fail('카탈로그 자료(data/catalog.json)를 불러오지 못했습니다.'); return; }
    $('built').textContent = `항목 ${cat.items.length}개 · ${cat.built} 빌드 · 저장소 ${cat.commit}`;
    renderViews();
    await select(location.hash.slice(1) || s.item || cat.items[0].id, s.fighter);
    if (typeof s.frame === 'number' && s.item === st.item) { st.frame = s.frame; dirty = true; }
    if (s.view && s.view in VIEWS && s.item === st.item) { st.view = s.view; st.yaw = VIEWS[s.view].yaw; st.pitch = VIEWS[s.view].pitch; renderViews(); dirty = true; }
    connect();
  }
  requestAnimationFrame(loop);
  if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
}
