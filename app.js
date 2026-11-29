/* =========================================================
   우리 가족 여행 · 2027 봄 — app.js
   순수 바닐라 JS · 외부 라이브러리 없음
   · 입장 암호 게이트 (SHA-256 비교)
   · Firebase Realtime Database 실시간 공유
     경로: /family_trip_2027  (로그인 없이 열린 경로)
   ========================================================= */

/* ─────────────────────────────────────────────────────────
   ① 설정
   ───────────────────────────────────────────────────────── */
const CONFIG = {
  gate: {
    // 입장 암호의 SHA-256 (평문은 코드에 없음)
    sha256: "7e831593833c68e3f2f6323a7d176d98fe2dd518e6847f813f528a513679333d",
    key: "familyTrip2027.unlocked.v2"
  },
  db: {
    base: "https://jarvis-family-office-default-rtdb.asia-southeast1.firebasedatabase.app/family_trip_2027",
    pollMs: 10000
  },
  teamKey: "familyTrip2027.team.v2",
  authorKey: "familyTrip2027.author.v2"
};

/* ─────────────────────────────────────────────────────────
   ② 고정 데이터 (여행 기본 정보 · 팀 명단 · 준비물 · 계획 초안)
   ※ 참여 상태·인원·공지·회비·투표·글은 RTDB 에서 실시간으로 받습니다.
   ───────────────────────────────────────────────────────── */
const TOUR = {
  season: "봄",
  dateText: "2027년 3월 6일(토) ~ 3월 7일(일)",
  dateShort: "2027.3.6(토)~3.7(일)",
  days: "1박 2일",
  timeText: "미정",
  placeText: "미정",
  monthlyDues: 100000,
  duesStart: "2026-12",
  duesMonths: ["2026-12", "2027-01", "2027-02", "2027-03"],
  duesRule: "2026년 12월부터 매월 10만 원씩"
};

const TEAMS = [
  { id: "gibyung",  name: "기병이네", status: "confirmed" },
  { id: "aekyung",  name: "애경이네", status: "confirmed" },
  { id: "munhee",   name: "문희네",   status: "confirmed" },
  { id: "kyungmin", name: "경민이네", status: "confirmed" },
  { id: "esra",     name: "에스라네", status: "confirmed" },
  { id: "yabes",    name: "야베스네", status: "confirmed" },
  { id: "sungyi",   name: "성이",     status: "confirmed" },
  { id: "sumin",    name: "수민이",   status: "confirmed" },

  { id: "boram",    name: "보람이네", status: "pending" },
  { id: "esther",   name: "에스더네", status: "pending" },
  { id: "hyun",     name: "현이네",   status: "pending" },
  { id: "sunwoo",   name: "선우네",   status: "pending" },
  { id: "bunseung", name: "분승이네", status: "pending" },
  { id: "sewon",    name: "세원이",   status: "pending" },
  { id: "hyojin",   name: "효진이",   status: "pending" },
  { id: "suhyun",   name: "수현이",   status: "pending" }
];

const CHECKLIST = [
  { id: "c1", label: "개인 세면도구 · 수건" },
  { id: "c2", label: "여벌 옷과 따뜻한 겉옷" },
  { id: "c3", label: "상비약 · 개인 복용약" },
  { id: "c4", label: "보조배터리 · 충전기" },
  { id: "c5", label: "카드 · 현금 (개인 비용)" },
  { id: "c6", label: "나눠 먹을 간식 · 음료" },
  { id: "c7", label: "아이들 간식 · 장난감" },
  { id: "c8", label: "돗자리 · 보드게임" }
];

const PLAN = [
  {
    day: 1, title: "1일차", date: "2027년 3월 6일(토)",
    items: [
      { time: "10:00", title: "집결 및 출발", note: "미정 · 집결지는 장소 확정 후 공지" },
      { time: "12:30", title: "점심 식사", note: "미정 · 근처 식당 정리 중" },
      { time: "15:00", title: "숙소 체크인", note: "미정 · 숙소 투표 중" },
      { time: "16:30", title: "자유 시간 · 산책", note: "" },
      { time: "18:30", title: "저녁 식사 & 가족 게임", note: "미정 · 메뉴·역할 분담 추후 공지" },
      { time: "21:00", title: "불멍 · 자유 시간", note: "" }
    ]
  },
  {
    day: 2, title: "2일차", date: "2027년 3월 7일(일)",
    items: [
      { time: "08:00", title: "아침 식사", note: "간단식으로 준비 예정" },
      { time: "10:00", title: "근교 나들이", note: "미정 · 액티비티는 투표 후 결정" },
      { time: "12:00", title: "점심 식사", note: "" },
      { time: "14:00", title: "체크아웃 · 정리", note: "분리수거·정리 담당 확인" },
      { time: "16:00", title: "해산", note: "미정 · 카풀 배정 정리" }
    ]
  }
];

const MOVES = [
  { icon: "🚙", title: "자가용 카풀", note: "인원 확정 후 팀별 배정" },
  { icon: "🚆", title: "대중교통", note: "숙소 확정 후 최적 경로 공지" },
  { icon: "🧳", title: "공용 준비물", note: "그릴·식기 등은 카풀 차량에 나눠 적재" },
  { icon: "🅿️", title: "주차", note: "숙소별 주차 가능 대수 확인 예정" }
];

const STATUS_LABEL = { confirmed: "확정", pending: "미정", declined: "불참" };
const STATUS_ORDER = ["confirmed", "pending", "declined"];
const PLACE_POLL_ID = "place";

/* ─────────────────────────────────────────────────────────
   ③ 유틸
   ───────────────────────────────────────────────────────── */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const won = (n) => new Intl.NumberFormat("ko-KR").format(Number(n) || 0) + "원";

function esc(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function uid(prefix) {
  return (prefix || "x") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function fmtDate(ts) {
  const d = new Date(ts);
  if (isNaN(d)) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}
function monthLabel(m) {
  const [y, mm] = String(m).split("-");
  return `${Number(mm)}월분`;
}
function monthShort(m) {
  const [y, mm] = String(m).split("-");
  return `${String(y).slice(2)}.${mm}`;
}
function todayISO() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const store = {
  get(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw === null ? fallback : JSON.parse(raw); }
    catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  },
  remove(key) { try { localStorage.removeItem(key); } catch (e) {} }
};

let toastTimer = null;
function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

/* ─────────────────────────────────────────────────────────
   ④ 상태
   ───────────────────────────────────────────────────────── */
const state = {
  teams: {},        // teams/{teamId} = { status, adults, kids, memo }
  notices: {},      // notices/{id} = { title, body, tag, pinned, ts }
  checklist: {},    // checklist/{itemId}/{teamId} = ts
  polls: {},        // polls/{pollId} = { title, desc, deadline, ts, options:{id:{label,note,ts}} }
  votes: {},        // votes/{pollId}/{teamId} = optionId
  dues: {},         // dues/{teamId}/{month} = amount
  expenses: {},     // expenses/{id} = { date, item, amount, note, ts }
  board: {},        // board/{postId} = { author, title, body, ts, comments:{cid:{author,body,ts}} }
  connected: false,
  updatedAt: 0,
  loadedOnce: false
};

const ui = {
  view: "home",
  duesMonth: TOUR.duesMonths[0],
  myTeam: store.get(CONFIG.teamKey, ""),
  author: store.get(CONFIG.authorKey, "")
};

function teamMeta(id) {
  return TEAMS.find((t) => t.id === id) || null;
}
function teamName(id) {
  const t = teamMeta(id);
  return t ? t.name : "";
}
function teamStatus(id) {
  const row = state.teams[id];
  const base = teamMeta(id);
  return (row && row.status) || (base && base.status) || "pending";
}
function teamsByStatus(status) {
  return TEAMS.filter((t) => teamStatus(t.id) === status);
}
function myTeamId() {
  return teamMeta(ui.myTeam) ? ui.myTeam : "";
}
function myTeamName() {
  return teamName(myTeamId());
}

/* ─────────────────────────────────────────────────────────
   ⑤ RTDB (REST) — 로그인 없이 열린 경로
   ───────────────────────────────────────────────────────── */
const db = {
  _es: null,
  _timer: null,
  _debounce: null,

  url(path) {
    return CONFIG.db.base + (path || "") + ".json";
  },

  async fetchJson(path, opts) {
    const res = await fetch(this.url(path), Object.assign({ cache: "no-store" }, opts || {}));
    if (!res.ok) throw Object.assign(new Error("HTTP " + res.status), { status: res.status });
    return res.json().catch(() => null);
  },

  async pull() {
    try {
      const data = (await this.fetchJson("")) || {};
      state.teams = data.teams || {};
      state.notices = data.notices || {};
      state.checklist = data.checklist || {};
      state.polls = data.polls || {};
      state.votes = data.votes || {};
      state.dues = data.dues || {};
      state.expenses = data.expenses || {};
      state.board = data.board || {};
      state.connected = true;
      state.updatedAt = Date.now();
      state.loadedOnce = true;
      renderAll();
      return true;
    } catch (e) {
      state.connected = false;
      renderSyncbar();
      return false;
    }
  },

  async put(path, value) {
    await this.fetchJson(path, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(value)
    });
  },

  async del(path) {
    await this.fetchJson(path, { method: "DELETE" });
  },

  startLive() {
    this.stopLive();
    if (typeof EventSource !== "undefined") {
      try {
        const es = new EventSource(this.url(""));
        this._es = es;
        const refresh = () => {
          clearTimeout(this._debounce);
          this._debounce = setTimeout(() => this.pull(), 300);
        };
        es.addEventListener("put", refresh);
        es.addEventListener("patch", refresh);
        es.onopen = () => {
          state.connected = true;
          if (this._timer) { clearInterval(this._timer); this._timer = null; }
          renderSyncbar();
        };
        es.onerror = () => {
          state.connected = false;
          renderSyncbar();
          this.startPolling();
        };
      } catch (e) {
        this.startPolling();
      }
    }
    this.startPolling();
  },

  startPolling() {
    if (this._timer) return;
    this._timer = setInterval(() => { this.pull(); }, CONFIG.db.pollMs);
  },

  stopLive() {
    if (this._es) { try { this._es.close(); } catch (e) {} this._es = null; }
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  }
};

async function write(path, value, okMsg) {
  try {
    await db.put(path, value);
    if (okMsg) toast(okMsg);
    setTimeout(() => db.pull(), 120);
    return true;
  } catch (e) {
    toast("저장하지 못했어요. 연결을 확인해 주세요.");
    return false;
  }
}
async function remove(path, okMsg) {
  try {
    await db.del(path);
    if (okMsg) toast(okMsg);
    setTimeout(() => db.pull(), 120);
    return true;
  } catch (e) {
    toast("삭제하지 못했어요. 연결을 확인해 주세요.");
    return false;
  }
}

/* ─────────────────────────────────────────────────────────
   ⑥ 계산
   ───────────────────────────────────────────────────────── */
function noticeList() {
  return Object.keys(state.notices)
    .map((id) => Object.assign({ id }, state.notices[id]))
    .filter((n) => n && (n.title || n.body))
    .sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return (b.ts || 0) - (a.ts || 0);
    });
}

function checklistTeams(itemId) {
  const row = state.checklist[itemId];
  return row && typeof row === "object" ? Object.keys(row) : [];
}

function pollList() {
  return Object.keys(state.polls)
    .map((id) => Object.assign({ id }, state.polls[id]))
    .filter((p) => p && p.title)
    .sort((a, b) => (a.ts || 0) - (b.ts || 0));
}
function pollOptions(poll) {
  const o = poll.options || {};
  return Object.keys(o)
    .map((id) => Object.assign({ id }, o[id]))
    .filter((x) => x && x.label)
    .sort((a, b) => (a.ts || 0) - (b.ts || 0));
}
function pollVotes(pollId) {
  const v = state.votes[pollId];
  return v && typeof v === "object" ? v : {};
}
function optionVoters(pollId, optionId) {
  const votes = pollVotes(pollId);
  return Object.keys(votes).filter((tid) => votes[tid] === optionId);
}

function duesSum() {
  let total = 0;
  Object.keys(state.dues).forEach((teamId) => {
    const months = state.dues[teamId] || {};
    Object.keys(months).forEach((m) => { total += Number(months[m]) || 0; });
  });
  return total;
}
function expenseList() {
  return Object.keys(state.expenses)
    .map((id) => Object.assign({ id }, state.expenses[id]))
    .filter((e) => e && e.item)
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || (b.ts || 0) - (a.ts || 0));
}
function expenseSum() {
  return expenseList().reduce((s, e) => s + (Number(e.amount) || 0), 0);
}
function postedTeamsCount(month) {
  return teamsByStatus("confirmed").filter((t) => {
    const months = state.dues[t.id] || {};
    return Number(months[month]) > 0;
  }).length;
}

function postList() {
  return Object.keys(state.board)
    .map((id) => Object.assign({ id }, state.board[id]))
    .filter((p) => p && (p.title || p.body))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
}
function commentList(post) {
  const c = post.comments || {};
  return Object.keys(c)
    .map((id) => Object.assign({ id }, c[id]))
    .filter((x) => x && x.body)
    .sort((a, b) => (a.ts || 0) - (b.ts || 0));
}

/* ─────────────────────────────────────────────────────────
   ⑦ 공통 렌더 — 팀 선택 · 연결 상태
   ───────────────────────────────────────────────────────── */
function renderTeamSelect() {
  const sel = $("#my-team");
  if (!sel) return;
  if (!sel.dataset.built) {
    sel.innerHTML = `<option value="">우리 팀 선택</option>` +
      TEAMS.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("");
    sel.dataset.built = "1";
  }
  if (sel.value !== myTeamId()) sel.value = myTeamId();
}

function renderSyncbar() {
  const badge = $("#conn-badge");
  if (!badge) return;
  if (state.connected) {
    const t = state.updatedAt ? new Date(state.updatedAt) : null;
    badge.textContent = t
      ? `● 실시간 공유 ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`
      : "● 실시간 공유";
    badge.className = "conn is-on";
  } else {
    badge.textContent = state.loadedOnce ? "○ 연결 끊김" : "○ 연결 중…";
    badge.className = "conn is-off";
  }
}

/* ─────────────────────────────────────────────────────────
   ⑧ 홈
   ───────────────────────────────────────────────────────── */
function renderHome() {
  const root = $("#view-home");
  if (isEditing(root)) return;

  const confirmed = teamsByStatus("confirmed").length;
  const pending = teamsByStatus("pending").length;
  const declined = teamsByStatus("declined").length;
  const inSum = duesSum();
  const outSum = expenseSum();
  const polls = pollList();
  const placeOptions = pollOptions(state.polls[PLACE_POLL_ID] || {}).length;
  const optionCount = polls.reduce((n, p) => n + pollOptions(p).length, 0);
  const posts = postList();
  const latestVoteTeams = new Set();
  polls.forEach((p) => Object.keys(pollVotes(p.id)).forEach((t) => latestVoteTeams.add(t)));

  $("#hero-chips").innerHTML = `
    <span class="chip chip-amber">🗓️ ${esc(TOUR.dateShort)} 확정</span>
    <span class="chip chip-blue">📍 장소 ${esc(TOUR.placeText)} · 투표 중</span>
    <span class="chip">👥 확정 ${confirmed} · 미정 ${pending}${declined ? ` · 불참 ${declined}` : ""}</span>
  `;

  $("#home-facts").innerHTML = `
    <article class="fact">
      <span class="fact-icon" aria-hidden="true">🗓️</span>
      <div><p class="fact-label">날짜</p><p class="fact-value">${esc(TOUR.dateText)}</p><p class="fact-note">${esc(TOUR.days)} · ${esc(TOUR.season)} 여행</p></div>
    </article>
    <article class="fact">
      <span class="fact-icon" aria-hidden="true">⏰</span>
      <div><p class="fact-label">시간</p><p class="fact-value">${esc(TOUR.timeText)}</p><p class="fact-note">집결 시간은 장소 확정 후 공지</p></div>
    </article>
    <article class="fact">
      <span class="fact-icon" aria-hidden="true">📍</span>
      <div><p class="fact-label">장소</p><p class="fact-value">${esc(TOUR.placeText)}</p><p class="fact-note">후보 ${placeOptions}곳 · 투표로 결정</p></div>
    </article>
    <article class="fact">
      <span class="fact-icon" aria-hidden="true">💰</span>
      <div><p class="fact-label">회비</p><p class="fact-value">월 10만 원</p><p class="fact-note">${esc(TOUR.duesRule)}</p></div>
    </article>
  `;

  $("#home-stats").innerHTML = `
    <a class="stat" href="#members" data-nav="members">
      <p class="stat-label">참여 확정</p>
      <p class="stat-value">${confirmed}<small>팀</small></p>
      <p class="stat-note">미정 ${pending}팀</p>
    </a>
    <a class="stat" href="#dues" data-nav="dues">
      <p class="stat-label">모인 회비</p>
      <p class="stat-value">${won(inSum)}</p>
      <p class="stat-note">사용 ${won(outSum)} · 잔액 ${won(inSum - outSum)}</p>
    </a>
    <a class="stat" href="#vote" data-nav="vote">
      <p class="stat-label">진행 중 투표</p>
      <p class="stat-value">${polls.length}<small>개</small></p>
      <p class="stat-note">후보 ${optionCount}곳 · ${latestVoteTeams.size}팀 참여</p>
    </a>
    <a class="stat" href="#board" data-nav="board">
      <p class="stat-label">최근 글</p>
      <p class="stat-value">${posts.length}<small>건</small></p>
      <p class="stat-note">${posts[0] ? esc(posts[0].title).slice(0, 18) : "첫 글을 남겨 주세요"}</p>
    </a>
  `;

  const notices = noticeList();
  const top = notices[0];
  $("#home-notice").innerHTML = top
    ? `<div class="home-notice">
        <div class="home-notice-meta">
          <span class="badge ${top.tag === "중요" ? "badge-accent" : "badge-blue"}">${esc(top.tag || "공지")}</span>
          <span>${esc(top.date || fmtDate(top.ts))}</span>
        </div>
        <p class="home-notice-title">${esc(top.title)}</p>
        <p class="home-notice-body">${esc(String(top.body || "").split("\n")[0])}</p>
        <a class="link-more" href="#notices" data-nav="notices">자세히 보기 →</a>
      </div>`
    : `<p class="empty">아직 등록된 공지가 없습니다. <a href="#notices" data-nav="notices">공지</a>에서 첫 공지를 남겨 주세요.</p>`;

  const quick = [
    { nav: "notices", emoji: "📢", title: "공지사항", sub: `공지 ${notices.length}건 · 준비물` },
    { nav: "plan", emoji: "🗓️", title: "여행 계획", sub: "1·2일차 타임라인" },
    { nav: "members", emoji: "👥", title: "참여자", sub: `확정 ${confirmed} · 미정 ${pending}` },
    { nav: "dues", emoji: "💰", title: "회비", sub: `입금 ${won(inSum)}` },
    { nav: "vote", emoji: "🗳️", title: "투표", sub: `후보 ${optionCount}곳` },
    { nav: "board", emoji: "💬", title: "게시판", sub: `글 ${posts.length}건` }
  ];
  $("#home-quick").innerHTML = quick.map((q) => `
    <a class="quick-card" href="#${q.nav}" data-nav="${q.nav}">
      <span class="quick-emoji" aria-hidden="true">${q.emoji}</span>
      <span class="quick-text"><strong>${q.title}</strong><small>${esc(q.sub)}</small></span>
    </a>
  `).join("");
}

/* ─────────────────────────────────────────────────────────
   ⑨ 공지 + 준비물
   ───────────────────────────────────────────────────────── */
function renderNotices() {
  const root = $("#view-notices");
  if (isEditing(root)) return;

  const notices = noticeList();
  $("#notice-list").innerHTML = notices.length
    ? notices.map((n, i) => `
      <details class="notice-item" ${i === 0 ? "open" : ""}>
        <summary class="notice-summary">
          <div class="notice-summary-main">
            <p class="notice-date">${esc(n.date || fmtDate(n.ts))}${n.pinned ? ' · <b>고정</b>' : ""}</p>
            <p class="notice-title">
              <span class="badge ${n.tag === "중요" ? "badge-accent" : "badge-blue"}">${esc(n.tag || "공지")}</span>
              ${esc(n.title)}
            </p>
          </div>
          <span class="notice-chevron" aria-hidden="true">▾</span>
        </summary>
        <div class="notice-body">${esc(n.body || "")}</div>
        <div class="notice-actions">
          <button class="btn-mini" type="button" data-notice-del="${esc(n.id)}">삭제</button>
        </div>
      </details>
    `).join("")
    : `<p class="empty">아직 공지가 없습니다. 아래 <b>새 공지 등록</b>에서 첫 공지를 남겨 주세요.</p>`;

  renderChecklist();
}

function renderChecklist() {
  const myId = myTeamId();
  $("#checklist").innerHTML = CHECKLIST.map((c) => {
    const ids = checklistTeams(c.id);
    const mine = myId && ids.indexOf(myId) !== -1;
    const names = ids.map((id) => teamName(id) || "?").join(", ");
    return `
      <li>
        <label class="check-item">
          <input type="checkbox" data-check="${c.id}" ${mine ? "checked" : ""} ${myId ? "" : "disabled"}>
          <span class="check-box" aria-hidden="true"></span>
          <span class="check-text">${esc(c.label)}</span>
          <span class="check-count" title="${esc(names)}">${ids.length ? ids.length + "팀" : ""}</span>
        </label>
      </li>`;
  }).join("");

  const total = CHECKLIST.length;
  const done = CHECKLIST.filter((c) => checklistTeams(c.id).length > 0).length;
  $("#checklist-counter").textContent = `${done} / ${total}`;
  $("#checklist-progress").style.width = (total ? Math.round((done / total) * 100) : 0) + "%";
}

/* ─────────────────────────────────────────────────────────
   ⑩ 여행 계획
   ───────────────────────────────────────────────────────── */
function renderPlan() {
  const root = $("#view-plan");
  if (isEditing(root)) return;

  $("#plan-days").innerHTML = PLAN.map((day) => `
    <section class="day-card">
      <div class="day-head">
        <span class="day-num" aria-hidden="true">${day.day}일</span>
        <div><p class="day-title">${esc(day.title)}</p><p class="day-date">${esc(day.date)}</p></div>
      </div>
      <ul class="timeline">
        ${day.items.map((it, idx) => {
          const draft = String(it.note || "").indexOf("미정") === 0;
          return `<li>
            <p class="tl-time">${esc(it.time)}</p>
            <div class="tl-main">
              <p class="tl-title">${esc(it.title)}${draft ? ' <span class="badge badge-amber">미정</span>' : ""}</p>
              ${it.note ? `<p class="tl-note">${esc(it.note)}</p>` : ""}
            </div>
          </li>`;
        }).join("")}
      </ul>
    </section>
  `).join("");

  const candidates = [];
  const placePoll = state.polls[PLACE_POLL_ID];
  if (placePoll) {
    pollOptions(placePoll).forEach((o) => {
      candidates.push({ poll: placePoll.title, label: o.label, note: o.note || "", votes: optionVoters(PLACE_POLL_ID, o.id).length });
    });
  }
  $("#stay-count").textContent = candidates.length + "곳";
  $("#stay-list").innerHTML = candidates.length
    ? candidates.map((c) => `
      <li>
        <span class="li-icon" aria-hidden="true">🏡</span>
        <span><strong>${esc(c.label)}</strong><small>${esc(c.note || c.poll)}</small></span>
        <span class="badge badge-blue">${c.votes}표</span>
      </li>`).join("")
    : `<li><span class="li-icon" aria-hidden="true">🏡</span><span><strong>아직 후보가 없습니다</strong><small>투표 화면에서 후보를 추가해 주세요</small></span></li>`;

  $("#move-list").innerHTML = MOVES.map((m) => `
    <li>
      <span class="li-icon" aria-hidden="true">${m.icon}</span>
      <span><strong>${esc(m.title)}</strong><small>${esc(m.note)}</small></span>
    </li>`).join("");
}

/* ─────────────────────────────────────────────────────────
   ⑪ 참여자
   ───────────────────────────────────────────────────────── */
function adultSum(teams) {
  return teams.reduce((s, t) => s + (Number((state.teams[t.id] || {}).adults) || 0), 0);
}
function kidSum(teams) {
  return teams.reduce((s, t) => s + (Number((state.teams[t.id] || {}).kids) || 0), 0);
}

function teamCard(t) {
  const row = state.teams[t.id] || {};
  const status = teamStatus(t.id);
  return `
    <article class="team-card" data-team="${t.id}">
      <header class="team-top">
        <strong class="team-name">${esc(t.name)}</strong>
        <span class="badge ${status === "confirmed" ? "badge-green" : status === "declined" ? "badge-gray" : "badge-amber"}">${STATUS_LABEL[status]}</span>
      </header>
      <div class="seg" role="group" aria-label="${esc(t.name)} 참여 상태">
        ${STATUS_ORDER.map((s) => `
          <button type="button" class="seg-btn ${status === s ? "is-on" : ""}" data-team-status="${t.id}" data-status="${s}">${STATUS_LABEL[s]}</button>
        `).join("")}
      </div>
      <div class="people">
        <label class="num-field"><span>성인</span>
          <input type="number" inputmode="numeric" min="0" max="30" value="${row.adults == null ? "" : Number(row.adults)}" placeholder="0" data-team-field="adults" data-team-id="${t.id}">
        </label>
        <label class="num-field"><span>아이</span>
          <input type="number" inputmode="numeric" min="0" max="30" value="${row.kids == null ? "" : Number(row.kids)}" placeholder="0" data-team-field="kids" data-team-id="${t.id}">
        </label>
      </div>
      <label class="memo-field"><span class="sr-only">메모</span>
        <input type="text" maxlength="60" value="${esc(row.memo || "")}" placeholder="메모 (예: 늦게 도착, 아이 2명)" data-team-field="memo" data-team-id="${t.id}">
      </label>
    </article>
  `;
}

function renderMembers() {
  const root = $("#view-members");
  if (isEditing(root)) return;

  const confirmed = teamsByStatus("confirmed");
  const pending = teamsByStatus("pending");
  const declined = teamsByStatus("declined");

  $("#confirmed-count").textContent = confirmed.length + "팀";
  $("#pending-count").textContent = pending.length + "팀";
  $("#declined-count").textContent = declined.length + "팀";

  $("#attend-summary").innerHTML = `
    <article class="attend-card is-confirmed">
      <p class="attend-label">✅ 확정</p>
      <p class="attend-value">${confirmed.length}팀</p>
      <p class="attend-names">성인 ${adultSum(confirmed)} · 아이 ${kidSum(confirmed)}</p>
    </article>
    <article class="attend-card is-pending">
      <p class="attend-label">⏳ 미정</p>
      <p class="attend-value">${pending.length}팀</p>
      <p class="attend-names">회신 대기 중</p>
    </article>
  `;

  $("#team-grid-confirmed").innerHTML = confirmed.length ? confirmed.map(teamCard).join("") : `<p class="empty">확정된 팀이 없습니다.</p>`;
  $("#team-grid-pending").innerHTML = pending.length ? pending.map(teamCard).join("") : `<p class="empty">미정 팀이 없습니다.</p>`;
  $("#declined-group").hidden = declined.length === 0;
  $("#team-grid-declined").innerHTML = declined.map(teamCard).join("");
}

/* ─────────────────────────────────────────────────────────
   ⑫ 회비
   ───────────────────────────────────────────────────────── */
function renderDues() {
  const root = $("#view-dues");
  if (isEditing(root)) return;

  const inSum = duesSum();
  const outSum = expenseSum();
  const confirmed = teamsByStatus("confirmed");

  $("#money-summary").innerHTML = `
    <article class="money-card"><p class="money-label">총 입금</p><p class="money-value">${won(inSum)}</p></article>
    <article class="money-card"><p class="money-label">총 사용</p><p class="money-value">${won(outSum)}</p></article>
    <article class="money-card is-balance"><p class="money-label">잔액</p><p class="money-value">${won(inSum - outSum)}</p></article>
  `;

  $("#month-tabs").innerHTML = TOUR.duesMonths.map((m) => `
    <button type="button" role="tab" class="month-tab ${ui.duesMonth === m ? "is-on" : ""}" data-month="${m}" aria-selected="${ui.duesMonth === m}">${monthShort(m)}</button>
  `).join("");

  const m = ui.duesMonth;
  const paid = postedTeamsCount(m);
  $("#deposit-counter").textContent = `${paid} / ${confirmed.length}팀`;
  $("#deposit-list").innerHTML = confirmed.length
    ? confirmed.map((t) => {
      const months = state.dues[t.id] || {};
      const amount = Number(months[m]) || 0;
      return `
        <li>
          <label class="deposit-item">
            <input type="checkbox" data-dues-team="${t.id}" data-dues-month="${m}" ${amount > 0 ? "checked" : ""}>
            <span class="deposit-text"><strong>${esc(t.name)}</strong><small>${esc(monthLabel(m))} · ${won(TOUR.monthlyDues)}</small></span>
            <span class="badge ${amount > 0 ? "badge-blue" : "badge-gray"}">${amount > 0 ? "입금" : "미입금"}</span>
          </label>
        </li>`;
    }).join("")
    : `<li><p class="empty">확정된 팀이 없습니다.</p></li>`;

  const expenses = expenseList();
  $("#expense-total").textContent = won(outSum);
  $("#expense-body").innerHTML = expenses.length
    ? expenses.map((e) => `
      <tr>
        <td class="nowrap">${esc(e.date || "")}</td>
        <td>${esc(e.item)}</td>
        <td class="num">${won(e.amount)}</td>
        <td class="muted">${esc(e.note || "")}</td>
        <td><button class="icon-btn" type="button" data-expense-del="${esc(e.id)}" aria-label="삭제">✕</button></td>
      </tr>`).join("")
    : `<tr><td colspan="5" class="empty-cell">아직 사용내역이 없습니다.</td></tr>`;
}

/* ─────────────────────────────────────────────────────────
   ⑬ 투표
   ───────────────────────────────────────────────────────── */
function renderVote() {
  const root = $("#view-vote");
  if (isEditing(root)) return;

  const polls = pollList();
  const myId = myTeamId();

  $("#poll-wrap").innerHTML = polls.length
    ? polls.map((poll) => {
      const options = pollOptions(poll);
      const votes = pollVotes(poll.id);
      const totalVotes = Object.keys(votes).length;
      const myVote = myId ? votes[myId] : "";
      return `
        <section class="panel poll" data-poll="${esc(poll.id)}">
          <div class="poll-head">
            <div>
              <h2 class="poll-title">${esc(poll.title)}</h2>
              ${poll.desc ? `<p class="poll-desc">${esc(poll.desc)}</p>` : ""}
            </div>
            <span class="badge badge-blue">${totalVotes}팀 참여</span>
          </div>
          <p class="poll-meta">마감 ${esc(poll.deadline || "추후 공지")} · 팀당 한 표 · 같은 항목을 다시 누르면 취소</p>
          <ul class="option-list">
            ${options.length ? options.map((o) => {
              const voters = optionVoters(poll.id, o.id);
              const pct = totalVotes ? Math.round((voters.length / totalVotes) * 100) : 0;
              const mine = myVote === o.id;
              return `
                <li class="option ${mine ? "is-mine" : ""}">
                  <button type="button" class="option-btn" data-vote-poll="${esc(poll.id)}" data-vote-option="${esc(o.id)}" ${myId ? "" : "disabled"}>
                    <span class="option-bar" style="width:${pct}%"></span>
                    <span class="option-main">
                      <span class="option-label">${mine ? "✅ " : ""}${esc(o.label)}</span>
                      <span class="option-note">${esc(o.note || "")}${voters.length ? ` · ${esc(voters.map((t) => teamName(t) || "?").join(", "))}` : ""}</span>
                    </span>
                    <span class="option-count">${voters.length}표</span>
                  </button>
                  <button class="icon-btn option-del" type="button" data-option-del-poll="${esc(poll.id)}" data-option-del="${esc(o.id)}" aria-label="후보 삭제">✕</button>
                </li>`;
            }).join("") : `<li><p class="empty">아직 후보가 없습니다. 아래에서 첫 후보를 추가해 주세요.</p></li>`}
          </ul>
          ${myId ? "" : `<p class="hint">위쪽 <b>우리 팀</b>을 먼저 골라 주세요. 고르면 투표할 수 있어요.</p>`}
          <form class="inline-form" data-option-form="${esc(poll.id)}">
            <input class="input input-sm" type="text" maxlength="40" placeholder="새 후보 (예: 양평 펜션)" data-option-label required>
            <input class="input input-sm" type="text" maxlength="60" placeholder="설명 (선택)" data-option-note>
            <button class="btn btn-secondary btn-sm" type="submit">후보 추가</button>
          </form>
        </section>`;
    }).join("")
    : `<p class="empty">아직 투표가 없습니다. 아래 <b>새 투표 만들기</b>로 첫 투표를 만들어 주세요.</p>`;
}

/* ─────────────────────────────────────────────────────────
   ⑭ 게시판
   ───────────────────────────────────────────────────────── */
function renderBoard() {
  const root = $("#view-board");
  if (isEditing(root)) return;

  const posts = postList();
  $("#post-list").innerHTML = posts.length
    ? posts.map((p) => {
      const comments = commentList(p);
      return `
        <article class="post" data-post="${esc(p.id)}">
          <header class="post-head">
            <div>
              <p class="post-author">${esc(p.author || "이름 없음")} <span class="post-date">${esc(fmtDate(p.ts))}</span></p>
              <h2 class="post-title">${esc(p.title || "(제목 없음)")}</h2>
            </div>
            <button class="icon-btn" type="button" data-post-del="${esc(p.id)}" aria-label="글 삭제">✕</button>
          </header>
          <div class="post-body">${esc(p.body || "").replace(/\n/g, "<br>")}</div>
          <div class="comments">
            ${comments.length ? comments.map((c) => `
              <div class="comment">
                <p class="comment-head"><b>${esc(c.author || "?")}</b> <span>${esc(fmtDate(c.ts))}</span>
                  <button class="icon-btn tiny" type="button" data-comment-del-post="${esc(p.id)}" data-comment-del="${esc(c.id)}" aria-label="댓글 삭제">✕</button>
                </p>
                <p class="comment-body">${esc(c.body).replace(/\n/g, "<br>")}</p>
              </div>`).join("") : ""}
            <form class="inline-form comment-form" data-comment-form="${esc(p.id)}">
              <input class="input input-sm" type="text" maxlength="300" placeholder="댓글 달기" data-comment-input required>
              <button class="btn btn-secondary btn-sm" type="submit">등록</button>
            </form>
          </div>
        </article>`;
    }).join("")
    : `<p class="empty">아직 글이 없습니다. 첫 글을 남겨 주세요.</p>`;
}

/* ─────────────────────────────────────────────────────────
   ⑮ 전체 렌더 · 라우팅
   ───────────────────────────────────────────────────────── */
function isEditing(root) {
  if (!root) return false;
  const a = document.activeElement;
  if (!a || !root.contains(a)) return false;
  // 글자를 입력 중인 칸만 보호한다 (비어 있거나 체크박스·버튼이면 다시 그려도 된다)
  const isText = a.tagName === "TEXTAREA" ||
    (a.tagName === "INPUT" && ["text", "number", "search", "password", "email", "tel", "url", "date", ""].indexOf(a.type) !== -1);
  if (!isText) return false;
  return String(a.value || "") !== "";
}

function renderAll() {
  renderSyncbar();
  renderTeamSelect();
  renderHome();
  renderNotices();
  renderPlan();
  renderMembers();
  renderDues();
  renderVote();
  renderBoard();
}

function route(name) {
  const view = ["home", "notices", "plan", "members", "dues", "vote", "board"].indexOf(name) !== -1 ? name : "home";
  ui.view = view;
  $$(".view").forEach((el) => { el.hidden = el.id !== "view-" + view; });
  $$(".tab").forEach((b) => {
    const on = b.dataset.nav === view;
    b.classList.toggle("is-active", on);
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  renderAll();
  window.scrollTo({ top: 0, behavior: "auto" });
}

function currentHashView() {
  return (location.hash || "#home").replace("#", "") || "home";
}

/* ─────────────────────────────────────────────────────────
   ⑯ 이벤트
   ───────────────────────────────────────────────────────── */
function bindEvents() {
  document.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-nav]");
    if (nav) {
      e.preventDefault();
      const name = nav.dataset.nav;
      if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
      route(name);
      return;
    }

    const statusBtn = e.target.closest("[data-team-status]");
    if (statusBtn) {
      const id = statusBtn.dataset.teamStatus;
      const status = statusBtn.dataset.status;
      write(`/teams/${id}/status`, status, `${teamName(id)} → ${STATUS_LABEL[status]}`).then((ok) => {
        if (ok) renderMembers();
      });
      return;
    }

    const noticeDel = e.target.closest("[data-notice-del]");
    if (noticeDel) {
      if (!confirm("이 공지를 삭제할까요?")) return;
      remove(`/notices/${noticeDel.dataset.noticeDel}`, "공지를 삭제했습니다");
      return;
    }

    const expenseDel = e.target.closest("[data-expense-del]");
    if (expenseDel) {
      if (!confirm("이 사용내역을 삭제할까요?")) return;
      remove(`/expenses/${expenseDel.dataset.expenseDel}`, "사용내역을 삭제했습니다");
      return;
    }

    const monthBtn = e.target.closest("[data-month]");
    if (monthBtn) { ui.duesMonth = monthBtn.dataset.month; renderDues(); return; }

    const voteBtn = e.target.closest("[data-vote-poll]");
    if (voteBtn) {
      const pollId = voteBtn.dataset.votePoll;
      const optionId = voteBtn.dataset.voteOption;
      const t = myTeamId();
      if (!t) { toast("먼저 위쪽에서 '우리 팀'을 골라 주세요."); return; }
      const votes = pollVotes(pollId);
      if (votes[t] === optionId) {
        remove(`/votes/${pollId}/${t}`, "투표를 취소했습니다");
      } else {
        write(`/votes/${pollId}/${t}`, optionId, "투표했습니다");
      }
      return;
    }

    const optDel = e.target.closest("[data-option-del]");
    if (optDel) {
      const pollId = optDel.dataset.optionDelPoll;
      const optionId = optDel.dataset.optionDel;
      const voters = optionVoters(pollId, optionId);
      if (voters.length && !confirm(`${voters.length}팀이 투표한 후보입니다. 삭제하면 그 표도 사라져요. 삭제할까요?`)) return;
      Promise.all(voters.map((t) => db.del(`/votes/${pollId}/${t}`).catch(() => {})))
        .then(() => remove(`/polls/${pollId}/options/${optionId}`, "후보를 삭제했습니다"));
      return;
    }

    const postDel = e.target.closest("[data-post-del]");
    if (postDel) {
      if (!confirm("이 글을 삭제할까요? 댓글도 함께 삭제됩니다.")) return;
      remove(`/board/${postDel.dataset.postDel}`, "글을 삭제했습니다");
      return;
    }

    const commentDel = e.target.closest("[data-comment-del]");
    if (commentDel) {
      if (!confirm("이 댓글을 삭제할까요?")) return;
      remove(`/board/${commentDel.dataset.commentDelPost}/comments/${commentDel.dataset.commentDel}`, "댓글을 삭제했습니다");
      return;
    }

    const refresh = e.target.closest("#refresh-btn");
    if (refresh) { db.pull().then((ok) => toast(ok ? "최신 내용으로 새로고침했습니다" : "연결이 끊겨 있어요")); }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;

    if (t.id === "my-team") {
      ui.myTeam = teamMeta(t.value) ? t.value : "";
      store.set(CONFIG.teamKey, ui.myTeam);
      db.pull();
      toast(ui.myTeam ? `우리 팀: ${myTeamName()}` : "우리 팀을 선택하지 않았습니다");
      return;
    }

    if (t.matches("[data-check]")) {
      const tId = myTeamId();
      if (!tId) { toast("먼저 위쪽에서 '우리 팀'을 골라 주세요."); renderChecklist(); return; }
      const itemId = t.dataset.check;
      if (t.checked) write(`/checklist/${itemId}/${tId}`, Date.now());
      else remove(`/checklist/${itemId}/${tId}`);
      return;
    }

    if (t.matches("[data-dues-team]")) {
      const teamId = t.dataset.duesTeam;
      const month = t.dataset.duesMonth;
      if (t.checked) write(`/dues/${teamId}/${month}`, TOUR.monthlyDues, `${teamName(teamId)} ${monthLabel(month)} 입금 처리`);
      else remove(`/dues/${teamId}/${month}`, `${teamName(teamId)} ${monthLabel(month)} 입금 취소`);
      return;
    }

    if (t.matches("[data-team-field]")) {
      const teamId = t.dataset.teamId;
      const field = t.dataset.teamField;
      let value = t.value;
      if (field === "adults" || field === "kids") {
        value = t.value === "" ? null : Math.max(0, Math.min(30, Number(t.value) || 0));
        if (value === null) remove(`/teams/${teamId}/${field}`);
        else write(`/teams/${teamId}/${field}`, value);
      } else {
        value = String(value || "").trim();
        if (!value) remove(`/teams/${teamId}/${field}`);
        else write(`/teams/${teamId}/${field}`, value);
      }
      return;
    }

    if (t.id === "post-author-select") {
      const wrap = $("#post-author-custom-wrap");
      const custom = t.value === "__custom__";
      wrap.hidden = !custom;
      ui.author = custom ? "" : t.value;
      if (custom) $("#post-author-custom").focus();
      return;
    }
  });

  document.addEventListener("submit", (e) => {
    const form = e.target;

    if (form.id === "notice-form") {
      e.preventDefault();
      const title = $("#notice-title").value.trim();
      const body = $("#notice-body").value.trim();
      if (!title || !body) { toast("제목과 내용을 입력해 주세요."); return; }
      const id = uid("n");
      const isFirst = noticeList().length === 0;
      write(`/notices/${id}`, {
        title, body,
        tag: $("#notice-tag").value,
        pinned: $("#notice-pinned").checked || isFirst,
        author: myTeamName() || "",
        date: todayISO(),
        ts: Date.now()
      }, "공지를 등록했습니다").then((ok) => {
        if (!ok) return;
        form.reset();
        $("#notice-pinned").checked = false;
        renderNotices();
      });
      return;
    }

    if (form.id === "expense-form") {
      e.preventDefault();
      const item = $("#expense-item").value.trim();
      const amount = Number($("#expense-amount").value) || 0;
      const date = $("#expense-date").value;
      if (!item || amount <= 0 || !date) { toast("날짜·항목·금액을 확인해 주세요."); return; }
      write(`/expenses/${uid("e")}`, {
        date, item, amount,
        note: $("#expense-note").value.trim(),
        ts: Date.now()
      }, "사용내역을 추가했습니다").then((ok) => {
        if (!ok) return;
        $("#expense-item").value = "";
        $("#expense-amount").value = "";
        $("#expense-note").value = "";
        renderDues();
      });
      return;
    }

    if (form.id === "poll-form") {
      e.preventDefault();
      const title = $("#poll-title").value.trim();
      if (!title) return;
      write(`/polls/${uid("p")}`, {
        title,
        desc: $("#poll-desc").value.trim(),
        deadline: $("#poll-deadline").value.trim() || "추후 공지",
        ts: Date.now()
      }, "투표를 만들었습니다").then((ok) => {
        if (!ok) return;
        form.reset();
        renderVote();
      });
      return;
    }

    const optionForm = form.closest("[data-option-form]");
    if (optionForm) {
      e.preventDefault();
      const pollId = optionForm.dataset.optionForm;
      const label = $("[data-option-label]", optionForm).value.trim();
      const note = $("[data-option-note]", optionForm).value.trim();
      if (!label) return;
      write(`/polls/${pollId}/options/${uid("o")}`, { label, note, ts: Date.now() }, "후보를 추가했습니다").then((ok) => {
        if (ok) renderVote();
      });
      return;
    }

    if (form.id === "post-form") {
      e.preventDefault();
      const sel = $("#post-author-select").value;
      const author = sel === "__custom__" ? $("#post-author-custom").value.trim() : sel;
      const title = $("#post-title").value.trim();
      const body = $("#post-body").value.trim();
      if (!author) { toast("작성자를 골라 주세요."); return; }
      if (!title || !body) { toast("제목과 내용을 입력해 주세요."); return; }
      store.set(CONFIG.authorKey, author);
      write(`/board/${uid("b")}`, { author, title, body, ts: Date.now() }, "글을 등록했습니다").then((ok) => {
        if (!ok) return;
        $("#post-title").value = "";
        $("#post-body").value = "";
        renderBoard();
        db.pull();
      });
      return;
    }

    const commentForm = form.closest("[data-comment-form]");
    if (commentForm) {
      e.preventDefault();
      const postId = commentForm.dataset.commentForm;
      const input = $("[data-comment-input]", commentForm);
      const body = input.value.trim();
      if (!body) return;
      const author = myTeamName() || $("#post-author-custom").value.trim() || "가족";
      write(`/board/${postId}/comments/${uid("c")}`, { author, body, ts: Date.now() }, "댓글을 등록했습니다").then((ok) => {
        if (!ok) return;
        input.value = "";
        renderBoard();
        db.pull();
      });
      return;
    }
  });
}

/* ─────────────────────────────────────────────────────────
   ⑰ 입장 게이트
   ───────────────────────────────────────────────────────── */
async function submitGate(e) {
  e.preventDefault();
  const input = $("#gate-password");
  const err = $("#gate-error");
  const value = input.value.trim();
  if (!value) return;
  const hash = await sha256Hex(value);
  if (hash !== CONFIG.gate.sha256) {
    err.hidden = false;
    input.value = "";
    input.focus();
    return;
  }
  err.hidden = true;
  store.set(CONFIG.gate.key, Date.now());
  enterApp();
}

function enterApp() {
  $("#gate").hidden = true;
  $("#app").hidden = false;
  renderTeamSelect();
  const authorSel = $("#post-author-select");
  if (authorSel) {
    authorSel.innerHTML = TEAMS.map((t) => `<option value="${esc(t.name)}">${esc(t.name)}</option>`).join("") +
      `<option value="__custom__">직접 입력</option>`;
    const saved = ui.author || myTeamName();
    if (saved && TEAMS.some((t) => t.name === saved)) authorSel.value = saved;
  }
  $("#expense-date").value = todayISO();
  route(currentHashView());
  db.pull();
  db.startLive();
}

/* ─────────────────────────────────────────────────────────
   ⑱ 시작
   ───────────────────────────────────────────────────────── */
function init() {
  bindEvents();
  $("#gate-form").addEventListener("submit", submitGate);
  window.addEventListener("hashchange", () => {
    if (!$("#app").hidden) route(currentHashView());
  });

  if (store.get(CONFIG.gate.key, 0)) {
    enterApp();
  } else {
    $("#gate").hidden = false;
    $("#app").hidden = true;
    $("#gate-password").focus();
  }
}

document.addEventListener("DOMContentLoaded", init);
