/* =========================================================
   우리 가족 여행 · 2027 봄 — app.js
   순수 바닐라 JS · 외부 라이브러리 없음
   · 입장 암호 게이트 (SHA-256 비교)
   · Firebase Realtime Database 실시간 공유
     경로: /family_trip_2027  (Firebase 인증 토큰이 있어야 읽고 쓸 수 있습니다.
     이 사이트 전용 계정으로 자동 로그인하고, 계정 비밀번호는 코드에 두지 않고
     방문자가 넣은 입장 암호에서 유도합니다.)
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
  admin: {
    // 관리자 암호의 SHA-256 (평문은 코드에 없음)
    sha256: "03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4",
    key: "familyTrip2027.admin.v1"
  },
  db: {
    base: "https://jarvis-family-office-default-rtdb.asia-southeast1.firebasedatabase.app/family_trip_2027",
    pollMs: 10000,
    // 여행 사이트 전용 공용 계정. 비밀번호는 저장소에 두지 않고
    // 입장 암호에서 유도합니다(salt + 입장 암호 + suffix 의 SHA-256).
    // RTDB 규칙: /family_trip_2027 은 이 계정만, 비서실 경로는 이 계정을 제외한 로그인 사용자만.
    auth: {
      email: "trip@jarvis.local",
      apiKey: "AIzaSyBzqrzbaqOY2qsyFFtvCRNJifVzssiF9YU",
      salt: "ft2027|",
      suffix: "|jarvis-family-office",
      key: "familyTrip2027.auth.v1"
    }
  },
  teamKey: "familyTrip2027.team.v2",
  // 이 기기가 투표별로 고른 팀 (pollId → teamId) — 기기당 1표 잠금용
  deviceVoteKey: "familyTrip2027.deviceVotes.v1",
  authorKey: "familyTrip2027.author.v2",
  commentAuthorKey: "familyTrip2027.commentAuthor.v1",
  commentAuthorCustomKey: "familyTrip2027.commentAuthorCustom.v1"
};

/* ─────────────────────────────────────────────────────────
   ② 고정 데이터 (여행 기본 정보 · 팀 명단)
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
  { id: "esther",   name: "에스더네", status: "confirmed" },
  { id: "kyungmin", name: "경민이네", status: "confirmed" },
  { id: "esra",     name: "에스라네", status: "confirmed" },
  { id: "yabes",    name: "야베스네", status: "confirmed" },
  { id: "sungyi",   name: "성이",     status: "confirmed" },
  { id: "sumin",    name: "수민이",   status: "confirmed" },

  { id: "sunwoo",   name: "선우네",   status: "pending" },
  { id: "bunseung", name: "분승이네", status: "pending" },
  { id: "boram",    name: "보람이네", status: "pending" },
  { id: "euncheol", name: "은철이네", status: "pending" },
  { id: "sewon",    name: "세원이",   status: "pending" },
  { id: "hyun",     name: "현이네",   status: "pending" },
  { id: "suhyun",   name: "수현이",   status: "pending" },
  { id: "hyojin",   name: "효진이",   status: "pending" }
];

const STATUS_LABEL = { confirmed: "참여", pending: "미정", declined: "불참" };
const STATUS_ORDER = ["confirmed", "pending", "declined"];
const PLACE_POLL_ID = "place";
// 새 후보 추가 폼 대신 '의견 남기기'를 붙이는 투표 (미혼 참여자 회비)
const COMMENT_POLL_IDS = ["unmarried_fee"];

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
function fmtDateTime(ts) {
  const d = new Date(ts);
  if (isNaN(d)) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${fmtDate(ts)} ${p(d.getHours())}:${p(d.getMinutes())}`;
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

/* 이 기기 1표 잠금 — localStorage(familyTrip2027.deviceVotes.v1) */
function deviceVoteMap() {
  const v = store.get(CONFIG.deviceVoteKey, {});
  return v && typeof v === "object" ? v : {};
}
function deviceVoteTeam(pollId) {
  const t = deviceVoteMap()[pollId];
  return t && teamMeta(t) ? t : "";
}
function setDeviceVoteTeam(pollId, teamId) {
  const map = deviceVoteMap();
  if (teamId) map[pollId] = teamId; else delete map[pollId];
  store.set(CONFIG.deviceVoteKey, map);
}
// 서버에 실제로 남아 있는 이 기기의 표만 잠금으로 인정한다
// (다른 사람이 그 표를 지웠거나 후보가 삭제됐으면 잠금을 풀어 다시 고를 수 있게)
function liveDeviceTeam(pollId) {
  const t = deviceVoteTeam(pollId);
  if (!t) return "";
  if (pollVotes(pollId)[t]) return t;
  setDeviceVoteTeam(pollId, "");
  return "";
}

/* ────────────────────────────────────────────────────────
   관리자 모드 — 이 기기에서만 켜지는 편집 권한
   · 일반 친척: 투표·후보 추가·의견·참여자·글쓰기·댓글
   · 관리자: 삭제(✕), 공지 등록, 회비 입금 체크·지출 추가
   ───────────────────────────────────────────────────────── */
function isAdmin() { return !!ui.admin; }

function renderAdminBtn() {
  const btn = $("#admin-btn");
  if (!btn) return;
  btn.textContent = ui.admin ? "🔓 관리자" : "🔒 관리자";
  btn.classList.toggle("is-on", ui.admin);
  btn.setAttribute("aria-pressed", ui.admin ? "true" : "false");
  btn.setAttribute("aria-label", ui.admin ? "관리자 모드 잠그기" : "관리자 모드 켜기");
}

function applyAdminUI() {
  const noticePanel = $("#notice-add-panel");
  if (noticePanel) noticePanel.hidden = !ui.admin;
  const expensePanel = $("#expense-add-panel");
  if (expensePanel) expensePanel.hidden = !ui.admin;
  document.body.classList.toggle("is-admin", ui.admin);
}

function setAdmin(on) {
  ui.admin = !!on;
  if (on) store.set(CONFIG.admin.key, Date.now());
  else store.remove(CONFIG.admin.key);
  applyAdminUI();
  renderAdminBtn();
  renderAll();
}

function openAdminModal() {
  const modal = $("#admin-modal");
  if (!modal) return;
  modal.hidden = false;
  document.body.classList.add("sheet-open");
  const err = $("#admin-error");
  if (err) err.hidden = true;
  const input = $("#admin-password");
  if (input) {
    input.value = "";
    try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
  }
}

function closeAdminModal() {
  const modal = $("#admin-modal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  const voteSheet = $("#vote-sheet");
  if (!voteSheet || voteSheet.hidden) document.body.classList.remove("sheet-open");
  const btn = $("#admin-btn");
  if (btn && document.contains(btn)) { try { btn.focus({ preventScroll: true }); } catch (e) {} }
}

async function submitAdminModal(e) {
  e.preventDefault();
  const input = $("#admin-password");
  const err = $("#admin-error");
  const value = input ? input.value.trim() : "";
  if (!value) return;
  const hash = await sha256Hex(value);
  if (hash !== CONFIG.admin.sha256) {
    if (err) err.hidden = false;
    if (input) { input.value = ""; input.focus(); }
    return;
  }
  if (err) err.hidden = true;
  if (input) input.value = "";
  closeAdminModal();
  setAdmin(true);
  toast("관리자 모드로 들어왔습니다");
}

let toastTimer = null;
function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

/* 계좌번호 복사 — 클립보드 API, 막히면 예전 방식으로 한 번 더 */
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) { /* 아래 예전 방식 시도 */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (err) {
    return false;
  }
}

async function copyAccount(btn) {
  const text = btn.dataset.copyAccount || "";
  const ok = text ? await copyText(text) : false;
  if (!ok) { toast("복사하지 못했어요. 계좌번호를 길게 눌러 복사해 주세요"); return; }
  const label = btn.textContent;
  btn.textContent = "✓ 복사됨";
  btn.classList.add("is-done");
  toast(`계좌번호 ${text} 복사됨`);
  setTimeout(() => {
    btn.textContent = label;
    btn.classList.remove("is-done");
  }, 1600);
}

/* ─────────────────────────────────────────────────────────
   ④ 상태
   ───────────────────────────────────────────────────────── */
const state = {
  teams: {},        // teams/{teamId} = { status, adults, kids, memo }
  notices: {},      // notices/{id} = { title, body, tag, pinned, ts }
  polls: {},        // polls/{pollId} = { title, desc, deadline, ts, options:{id:{label,note,ts}} }
  votes: {},        // votes/{pollId}/{teamId} = optionId
  dues: {},         // dues/{teamId}/{month} = amount
  expenses: {},     // expenses/{id} = { date, item, amount, note, ts }
  board: {},        // board/{postId} = { author, title, body, ts, comments:{cid:{author,body,ts}} }
  pollComments: {}, // poll_comments/{pollId}/{commentId} = { author, body, ts }
  connected: false,
  updatedAt: 0,
  loadedOnce: false
};

const ui = {
  view: "home",
  // 이 기기에서만 켜지는 관리자(편집) 권한 — localStorage(familyTrip2027.admin.v1)
  admin: !!store.get(CONFIG.admin.key, 0),
  duesMonth: TOUR.duesMonths[0],
  // 예전 상단 '우리 팀' 선택값이 남아 있으면 게시판 작성자 기본값으로만 쓴다 (화면에는 없음)
  myTeam: store.get(CONFIG.teamKey, ""),
  author: store.get(CONFIG.authorKey, ""),
  commentAuthor: store.get(CONFIG.commentAuthorKey, ""),
  commentAuthorCustom: store.get(CONFIG.commentAuthorCustomKey, ""),
  sheet: null,       // { pollId, optionId }
  sheetReturn: null, // 시트를 닫을 때 초점을 돌려줄 요소
  memoOpen: {},      // 참여자 메모 편집을 펼친 팀
  commentsOpen: {}   // 투표별 '의견 남기기'를 펼친 상태 (기본은 접힘)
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
   ④-2 Firebase Auth (이메일/비밀번호 · REST)
   · 여행 사이트 전용 계정(trip@jarvis.local)으로 자동 로그인합니다.
   · 계정 비밀번호는 코드에 없습니다 — 방문자가 넣은 입장 암호에서 유도합니다.
   · 받은 ID 토큰을 RTDB 요청(?auth=)에 붙이고, 만료 5분 전부터 스스로 갱신합니다.
   ───────────────────────────────────────────────────────── */
const auth = { idToken: "", refreshToken: "", expiresAt: 0, email: "" };

function authLoad() {
  const saved = store.get(CONFIG.db.auth.key, null);
  if (saved && typeof saved.refreshToken === "string" && saved.refreshToken) {
    auth.idToken = typeof saved.idToken === "string" ? saved.idToken : "";
    auth.refreshToken = saved.refreshToken;
    auth.expiresAt = Number(saved.expiresAt) || 0;
    auth.email = typeof saved.email === "string" ? saved.email : "";
  }
}

function authSave() {
  store.set(CONFIG.db.auth.key, {
    idToken: auth.idToken, refreshToken: auth.refreshToken,
    expiresAt: auth.expiresAt, email: auth.email
  });
}

function authClear() {
  auth.idToken = "";
  auth.refreshToken = "";
  auth.expiresAt = 0;
  auth.email = "";
  store.remove(CONFIG.db.auth.key);
}

/* 입장 암호 → 여행 사이트 계정 비밀번호 */
async function tripPassword(gatePassword) {
  return sha256Hex(CONFIG.db.auth.salt + gatePassword + CONFIG.db.auth.suffix);
}

async function authSignIn(gatePassword) {
  const password = await tripPassword(gatePassword);
  const url = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" +
    encodeURIComponent(CONFIG.db.auth.apiKey);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: CONFIG.db.auth.email, password, returnSecureToken: true })
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || !out.idToken) {
    const code = (out && out.error && out.error.message) || ("HTTP " + res.status);
    throw Object.assign(new Error(code), { code });
  }
  auth.idToken = out.idToken;
  auth.refreshToken = out.refreshToken;
  auth.expiresAt = Date.now() + (Number(out.expiresIn) || 3600) * 1000;
  auth.email = out.email || CONFIG.db.auth.email;
  authSave();
  return auth.email;
}

async function authRefresh() {
  if (!auth.refreshToken) throw Object.assign(new Error("auth-required"), { code: "auth-required" });
  const url = "https://securetoken.googleapis.com/v1/token?key=" + encodeURIComponent(CONFIG.db.auth.apiKey);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(auth.refreshToken)
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || !out.id_token) {
    authClear();
    throw Object.assign(new Error("auth-required"), { code: "auth-required" });
  }
  auth.idToken = out.id_token;
  auth.refreshToken = out.refresh_token || auth.refreshToken;
  auth.expiresAt = Date.now() + (Number(out.expires_in) || 3600) * 1000;
  authSave();
  return auth.idToken;
}

async function authToken(force) {
  if (!force && auth.idToken && Date.now() < auth.expiresAt - 5 * 60 * 1000) return auth.idToken;
  return authRefresh();
}

/* ─────────────────────────────────────────────────────────
   ⑤ RTDB (REST) — Firebase 인증 토큰 필요
   ───────────────────────────────────────────────────────── */
const db = {
  _es: null,
  _timer: null,
  _debounce: null,

  url(path, token) {
    const t = token === undefined ? auth.idToken : token;
    return CONFIG.db.base + (path || "") + ".json" + (t ? "?auth=" + encodeURIComponent(t) : "");
  },

  async request(url, opts) {
    try {
      return await fetch(url, Object.assign({ cache: "no-store" }, opts || {}));
    } catch (e) {
      throw Object.assign(new Error("network"), { network: true });
    }
  },

  async fetchJson(path, opts) {
    let token = null;
    try { token = await authToken(); } catch (e) { token = auth.idToken || null; }
    let res = await this.request(this.url(path, token), opts);
    if (res.status === 401 || res.status === 403) {
      /* 토큰이 만료됐거나 폐기됐을 수 있음 → 한 번 새로 받아 다시 시도 */
      try { token = await authToken(true); } catch (e) { token = null; }
      if (token) res = await this.request(this.url(path, token), opts);
    }
    if (!res.ok) throw Object.assign(new Error("HTTP " + res.status), { status: res.status });
    return res.json().catch(() => null);
  },

  async pull() {
    try {
      const data = (await this.fetchJson("")) || {};
      state.teams = data.teams || {};
      state.notices = data.notices || {};
      state.polls = data.polls || {};
      state.votes = data.votes || {};
      state.dues = data.dues || {};
      state.expenses = data.expenses || {};
      state.board = data.board || {};
      state.pollComments = data.poll_comments || {};
      state.connected = true;
      state.updatedAt = Date.now();
      state.loadedOnce = true;
      renderAll();
      return true;
    } catch (e) {
      state.connected = false;
      renderSyncbar();
      /* 인증이 없거나 폐기됐으면 입장 화면으로 돌아가 암호를 다시 받는다 */
      if (e && (e.status === 401 || e.status === 403)) {
        authClear();
        store.remove(CONFIG.gate.key);
        showGate("다시 한 번 입장 암호를 넣어 주세요.");
      }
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

  async startLive() {
    this.stopLive();
    let token = "";
    try { token = await authToken(); } catch (e) { token = ""; }
    if (!token) { this.startPolling(); return; }
    if (typeof EventSource !== "undefined") {
      try {
        const es = new EventSource(this.url("", token));
        this._es = es;
        const refresh = () => {
          clearTimeout(this._debounce);
          this._debounce = setTimeout(() => this.pull(), 300);
        };
        es.addEventListener("put", refresh);
        es.addEventListener("patch", refresh);
        es.onopen = () => {
          state.connected = true;
          renderSyncbar();
        };
        es.onerror = () => {
          state.connected = false;
          renderSyncbar();
          /* 토큰이 만료돼 스트림이 거부됐으면 새 토큰으로 다시 연다(자동 재연결은 옛 주소를 계속 시도함) */
          if (this._es === es && auth.expiresAt && Date.now() >= auth.expiresAt - 60 * 1000) {
            try { es.close(); } catch (e) { /* 무시 */ }
            this._es = null;
            setTimeout(() => this.startLive(), 1500);
          }
        };
      } catch (e) {
        /* 스트림을 못 열면 폴링으로 */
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

// 투표 노출 순서 고정값 (낮을수록 위). 목록에 없는 투표는 ts 순으로 뒤에 붙는다.
const POLL_PRIORITY = { unmarried_fee: 0, place: 1 };
function pollRank(poll) {
  const fixed = POLL_PRIORITY[poll.id];
  return fixed == null ? 999 : fixed;
}
function pollList() {
  return Object.keys(state.polls)
    .map((id) => Object.assign({ id }, state.polls[id]))
    .filter((p) => p && p.title)
    .sort((a, b) => {
      const ra = pollRank(a), rb = pollRank(b);
      if (ra !== rb) return ra - rb;
      return (a.ts || 0) - (b.ts || 0);
    });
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
function pollHasComments(poll) {
  return !!poll && (COMMENT_POLL_IDS.indexOf(poll.id) !== -1 || poll.commentsEnabled === true);
}
function pollCommentList(pollId) {
  const c = state.pollComments[pollId];
  if (!c || typeof c !== "object") return [];
  return Object.keys(c)
    .map((id) => Object.assign({ id }, c[id]))
    .filter((x) => x && x.body)
    .sort((a, b) => (a.ts || 0) - (b.ts || 0));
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
   ⑦ 공통 렌더 — 연결 상태
   ───────────────────────────────────────────────────────── */
function renderSyncbar() {
  // 동기화 자체는 조용히 계속 돌고, 화면에는 관리자 버튼만 둔다.
  renderAdminBtn();
  applyAdminUI();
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
    <span class="chip">🗓️ ${esc(TOUR.dateShort)} 확정</span>
    <a class="chip chip-link" href="#vote" data-nav="vote" data-nav-poll="${esc(PLACE_POLL_ID)}" aria-label="투표 탭의 여행 장소 후보 투표로 이동">📍 장소 ${esc(TOUR.placeText)} · 투표 중</a>
    <a class="chip chip-link" href="#members" data-nav="members" aria-label="참여자 탭으로 이동">👥 참여 ${confirmed} · 미정 ${pending}${declined ? ` · 불참 ${declined}` : ""}</a>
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
      <p class="stat-label">참여</p>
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
      <p class="stat-note">항목 ${optionCount}개 · ${latestVoteTeams.size}팀 참여</p>
    </a>
    <a class="stat" href="#board" data-nav="board">
      <p class="stat-label">최근 글</p>
      <p class="stat-value">${posts.length}<small>건</small></p>
      <p class="stat-note">${posts[0] ? esc(posts[0].title).slice(0, 18) : "첫 글을 남겨 주세요"}</p>
    </a>
  `;

}

/* ─────────────────────────────────────────────────────────
   ⑨ 공지
   ───────────────────────────────────────────────────────── */
/* 사용자가 직접 펼친 공지는 기억해 둔다 — 10초 폴링·재렌더 뒤에도 접히지 않게 */
const noticeOpenIds = new Set();
let noticeAutoOpenDone = false;
let noticeRenderKey = null;

/* 공지 본문·제목·날짜에 계좌번호가 나오면 본문 아래에 작은 복사 박스를 붙인다 */
const ACCOUNT_NO = "79423934656";
function noticeAccountBox(n) {
  const haystack = [n && n.title, n && n.body, n && n.date].filter(Boolean).join("\n");
  if (haystack.indexOf(ACCOUNT_NO) === -1) return "";
  return `
        <div class="notice-account">
          <span class="notice-account-label">모임통장</span>
          <span class="notice-account-num">카카오뱅크 ${ACCOUNT_NO} · 문야베스</span>
          <button class="notice-copy-btn" type="button" data-copy-account="${ACCOUNT_NO}" aria-label="계좌번호 ${ACCOUNT_NO} 복사">복사</button>
        </div>`;
}

/* 공지 본문 렌더 — '3월 5일 이전'은 회비 탭과 같은 다홍색으로 강조 */
const HOT_DATE_RE = /3월 5일 이전/g;
function noticeBodyHtml(body) {
  return esc(body || "").replace(HOT_DATE_RE, '<span class="date-hot">3월 5일 이전</span>');
}

/* ── 참여자 자동 반영 ─────────────────────────────────────
   공지에 박아 둔 참여자 문구 대신, 지금 teams 상태로 매번 다시 계산해 그린다.
   어느 기기에서 참여·미정·불참을 바꾸든 모든 기기의 공지가 같은 내용이 된다. */
const NOTICE_DATE_ID = "n_date";    // 여행 날짜 확정 공지 — '• 참여:' 줄
const NOTICE_TEAMS_ID = "n_teams";  // 참여팀 현황 공지 — 제목·본문
const NOTICE_TEAMS_GUIDE = "[참여자] 화면에서 팀별 참여·미정·불참 상태와 인원(성인·아이), 메모를 바로 바꿀 수 있습니다.";

function participation() {
  return {
    confirmed: teamsByStatus("confirmed").map((t) => t.name),
    pending: teamsByStatus("pending").map((t) => t.name),
    declined: teamsByStatus("declined").map((t) => t.name)
  };
}

/* '참여 8팀 · 미정 8팀' (+ 불참이 1팀 이상이면 ' · 불참 K팀') */
function participationCountsText(p) {
  let s = `참여 ${p.confirmed.length}팀 · 미정 ${p.pending.length}팀`;
  if (p.declined.length) s += ` · 불참 ${p.declined.length}팀`;
  return s;
}

function noticeTitleText(n) {
  if (n.id === NOTICE_TEAMS_ID) return `참여팀 현황 — ${participationCountsText(participation())}`;
  return n.title || "";
}

function noticeDisplayBody(n) {
  const body = n.body || "";
  if (n.id === NOTICE_DATE_ID) {
    return body.replace(/^•\s*참여:.*$/m, `• 참여: ${participationCountsText(participation())}`);
  }
  if (n.id === NOTICE_TEAMS_ID) {
    const p = participation();
    const firstLine = (body.split("\n").find((l) => l.trim()) || "").trim();
    const head = firstLine && firstLine.charAt(0) !== "•" ? firstLine : "참여팀 현황입니다.";
    const lines = [
      `• 참여 ${p.confirmed.length}팀: ${p.confirmed.join(" · ") || "없음"}`,
      `• 미정 ${p.pending.length}팀: ${p.pending.join(" · ") || "없음"}`
    ];
    if (p.declined.length) lines.push(`• 불참 ${p.declined.length}팀: ${p.declined.join(" · ")}`);
    return [head, "", ...lines, "", NOTICE_TEAMS_GUIDE].join("\n");
  }
  return body;
}

function renderNotices() {
  const root = $("#view-notices");
  if (isEditing(root)) return;

  const notices = noticeList();
  const list = $("#notice-list");
  /* 내용이 그대로면 DOM을 다시 그리지 않는다 (펼침 상태·포커스·스크롤 유지)
     팀 상태(참여·미정·불참)가 바뀌면 참여자 문구도 바뀌므로 키에 함께 넣는다 */
  const key = (isAdmin() ? "A" : "U") + JSON.stringify(notices) + "|" + JSON.stringify(state.teams);
  if (key === noticeRenderKey) return;
  noticeRenderKey = key;

  /* 공지가 처음 들어온 뒤 한 번만 펼침 상태를 정한다 — 중요 공지(고정 또는 '중요' 태그)는 모두 펼쳐 두고,
     중요 공지가 없으면 맨 위 공지를 펼쳐 둔다. 이후엔 사용자가 접으면 접힌 채로 유지된다. */
  if (!noticeAutoOpenDone && notices.length) {
    noticeAutoOpenDone = true;
    const important = notices.filter((n) => n.pinned || n.tag === "중요");
    (important.length ? important : [notices[0]]).forEach((n) => noticeOpenIds.add(n.id));
  }
  const alive = {};
  notices.forEach((n) => { alive[n.id] = true; });
  noticeOpenIds.forEach((id) => { if (!alive[id]) noticeOpenIds.delete(id); });

  list.innerHTML = notices.length
    ? notices.map((n) => `
      <details class="notice-item" data-notice-id="${esc(n.id)}"${noticeOpenIds.has(n.id) ? " open" : ""}>
        <summary class="notice-summary">
          <div class="notice-summary-main">
            <p class="notice-date">${esc(n.date || fmtDate(n.ts))}${n.pinned ? ' · <b>고정</b>' : ""}</p>
            <p class="notice-title">
              <span class="badge ${n.tag === "중요" ? "badge-accent" : "badge-blue"}">${esc(n.tag || "공지")}</span>
              ${esc(noticeTitleText(n))}
            </p>
          </div>
          <span class="notice-chevron" aria-hidden="true">▾</span>
        </summary>
        <div class="notice-body">${noticeBodyHtml(noticeDisplayBody(n))}</div>${noticeAccountBox(n)}
        ${isAdmin() ? `<div class="notice-actions">
          <button class="btn-mini" type="button" data-notice-del="${esc(n.id)}">삭제</button>
        </div>` : ""}
      </details>
    `).join("")
    : `<p class="empty">아직 공지가 없습니다. ${isAdmin() ? "아래 <b>새 공지 등록</b>에서 첫 공지를 남겨 주세요." : "관리자가 공지를 올리면 여기에 보여요."}</p>`;

}

/* ─────────────────────────────────────────────────────────
   ⑩ 참여자
   ───────────────────────────────────────────────────────── */
function adultSum(teams) {
  return teams.reduce((s, t) => s + (Number((state.teams[t.id] || {}).adults) || 0), 0);
}
function kidSum(teams) {
  return teams.reduce((s, t) => s + (Number((state.teams[t.id] || {}).kids) || 0), 0);
}

const MEMBER_COLS = `
  <div class="member-head" aria-hidden="true">
    <span>팀</span><span>상태</span><span>성인</span><span>아이</span><span>메모</span>
  </div>`;

function memberList(teams) {
  return MEMBER_COLS + `<ul class="member-list">` + teams.map(teamRow).join("") + `</ul>`;
}

/* 미정 팀은 관리자만 건드릴 수 있다 (일반 모드에서는 잠금) */
function teamLocked(teamId) {
  return teamStatus(teamId) === "pending" && !isAdmin();
}

function teamRow(t) {
  const row = state.teams[t.id] || {};
  const status = teamStatus(t.id);
  const memo = String(row.memo || "");
  const open = !!ui.memoOpen[t.id];
  const locked = teamLocked(t.id);
  const dis = locked ? " disabled" : "";
  const lockTitle = locked ? ` title="미정 팀은 관리자 모드에서만 수정할 수 있어요"` : "";
  return `
    <li class="member-row${locked ? " is-locked" : ""}" data-team="${t.id}">
      <div class="member-line">
        <strong class="member-name" title="${esc(t.name)}">${esc(t.name)}</strong>
        <select class="member-status is-${status}" data-team-status-select="${t.id}" aria-label="${esc(t.name)} 참여 상태"${dis}${lockTitle}>
          ${STATUS_ORDER.map((s) => `<option value="${s}"${status === s ? " selected" : ""}>${STATUS_LABEL[s]}</option>`).join("")}
        </select>
        <input class="member-num" type="number" inputmode="numeric" min="0" max="30" value="${row.adults == null ? "" : Number(row.adults)}" placeholder="0" aria-label="${esc(t.name)} 성인" data-team-field="adults" data-team-id="${t.id}"${dis}${lockTitle}>
        <input class="member-num" type="number" inputmode="numeric" min="0" max="30" value="${row.kids == null ? "" : Number(row.kids)}" placeholder="0" aria-label="${esc(t.name)} 아이" data-team-field="kids" data-team-id="${t.id}"${dis}${lockTitle}>
        <button class="member-memo-btn${memo ? " is-filled" : ""}" type="button" data-memo-toggle="${t.id}" aria-expanded="${open ? "true" : "false"}" aria-label="${esc(t.name)} 메모"${dis}${lockTitle}>${memo ? "📝" : "＋"}</button>
      </div>
      ${memo && !open ? `<p class="member-memo-line" data-memo-toggle="${t.id}">${esc(memo)}</p>` : ""}
      ${open ? `<div class="member-memo-edit"><input class="input" type="text" maxlength="60" value="${esc(memo)}" placeholder="메모 (예: 늦게 도착, 아이 2명)" aria-label="${esc(t.name)} 메모 입력" data-team-field="memo" data-team-id="${t.id}"${dis}${lockTitle}></div>` : ""}
    </li>`;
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
      <p class="attend-label">✅ 참여</p>
      <p class="attend-value">${confirmed.length}팀</p>
      <p class="attend-names">성인 ${adultSum(confirmed)} · 아이 ${kidSum(confirmed)}</p>
    </article>
    <article class="attend-card is-pending">
      <p class="attend-label">⏳ 미정</p>
      <p class="attend-value">${pending.length}팀</p>
      <p class="attend-names">회신 대기 중</p>
    </article>
  `;

  $("#team-grid-confirmed").innerHTML = confirmed.length ? memberList(confirmed) : `<p class="empty">참여한 팀이 없습니다.</p>`;
  $("#team-grid-pending").innerHTML = pending.length ? memberList(pending) : `<p class="empty">미정 팀이 없습니다.</p>`;
  const pendingSub = $("#pending-sub");
  if (pendingSub) {
    pendingSub.innerHTML = isAdmin()
      ? "회신을 기다리는 팀이에요. 참여가 정해지면 상태를 <b>참여</b>로 바꿔 주세요."
      : "회신을 기다리는 팀이에요. <b>미정 팀 정보는 관리자만 바꿀 수 있어요.</b>";
  }
  $("#declined-group").hidden = declined.length === 0;
  $("#team-grid-declined").innerHTML = declined.length ? memberList(declined) : "";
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
      const mark = amount > 0 ? "✓" : "○";
      return `
        <li>
          <label class="deposit-item${isAdmin() ? "" : " is-readonly"}">
            ${isAdmin()
              ? `<input type="checkbox" data-dues-team="${t.id}" data-dues-month="${m}" ${amount > 0 ? "checked" : ""}>`
              : `<span class="deposit-mark${amount > 0 ? " is-paid" : ""}" aria-hidden="true">${mark}</span>`}
            <span class="deposit-text"><strong>${esc(t.name)}</strong><small>${esc(monthLabel(m))} · ${won(TOUR.monthlyDues)}</small></span>
            <span class="badge ${amount > 0 ? "badge-blue" : "badge-gray"}">${amount > 0 ? "입금" : "미입금"}</span>
          </label>
        </li>`;
    }).join("")
    : `<li><p class="empty">참여한 팀이 없습니다.</p></li>`;

  const expenses = expenseList();
  $("#expense-total").textContent = won(outSum);
  $("#expense-body").innerHTML = expenses.length
    ? expenses.map((e) => `
      <tr>
        <td class="nowrap">${esc(e.date || "")}</td>
        <td>${esc(e.item)}</td>
        <td class="num">${won(e.amount)}</td>
        <td class="muted">${esc(e.note || "")}</td>
        <td>${isAdmin() ? `<button class="icon-btn" type="button" data-expense-del="${esc(e.id)}" aria-label="삭제">✕</button>` : ""}</td>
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

  $("#poll-wrap").innerHTML = polls.length
    ? polls.map((poll) => {
      const options = pollOptions(poll);
      const votes = pollVotes(poll.id);
      const totalVotes = Object.keys(votes).length;
      const devTeam = liveDeviceTeam(poll.id);
      const devOptionId = devTeam ? votes[devTeam] : "";
      return `
        <section class="panel poll" data-poll="${esc(poll.id)}">
          <div class="poll-head">
            <div>
              <h2 class="poll-title">${esc(poll.title)}</h2>
              ${poll.desc ? `<p class="poll-desc">${esc(poll.desc)}</p>` : ""}
            </div>
            <span class="badge badge-blue">${totalVotes}팀 참여</span>
          </div>
          <p class="poll-meta">마감 ${esc(poll.deadline || "추후 공지")}</p>
          <p class="poll-lock">🔒 한 기기당 1표만 투표할 수 있어요 (변경·취소 가능)</p>
          <ul class="option-list">
            ${options.length ? options.map((o) => {
              const voters = optionVoters(poll.id, o.id);
              const pct = totalVotes ? Math.round((voters.length / totalVotes) * 100) : 0;
              const isDevice = devOptionId === o.id;
              const voterNames = voters.map((t) => teamName(t) || "?");
              return `
                <li class="option">
                  <button type="button" class="option-btn${isDevice ? " is-device" : ""}" data-vote-poll="${esc(poll.id)}" data-vote-option="${esc(o.id)}" aria-haspopup="dialog">
                    <span class="option-bar" style="width:${pct}%"></span>
                    <span class="option-main">
                      <span class="option-label">${esc(o.label)}${isDevice ? ' <span class="device-badge">내 기기</span>' : ""}</span>
                      ${o.note ? `<span class="option-note">${esc(o.note)}</span>` : ""}
                      ${voterNames.length ? `<span class="option-voters"><span class="option-voters-icon" aria-hidden="true">🗳️</span>${voterNames.map((n) => `<span class="option-voter">${esc(n)}</span>`).join("")}</span>` : ""}
                    </span>
                    <span class="option-count">${voters.length}표</span>
                    <span class="option-caret" aria-hidden="true">›</span>
                  </button>
                  ${isAdmin() ? `<button class="icon-btn option-del" type="button" data-option-del-poll="${esc(poll.id)}" data-option-del="${esc(o.id)}" aria-label="후보 삭제">✕</button>` : ""}
                </li>`;
            }).join("") : `<li><p class="empty">아직 후보가 없습니다. 아래에서 첫 후보를 추가해 주세요.</p></li>`}
          </ul>
          ${poll.id === "unmarried_fee" ? `<p class="poll-note">* 학생은 제외</p>` : ""}
          ${pollHasComments(poll) ? pollCommentSection(poll) : `
          <form class="inline-form" data-option-form="${esc(poll.id)}">
            <input class="input input-sm" type="text" maxlength="40" placeholder="새 후보 (예: 양평 펜션)" data-option-label required>
            <input class="input input-sm" type="text" maxlength="60" placeholder="설명 (선택)" data-option-note>
            <button class="btn btn-secondary btn-sm" type="submit">후보 추가</button>
          </form>`}
        </section>`;
    }).join("")
    : `<p class="empty">아직 투표가 없습니다. 아래 <b>새 투표 만들기</b>로 첫 투표를 만들어 주세요.</p>`;

  renderSheet();
}

/* — 미혼 참여자 회비 등: 후보 추가 대신 '의견 남기기' — */
function authorOptions(selected) {
  return `<option value="">이름을 골라 주세요</option>` +
    TEAMS.map((t) => `<option value="${esc(t.name)}"${selected === t.name ? " selected" : ""}>${esc(t.name)}</option>`).join("") +
    `<option value="__custom__"${selected === "__custom__" ? " selected" : ""}>직접 입력</option>`;
}

function pollCommentSection(poll) {
  const list = pollCommentList(poll.id);
  const author = ui.commentAuthor === "__custom__" || TEAMS.some((t) => t.name === ui.commentAuthor) ? ui.commentAuthor : "";
  const custom = author === "__custom__";
  const open = !!ui.commentsOpen[poll.id];
  return `
          <section class="poll-comments" data-poll-comments="${esc(poll.id)}">
            <button class="poll-comments-toggle" type="button" data-poll-comments-toggle="${esc(poll.id)}" aria-expanded="${open ? "true" : "false"}" aria-controls="poll-comments-body-${esc(poll.id)}">
              <span class="pct-title">💬 의견 남기기</span>
              <span class="poll-comments-count">${list.length}</span>
              <span class="pct-caret" aria-hidden="true">▾</span>
            </button>
            <div class="poll-comments-body" id="poll-comments-body-${esc(poll.id)}"${open ? "" : " hidden"}>
              <ul class="poll-comment-list">
                ${list.length ? list.map((c) => `
                  <li class="poll-comment">
                    <p class="poll-comment-head">
                      <b class="poll-comment-author">${esc(c.author || "이름 없음")}</b>
                      <span class="poll-comment-time">${esc(fmtDateTime(c.ts))}</span>
                      ${isAdmin() ? `<button class="icon-btn tiny" type="button" data-poll-comment-del="${esc(c.id)}" data-poll-comment-poll="${esc(poll.id)}" aria-label="의견 삭제">✕</button>` : ""}
                    </p>
                    <p class="poll-comment-body">${esc(c.body).replace(/\n/g, "<br>")}</p>
                  </li>`).join("")
                : `<li class="poll-comment-empty">아직 남긴 의견이 없어요. 첫 의견을 남겨 주세요.</li>`}
              </ul>
              <form class="poll-comment-form" data-poll-comment-form="${esc(poll.id)}">
                <label class="field">
                  <span class="field-label">작성자</span>
                  <select class="input input-sm" data-poll-comment-author>${authorOptions(author)}</select>
                </label>
                <label class="field" data-poll-comment-custom-wrap ${custom ? "" : "hidden"}>
                  <span class="field-label">이름 직접 입력</span>
                  <input class="input input-sm" type="text" maxlength="20" placeholder="예: 수민이" value="${esc(ui.commentAuthorCustom || "")}" data-poll-comment-custom>
                </label>
                <label class="field">
                  <span class="field-label">의견</span>
                  <textarea class="input textarea" rows="2" maxlength="300" placeholder="투표 관련 자유롭게 의견 남기세요" data-poll-comment-input required></textarea>
                </label>
                <div class="form-actions">
                  <button class="btn btn-secondary btn-sm" type="submit">등록</button>
                </div>
              </form>
            </div>
          </section>`;
}

/* ─────────────────────────────────────────────────────────
   ⑭ 투표: '누가 투표하나요?' 시트
   항목을 탭했을 때만 열리고, 이름 칩 1탭으로 바로 투표한다.
   ───────────────────────────────────────────────────────── */
function openVoteSheet(pollId, optionId, opener) {
  const poll = state.polls[pollId];
  const opt = poll && (poll.options || {})[optionId];
  if (!poll || !opt) return;
  const backdrop = $("#vote-sheet");
  if (!backdrop) return;

  ui.sheet = { pollId, optionId };
  ui.sheetReturn = opener || document.activeElement;
  backdrop.hidden = false;
  document.body.classList.add("sheet-open");
  renderSheet();

  const first = $(".sheet-chip", $("#sheet-body")) || $("#sheet-close");
  if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
}

function closeVoteSheet() {
  const backdrop = $("#vote-sheet");
  if (!backdrop || backdrop.hidden) return;
  backdrop.hidden = true;
  document.body.classList.remove("sheet-open");
  const back = ui.sheetReturn;
  ui.sheet = null;
  ui.sheetReturn = null;
  if (back && document.contains(back)) { try { back.focus({ preventScroll: true }); } catch (e) {} }
}

function renderSheet() {
  const backdrop = $("#vote-sheet");
  const body = $("#sheet-body");
  if (!backdrop || backdrop.hidden || !body || !ui.sheet) return;

  const { pollId, optionId } = ui.sheet;
  const poll = state.polls[pollId];
  const opt = poll && (poll.options || {})[optionId];
  if (!poll || !opt) { closeVoteSheet(); return; }

  $("#sheet-sub").textContent = `${poll.title} · ${opt.label}`;

  const votes = pollVotes(pollId);
  const devTeam = liveDeviceTeam(pollId);
  const devName = devTeam ? (teamName(devTeam) || "이 기기") : "";
  const groups = [
    { status: "confirmed", icon: "✅", label: "참여" },
    { status: "pending", icon: "⏳", label: "미정" },
    { status: "declined", icon: "🙏", label: "불참" }
  ];

  body.innerHTML = (devTeam
    ? `<p class="sheet-lock-note">📱 이 기기에서는 이미 <b>${esc(devName)}</b> 팀으로 투표했어요. 다른 팀으로는 바꿀 수 없고, 항목을 누르면 표가 그 항목으로 옮겨져요.</p>`
    : "") + (!isAdmin() ? `<p class="sheet-lock-note">⏳ <b>미정</b> 팀은 관리자 모드에서만 선택할 수 있어요.</p>` : "") + groups.map((g) => {
    const teams = teamsByStatus(g.status);
    if (!teams.length) return "";
    const pendingLock = g.status === "pending" && !isAdmin();
    return `
      <div class="sheet-group">
        <p class="sheet-group-title"><span class="sg-ico" aria-hidden="true">${g.icon}</span>${g.label} <span class="sg-count">${teams.length}팀</span></p>
        <div class="chip-grid">
          ${teams.map((t) => {
            const on = votes[t.id] === optionId;
            const locked = !!devTeam && devTeam !== t.id;
            const off = locked || pendingLock;
            const title = locked
              ? `이 기기는 이미 ${esc(devName)} 팀으로 투표했어요`
              : (off ? "미정 팀은 관리자 모드에서만 선택할 수 있어요" : "");
            return `<button type="button" class="sheet-chip ${on ? "is-on" : ""}${off ? " is-locked" : ""}" data-sheet-poll="${esc(pollId)}" data-sheet-option="${esc(optionId)}" data-sheet-team="${esc(t.id)}" aria-pressed="${on}"${off ? " disabled aria-disabled=\"true\" title=\"" + title + "\"" : ""}>
              <span class="chip-name">${esc(t.name)}</span>
              ${on ? `<span class="chip-mark">선택됨</span>` : (locked ? `<span class="chip-lock">잠금</span>` : (pendingLock ? `<span class="chip-lock">미정 잠금</span>` : ""))}
            </button>`;
          }).join("")}
        </div>
      </div>`;
  }).join("");
}

async function voteFromSheet(pollId, optionId, teamId) {
  const name = teamName(teamId) || "해당 팀";
  if (teamStatus(teamId) === "pending" && !isAdmin()) {
    closeVoteSheet();
    toast("미정 팀은 관리자 모드에서만 선택할 수 있어요");
    return;
  }
  const votes = pollVotes(pollId);
  const devTeam = liveDeviceTeam(pollId);
  if (devTeam && devTeam !== teamId) {
    closeVoteSheet();
    toast(`이 기기는 이미 ${teamName(devTeam) || "다른 팀"}으로 투표했어요`);
    return;
  }
  const same = votes[teamId] === optionId;
  // 1탭이면 바로 반영하고 창을 닫는다.
  closeVoteSheet();
  if (same) {
    const ok = await remove(`/votes/${pollId}/${teamId}`, `${name} 투표를 취소했습니다`);
    if (ok) setDeviceVoteTeam(pollId, "");
  } else {
    const ok = await write(`/votes/${pollId}/${teamId}`, optionId, `${name} 표를 넣었습니다`);
    if (ok) setDeviceVoteTeam(pollId, teamId);
  }
}

/* 항목 탭: 이 기기에 표가 없으면 이름 선택 시트를 열고,
   이미 표가 있으면 그 기기의 표를 이 항목으로 바로 옮기거나(다른 항목) 취소한다(같은 항목). */
async function handleOptionTap(pollId, optionId, opener) {
  const poll = state.polls[pollId];
  const opt = poll && (poll.options || {})[optionId];
  if (!poll || !opt) return;

  const teamId = liveDeviceTeam(pollId);
  if (!teamId) { openVoteSheet(pollId, optionId, opener); return; }

  const name = teamName(teamId) || "이 기기";
  const current = pollVotes(pollId)[teamId];
  if (current === optionId) {
    const ok = await remove(`/votes/${pollId}/${teamId}`, `${name} 표를 취소했습니다`);
    if (ok) setDeviceVoteTeam(pollId, "");
  } else {
    const ok = await write(`/votes/${pollId}/${teamId}`, optionId, `${name} 표를 '${opt.label}'으로 옮겼습니다 (기기당 1표)`);
    if (ok) setDeviceVoteTeam(pollId, teamId);
  }
}

/* ─────────────────────────────────────────────────────────
   ⑮ 게시판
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
            ${isAdmin() ? `<button class="icon-btn" type="button" data-post-del="${esc(p.id)}" aria-label="글 삭제">✕</button>` : ""}
          </header>
          <div class="post-body">${esc(p.body || "").replace(/\n/g, "<br>")}</div>
          <div class="comments">
            ${comments.length ? comments.map((c) => `
              <div class="comment">
                <p class="comment-head"><b>${esc(c.author || "?")}</b> <span>${esc(fmtDate(c.ts))}</span>
                  ${isAdmin() ? `<button class="icon-btn tiny" type="button" data-comment-del-post="${esc(p.id)}" data-comment-del="${esc(c.id)}" aria-label="댓글 삭제">✕</button>` : ""}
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

/* ────────────────────────────────────────────────────────
   ⑮-1 게시판 새 글 쓰기 — 기본은 접힘, 버튼을 누를 때만 펼침
   ───────────────────────────────────────────────────────── */
function isBoardWriteOpen() {
  const body = $("#board-write-body");
  return !!body && !body.hidden;
}

function setBoardWriteOpen(open) {
  const body = $("#board-write-body");
  const toggle = $("#board-write-toggle");
  const panel = $("#board-write-panel");
  if (!body || !toggle) return;
  body.hidden = !open;
  toggle.setAttribute("aria-expanded", open ? "true" : "false");
  if (panel) panel.classList.toggle("is-open", open);
  if (open) {
    const field = $("#post-title");
    if (field) { try { field.focus({ preventScroll: true }); } catch (e) { field.focus(); } }
  } else if (toggle) {
    try { toggle.focus({ preventScroll: true }); } catch (e) {}
  }
}

/* 의견 남기기 접이식 — 기본은 접힘, 버튼 한 줄만 보임 */
function togglePollComments(pollId) {
  const section = $('[data-poll-comments="' + pollId + '"]');
  if (!section) return;
  const body = $(".poll-comments-body", section);
  const toggle = $("[data-poll-comments-toggle]", section);
  const open = body ? body.hidden : false;
  ui.commentsOpen[pollId] = open;
  if (body) body.hidden = !open;
  if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
  section.classList.toggle("is-open", open);
  if (open) {
    const input = $("[data-poll-comment-input]", section);
    if (input) { try { input.focus({ preventScroll: true }); } catch (e) {} }
  }
}

/* ─────────────────────────────────────────────────────────
   ⑯ 전체 렌더 · 라우팅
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
  renderHome();
  renderNotices();
  renderMembers();
  renderDues();
  renderVote();
  renderBoard();
}

function route(name) {
  const view = ["home", "notices", "members", "dues", "vote", "board"].indexOf(name) !== -1 ? name : "home";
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

/* 홈 뱃지 → 투표 탭의 특정 투표 섹션으로 바로 이동
   (찾는 투표가 없으면 두 번째 투표 섹션으로 내려간다) */
function scrollToPollSection(pollId, tries) {
  const n = typeof tries === "number" ? tries : 0;
  const wrap = $("#poll-wrap");
  let el = pollId && wrap ? wrap.querySelector('.poll[data-poll="' + pollId + '"]') : null;
  if (!el && wrap) {
    const list = wrap.querySelectorAll(".poll");
    el = list[1] || list[0] || null;
  }
  if (!el) {
    if (n < 12) setTimeout(() => scrollToPollSection(pollId, n + 1), 80);
    return;
  }
  const bar = document.querySelector(".topbar");
  const gap = (bar ? bar.offsetHeight : 0) + 10;
  const top = el.getBoundingClientRect().top + window.scrollY - gap;
  window.scrollTo({ top: top < 0 ? 0 : top, behavior: "smooth" });
  el.classList.remove("is-landed");
  void el.offsetWidth;
  el.classList.add("is-landed");
  setTimeout(() => el.classList.remove("is-landed"), 1600);
}

/* ─────────────────────────────────────────────────────────
   ⑰ 이벤트
   ───────────────────────────────────────────────────────── */
function bindEvents() {
  document.addEventListener("click", (e) => {
    const copyBtn = e.target.closest("[data-copy-account]");
    if (copyBtn) {
      copyAccount(copyBtn);
      return;
    }

    /* 공지 접기/펼치기 — 연 공지 ID를 기억해 두고, 직접 다시 눌러야 접힘 */
    const noticeSummary = e.target.closest(".notice-summary");
    if (noticeSummary) {
      const item = noticeSummary.closest(".notice-item");
      const noticeId = item && item.dataset ? item.dataset.noticeId : null;
      if (item && noticeId != null) {
        e.preventDefault();
        const willOpen = !item.open;
        item.open = willOpen;
        if (willOpen) noticeOpenIds.add(noticeId);
        else noticeOpenIds.delete(noticeId);
        return;
      }
    }

    const nav = e.target.closest("[data-nav]");
    if (nav) {
      e.preventDefault();
      const name = nav.dataset.nav;
      if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
      route(name);
      if (nav.dataset.navPoll) {
        // route()가 맨 위로 올린 뒤, 목표 섹션으로 다시 내려 준다
        requestAnimationFrame(() => scrollToPollSection(nav.dataset.navPoll));
      }
      return;
    }

    // 삭제(✕)는 관리자 모드에서만 — 일반 친척 화면에는 버튼 자체가 없다
    const delBtn = e.target.closest("[data-notice-del],[data-expense-del],[data-option-del],[data-post-del],[data-comment-del],[data-poll-comment-del]");
    if (delBtn && !isAdmin()) {
      toast("삭제는 관리자 모드에서만 할 수 있어요");
      return;
    }

    const statusBtn = e.target.closest("[data-team-status]");
    if (statusBtn) {
      const id = statusBtn.dataset.teamStatus;
      if (teamLocked(id)) return;
      const status = statusBtn.dataset.status;
      write(`/teams/${id}/status`, status, `${teamName(id)} → ${STATUS_LABEL[status]}`).then((ok) => {
        if (ok) renderMembers();
      });
      return;
    }

    const memoToggle = e.target.closest("[data-memo-toggle]");
    if (memoToggle) {
      const id = memoToggle.dataset.memoToggle;
      if (teamLocked(id)) { toast("미정 팀 메모는 관리자 모드에서만 수정할 수 있어요"); return; }
      ui.memoOpen[id] = !ui.memoOpen[id];
      renderMembers();
      if (ui.memoOpen[id]) {
        const input = $('#view-members [data-team-field="memo"][data-team-id="' + id + '"]');
        if (input) { try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); } }
      }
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
      handleOptionTap(voteBtn.dataset.votePoll, voteBtn.dataset.voteOption, voteBtn);
      return;
    }

    const sheetTeam = e.target.closest("[data-sheet-team]");
    if (sheetTeam) {
      voteFromSheet(sheetTeam.dataset.sheetPoll, sheetTeam.dataset.sheetOption, sheetTeam.dataset.sheetTeam);
      return;
    }

    const sheetClose = e.target.closest("#sheet-close");
    if (sheetClose) { closeVoteSheet(); return; }

    const sheetBackdrop = e.target.closest("#vote-sheet");
    if (sheetBackdrop && e.target === sheetBackdrop) { closeVoteSheet(); return; }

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

    const pollCommentDel = e.target.closest("[data-poll-comment-del]");
    if (pollCommentDel) {
      if (!confirm("이 의견을 삭제할까요?")) return;
      remove(`/poll_comments/${pollCommentDel.dataset.pollCommentPoll}/${pollCommentDel.dataset.pollCommentDel}`, "의견을 삭제했습니다");
      return;
    }

    const adminBtn = e.target.closest("#admin-btn");
    if (adminBtn) {
      if (isAdmin()) { setAdmin(false); toast("관리자 모드를 잠갔습니다"); }
      else openAdminModal();
      return;
    }

    const adminClose = e.target.closest("#admin-close, #admin-cancel");
    if (adminClose) { closeAdminModal(); return; }

    const adminBackdrop = e.target.closest("#admin-modal");
    if (adminBackdrop && e.target === adminBackdrop) { closeAdminModal(); return; }

    const writeToggle = e.target.closest("#board-write-toggle");
    if (writeToggle) { setBoardWriteOpen(!isBoardWriteOpen()); return; }

    const writeClose = e.target.closest("#board-write-close");
    if (writeClose) { setBoardWriteOpen(false); return; }

    const commentsToggle = e.target.closest("[data-poll-comments-toggle]");
    if (commentsToggle) { togglePollComments(commentsToggle.dataset.pollCommentsToggle); return; }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const adminModal = $("#admin-modal");
      if (adminModal && !adminModal.hidden) { closeAdminModal(); e.preventDefault(); return; }
      const backdrop = $("#vote-sheet");
      if (backdrop && !backdrop.hidden) { closeVoteSheet(); e.preventDefault(); }
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;

    if (t.matches("[data-team-status-select]")) {
      const id = t.dataset.teamStatusSelect;
      if (teamLocked(id)) { renderMembers(); return; }
      const status = t.value;
      write(`/teams/${id}/status`, status, `${teamName(id)} → ${STATUS_LABEL[status]}`).then((ok) => {
        if (ok) renderMembers();
      });
      return;
    }
    if (t.matches("[data-dues-team]")) {
      if (!isAdmin()) return;
      const teamId = t.dataset.duesTeam;
      const month = t.dataset.duesMonth;
      if (t.checked) write(`/dues/${teamId}/${month}`, TOUR.monthlyDues, `${teamName(teamId)} ${monthLabel(month)} 입금 처리`);
      else remove(`/dues/${teamId}/${month}`, `${teamName(teamId)} ${monthLabel(month)} 입금 취소`);
      return;
    }

    if (t.matches("[data-team-field]")) {
      const teamId = t.dataset.teamId;
      if (teamLocked(teamId)) { renderMembers(); return; }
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

    if (t.matches("[data-poll-comment-author]")) {
      const form = t.closest("[data-poll-comment-form]");
      const wrap = form && $("[data-poll-comment-custom-wrap]", form);
      const custom = t.value === "__custom__";
      if (wrap) wrap.hidden = !custom;
      ui.commentAuthor = t.value || "";
      store.set(CONFIG.commentAuthorKey, ui.commentAuthor);
      if (custom) {
        const input = form && $("[data-poll-comment-custom]", form);
        if (input) input.focus();
      }
      return;
    }

    if (t.matches("[data-poll-comment-custom]")) {
      ui.commentAuthorCustom = String(t.value || "").trim();
      store.set(CONFIG.commentAuthorCustomKey, ui.commentAuthorCustom);
      return;
    }
  });

  document.addEventListener("submit", (e) => {
    const form = e.target;

    if (form.id === "notice-form") {
      e.preventDefault();
      if (!isAdmin()) { toast("공지 등록은 관리자 모드에서만 할 수 있어요"); return; }
      const title = $("#notice-title").value.trim();
      const body = $("#notice-body").value.trim();
      if (!title || !body) { toast("제목과 내용을 입력해 주세요."); return; }
      const id = uid("n");
      const isFirst = noticeList().length === 0;
      write(`/notices/${id}`, {
        title, body,
        tag: $("#notice-tag").value,
        pinned: $("#notice-pinned").checked || isFirst,
        author: ui.author || myTeamName() || "",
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
      if (!isAdmin()) { toast("사용내역 추가는 관리자 모드에서만 할 수 있어요"); return; }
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

    const pollCommentForm = form.closest("[data-poll-comment-form]");
    if (pollCommentForm) {
      e.preventDefault();
      const pollId = pollCommentForm.dataset.pollCommentForm;
      const sel = $("[data-poll-comment-author]", pollCommentForm);
      const picked = sel ? sel.value : "";
      const customInput = $("[data-poll-comment-custom]", pollCommentForm);
      const author = picked === "__custom__" ? (customInput ? customInput.value.trim() : "") : picked;
      const input = $("[data-poll-comment-input]", pollCommentForm);
      const body = input ? input.value.trim() : "";
      if (!author) { toast("작성자를 골라 주세요."); return; }
      if (!body) { toast("의견을 입력해 주세요."); return; }
      ui.commentAuthor = picked;
      store.set(CONFIG.commentAuthorKey, ui.commentAuthor);
      if (picked === "__custom__") store.set(CONFIG.commentAuthorCustomKey, author);
      write(`/poll_comments/${pollId}/${uid("pc")}`, { author, body, ts: Date.now() }, "의견을 남겼습니다").then((ok) => {
        if (!ok) return;
        if (input) input.value = "";
        ui.commentsOpen[pollId] = false;
        renderVote();
        db.pull();
      });
      return;
    }

    const optionForm = form.closest("[data-option-form]");
    if (optionForm) {      e.preventDefault();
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
        setBoardWriteOpen(false);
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
      const authorSel = $("#post-author-select");
      const picked = authorSel && authorSel.value && authorSel.value !== "__custom__" ? authorSel.value : "";
      const author = picked || ui.author || myTeamName() || $("#post-author-custom").value.trim() || "가족";
      if (picked) store.set(CONFIG.authorKey, picked);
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
   ⑱ 입장 게이트
   ───────────────────────────────────────────────────────── */
async function submitGate(e) {
  e.preventDefault();
  const input = $("#gate-password");
  const err = $("#gate-error");
  const btn = $("#gate-form .gate-btn");
  const value = input.value.trim();
  if (!value) return;
  const hash = await sha256Hex(value);
  if (hash !== CONFIG.gate.sha256) {
    err.textContent = "암호가 맞지 않아요. 다시 확인해 주세요.";
    err.hidden = false;
    input.value = "";
    input.focus();
    return;
  }
  err.hidden = true;
  if (btn) { btn.disabled = true; btn.textContent = "연결하는 중…"; }
  try {
    /* 여행 사이트 전용 계정으로 자동 로그인 — 입장 암호에서 비밀번호를 유도한다 */
    await authSignIn(value);
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = "들어가기"; }
    err.textContent = "연결이 잠시 안 돼요. 잠깐 뒤에 다시 눌러 주세요.";
    err.hidden = false;
    return;
  }
  if (btn) { btn.disabled = false; btn.textContent = "들어가기"; }
  store.set(CONFIG.gate.key, Date.now());
  enterApp();
}

/* 입장 화면으로 되돌린다(인증이 없거나 폐기됐을 때) */
function showGate(message) {
  db.stopLive();
  $("#app").hidden = true;
  $("#gate").hidden = false;
  const input = $("#gate-password");
  const err = $("#gate-error");
  if (message && err) { err.textContent = message; err.hidden = false; }
  if (input) { input.value = ""; input.focus(); }
}

function enterApp() {
  $("#gate").hidden = true;
  $("#app").hidden = false;
  const authorSel = $("#post-author-select");
  if (authorSel) {
    authorSel.innerHTML = `<option value="">이름을 골라 주세요</option>` +
      TEAMS.map((t) => `<option value="${esc(t.name)}">${esc(t.name)}</option>`).join("") +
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
   ⑲ 시작
   ───────────────────────────────────────────────────────── */
function init() {
  bindEvents();
  $("#gate-form").addEventListener("submit", submitGate);
  const adminForm = $("#admin-form");
  if (adminForm) adminForm.addEventListener("submit", submitAdminModal);
  applyAdminUI();
  renderAdminBtn();
  window.addEventListener("hashchange", () => {
    if (!$("#app").hidden) route(currentHashView());
  });

  authLoad();
  if (store.get(CONFIG.gate.key, 0) && auth.refreshToken) {
    enterApp();
  } else {
    $("#gate").hidden = false;
    $("#app").hidden = true;
    $("#gate-password").focus();
  }
}

document.addEventListener("DOMContentLoaded", init);
