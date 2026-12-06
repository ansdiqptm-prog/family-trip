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
  // 이 기기가 투표별로 고른 팀 (pollId → teamId) — 한 기기는 한 팀으로만(복수 항목 가능)
  deviceVoteKey: "familyTrip2027.deviceVotes.v1",
  authorKey: "familyTrip2027.author.v2"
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
  timeText: "14:00",
  placeText: "대부도 빌바오펜션",
  // 확정 장소의 숙소 사이트 — 장소 투표 데이터가 아직 도착하지 않은 첫 렌더에만 쓴다.
  placeSiteUrl: "https://www.ddtown.co.kr/room/161",
  monthlyDues: 100000,
  duesStart: "2026-12",
  duesMonths: ["2026-12", "2027-01", "2027-02", "2027-03"],
  duesRule: "2026년 12월부터 2027년 3월까지"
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
  { id: "sumin",    name: "수민+효진", status: "confirmed" },

  { id: "sunwoo",   name: "선우네",   status: "pending" },
  { id: "bunseung", name: "분승이네", status: "pending" },
  { id: "boram",    name: "보람이네", status: "pending" },
  { id: "euncheol", name: "은철이네", status: "pending" },
  { id: "sewon",    name: "세원이",   status: "pending" },
  { id: "hyun",     name: "현이네",   status: "pending" },
  { id: "suhyun",   name: "수현이",   status: "pending" }
];

const STATUS_LABEL = { confirmed: "참여", pending: "미정", declined: "불참" };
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
function safeHref(v) {
  const s = String(v == null ? "" : v).trim();
  return /^https?:\/\//i.test(s) ? s : "";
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

/* 이 기기가 쓴 팀 기억 — localStorage(familyTrip2027.deviceVotes.v1) */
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
// 서버에 실제로 남아 있는 이 기기의 표만 기억으로 인정한다
// (다른 사람이 그 표를 다 지웠거나 후보가 삭제됐으면 다시 팀을 고를 수 있게)
function liveDeviceTeam(pollId) {
  const t = deviceVoteTeam(pollId);
  if (!t) return "";
  if (teamVoteOptions(pollId, t).length) return t;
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
  sheet: null,       // { pollId, optionId }
  sheetReturn: null, // 시트를 닫을 때 초점을 돌려줄 요소
  memoOpen: {},      // 참여자 메모 편집을 펼친 팀
  declinedOpen: false // 참여자 탭 '불참' 목록 펼침 여부 — 기본은 접힘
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

/* ── 팀별 월 회비 ───────────────────────────────────────
   이름이 '네'로 끝나면 기혼(월 10만 원), 안 붙으면 미혼(월 5만 원).
   '수민+효진'처럼 '네'로 끝나지 않는 팀은 미혼 5만 원이다. */
const DUES_MARRIED = 100000;
const DUES_SINGLE = 50000;

function teamLabel(teamOrId) {
  if (!teamOrId) return "";
  const name = typeof teamOrId === "string" ? teamName(teamOrId) : teamOrId.name;
  return String(name || "").trim();
}
function teamMonthlyDues(teamOrId) {
  return teamLabel(teamOrId).slice(-1) === "네" ? DUES_MARRIED : DUES_SINGLE;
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
/* 한 팀의 표 — 새 형식(votes/{pollId}/{teamId}/{optionId} = true, 복수 투표)과
   예전 형식(votes/{pollId}/{teamId} = "optionId", 1표)을 함께 읽는다. */
function teamVoteOptions(pollId, teamId) {
  const raw = pollVotes(pollId)[teamId];
  if (!raw) return [];
  if (typeof raw === "string") return [raw];
  if (typeof raw === "object") return Object.keys(raw).filter((k) => raw[k]);
  return [];
}
function hasTeamVote(pollId, teamId, optionId) {
  return teamVoteOptions(pollId, teamId).indexOf(optionId) !== -1;
}
function teamVoteCount(pollId, teamId) {
  return teamVoteOptions(pollId, teamId).length;
}
/* 표가 하나라도 있는 팀 수 */
function votingTeamIds(pollId) {
  const votes = pollVotes(pollId);
  return Object.keys(votes).filter((tid) => teamVoteOptions(pollId, tid).length);
}
function optionVoters(pollId, optionId) {
  const votes = pollVotes(pollId);
  return Object.keys(votes).filter((tid) => hasTeamVote(pollId, tid, optionId));
}
/* 이 팀의 표를 통째로 다시 쓴다 — 예전 문자열 1표도 이때 항목별 복수 표 형식으로 바뀐다 */
function teamVotePayload(pollId, teamId, addOptionId) {
  const out = {};
  teamVoteOptions(pollId, teamId).forEach((id) => { out[id] = true; });
  if (addOptionId) out[addOptionId] = true;
  return out;
}
/* 이미 투표한 항목이면 그 항목만 취소할 경로 (예전 1표 형식이면 팀 노드 전체를 지운다) */
function teamVoteRemovePath(pollId, teamId, optionId) {
  const legacy = typeof pollVotes(pollId)[teamId] === "string";
  return legacy ? `/votes/${pollId}/${teamId}` : `/votes/${pollId}/${teamId}/${optionId}`;
}

/* ── 투표 종료 ──────────────────────────────────────────
   RTDB polls/{pollId}/closed = true 이면 화면은 후보·득표를 그대로 보여 주되
   투표·취소·후보 변경은 어디서도 실행·저장되지 않는다.
   polls/{pollId}/winnerOptionId 는 확정된 후보 id. */
function pollClosed(poll) {
  return !!poll && (poll.closed === true || poll.closed === "true");
}
function pollWinnerId(poll) {
  return poll && poll.winnerOptionId ? String(poll.winnerOptionId) : "";
}
function pollWinnerOption(poll) {
  const id = pollWinnerId(poll);
  if (!id) return null;
  const o = (poll.options || {})[id];
  return o && o.label ? Object.assign({ id }, o) : null;
}
/* 받침에 따라 '로 / 으로' */
function josaRo(word) {
  const s = String(word || "").trim();
  const code = s.charCodeAt(s.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 ? "으로" : "로";
  return "로";
}
/* 홈·상단에 쓰는 장소 이름 — 장소 투표가 끝났으면 확정된 후보 이름
   (polls/place/winnerLabel 이 있으면 그 표기를 우선한다) */
function placeLabel() {
  const poll = state.polls[PLACE_POLL_ID];
  const win = pollClosed(poll) ? pollWinnerOption(poll) : null;
  if (!win) return TOUR.placeText;
  return poll.winnerLabel ? String(poll.winnerLabel) : win.label;
}
/* 확정된 후보의 주소 — 후보 note 의 '📍 …' 줄을 그대로 쓴다.
   투표 데이터가 아직 없을 때는 확정된 장소의 주소를 그대로 둔다. */
function placeAddress() {
  const poll = state.polls[PLACE_POLL_ID];
  const win = pollClosed(poll) ? pollWinnerOption(poll) : null;
  if (!win) return Object.keys(state.polls || {}).length ? "" : "경기 안산시 단원구 참살이해안길 17";
  if (!win.note) return "";
  const line = String(win.note).split("\n").map((s) => s.trim()).find((s) => s.indexOf("📍") === 0);
  return line ? line.replace(/^📍\s*/, "") : "";
}
/* 확정된 후보의 숙소 사이트 링크 — 후보 note 와 함께 등록된 link 를 그대로 쓴다.
   투표 데이터가 아직 없을 때는 확정된 장소의 사이트 주소를 그대로 둔다. */
function placeSiteUrl() {
  const poll = state.polls[PLACE_POLL_ID];
  if (!Object.keys(state.polls || {}).length) return TOUR.placeSiteUrl || "";
  const win = pollClosed(poll) ? pollWinnerOption(poll) : null;
  return win ? safeHref(win.link) : "";
}
/* 종료된 투표에는 표·후보 변경을 저장하지 않는다 */
function pollVoteBlocked(pollId) {
  return pollClosed(state.polls[pollId]);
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
  const inSum = duesSum();
  const outSum = expenseSum();
  const polls = pollList();
  const placePoll = state.polls[PLACE_POLL_ID] || {};
  const placeOptions = pollOptions(placePoll).length;
  /* 장소 투표는 빌바오 확정으로 끝났다 — 데이터가 아직 도착하지 않은 첫 렌더에서도
     '투표 중'으로 보이지 않게 확정 상태로 그린다. */
  const placeDone = pollClosed(placePoll) || !Object.keys(state.polls || {}).length;
  const placeName = placeLabel();
  const placeAddr = placeDone ? placeAddress() : "";
  const openPolls = polls.filter((p) => !pollClosed(p));
  const optionCount = polls.reduce((n, p) => n + pollOptions(p).length, 0);
  const posts = postList();
  const latestVoteTeams = new Set();
  polls.forEach((p) => Object.keys(pollVotes(p.id)).forEach((t) => latestVoteTeams.add(t)));

  const heroSub = $("#hero-sub");
  if (heroSub) {
    heroSub.textContent = placeDone
      ? "날짜와 장소가 모두 확정됐어요."
      : "날짜는 확정됐고, 장소는 투표로 정하는 중이에요.";
  }

  $("#hero-chips").innerHTML = `
    <span class="chip">🗓️ ${esc(TOUR.dateShort)}</span>
    <a class="chip chip-link" href="#vote" data-nav="vote" data-nav-poll="${esc(PLACE_POLL_ID)}" aria-label="투표 탭의 여행 장소 ${placeDone ? "투표 결과로" : "후보 투표로"} 이동">${placeDone ? `📍 ${esc(placeName)}` : `📍 장소 ${esc(placeName)} · 투표 중`}</a>
  `;

  /* '여행 한눈에' 장소 카드 — 확정된 숙소 사이트(빌바오펜션)를 새 탭으로 연다.
     링크가 없을 때만 예전처럼 투표 탭으로 보낸다. */
  const placeUrl = placeSiteUrl();
  const placeNote = placeDone ? (placeAddr || "확정 · 투표 종료") : `후보 ${placeOptions}곳 · 투표로 결정`;
  const placeBody = `
      <span class="fact-icon" aria-hidden="true">📍</span>
      <div class="fact-body"><p class="fact-label">장소</p><p class="fact-value">${esc(placeName)}</p><p class="fact-note">${esc(placeNote)}</p></div>
      ${placeUrl ? `<span class="fact-ext" aria-hidden="true">사이트 ↗</span>` : ""}`;
  const placeCard = placeUrl
    ? `<a class="fact fact-link" href="${esc(placeUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(placeName)} 숙소 사이트 새 탭에서 열기">${placeBody}</a>`
    : `<a class="fact fact-link" href="#vote" data-nav="vote" data-nav-poll="${esc(PLACE_POLL_ID)}" aria-label="투표 탭으로 이동 — 여행 장소 ${placeDone ? "투표 결과 보기" : "후보 투표하기"}">${placeBody}</a>`;

  $("#home-facts").innerHTML = `
    <article class="fact">
      <span class="fact-icon" aria-hidden="true">🗓️</span>
      <div><p class="fact-label">날짜</p><p class="fact-value">${esc(TOUR.dateText)}</p><p class="fact-note">${esc(TOUR.days)} · ${esc(TOUR.season)} 여행</p></div>
    </article>
    <article class="fact">
      <span class="fact-icon" aria-hidden="true">⏰</span>
      <div><p class="fact-label">시간</p><p class="fact-value">${esc(TOUR.timeText)}</p><p class="fact-note">${placeDone ? "체크인 시간" : "집결 시간은 장소 확정 후 공지"}</p></div>
    </article>
    ${placeCard}
    <a class="fact fact-link" href="#dues" data-nav="dues" aria-label="회비 탭으로 이동 — 회비 안내와 납부 현황 보기">
      <span class="fact-icon" aria-hidden="true">💰</span>
      <div><p class="fact-label">회비</p><p class="fact-value"><span class="nowrap">기혼 월 10만원</span> / <span class="nowrap">미혼 월 5만원</span></p><p class="fact-note">${esc(TOUR.duesRule)}</p></div>
    </a>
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
      <p class="stat-label">${openPolls.length ? "진행 중 투표" : "종료된 투표"}</p>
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
  syncDeclinedGroup();
}

/* '불참' 목록 접기/펼치기 — 상태를 화면(aria-expanded·hidden)과 맞춘다 */
function syncDeclinedGroup() {
  const toggle = $("#declined-toggle");
  const grid = $("#team-grid-declined");
  if (toggle) toggle.setAttribute("aria-expanded", ui.declinedOpen ? "true" : "false");
  if (grid) grid.hidden = !ui.declinedOpen;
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
  const duesTeams = confirmed;
  const paid = postedTeamsCount(m);
  $("#deposit-counter").textContent = `${paid} / ${duesTeams.length}팀`;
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
            <span class="deposit-text"><strong>${esc(t.name)}</strong><small>${esc(monthLabel(m))} · ${won(teamMonthlyDues(t))}</small></span>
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
      const totalVotes = votingTeamIds(poll.id).length;
      const devTeam = liveDeviceTeam(poll.id);
      const closed = pollClosed(poll);
      const win = closed ? pollWinnerOption(poll) : null;
      return `
        <section class="panel poll" data-poll="${esc(poll.id)}">
          <div class="poll-head">
            <div>
              <h2 class="poll-title">${esc(poll.title)}</h2>
            </div>
            <div class="poll-badges">
              <span class="badge badge-blue">${totalVotes}팀 참여</span>
              ${closed ? `<span class="badge badge-closed">투표종료</span>` : ""}
            </div>
          </div>
          ${poll.desc ? `<p class="poll-desc">${esc(poll.desc)}</p>` : ""}
          ${closed ? `<p class="poll-closed-note">🎉 ${win ? `<b>${esc(win.label)}${esc(josaRo(win.label))}</b> 결정됐습니다.` : "투표가 종료됐습니다."} (투표 종료 · 변경 불가)</p>` : ""}
          ${poll.deadline && poll.deadline !== "추후 공지" ? `<p class="poll-meta">마감 ${esc(poll.deadline)}</p>` : ""}
          <ul class="option-list">
            ${options.length ? options.map((o) => {
              const voters = optionVoters(poll.id, o.id);
              const pct = totalVotes ? Math.round((voters.length / totalVotes) * 100) : 0;
              const isDevice = !closed && !!devTeam && hasTeamVote(poll.id, devTeam, o.id);
              const isWinner = !!win && win.id === o.id;
              const inner = `
                      <span class="option-main">
                        <span class="option-label">${esc(o.label)}${isWinner ? ' <span class="winner-badge">확정</span>' : ""}${isDevice ? ' <span class="device-badge">✓ 내 기기</span>' : ""}</span>
                        ${o.note ? `<span class="option-note">${esc(o.note)}</span>` : ""}
                      </span>
                      <span class="option-count">${voters.length}표</span>
                      ${closed ? "" : `<span class="option-caret" aria-hidden="true">›</span>`}`;
              return `
                <li class="option">
                  <div class="option-card${isWinner ? " is-winner" : ""}${isDevice ? " is-device" : ""}${closed ? " is-closed" : ""}">
                    <span class="option-bar" style="width:${pct}%"></span>
                    ${closed
                      ? `<div class="option-btn option-btn-static">${inner}</div>`
                      : `<button type="button" class="option-btn" data-vote-poll="${esc(poll.id)}" data-vote-option="${esc(o.id)}" aria-haspopup="dialog">${inner}</button>`}
                    ${safeHref(o.link) ? `<a class="option-link" href="${esc(safeHref(o.link))}" target="_blank" rel="noopener noreferrer">🔗 객실 상세·사진 보기</a>` : ""}
                  </div>
                  ${isAdmin() && !closed ? `<button class="icon-btn option-del" type="button" data-option-del-poll="${esc(poll.id)}" data-option-del="${esc(o.id)}" aria-label="후보 삭제">✕</button>` : ""}
                </li>`;
            }).join("") : `<li><p class="empty">아직 후보가 없습니다.</p></li>`}
          </ul>
          <button class="btn btn-secondary poll-status-btn" type="button" data-vote-status="${esc(poll.id)}" aria-haspopup="dialog">투표현황</button>
        </section>`;
    }).join("")
    : `<p class="empty">아직 투표가 없습니다. 아래 <b>새 투표 만들기</b>로 첫 투표를 만들어 주세요.</p>`;

  const voteSub = $("#vote-sub");
  if (voteSub) {
    voteSub.innerHTML = polls.length && polls.every((p) => pollClosed(p))
      ? "투표가 모두 끝났어요. 후보별 득표는 그대로 볼 수 있고, 후보는 더 이상 바꿀 수 없습니다. 팀별 참여 여부는 <b>투표현황</b>에서 볼 수 있어요."
      : "항목을 누르면 <b>누가 투표하나요?</b> 창이 열려 <b>여러 항목에 함께</b> 투표할 수 있어요. 다른 항목을 눌러도 담아 둔 표는 그대로 남고, 같은 항목을 다시 누르면 그 항목의 표만 취소됩니다.";
  }

  renderSheet();
}

/* ─────────────────────────────────────────────────────────
   ⑭ 투표: '누가 투표하나요?' 시트
   항목을 탭했을 때만 열리고, 이름 칩 1탭으로 바로 투표한다.
   ───────────────────────────────────────────────────────── */
function openVoteSheet(pollId, optionId, opener) {
  const poll = state.polls[pollId];
  const opt = poll && (poll.options || {})[optionId];
  if (!poll || !opt) return;
  if (pollVoteBlocked(pollId)) { toast("투표가 종료됐어요. 결과만 볼 수 있습니다"); return; }
  const backdrop = $("#vote-sheet");
  if (!backdrop) return;

  ui.sheet = { pollId, optionId };
  ui.sheetReturn = opener || document.activeElement;
  backdrop.hidden = false;
  document.body.classList.add("sheet-open");
  pushSheetHistory();
  renderSheet();

  const first = $(".sheet-chip", $("#sheet-body")) || $("#sheet-close");
  if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
}

/* 투표현황 시트 — 후보별 득표와 팀별 참여 여부만 보여 준다(익명 유지). */
function openStatusSheet(pollId, opener) {
  const poll = state.polls[pollId];
  if (!poll) return;
  const backdrop = $("#vote-sheet");
  if (!backdrop) return;

  ui.sheet = { pollId, status: true };
  ui.sheetReturn = opener || document.activeElement;
  backdrop.hidden = false;
  document.body.classList.add("sheet-open");
  pushSheetHistory();
  renderSheet();

  const first = $("#sheet-close");
  if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
}

function renderStatusSheet(pollId, poll) {
  const body = $("#sheet-body");
  const options = pollOptions(poll);
  const totalVotes = votingTeamIds(pollId).length;
  const declined = teamsByStatus("declined");

  $("#sheet-title").textContent = "투표현황";
  $("#sheet-sub").textContent = `${poll.title} · ${totalVotes}팀 참여`;
  $("#sheet-foot").textContent = "익명 투표예요 — 어느 팀이 어떤 후보를 골랐는지는 보이지 않고, 팀별 참여 여부만 보여요.";

  const tally = options.map((o) => {
    const voters = optionVoters(pollId, o.id);
    const pct = totalVotes ? Math.round((voters.length / totalVotes) * 100) : 0;
    return `<li class="status-item">
      <div class="status-line"><span class="status-name">${esc(o.label)}</span><span class="status-val">${voters.length}표 · ${pct}%</span></div>
      <span class="status-track"><span class="status-fill" style="width:${pct}%"></span></span>
    </li>`;
  }).join("");

  const groups = [
    { status: "confirmed", icon: "✅", label: "참여" },
    { status: "pending", icon: "⏳", label: "미정" }
  ];
  const teamsHtml = groups.map((g) => {
    const teams = teamsByStatus(g.status);
    if (!teams.length) return "";
    const done = teams.filter((t) => teamVoteCount(pollId, t.id) > 0).length;
    return `<div class="status-block">
      <p class="status-title"><span>${g.icon} ${g.label} <span class="sg-count">${done}/${teams.length}팀 투표</span></span></p>
      <div class="status-chips">
        ${teams.map((t) => {
          const on = teamVoteCount(pollId, t.id) > 0;
          return `<span class="status-chip${on ? " is-done" : ""}">${esc(t.name)} <b>${on ? "투표 완료" : "미투표"}</b></span>`;
        }).join("")}
      </div>
    </div>`;
  }).join("");

  body.innerHTML = `<div class="status-block">
      <p class="status-title"><span>후보별 득표</span><span class="sg-count">${totalVotes}팀 투표</span></p>
      <ul class="status-tally">${options.length ? tally : `<li class="status-item"><p class="empty">아직 후보가 없습니다.</p></li>`}</ul>
    </div>` + teamsHtml + (declined.length ? `<p class="status-note">🙏 불참 ${declined.length}팀은 집계에서 뺐어요.</p>` : "");
}

function closeVoteSheet() {
  const backdrop = $("#vote-sheet");
  if (!backdrop || backdrop.hidden) return;
  // 시트를 열 때 쌓은 히스토리 한 칸을 함께 걷어낸다(뒤로가기 1번과 같은 효과)
  if (history.state && history.state.ftSheet) {
    closingSheetByHistory = true;
    try { history.back(); } catch (e) { closingSheetByHistory = false; closeVoteSheetNow(); }
    return;
  }
  closeVoteSheetNow();
}

function closeVoteSheetNow() {
  const backdrop = $("#vote-sheet");
  if (!backdrop || backdrop.hidden) { ui.sheet = null; ui.sheetReturn = null; return; }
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
  if (!poll) { closeVoteSheet(); return; }
  if (ui.sheet.status) { renderStatusSheet(pollId, poll); return; }

  const opt = (poll.options || {})[optionId];
  if (!opt) { closeVoteSheet(); return; }

  $("#sheet-title").textContent = "누가 투표하나요?";
  $("#sheet-foot").innerHTML = "이름을 한 번 누르면 바로 투표되고 창이 닫혀요. <b>한 팀이 여러 항목</b>에 함께 투표할 수 있고, 같은 항목을 다시 누르면 그 항목의 표만 취소됩니다.";
  $("#sheet-sub").textContent = `${poll.title} · ${opt.label}`;

  const devTeam = liveDeviceTeam(pollId);
  const devName = devTeam ? (teamName(devTeam) || "이 기기") : "";
  const devCount = devTeam ? teamVoteCount(pollId, devTeam) : 0;
  const groups = [
    { status: "confirmed", icon: "✅", label: "참여" },
    { status: "pending", icon: "⏳", label: "미정" },
    { status: "declined", icon: "🙏", label: "불참" }
  ];

  body.innerHTML = (devTeam
    ? `<p class="sheet-lock-note">📱 이 기기에서는 이미 <b>${esc(devName)}</b> 팀으로 투표했어요${devCount ? ` (${devCount}개 항목)` : ""}. 다른 팀으로는 바꿀 수 없고, 이 항목을 누르면 함께 담기고 이미 담은 항목은 그 표만 취소돼요.</p>`
    : "") + (!isAdmin() ? `<p class="sheet-lock-note">⏳ <b>미정</b> 팀은 관리자 모드에서만 선택할 수 있어요.</p>` : "") + groups.map((g) => {
    const teams = teamsByStatus(g.status);
    if (!teams.length) return "";
    const pendingLock = g.status === "pending" && !isAdmin();
    return `
      <div class="sheet-group">
        <p class="sheet-group-title"><span class="sg-ico" aria-hidden="true">${g.icon}</span>${g.label} <span class="sg-count">${teams.length}팀</span></p>
        <div class="chip-grid">
          ${teams.map((t) => {
            // 익명 투표: 이 기기가 고른 팀의 표만 표시하고, 다른 팀이 어디에 투표했는지는 보여 주지 않는다.
            const on = !!devTeam && devTeam === t.id && hasTeamVote(pollId, t.id, optionId);
            const mine = !!devTeam && devTeam === t.id;
            const mineOther = mine && !on ? teamVoteCount(pollId, t.id) : 0;
            const locked = !!devTeam && devTeam !== t.id;
            const off = locked || pendingLock;
            const title = locked
              ? `이 기기는 이미 ${esc(devName)} 팀으로 투표했어요`
              : (off ? "미정 팀은 관리자 모드에서만 선택할 수 있어요" : "");
            return `<button type="button" class="sheet-chip ${on ? "is-on" : ""}${off ? " is-locked" : ""}" data-sheet-poll="${esc(pollId)}" data-sheet-option="${esc(optionId)}" data-sheet-team="${esc(t.id)}" aria-pressed="${on}"${off ? " disabled aria-disabled=\"true\" title=\"" + title + "\"" : ""}>
              <span class="chip-name">${esc(t.name)}</span>
              ${on ? `<span class="chip-mark">선택됨</span>` : (mineOther ? `<span class="chip-mark">다른 항목 ${mineOther}개</span>` : (locked ? `<span class="chip-lock">잠금</span>` : (pendingLock ? `<span class="chip-lock">미정 잠금</span>` : "")))}
            </button>`;
          }).join("")}
        </div>
      </div>`;
  }).join("");
}

async function voteFromSheet(pollId, optionId, teamId) {
  if (pollVoteBlocked(pollId)) {
    closeVoteSheet();
    toast("투표가 종료됐어요. 결과만 볼 수 있습니다");
    return;
  }
  const name = teamName(teamId) || "해당 팀";
  if (teamStatus(teamId) === "pending" && !isAdmin()) {
    closeVoteSheet();
    toast("미정 팀은 관리자 모드에서만 선택할 수 있어요");
    return;
  }
  const poll = state.polls[pollId];
  const opt = poll && (poll.options || {})[optionId];
  const devTeam = liveDeviceTeam(pollId);
  if (devTeam && devTeam !== teamId) {
    closeVoteSheet();
    toast(`이 기기는 이미 ${teamName(devTeam) || "다른 팀"}으로 투표했어요`);
    return;
  }
  const on = hasTeamVote(pollId, teamId, optionId);
  const label = (opt && opt.label) || "이 항목";
  // 1탭이면 바로 반영하고 창을 닫는다.
  closeVoteSheet();
  if (on) {
    const ok = await remove(teamVoteRemovePath(pollId, teamId, optionId), `${name} · '${label}' 표를 취소했습니다`);
    if (ok && teamVoteCount(pollId, teamId) <= 1) setDeviceVoteTeam(pollId, "");
  } else {
    const ok = await write(`/votes/${pollId}/${teamId}`, teamVotePayload(pollId, teamId, optionId), `${name} · '${label}'에 한 표 넣었어요`);
    if (ok) setDeviceVoteTeam(pollId, teamId);
  }
}

/* 항목 탭: 이 기기에 표가 없으면 이름 선택 시트를 열고,
   이미 표가 있으면 그 항목을 마저 담거나(다른 항목) 그 항목의 표만 취소한다(같은 항목). */
async function handleOptionTap(pollId, optionId, opener) {
  const poll = state.polls[pollId];
  const opt = poll && (poll.options || {})[optionId];
  if (!poll || !opt) return;
  if (pollVoteBlocked(pollId)) {
    toast("투표가 종료됐어요. 결과만 볼 수 있습니다");
    return;
  }

  const teamId = liveDeviceTeam(pollId);
  if (!teamId) { openVoteSheet(pollId, optionId, opener); return; }

  const name = teamName(teamId) || "이 기기";
  const picked = teamVoteOptions(pollId, teamId);
  if (picked.indexOf(optionId) !== -1) {
    const ok = await remove(teamVoteRemovePath(pollId, teamId, optionId), `${name} · '${opt.label}' 표를 취소했습니다`);
    if (ok && picked.length <= 1) setDeviceVoteTeam(pollId, "");
  } else {
    const ok = await write(`/votes/${pollId}/${teamId}`, teamVotePayload(pollId, teamId, optionId), `${name} · '${opt.label}'에 한 표 넣었어요`);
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

const VIEWS = ["home", "notices", "members", "dues", "vote", "board"];

function viewName(name) {
  return VIEWS.indexOf(name) !== -1 ? name : "home";
}

function route(name) {
  const view = viewName(name);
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
   폰 뒤로가기 → 홈 탭 (history)
   · 홈 → 다른 탭      : pushState (히스토리 1단계) — 뒤로가기 한 번이면 홈
   · 다른 탭 → 다른 탭 : replaceState — 어느 탭에 있든 뒤로가기 한 번이면 홈
   · 홈에서 뒤로가기   : 홈 단계는 쌓지 않으므로 그대로 이전 페이지/종료 (무한 루프 없음)
   · 투표 시트를 열면 시트 단계를 한 칸 쌓아, 뒤로가기 한 번에 시트만 닫는다
   ───────────────────────────────────────────────────────── */
let closingSheetByHistory = false;  // 시트를 닫으려고 history.back() 한 상태
let goingHomeByHistory = false;     // 탭 → 홈을 history.back() 으로 되돌리는 중

function historyView() {
  return history.state && history.state.ftView ? history.state.ftView : null;
}

function sheetIsOpen() {
  const b = $("#vote-sheet");
  return !!b && !b.hidden;
}

function adminModalIsOpen() {
  const m = $("#admin-modal");
  return !!m && !m.hidden;
}

/* 탭 이동 — 주소(#view)와 히스토리 단계를 함께 맞춘다 */
function goToView(name) {
  const view = viewName(name);
  const cur = historyView();

  if (view === "home") {
    if (cur && cur !== "home") {
      // 쌓아 둔 탭 단계를 걷어내면 홈 단계로 돌아간다 (홈은 따로 쌓지 않는다)
      if (goingHomeByHistory) return;
      goingHomeByHistory = true;
      route("home");
      try { history.back(); } catch (e) { goingHomeByHistory = false; }
      return;
    }
    try { history.replaceState({ ftView: "home" }, "", "#home"); } catch (e) {}
    route("home");
    return;
  }

  try {
    if (cur && cur !== "home") history.replaceState({ ftView: view }, "", "#" + view);
    else history.pushState({ ftView: view }, "", "#" + view);
  } catch (e) {}
  route(view);
}

/* 시트를 열 때 히스토리 한 칸 (뒤로가기 → 시트만 닫힘) */
function pushSheetHistory() {
  if (history.state && history.state.ftSheet) return;
  try { history.pushState({ ftSheet: true }, "", location.href); } catch (e) {}
}

window.addEventListener("popstate", () => {
  goingHomeByHistory = false;
  if ($("#app").hidden) return;
  // 시트를 닫으려고 한 칸 내려온 경우 — 화면(탭)은 그대로 둔다
  if (closingSheetByHistory) { closingSheetByHistory = false; closeVoteSheetNow(); return; }
  // 시트가 열린 채로 뒤로가기 — 먼저 시트만 닫는다
  if (sheetIsOpen()) { closeVoteSheetNow(); return; }
  if (adminModalIsOpen()) closeAdminModal();
  const landed = historyView();
  if (!landed || landed === "home") { route("home"); return; }
  // 홈이 아닌 탭으로 내려왔다면 — 사이트 밖으로 나가지 않고 홈으로
  try { history.replaceState({ ftView: "home" }, "", "#home"); } catch (e) {}
  route("home");
});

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

    /* 참여자 탭 — 불참 목록은 기본으로 접혀 있고, 제목을 누를 때만 펼친다 */
    const declinedToggle = e.target.closest("[data-declined-toggle]");
    if (declinedToggle) {
      ui.declinedOpen = !ui.declinedOpen;
      syncDeclinedGroup();
      return;
    }

    const nav = e.target.closest("[data-nav]");
    if (nav) {
      e.preventDefault();
      const name = nav.dataset.nav;
      goToView(name);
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

    /* 후보 카드 안의 객실 링크는 투표 시트를 열지 않고 새 창으로 연다 */
    if (e.target.closest(".option-link")) return;

    const monthBtn = e.target.closest("[data-month]");
    if (monthBtn) { ui.duesMonth = monthBtn.dataset.month; renderDues(); return; }

    const voteStatusBtn = e.target.closest("[data-vote-status]");
    if (voteStatusBtn) { openStatusSheet(voteStatusBtn.dataset.voteStatus, voteStatusBtn); return; }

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
      if (pollVoteBlocked(pollId)) { toast("투표가 종료돼 후보를 바꿀 수 없어요"); return; }
      const voters = optionVoters(pollId, optionId);
      if (voters.length && !confirm(`${voters.length}팀이 투표한 후보입니다. 삭제하면 그 항목의 표도 사라져요. 삭제할까요?`)) return;
      // 그 항목의 표만 지운다 — 다른 항목에 넣은 표는 그대로 둔다.
      Promise.all(voters.map((t) => {
        const legacy = typeof pollVotes(pollId)[t] === "string";
        const path = legacy ? `/votes/${pollId}/${t}` : `/votes/${pollId}/${t}/${optionId}`;
        return db.del(path).catch(() => {});
      }))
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
      if (t.checked) write(`/dues/${teamId}/${month}`, teamMonthlyDues(teamId), `${teamName(teamId)} ${monthLabel(month)} 입금 처리 (${won(teamMonthlyDues(teamId))})`);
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
  /* 히스토리 기준점 — 지금 화면을 홈 단계로 두고, 다른 탭은 그 위에 한 단계로 쌓는다 */
  const startView = viewName(currentHashView());
  try {
    if (startView !== "home") {
      history.replaceState({ ftView: "home" }, "", "#home");
      history.pushState({ ftView: startView }, "", "#" + startView);
    } else {
      history.replaceState({ ftView: "home" }, "", "#home");
    }
  } catch (e) {}
  route(startView);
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
    if ($("#app").hidden) return;
    const v = viewName(currentHashView());
    if (v === ui.view) return; // 이미 그 화면이면 다시 그리지 않는다
    route(v);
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
