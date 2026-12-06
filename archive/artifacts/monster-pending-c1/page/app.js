"use strict";
/* 몬스터 미결 사항 카탈로그 — 화면과 제출. 내용은 handoff_data.js(VERSION, LEDE, GROUPS, QUESTIONS).
   저장: 고르는 동안은 이 브라우저(localStorage)에 초안, [응답 제출]을 누르면 artifact db로:
     feedback/<qid>      {choice, note, submittedAt}   — 문항별 마지막 제출
     submissions/<시각>  {answers:{qid:{choice,note}}, answered, total, version, submittedAt} — 제출 기록 */

const draft = {};      // qid -> {choice, note}  (화면의 지금 상태)
const sent = {};       // qid -> {choice, note}  (저장소에 들어간 상태)
const ui = {};
let db = null, dbReady = false, busy = false;
const LS = "qsg-monster-handoff-" + VERSION.id;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function same(a, b) {
  a = a || {}; b = b || {};
  return (a.choice || "") === (b.choice || "") && (a.note || "").trim() === (b.note || "").trim();
}
function answered(s) { return !!(s && (s.choice || (s.note || "").trim())); }
function lsLoad() { try { return JSON.parse(localStorage.getItem(LS) || "{}"); } catch (e) { return {}; } }
function lsSave() { try { localStorage.setItem(LS, JSON.stringify(draft)); } catch (e) {} }

/* ------------------------------------------------------------------ 그림 */
function fitPixels() {
  document.querySelectorAll("img.px").forEach(im => {
    const nw = im.naturalWidth;
    if (!nw) return;
    const r = im.parentElement.clientWidth / nw;
    const k = r >= 2 ? Math.min(5, Math.floor(r)) : r >= 1.5 ? 1.5 : r >= 1 ? 1 : 0;
    im.style.width = k ? (nw * k) + "px" : "100%";
  });
}
function fig(m) {
  const f = el("figure", m.narrow ? "narrow" : null);
  const well = el("div", "well");
  const im = el("img");
  im.src = m.src; im.alt = m.cap || m.label || ""; im.loading = "lazy";
  if (m.plain) {
    const a = el("a"); a.href = m.src; a.target = "_blank"; a.rel = "noopener"; a.style.display = "block";
    a.appendChild(im); well.appendChild(a);
  } else {
    im.className = "px"; im.addEventListener("load", fitPixels); well.appendChild(im);
  }
  f.appendChild(well);
  if (m.cap || m.label) {
    const c = el("figcaption");
    if (m.label) { c.appendChild(el("b", null, m.label)); if (m.cap) c.appendChild(document.createTextNode(" · ")); }
    if (m.cap) c.appendChild(document.createTextNode(m.cap));
    f.appendChild(c);
  }
  return f;
}

/* ------------------------------------------------------------------ 만들기 */
function build() {
  document.getElementById("ver").textContent = VERSION.label;
  document.getElementById("lede").textContent = LEDE;
  const main = document.getElementById("main"), chips = document.getElementById("chips");
  GROUPS.forEach(g => {
    const sec = el("section", "group"); sec.id = "g-" + g.id;
    const gh = el("div", "group-head");
    if (g.kicker) gh.appendChild(el("span", "kicker", g.kicker));
    gh.appendChild(el("h2", null, g.title));
    if (g.lede) gh.appendChild(el("p", null, g.lede));
    sec.appendChild(gh);
    (g.shots || []).forEach(row => {
      const box = el("div", "shots" + (row.wide ? " wide" : ""));
      row.items.forEach(m => box.appendChild(fig(m)));
      sec.appendChild(box);
    });
    QUESTIONS.filter(q => q.group === g.id).forEach(q => {
      sec.appendChild(buildQ(q));
      const a = el("a", "chip", q.num); a.href = "#" + q.id; a.id = "chip-" + q.id; a.title = q.title;
      chips.appendChild(a);
    });
    main.appendChild(sec);
  });
}

function buildQ(q) {
  const art = el("article", "q"); art.id = q.id;
  const head = el("div", "q-head");
  const top = el("div", "q-top");
  top.appendChild(el("span", "qnum", "질문 " + q.num));
  const st = el("span", "badge q-state", ""); st.hidden = true;
  top.appendChild(st);
  head.appendChild(top);
  head.appendChild(el("h3", null, q.title));
  if (q.ctx) head.appendChild(el("p", "ctx", q.ctx));
  art.appendChild(head);
  (q.shots || []).forEach(row => {
    const box = el("div", "shots" + (row.wide ? " wide" : ""));
    row.items.forEach(m => box.appendChild(fig(m)));
    art.appendChild(box);
  });
  const optMap = new Map();
  if (q.options && q.options.length) {
    const opts = el("div", "opts");
    q.options.forEach(o => {
      const card = el("div", "opt");
      const tt = el("div", "opt-title");
      tt.appendChild(el("strong", null, o.label));
      if (o.rec) tt.appendChild(el("span", "badge rec", "추천"));
      if (o.now) tt.appendChild(el("span", "badge", "지금"));
      card.appendChild(tt);
      if (o.text) card.appendChild(el("p", null, o.text));
      const pick = el("button", "pick", "이걸로 고르기");
      pick.type = "button"; pick.setAttribute("aria-pressed", "false");
      pick.addEventListener("click", () => choose(q.id, o.id));
      card.appendChild(pick);
      opts.appendChild(card); optMap.set(o.id, card);
    });
    art.appendChild(opts);
  }
  const note = el("div", "note");
  const lab = el("label", null, q.noteLabel || "메모 (바꾸고 싶은 점, 다른 안 등)");
  const ta = el("textarea"); ta.id = "note-" + q.id; lab.htmlFor = ta.id;
  ta.placeholder = q.placeholder || "";
  ta.addEventListener("input", () => { (draft[q.id] = draft[q.id] || {}).note = ta.value; lsSave(); refresh(q.id); });
  note.appendChild(lab); note.appendChild(ta);
  art.appendChild(note);
  ui[q.id] = { opts: optMap, note: ta, state: st };
  return art;
}

/* ------------------------------------------------------------------ 상태 */
function choose(qid, optId) {
  const s = draft[qid] || (draft[qid] = {});
  s.choice = s.choice === optId ? "" : optId;
  lsSave(); refresh(qid);
}
function refresh(qid) {
  const ids = qid ? [qid] : QUESTIONS.map(q => q.id);
  ids.forEach(id => {
    const s = draft[id] || {}, u = ui[id];
    u.opts.forEach((card, oid) => {
      const on = s.choice === oid;
      card.classList.toggle("picked", on);
      const b = card.querySelector(".pick");
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.textContent = on ? "골랐음" : "이걸로 고르기";
    });
    if (document.activeElement !== u.note && u.note.value !== (s.note || "")) u.note.value = s.note || "";
    const isSent = answered(sent[id]) && same(s, sent[id]);
    const edited = !same(s, sent[id]) && (answered(s) || answered(sent[id]));
    u.state.hidden = !(isSent || edited);
    u.state.textContent = isSent ? "제출됨" : "수정됨";
    u.state.className = "badge q-state " + (isSent ? "sent" : "edit");
    const chip = document.getElementById("chip-" + id);
    chip.classList.toggle("done", answered(s));
    chip.classList.toggle("dirty", edited);
  });
  const n = QUESTIONS.filter(q => answered(draft[q.id])).length;
  const dirty = QUESTIONS.filter(q => !same(draft[q.id], sent[q.id]) && (answered(draft[q.id]) || answered(sent[q.id]))).length;
  document.getElementById("progress").textContent = n + " / " + QUESTIONS.length + " 답함";
  const dockText = dirty ? n + "개 답함 · 제출 전 변경 " + dirty + "개" : n + "개 답함" + (n ? " · 모두 제출됨" : "");
  document.getElementById("dock-text").textContent = dockText;
  const can = dirty > 0 && !busy;
  ["submit-btn", "dock-btn"].forEach(id => { document.getElementById(id).disabled = !can; });
  document.getElementById("dock").classList.toggle("show", dirty > 0);
}

/* ------------------------------------------------------------------ 제출 */
async function submit() {
  const stateEl = document.getElementById("submit-state");
  const changed = QUESTIONS.map(q => q.id).filter(id => !same(draft[id], sent[id]) && (answered(draft[id]) || answered(sent[id])));
  if (!changed.length) return;
  if (!db || !dbReady) {
    stateEl.textContent = "저장소에 연결되지 않아 제출할 수 없습니다. [답을 글로 복사]로 복사해 채팅에 붙여 주세요.";
    stateEl.className = "submit-state bad";
    return;
  }
  busy = true; refresh();
  stateEl.textContent = "제출 중… (" + changed.length + "개)"; stateEl.className = "submit-state";
  const now = new Date().toISOString();
  try {
    for (const id of changed) {
      const s = draft[id] || {};
      await db.doc("feedback/" + id).set({ choice: s.choice || "", note: (s.note || "").trim(), submittedAt: now });
      sent[id] = { choice: s.choice || "", note: (s.note || "").trim() };
    }
    const answers = {};
    QUESTIONS.forEach(q => { const s = draft[q.id]; if (answered(s)) answers[q.id] = { choice: s.choice || "", note: (s.note || "").trim() }; });
    await db.doc("submissions/" + now.replace(/[^0-9A-Za-z]/g, "-")).set({
      answers, answered: Object.keys(answers).length, total: QUESTIONS.length, changed, version: VERSION.id, submittedAt: now });
    const t = new Date(now);
    stateEl.textContent = "제출됨 " + String(t.getHours()).padStart(2, "0") + ":" + String(t.getMinutes()).padStart(2, "0") +
      " · " + changed.length + "개 · Claude가 읽을 수 있습니다";
    stateEl.className = "submit-state ok";
  } catch (e) {
    stateEl.textContent = "제출하지 못했습니다(" + (e && e.code ? e.code : "오류") + "). 고른 것은 이 브라우저에 남아 있으니 다시 눌러 주세요.";
    stateEl.className = "submit-state bad";
  } finally {
    busy = false; refresh();
  }
}

function copyText() {
  const lines = [VERSION.label];
  QUESTIONS.forEach(q => {
    const s = draft[q.id];
    if (!answered(s)) return;
    const o = (q.options || []).find(x => x.id === s.choice);
    lines.push("질문 " + q.num + " " + q.title + ": " + (o ? o.label : "(고르지 않음)") + ((s.note || "").trim() ? " — " + s.note.trim() : ""));
  });
  const txt = lines.join("\n");
  const box = document.getElementById("copy-box");
  box.value = txt; box.hidden = false;
  const st = document.getElementById("submit-state");
  const done = () => { st.textContent = "복사했습니다"; st.className = "submit-state ok"; };
  const fallback = () => { box.focus(); box.select(); st.textContent = "아래 글을 선택해 복사해 주세요"; st.className = "submit-state"; };
  try { navigator.clipboard.writeText(txt).then(done, fallback); } catch (e) { fallback(); }
}

async function connect() {
  const note = document.getElementById("save-note");
  Object.assign(draft, lsLoad());
  refresh();
  try { db = window.claude && window.claude.use ? await window.claude.use("db") : null; } catch (e) { db = null; }
  if (!db) {
    note.textContent = "저장소에 연결할 수 없습니다. 답은 [답을 글로 복사]로 보내 주세요";
    note.classList.add("bad");
    return;
  }
  const t = setTimeout(() => { if (!dbReady) { note.textContent = "저장소 응답이 늦습니다"; note.classList.add("bad"); } }, 10000);
  db.collection("feedback").onSnapshot(snap => {
    dbReady = true; clearTimeout(t);
    note.textContent = "저장소에 연결됨"; note.classList.remove("bad");
    snap.docs.forEach(d => {
      const v = d.data() || {};
      if (!ui[d.id]) return;
      sent[d.id] = { choice: typeof v.choice === "string" ? v.choice : "", note: typeof v.note === "string" ? v.note : "" };
      if (!answered(draft[d.id])) draft[d.id] = { ...sent[d.id] };   // 새 브라우저: 제출된 답으로 채움
    });
    refresh();
  }, () => { clearTimeout(t); dbReady = false; note.textContent = "저장소 연결이 끊겼습니다"; note.classList.add("bad"); });
}

build();
refresh();
document.getElementById("submit-btn").addEventListener("click", submit);
document.getElementById("dock-btn").addEventListener("click", submit);
document.getElementById("copy-btn").addEventListener("click", copyText);
function barHeight() {
  const b = document.getElementById("status-bar");
  if (b) document.documentElement.style.setProperty("--bar-h", b.offsetHeight + "px");
}
barHeight();
window.addEventListener("resize", () => { barHeight(); fitPixels(); });
connect();
