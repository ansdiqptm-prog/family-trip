/* =========================================================
   우리 가족 여행 · 2027 봄 — app.js
   순수 바닐라 JS (외부 라이브러리·CDN 없음)
   · 입장 암호 게이트 (SHA-256 비교)
   · Firebase Realtime Database 실시간 공유 (투표 · 게시판 · 준비물)
   ========================================================= */

/* ─────────────────────────────────────────────────────────
   ① 설정 (CONFIG)
   · gate.sha256  : 입장 암호의 SHA-256 해시 (암호 평문은 코드에 넣지 않습니다)
   · db           : 가족 비서실 Firebase RTDB — 계정 비밀번호는 코드에 넣지 않고
                    각 기기에서 '가족 계정'으로 한 번만 로그인합니다.
   ───────────────────────────────────────────────────────── */
const CONFIG = {
  siteTitle: "우리 가족 여행",
  gate: {
    enabled: true,
    // 입장 암호의 SHA-256 (암호 평문은 코드에 넣지 않습니다)
    sha256: "7e831593833c68e3f2f6323a7d176d98fe2dd518e6847f813f528a513679333d",
    storageKey: "familyTrip2027.gate",
    rememberInSession: true
  },
  db: {
    url: "https://jarvis-family-office-default-rtdb.asia-southeast1.firebasedatabase.app",
    root: "/office_fam_7x9k2m4p8q/family_trip_2027",
    apiKey: "AIzaSyBzqrzbaqOY2qsyFFtvCRNJifVzssiF9YU",
    authStoreKey: "familyTrip2027.auth.v1",
    pollMs: 8000
  },
  storagePrefix: "familyTrip2027.v1.",
  teamStorageKey: "familyTrip2027.team"
};

/* ─────────────────────────────────────────────────────────
   ② 데이터 (화면에 보이는 내용은 전부 여기서 관리)
   투표 결과 · 게시판 글 · 준비물 체크는 RTDB에서 실시간으로 받아옵니다.
   ───────────────────────────────────────────────────────── */
const DATA = {
  trip: {
    title: "다 같이 떠나는 봄 여행",
    subtitle: "확정 8팀과 미정 8팀이 함께 준비하고 있어요. 여행 날짜는 확정됐고, 장소는 지금 투표로 정하는 중입니다.",
    dateText: "2027년 3월 6일(토) ~ 3월 7일(일)",
    dateDetail: "1박 2일",
    placeText: "미정",
    placeDetail: "후보지 투표 중",
    dues: {
      monthly: 100000,
      monthLabel: "12월분",
      rule: "2026년 12월부터 매월 10만 원씩"
    },
    voteDeadline: "추후 공지"
  },

  // confirmed: true = 확정(공지 확인 완료) 8팀 / false = 미정(회신 대기) 8팀
  teams: [
    { id: "gibyung",  name: "기병이네", confirmed: true,  paid: 100000, paidDate: "11.20" },
    { id: "aekyung",  name: "애경이네", confirmed: true,  paid: 100000, paidDate: "11.21" },
    { id: "munhee",   name: "문희네",   confirmed: true,  paid: 100000, paidDate: "11.22" },
    { id: "kyungmin", name: "경민이네", confirmed: true,  paid: 100000, paidDate: "11.24" },
    { id: "esra",     name: "에스라네", confirmed: true,  paid: 100000, paidDate: "11.25" },
    { id: "yabes",    name: "야베스네", confirmed: true,  paid: 100000, paidDate: "11.27" },
    { id: "sungyi",   name: "성이",     confirmed: true,  paid: 0,      paidDate: "" },
    { id: "sumin",    name: "수민이",   confirmed: true,  paid: 0,      paidDate: "" },

    { id: "boram",    name: "보람이네", confirmed: false, paid: 0,      paidDate: "" },
    { id: "esther",   name: "에스더네", confirmed: false, paid: 0,      paidDate: "" },
    { id: "hyun",     name: "현이네",   confirmed: false, paid: 0,      paidDate: "" },
    { id: "sunwoo",   name: "선우네",   confirmed: false, paid: 0,      paidDate: "" },
    { id: "bunseung", name: "분승이네", confirmed: false, paid: 0,      paidDate: "" },
    { id: "sewon",    name: "세원이",   confirmed: false, paid: 0,      paidDate: "" },
    { id: "hyojin",   name: "효진이",   confirmed: false, paid: 0,      paidDate: "" },
    { id: "suhyun",   name: "수현이",   confirmed: false, paid: 0,      paidDate: "" }
  ],

  notices: [
    {
      id: "n0",
      date: "2026-11-29",
      title: "여행 날짜 확정 — 2027년 3월 6일(토) ~ 3월 7일(일)",
      tag: "중요",
      pinned: true,
      body:
"여행 날짜가 확정되었습니다.\n\n" +
"• 일정: 2027년 3월 6일(토) ~ 3월 7일(일) · 1박 2일\n" +
"• 장소: 미정 — 아래 [투표] 메뉴에서 숙소 후보 투표를 진행합니다.\n" +
"• 참여: 확정 8팀 · 미정 8팀(회신 오는 대로 확정으로 바꿔 올립니다)\n" +
"• 회비: 2026년 12월부터 매월 10만 원씩\n\n" +
"투표·게시판·준비물 체크는 이제 가족 모두가 한곳에서 함께 보고 쓸 수 있습니다."
    },
    {
      id: "n1",
      date: "2026-11-29",
      title: "참여팀 확정·미정 현황과 회비 규정 안내",
      tag: "중요",
      body:
"참여팀 현황과 회비 기준을 정리해 공지드립니다.\n\n" +
"• 확정(공지 확인 완료) 8팀: 기병이네 · 애경이네 · 문희네 · 경민이네 · 에스라네 · 야베스네 · 성이 · 수민이\n" +
"• 미정 8팀: 보람이네 · 에스더네 · 현이네 · 선우네 · 분승이네 · 세원이 · 효진이 · 수현이 — 회신이 오는 대로 확정으로 바꿔 올릴게요.\n" +
"• 회비 규정: 2026년 12월부터 매월 10만 원씩\n\n" +
"[참여자] 메뉴에서 확정·미정 현황을, [회비] 메뉴에서 입금·사용 내역을 확인하실 수 있습니다."
    },
    {
      id: "n2",
      date: "2026-11-29",
      title: "회비 1차 입금 현황 공유",
      tag: "안내",
      body:
"회비 12월분 1차 입금 현황입니다. (팀당 10만 원)\n\n" +
"• 입금 완료 6팀: 기병이네 · 애경이네 · 문희네 · 경민이네 · 에스라네 · 야베스네\n" +
"• 아직 확인되지 않은 팀: 성이 · 수민이\n" +
"• 늦어도 12월 5일까지 부탁드립니다.\n\n" +
"입금했는데 반영이 안 되어 있으면 게시판에 남겨 주세요."
    },
    {
      id: "n3",
      date: "2026-11-28",
      title: "숙소 후보 투표 참여 부탁드려요",
      tag: "중요",
      body:
"날짜는 2027년 3월 6일(토) ~ 7일(일)로 확정됐고, 이제 장소를 정합니다.\n" +
"아래 [투표] 메뉴에서 우리 팀 이름을 고른 뒤 한 곳에 투표해 주세요.\n\n" +
"• 장소 후보: 가평 풀빌라 / 양평 펜션 / 강화도 독채 / 춘천 펜션\n" +
"• 표는 가족 모두가 한 화면에서 함께 봅니다. (같은 항목을 다시 누르면 취소)\n\n" +
"가장 많은 표를 받은 후보로 예약을 진행하고, 확정되면 다시 공지드릴게요."
    },
    {
      id: "n4",
      date: "2026-11-26",
      title: "친척 여행 안내 공지 완료",
      tag: "중요",
      body:
"이번 봄 친척 여행 준비 공지입니다.\n\n" +
"• 대상: 확정 8팀 (기병이네 · 애경이네 · 문희네 · 경민이네 · 에스라네 · 야베스네 · 성이 · 수민이)\n" +
"• 미정 8팀은 회신이 오는 대로 확정으로 안내드릴게요.\n" +
"• 일정: 2027년 3월 6일(토) ~ 3월 7일(일) · 장소는 투표로 정한 뒤 다시 공지드릴게요.\n" +
"• 회비: 2026년 12월부터 매월 10만 원씩이며, [회비] 메뉴에서 입금·사용 내역을 확인할 수 있습니다.\n" +
"• 궁금한 점은 [게시판]에 남겨 주세요."
    }
  ],

  checklist: [
    { id: "c1", label: "개인 세면도구 · 수건" },
    { id: "c2", label: "여벌 옷과 따뜻한 겉옷" },
    { id: "c3", label: "상비약 · 개인 복용약" },
    { id: "c4", label: "보조배터리 · 충전기" },
    { id: "c5", label: "카드 · 현금 (개인 비용)" },
    { id: "c6", label: "나눠 먹을 간식 · 음료" },
    { id: "c7", label: "아이들 간식 · 장난감" },
    { id: "c8", label: "돗자리 · 보드게임" }
  ],

  plan: [
    {
      day: 1,
      title: "1일차",
      date: "2027년 3월 6일(토)",
      items: [
        { time: "10:00", title: "집결 및 출발", note: "장소가 정해지면 집결지 공지" },
        { time: "12:30", title: "점심 식사", note: "근처 식당 리스트 정리 중" },
        { time: "15:00", title: "숙소 체크인", note: "숙소 미정" },
        { time: "16:30", title: "자유 시간 · 산책", note: "" },
        { time: "18:30", title: "저녁 식사 & 가족 게임", note: "메뉴·역할 분담은 추후 공지" },
        { time: "21:00", title: "불멍 · 자유 시간", note: "" }
      ]
    },
    {
      day: 2,
      title: "2일차",
      date: "2027년 3월 7일(일)",
      items: [
        { time: "08:00", title: "아침 식사", note: "간단식으로 준비 예정" },
        { time: "10:00", title: "근교 나들이", note: "액티비티는 투표 후 결정" },
        { time: "12:00", title: "점심 식사", note: "" },
        { time: "14:00", title: "체크아웃 · 정리", note: "분리수거·정리 담당 확인" },
        { time: "16:00", title: "해산", note: "카풀 배정 정리" }
      ]
    }
  ],

  stays: [
    { name: "가평 풀빌라", note: "단체 바비큐 가능 · 8팀 수용 확인", badge: "예약금 결제" },
    { name: "양평 펜션", note: "강변 뷰 · 주차 넉넉함", badge: "후보" },
    { name: "강화도 독채", note: "조용한 독채 · 이동 시간 김", badge: "후보" },
    { name: "춘천 펜션", note: "호수 근처 · 겨울 액티비티 가까움", badge: "후보" }
  ],

  moves: [
    { icon: "🚙", title: "자가용 카풀", note: "4대 예정 · 인원 확정 후 팀별 배정" },
    { icon: "🚆", title: "대중교통", note: "기차 + 버스 · 숙소 확정 후 최적 경로 공지" },
    { icon: "🧳", title: "공용 준비물", note: "그릴·식기 등은 카풀 차량에 나눠 적재" },
    { icon: "🅿️", title: "주차", note: "숙소별 주차 가능 대수 확인 예정" }
  ],

  expenses: [
    { date: "2026-11-18", item: "장소 후보지 답사 (숙소 3곳 방문)", amount: 32000, note: "교통비 · 기병이네 선결제" },
    { date: "2026-11-22", item: "단체 예약금 (가평 풀빌라)", amount: 200000, note: "확정 시 잔금 결제 예정" },
    { date: "2026-11-26", item: "준비물·간식 사전 구입", amount: 12900, note: "에스라네 선결제" }
  ],

  // 표는 RTDB에서 실시간으로 집계합니다. (options[].votes 는 더 이상 쓰지 않음)
  polls: [
    {
      id: "place",
      title: "여행 장소 후보",
      desc: "숙소 후보 4곳입니다. 마음에 드는 곳 한 곳을 골라 주세요.",
      deadline: "추후 공지",
      options: [
        { id: "gapyeong", label: "가평 풀빌라", note: "예약금 결제됨 · 단체 바비큐 가능" },
        { id: "yangpyeong", label: "양평 펜션", note: "강변 뷰 · 주차 넉넉함" },
        { id: "ganghwa", label: "강화도 독채", note: "조용한 독채 · 이동 시간 김" },
        { id: "chuncheon", label: "춘천 펜션", note: "호수 근처 · 겨울 액티비티" }
      ]
    }
  ],

  // 게시판이 비어 있을 때 한 번만 올리는 인사 글
  boardSeed: [
    {
      id: "seed1",
      author: "기병이네",
      title: "장소 답사 다녀왔습니다",
      body: "가평 풀빌라랑 양평 펜션 둘 다 보고 왔어요.\n8팀이 묵기에는 가평 쪽이 넓어서 좋았습니다. 사진은 단톡방에 올려둘게요.",
      ts: new Date("2026-11-27T20:10:00+09:00").getTime(),
      comments: [
        { id: "c1", author: "애경이네", body: "사진 잘 봤어요! 가평 좋네요 👍", ts: new Date("2026-11-27T21:02:00+09:00").getTime() },
        { id: "c2", author: "에스라네", body: "주차 자리도 괜찮았나요?", ts: new Date("2026-11-27T22:15:00+09:00").getTime() }
      ]
    },
    {
      id: "seed2",
      author: "문희네",
      title: "공용 준비물은 저희가 챙길게요",
      body: "숯, 그릴, 종이컵 같은 공용 준비물은 저희가 챙기겠습니다.\n각 팀은 개인 준비물만 챙겨 오시면 됩니다 :)",
      ts: new Date("2026-11-28T09:40:00+09:00").getTime(),
      comments: [
        { id: "c3", author: "경민이네", body: "감사합니다! 저희는 보드게임 챙겨갈게요.", ts: new Date("2026-11-28T10:05:00+09:00").getTime() }
      ]
    }
  ]
};

/* ─────────────────────────────────────────────────────────
   ③ 유틸
   ───────────────────────────────────────────────────────── */
const VIEWS = ["home", "notices", "plan", "members", "dues", "vote", "board"];

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const won = (n) => new Intl.NumberFormat("ko-KR").format(n) + "원";

function escapeHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function formatDate(ts) {
  const d = new Date(ts);
  if (isNaN(d)) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

function uid() {
  return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

async function sha256Hex(text) {
  const enc = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/* localStorage 안전 래퍼 (사생활 보호 모드 등에서도 죽지 않게) */
const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(CONFIG.storagePrefix + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(CONFIG.storagePrefix + key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  },
  remove(key) {
    try { localStorage.removeItem(CONFIG.storagePrefix + key); } catch (e) {}
  }
};

function teamById(id) { return DATA.teams.find((t) => t.id === id) || null; }

/* 내 팀 (이 기기 기준) */
const me = {
  id: store.get("team", ""),
  get name() { const t = teamById(this.id); return t ? t.name : ""; },
  setId(id) { this.id = id; store.set("team", id); }
};

/* ─────────────────────────────────────────────────────────
   ④ Firebase Auth (이메일/비밀번호 · REST)
   계정 비밀번호는 코드에 넣지 않고, 이 기기에서 한 번만 로그인합니다.
   ───────────────────────────────────────────────────────── */
const auth = { idToken: "", refreshToken: "", expiresAt: 0, email: "" };

function authLoad() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG.db.authStoreKey) || "{}");
    auth.refreshToken = typeof saved.refreshToken === "string" ? saved.refreshToken : "";
    auth.idToken = typeof saved.idToken === "string" ? saved.idToken : "";
    auth.expiresAt = Number(saved.expiresAt) || 0;
    auth.email = typeof saved.email === "string" ? saved.email : "";
  } catch (e) { /* 무시 */ }
}

function authSave() {
  try {
    localStorage.setItem(CONFIG.db.authStoreKey, JSON.stringify({
      refreshToken: auth.refreshToken, idToken: auth.idToken,
      expiresAt: auth.expiresAt, email: auth.email
    }));
  } catch (e) { /* 무시 */ }
}

function authClear() {
  auth.idToken = ""; auth.refreshToken = ""; auth.expiresAt = 0; auth.email = "";
  try { localStorage.removeItem(CONFIG.db.authStoreKey); } catch (e) {}
}

async function authSignIn(email, password) {
  const res = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + encodeURIComponent(CONFIG.db.apiKey), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = (out && out.error && out.error.message) || ("HTTP " + res.status);
    throw Object.assign(new Error(code), { code });
  }
  auth.idToken = out.idToken;
  auth.refreshToken = out.refreshToken;
  auth.expiresAt = Date.now() + (Number(out.expiresIn) || 3600) * 1000;
  auth.email = out.email || email;
  authSave();
  return auth.email;
}

async function authRefresh() {
  if (!auth.refreshToken) throw Object.assign(new Error("auth-required"), { code: "auth-required" });
  const res = await fetch("https://securetoken.googleapis.com/v1/token?key=" + encodeURIComponent(CONFIG.db.apiKey), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(auth.refreshToken)
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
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

function authUrl(url, token) {
  return url + (url.indexOf("?") === -1 ? "?" : "&") + "auth=" + encodeURIComponent(token);
}

/* ─────────────────────────────────────────────────────────
   ⑤ 가족 공유 저장소 (Firebase RTDB · REST)
   경로: /office_fam_7x9k2m4p8q/family_trip_2027
     votes/{pollId}/{teamId} = optionId
     board/{postId} = { author, teamId, title, body, ts, comments/{cid} }
     checklist/{itemId}/{teamId} = ts
   ───────────────────────────────────────────────────────── */
const db = {
  state: { votes: {}, board: {}, checklist: {}, connected: false, loading: false },
  _timer: null,
  _es: null,

  base() { return (CONFIG.db.url || "").replace(/\/+$/, "") + CONFIG.db.root; },

  async fetchJson(path, opts) {
    const token = await authToken().catch(() => "");
    const url = token ? authUrl(this.base() + path, token) : this.base() + path;
    return fetch(url, Object.assign({ cache: "no-store" }, opts || {}));
  },

  async readAll() {
    this.state.loading = true;
    renderSyncBar();
    try {
      const res = await this.fetchJson(".json");
      if (!res.ok) throw Object.assign(new Error("HTTP " + res.status), { status: res.status });
      const data = (await res.json()) || {};
      this.state.votes = data.votes || {};
      this.state.board = data.board || {};
      this.state.checklist = data.checklist || {};
      return true;
    } catch (e) {
      this.state.connected = false;
      this.lastError = e;
      return false;
    } finally {
      this.state.loading = false;
    }
  },

  async put(path, value) {
    const res = await this.fetchJson(path, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value)
    });
    if (!res.ok) throw Object.assign(new Error("HTTP " + res.status), { status: res.status });
    return res.json().catch(() => null);
  },

  async remove(path) {
    const res = await this.fetchJson(path, { method: "DELETE" });
    if (!res.ok) throw Object.assign(new Error("HTTP " + res.status), { status: res.status });
  },

  async connect() {
    if (!auth.refreshToken) { renderSyncBar(); return false; }
    const ok = await this.readAll();
    if (!ok) {
      if (this.lastError && (this.lastError.status === 401 || this.lastError.status === 403)) {
        authClear();
        openAuthCard("가족 계정 로그인이 만료됐어요. 다시 로그인해 주세요.");
      }
      this.state.connected = false;
      renderSyncBar();
      return false;
    }
    this.state.connected = true;
    await this.ensureSeed();
    renderAll();
    this.startLive();
    return true;
  },

  async ensureSeed() {
    try {
      if (this.state.board && Object.keys(this.state.board).length) return;
      const seeded = await this.fetchJson("/meta/seeded.json");
      const val = await seeded.json().catch(() => null);
      if (val) return;
      for (const p of DATA.boardSeed) {
        const post = { author: p.author, title: p.title, body: p.body, ts: p.ts, comments: {} };
        (p.comments || []).forEach((c) => { post.comments[uid()] = { author: c.author, body: c.body, ts: c.ts }; });
        await this.put("/board/" + uid() + ".json", post);
      }
      await this.put("/meta/seeded.json", true);
      await this.readAll();
    } catch (e) { /* 시드는 실패해도 글쓰기는 계속 */ }
  },

  startLive() {
    this.stopLive();
    if (typeof EventSource === "undefined") { this.startPolling(); return; }
    let url;
    authToken().then((token) => {
      url = authUrl(this.base() + ".json", token);
      try {
        const es = new EventSource(url);
        this._es = es;
        const refresh = () => {
          this.readAll().then((ok) => { if (ok) { this.state.connected = true; renderAll(); renderSyncBar(); } });
        };
        es.addEventListener("put", refresh);
        es.addEventListener("patch", refresh);
        es.onopen = () => {
          this.state.connected = true;
          if (this._timer) { clearInterval(this._timer); this._timer = null; }
          renderSyncBar();
        };
        es.onerror = () => {
          if (this._es !== es) return;
          if (es.readyState === 2 || Date.now() >= auth.expiresAt - 60 * 1000) {
            try { es.close(); } catch (e) {}
            this._es = null;
            authRefresh().catch(() => {}).then(() => this.startLive());
          }
          this.startPolling();
        };
      } catch (e) {
        this.startPolling();
      }
    }).catch(() => this.startPolling());
  },

  startPolling() {
    if (this._timer) return;
    this._timer = setInterval(() => {
      this.readAll().then((ok) => {
        if (ok) { this.state.connected = true; renderAll(); }
        renderSyncBar();
      });
    }, CONFIG.db.pollMs);
  },

  stopLive() {
    if (this._es) { try { this._es.close(); } catch (e) {} this._es = null; }
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  }
};

/* ─────────────────────────────────────────────────────────
   ⑥ 회비 계산
   ───────────────────────────────────────────────────────── */
function duesSummary() {
  const confirmed = DATA.teams.filter((t) => t.confirmed);
  const totalIn = DATA.teams.reduce((s, t) => s + (t.paid || 0), 0);
  const totalOut = DATA.expenses.reduce((s, e) => s + e.amount, 0);
  const paidTeams = confirmed.filter((t) => t.paid > 0).length;
  return {
    totalIn,
    totalOut,
    balance: totalIn - totalOut,
    paidTeams,
    teamCount: confirmed.length,
    pendingCount: DATA.teams.filter((t) => !t.confirmed).length,
    expenseCount: DATA.expenses.length
  };
}

/* ─────────────────────────────────────────────────────────
   ⑦ 홈
   ───────────────────────────────────────────────────────── */
function renderHome() {
  const d = duesSummary();
  const pinned = DATA.notices.find((n) => n.pinned) || DATA.notices[0];
  const confirmed = DATA.teams.filter((t) => t.confirmed);

  $("#home-summary").innerHTML = `
    <article class="summary-card">
      <p class="summary-label">🗓️ 날짜 · 시간</p>
      <p class="summary-value">${escapeHtml(DATA.trip.dateText)} <small>(${escapeHtml(DATA.trip.dateDetail)})</small></p>
      <p class="summary-detail">여행 날짜가 확정됐어요. 이제 장소를 정합니다.</p>
      <a class="summary-link" href="#vote" data-nav="vote">장소 투표하기 →</a>
    </article>

    <article class="summary-card">
      <p class="summary-label">📍 장소</p>
      <p class="summary-value">${escapeHtml(DATA.trip.placeText)} <small>(${escapeHtml(DATA.trip.placeDetail)})</small></p>
      <p class="summary-detail">숙소 후보 4곳 중에서 고르는 중이에요.</p>
      <a class="summary-link" href="#vote" data-nav="vote">장소 투표하기 →</a>
    </article>

    <article class="summary-card">
      <p class="summary-label">👥 참여자</p>
      <p class="summary-value">확정 ${d.teamCount}팀 <small>· 미정 ${d.pendingCount}팀</small></p>
      <p class="summary-detail">미정 ${d.pendingCount}팀은 회신을 기다리고 있어요.</p>
      <a class="summary-link" href="#members" data-nav="members">참여자 보기 →</a>
    </article>

    <article class="summary-card">
      <p class="summary-label">💰 회비 잔액</p>
      <p class="summary-value">${won(d.balance)}</p>
      <p class="summary-detail mini-stat">
        <span>입금 <b>${won(d.totalIn)}</b></span>
        <span>사용 <b>${won(d.totalOut)}</b></span>
      </p>
      <p class="summary-detail">${escapeHtml(DATA.trip.dues.rule)}</p>
      <a class="summary-link" href="#dues" data-nav="dues">회비 내역 보기 →</a>
    </article>
  `;

  $("#home-notice").innerHTML = `
    <div class="home-notice">
      <div class="home-notice-meta">
        <span class="badge ${pinned.tag === "중요" ? "badge-accent" : "badge-blue"}">${escapeHtml(pinned.tag)}</span>
        <span>${escapeHtml(pinned.date)}</span>
      </div>
      <p class="home-notice-title">${escapeHtml(pinned.title)}</p>
      <p class="home-notice-body">${escapeHtml(pinned.body.split("\n")[0])}</p>
      <a class="link-more" href="#notices" data-nav="notices">자세히 보기 →</a>
    </div>
  `;

  const quick = [
    { nav: "notices", emoji: "📢", title: "공지사항", sub: "안내 · 준비물" },
    { nav: "plan", emoji: "🗓️", title: "여행 계획", sub: "일자별 타임라인" },
    { nav: "members", emoji: "👨‍👩‍👧‍👦", title: "참여자", sub: "확정 8 · 미정 8" },
    { nav: "dues", emoji: "💰", title: "회비", sub: "입금 · 사용내역" },
    { nav: "vote", emoji: "🗳️", title: "투표", sub: "장소 정하기" },
    { nav: "board", emoji: "💬", title: "게시판", sub: "이야기 나누기" }
  ];
  $("#home-quick").innerHTML = quick.map((q) => `
    <a class="quick-card" href="#${q.nav}" data-nav="${q.nav}">
      <span class="quick-emoji" aria-hidden="true">${q.emoji}</span>
      <span class="quick-text"><strong>${q.title}</strong><small>${q.sub}</small></span>
    </a>
  `).join("");
}

/* ─────────────────────────────────────────────────────────
   ⑧ 공지 + 준비물 체크리스트 (가족 공유)
   ───────────────────────────────────────────────────────── */
function renderNotices() {
  $("#notice-list").innerHTML = DATA.notices.map((n, i) => `
    <details class="notice-item" ${i === 0 ? "open" : ""}>
      <summary class="notice-summary">
        <div class="notice-summary-main">
          <p class="notice-date">${escapeHtml(n.date)}</p>
          <p class="notice-title">
            <span class="badge ${n.tag === "중요" ? "badge-accent" : "badge-blue"}">${escapeHtml(n.tag)}</span>
            ${escapeHtml(n.title)}
          </p>
        </div>
        <span class="notice-chevron" aria-hidden="true">▾</span>
      </summary>
      <div class="notice-body">${escapeHtml(n.body)}</div>
    </details>
  `).join("");
}

function checkedBy(itemId) {
  const v = db.state.checklist && db.state.checklist[itemId];
  return v && typeof v === "object" ? Object.keys(v) : [];
}

function renderChecklist() {
  const myId = me.id;
  $("#checklist").innerHTML = DATA.checklist.map((c) => {
    const ids = checkedBy(c.id);
    const mine = myId && ids.indexOf(myId) !== -1;
    const names = ids.map((id) => (teamById(id) || {}).name || "?").join(", ");
    return `
      <li>
        <label class="check-item">
          <input type="checkbox" data-check="${c.id}" ${mine ? "checked" : ""} ${myId ? "" : "disabled"}>
          <span class="check-box" aria-hidden="true"></span>
          <span class="check-text">${escapeHtml(c.label)}</span>
          <span class="check-count" title="${escapeHtml(names)}">${ids.length ? ids.length + "팀" : ""}</span>
        </label>
      </li>
    `;
  }).join("");
  updateChecklistProgress();
}

function updateChecklistProgress() {
  const total = DATA.checklist.length;
  const done = DATA.checklist.filter((c) => checkedBy(c.id).length > 0).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  $("#checklist-counter").textContent = `${done} / ${total}`;
  $("#checklist-progress").style.width = pct + "%";
}

async function toggleCheck(itemId, on) {
  if (!me.id) { toast("먼저 위쪽에서 '우리 팀'을 골라 주세요."); renderChecklist(); return; }
  if (!db.state.connected) { toast("가족 공유가 꺼져 있어 저장하지 못했어요."); renderChecklist(); return; }
  try {
    if (on) await db.put("/checklist/" + itemId + "/" + me.id + ".json", Date.now());
    else await db.remove("/checklist/" + itemId + "/" + me.id + ".json");
    db.state.checklist = db.state.checklist || {};
    db.state.checklist[itemId] = db.state.checklist[itemId] || {};
    if (on) db.state.checklist[itemId][me.id] = Date.now();
    else delete db.state.checklist[itemId][me.id];
    renderChecklist();
  } catch (e) {
    toast("저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
    renderChecklist();
  }
}

/* ─────────────────────────────────────────────────────────
   ⑨ 여행 계획
   ───────────────────────────────────────────────────────── */
function renderPlan() {
  $("#plan-days").innerHTML = DATA.plan.map((day) => `
    <section class="day-card">
      <div class="day-head">
        <span class="day-num" aria-hidden="true">${day.day}일</span>
        <div>
          <p class="day-title">${escapeHtml(day.title)}</p>
          <p class="day-date">${escapeHtml(day.date)}</p>
        </div>
      </div>
      <ul class="timeline">
        ${day.items.map((it) => `
          <li>
            <p class="tl-time">${escapeHtml(it.time)}</p>
            <p class="tl-title">${escapeHtml(it.title)}</p>
            ${it.note ? `<p class="tl-note">${escapeHtml(it.note)}</p>` : ""}
          </li>
        `).join("")}
      </ul>
    </section>
  `).join("");

  $("#stay-list").innerHTML = DATA.stays.map((s) => `
    <li>
      <span class="li-icon" aria-hidden="true">🏡</span>
      <span><strong>${escapeHtml(s.name)}</strong><small>${escapeHtml(s.note)}</small></span>
      <span class="badge ${s.badge === "예약금 결제" ? "badge-green" : "badge-gray"}">${escapeHtml(s.badge)}</span>
    </li>
  `).join("");

  $("#move-list").innerHTML = DATA.moves.map((m) => `
    <li>
      <span class="li-icon" aria-hidden="true">${m.icon}</span>
      <span><strong>${escapeHtml(m.title)}</strong><small>${escapeHtml(m.note)}</small></span>
    </li>
  `).join("");
}

/* ─────────────────────────────────────────────────────────
   ⑩ 참여자
   ───────────────────────────────────────────────────────── */
function renderMembers() {
  const confirmed = DATA.teams.filter((t) => t.confirmed);
  const pending = DATA.teams.filter((t) => !t.confirmed);

  $("#confirmed-count").textContent = confirmed.length + "팀";
  $("#pending-count").textContent = pending.length + "팀";

  $("#attend-summary").innerHTML = `
    <article class="attend-card is-confirmed">
      <p class="attend-label">✅ 확정 (공지 확인 완료)</p>
      <p class="attend-value">${confirmed.length}팀</p>
      <p class="attend-names">${confirmed.map((t) => escapeHtml(t.name)).join(" · ")}</p>
    </article>
    <article class="attend-card is-pending">
      <p class="attend-label">⏳ 미정 (회신 대기)</p>
      <p class="attend-value">${pending.length}팀</p>
      <p class="attend-names">${pending.map((t) => escapeHtml(t.name)).join(" · ")}</p>
    </article>
  `;

  $("#team-grid-confirmed").innerHTML = confirmed.map((t) => `
    <article class="team-card">
      <div class="team-top">
        <span class="team-avatar" aria-hidden="true">${escapeHtml(t.name.slice(0, 1))}</span>
        <div>
          <p class="team-name">${escapeHtml(t.name)}</p>
          <p class="team-role">확정 팀</p>
        </div>
      </div>
      <div class="team-badges">
        <span class="badge badge-green">공지 확인 완료</span>
        <span class="badge ${t.paid > 0 ? "badge-blue" : "badge-gray"}">${t.paid > 0 ? "회비 입금 완료" : "회비 미입금"}</span>
      </div>
      <p class="team-meta">
        <span>${escapeHtml(DATA.trip.dues.monthLabel)} <b>${t.paid > 0 ? won(t.paid) : "미납"}</b></span>
        <span>${t.paidDate ? t.paidDate + " 입금" : "입금 예정"}</span>
      </p>
    </article>
  `).join("");

  $("#team-grid-pending").innerHTML = pending.map((t) => `
    <article class="team-card is-pending">
      <div class="team-top">
        <span class="team-avatar" aria-hidden="true">${escapeHtml(t.name.slice(0, 1))}</span>
        <div>
          <p class="team-name">${escapeHtml(t.name)}</p>
          <p class="team-role">참여 미정</p>
        </div>
      </div>
      <div class="team-badges">
        <span class="badge badge-amber">회신 대기</span>
      </div>
      <p class="team-meta">
        <span>회비 <b>${escapeHtml(DATA.trip.dues.monthLabel)}부터</b></span>
        <span>확정 후 안내</span>
      </p>
    </article>
  `).join("");
}

/* ─────────────────────────────────────────────────────────
   ⑪ 회비
   ───────────────────────────────────────────────────────── */
function renderDues() {
  const d = duesSummary();
  const confirmed = DATA.teams.filter((t) => t.confirmed);

  $("#money-summary").innerHTML = `
    <article class="money-card">
      <p class="money-label">총 입금액</p>
      <p class="money-value">${won(d.totalIn)}</p>
      <p class="money-sub">${escapeHtml(DATA.trip.dues.monthLabel)} · ${d.teamCount}팀 중 ${d.paidTeams}팀</p>
    </article>
    <article class="money-card">
      <p class="money-label">총 사용액</p>
      <p class="money-value">${won(d.totalOut)}</p>
      <p class="money-sub">지출 ${d.expenseCount}건</p>
    </article>
    <article class="money-card is-balance">
      <p class="money-label">현재 잔액</p>
      <p class="money-value">${won(d.balance)}</p>
      <p class="money-sub">남은 예산</p>
    </article>
  `;

  $("#deposit-counter").textContent = `${d.paidTeams} / ${d.teamCount} 팀 · ${DATA.trip.dues.monthLabel}`;

  $("#deposit-list").innerHTML = confirmed.map((t) => {
    const pct = Math.min(100, Math.round((t.paid / DATA.trip.dues.monthly) * 100));
    return `
      <li class="deposit-row">
        <span class="deposit-name">${escapeHtml(t.name)}</span>
        <span class="deposit-amount ${t.paid > 0 ? "" : "is-zero"}">${t.paid > 0 ? won(t.paid) : "미입금"}</span>
        <span class="deposit-bar"><span class="${t.paid > 0 ? "" : "is-zero"}" style="width:${pct}%"></span></span>
      </li>
    `;
  }).join("");

  $("#expense-total").textContent = won(d.totalOut);
  $("#expense-body").innerHTML = DATA.expenses.map((e) => `
    <tr>
      <td class="td-date">${escapeHtml(e.date)}</td>
      <td>${escapeHtml(e.item)}</td>
      <td class="num">${won(e.amount)}</td>
      <td class="td-note">${escapeHtml(e.note)}</td>
    </tr>
  `).join("") + `
    <tr>
      <td colspan="2"><strong>합계</strong></td>
      <td class="num"><strong>${won(d.totalOut)}</strong></td>
      <td class="td-note">잔액 ${won(d.balance)}</td>
    </tr>
  `;
}

/* ─────────────────────────────────────────────────────────
   ⑫ 투표 (가족 공유 — 팀별 1표)
   ───────────────────────────────────────────────────────── */
function pollTally(poll, votes) {
  const counts = {};
  poll.options.forEach((o) => { counts[o.id] = 0; });
  const v = votes && typeof votes === "object" ? votes : {};
  Object.keys(v).forEach((teamId) => {
    const opt = v[teamId];
    if (counts[opt] === undefined) counts[opt] = 0;
    counts[opt] += 1;
  });
  const total = Object.keys(votes || {}).length;
  return { counts, total };
}

function renderPolls() {
  const myId = me.id;
  const votesAll = db.state.votes || {};

  $("#poll-wrap").innerHTML = DATA.polls.map((poll) => {
    const votes = (votesAll[poll.id] && typeof votesAll[poll.id] === "object") ? votesAll[poll.id] : {};
    const { counts, total } = pollTally(poll, votes);
    const myChoice = myId ? votes[myId] || null : null;
    const chosenLabel = myChoice ? (poll.options.find((o) => o.id === myChoice) || {}).label : "";

    const optionsHtml = poll.options.map((o) => {
      const count = counts[o.id] || 0;
      const pct = total ? Math.round((count / total) * 100) : 0;
      const isMine = myChoice === o.id;
      return `
        <button class="option" type="button"
                data-poll="${poll.id}" data-option="${o.id}"
                aria-pressed="${isMine ? "true" : "false"}">
          <span class="option-bar" style="width:${pct}%"></span>
          <span class="option-inner">
            <span class="option-check" aria-hidden="true"></span>
            <span class="option-label">
              ${escapeHtml(o.label)}
              ${o.note ? `<span class="option-note" style="display:block">${escapeHtml(o.note)}</span>` : ""}
            </span>
            <span class="option-count">${count}표</span>
            <span class="option-pct">${pct}%</span>
          </span>
        </button>
      `;
    }).join("");

    return `
      <section class="poll">
        <div class="poll-head">
          <h2 class="poll-title">${escapeHtml(poll.title)}</h2>
          <span class="badge ${myChoice ? "badge-green" : "badge-accent"}">${myChoice ? "투표 완료" : "진행 중"}</span>
        </div>
        <p class="poll-desc">${escapeHtml(poll.desc)}</p>
        <div class="poll-meta">
          <span>🗓️ 마감 ${escapeHtml(poll.deadline)}</span>
          <span>👥 ${total}팀 투표</span>
        </div>
        <div class="poll-options">${optionsHtml}</div>
        <div class="poll-foot">
          <span class="vote-mine">${myId
            ? (myChoice ? "우리 팀(" + escapeHtml(me.name) + ") 선택: " + escapeHtml(chosenLabel) : "항목을 누르면 우리 팀 표로 들어갑니다")
            : "위쪽에서 '우리 팀'을 먼저 골라 주세요"}</span>
          ${myChoice ? `<button class="btn-mini" type="button" data-reset="${poll.id}">투표 취소</button>` : ""}
        </div>
      </section>
    `;
  }).join("");
}

async function castVote(pollId, optionId) {
  if (!me.id) { toast("먼저 위쪽에서 '우리 팀'을 골라 주세요."); return; }
  if (!db.state.connected) { toast("가족 공유가 꺼져 있어 투표를 저장하지 못했어요."); return; }
  const poll = db.state.votes && db.state.votes[pollId] ? db.state.votes[pollId] : {};
  const same = poll[me.id] === optionId;
  try {
    if (same) await db.remove("/votes/" + pollId + "/" + me.id + ".json");
    else await db.put("/votes/" + pollId + "/" + me.id + ".json", optionId);
    db.state.votes = db.state.votes || {};
    db.state.votes[pollId] = db.state.votes[pollId] || {};
    if (same) delete db.state.votes[pollId][me.id];
    else db.state.votes[pollId][me.id] = optionId;
    renderPolls();
  } catch (e) {
    toast("투표를 저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
  }
}

async function resetVote(pollId) {
  if (!me.id) return;
  try {
    await db.remove("/votes/" + pollId + "/" + me.id + ".json");
    if (db.state.votes && db.state.votes[pollId]) delete db.state.votes[pollId][me.id];
    renderPolls();
  } catch (e) {
    toast("취소하지 못했어요. 잠시 뒤 다시 해 주세요.");
  }
}

/* ─────────────────────────────────────────────────────────
   ⑬ 게시판 (가족 공유)
   ───────────────────────────────────────────────────────── */
function postsArray() {
  const board = db.state.board || {};
  return Object.keys(board).map((id) => Object.assign({ id }, board[id]))
    .filter((p) => p && (p.title || p.body))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

function renderPosts() {
  const posts = postsArray();
  const list = $("#post-list");

  if (!db.state.connected && !posts.length) {
    list.innerHTML = `<p class="empty">가족 공유가 꺼져 있어 글을 불러오지 못했어요. 위쪽 <b>가족 계정 로그인</b>을 하면 가족 모두의 글이 보입니다.</p>`;
    return;
  }
  if (!posts.length) {
    list.innerHTML = `<p class="empty">아직 글이 없습니다. 첫 글을 남겨 주세요!</p>`;
    return;
  }

  list.innerHTML = posts.map((p) => {
    const comments = p.comments && typeof p.comments === "object"
      ? Object.keys(p.comments).map((id) => Object.assign({ id }, p.comments[id])).sort((a, b) => (a.ts || 0) - (b.ts || 0))
      : [];
    return `
      <article class="post" data-post="${p.id}">
        <div class="post-head">
          <span class="post-avatar" aria-hidden="true">${escapeHtml((p.author || "?").slice(0, 1))}</span>
          <div class="post-meta">
            <p class="post-author">${escapeHtml(p.author)}</p>
            <p class="post-date">${formatDate(p.ts)}</p>
          </div>
          <button class="post-del" type="button" data-del="${p.id}" aria-label="글 삭제">삭제</button>
        </div>
        <h3 class="post-title">${escapeHtml(p.title)}</h3>
        <p class="post-body">${escapeHtml(p.body)}</p>
        <p class="post-foot">댓글 ${comments.length}개</p>

        ${comments.length ? `
          <div class="comments">
            ${comments.map((c) => `
              <div class="comment">
                <span class="comment-bullet" aria-hidden="true">↳</span>
                <div>
                  <span class="comment-author">${escapeHtml(c.author)}</span>
                  <span class="comment-date">${formatDate(c.ts)}</span>
                  <div class="comment-text">${escapeHtml(c.body)}</div>
                </div>
              </div>
            `).join("")}
          </div>
        ` : ""}

        <form class="comment-form" data-comment-form="${p.id}">
          <input class="input" type="text" name="author" list="team-names" placeholder="이름" maxlength="20" required value="${escapeHtml(me.name)}">
          <input class="input" type="text" name="body" placeholder="댓글을 남겨 주세요" maxlength="300" required>
          <button class="btn-mini" type="submit">등록</button>
        </form>
      </article>
    `;
  }).join("");
}

async function addPost(author, title, body) {
  if (!db.state.connected) { toast("가족 공유가 꺼져 있어 글을 올리지 못했어요."); return false; }
  const post = { author, teamId: me.id || "", title, body, ts: Date.now(), comments: {} };
  try {
    const id = uid();
    await db.put("/board/" + id + ".json", post);
    db.state.board = db.state.board || {};
    db.state.board[id] = post;
    renderPosts();
    return true;
  } catch (e) {
    toast("글을 올리지 못했어요. 잠시 뒤 다시 해 주세요.");
    return false;
  }
}

async function addComment(postId, author, body) {
  if (!db.state.connected) { toast("가족 공유가 꺼져 있어 댓글을 남기지 못했어요."); return; }
  const comment = { author, body, ts: Date.now() };
  try {
    const cid = uid();
    await db.put("/board/" + postId + "/comments/" + cid + ".json", comment);
    const p = db.state.board && db.state.board[postId];
    if (p) { p.comments = p.comments || {}; p.comments[cid] = comment; }
    renderPosts();
  } catch (e) {
    toast("댓글을 남기지 못했어요. 잠시 뒤 다시 해 주세요.");
  }
}

async function deletePost(postId) {
  if (!window.confirm("이 글을 삭제할까요? 삭제하면 가족 모두에게서 사라지고 되돌릴 수 없습니다.")) return;
  try {
    await db.remove("/board/" + postId + ".json");
    if (db.state.board) delete db.state.board[postId];
    renderPosts();
  } catch (e) {
    toast("삭제하지 못했어요. 잠시 뒤 다시 해 주세요.");
  }
}

function initBoardForm() {
  const authorSelect = $("#post-author-select");
  const customWrap = $("#post-author-custom-wrap");
  const customInput = $("#post-author-custom");
  const confirmedCount = DATA.teams.filter((t) => t.confirmed).length;
  const pendingCount = DATA.teams.filter((t) => !t.confirmed).length;

  authorSelect.innerHTML =
    `<optgroup label="확정 ${confirmedCount}팀">` +
    DATA.teams.filter((t) => t.confirmed).map((t) => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`).join("") +
    `</optgroup><optgroup label="미정 ${pendingCount}팀">` +
    DATA.teams.filter((t) => !t.confirmed).map((t) => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`).join("") +
    `</optgroup><option value="__custom">직접 입력</option>`;
  if (me.name) authorSelect.value = me.name;

  authorSelect.addEventListener("change", () => {
    const isCustom = authorSelect.value === "__custom";
    customWrap.hidden = !isCustom;
    if (isCustom) customInput.focus();
  });

  $("#post-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const author = authorSelect.value === "__custom"
      ? customInput.value.trim()
      : authorSelect.value;
    const title = $("#post-title").value.trim();
    const body = $("#post-body").value.trim();

    if (!author) { customInput.focus(); customInput.reportValidity(); return; }
    if (!title || !body) return;

    const submitBtn = $("#post-form button[type=submit]");
    if (submitBtn) submitBtn.disabled = true;
    const ok = await addPost(author, title, body);
    if (submitBtn) submitBtn.disabled = false;
    if (!ok) return;

    $("#post-title").value = "";
    $("#post-body").value = "";
    if (authorSelect.value === "__custom") customInput.value = "";
    $("#post-list").scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

/* ─────────────────────────────────────────────────────────
   ⑭ 내 팀 · 공유 상태 표시줄
   ───────────────────────────────────────────────────────── */
function initTeamPicker() {
  const sel = $("#my-team");
  sel.innerHTML = `<option value="">— 우리 팀 선택 —</option>` +
    DATA.teams.map((t) => `<option value="${t.id}">${escapeHtml(t.name)}${t.confirmed ? "" : " (미정)"}</option>`).join("");
  sel.value = me.id || "";
  sel.addEventListener("change", () => {
    me.setId(sel.value);
    renderChecklist();
    renderPolls();
    renderPosts();
  });
}

function renderSyncBar() {
  const badge = $("#conn-badge");
  if (!badge) return;
  let cls = "conn", text = "";
  if (db.state.loading) { text = "🔄 가족 공유 불러오는 중…"; }
  else if (db.state.connected) { cls += " online"; text = "🟢 가족 공유 중 — 표·글이 모두에게 함께 보여요"; }
  else if (auth.refreshToken) { text = "🟠 공유 연결 확인 중…"; }
  else { cls += " offline"; text = "⚪ 내 기기에서만 보기 (가족 공유 꺼짐)"; }
  badge.className = cls;
  badge.textContent = text;

  const loginBtn = $("#login-btn");
  const logoutBtn = $("#logout-btn");
  if (loginBtn) loginBtn.hidden = !!auth.refreshToken;
  if (logoutBtn) logoutBtn.hidden = !auth.refreshToken;
  const bar = $("#syncbar");
  if (bar) bar.classList.toggle("is-offline", !db.state.connected);
}

function toast(message) {
  const el = $("#toast");
  if (!el) { return; }
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, 3200);
}

/* ─────────────────────────────────────────────────────────
   ⑮ 가족 계정 로그인 카드
   ───────────────────────────────────────────────────────── */
function openAuthCard(message) {
  const card = $("#auth");
  if (!card) return;
  card.hidden = false;
  document.body.style.overflow = "hidden";
  const err = $("#auth-error");
  if (err) { err.textContent = message || ""; err.hidden = !message; }
  setTimeout(() => { const f = $("#auth-email"); if (f) f.focus(); }, 60);
}

function closeAuthCard() {
  const card = $("#auth");
  if (card) card.hidden = true;
  if (!CONFIG.gate) document.body.style.overflow = "";
  document.body.style.overflow = "";
}

function initAuthCard() {
  $("#auth-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = ($("#auth-email").value || "").trim();
    const pw = $("#auth-pw").value || "";
    const err = $("#auth-error");
    if (!email || !pw) { err.textContent = "이메일과 비밀번호를 넣어 주세요."; err.hidden = false; return; }
    err.textContent = "로그인 중…"; err.hidden = false;
    try {
      await authSignIn(email, pw);
      $("#auth-pw").value = "";
      closeAuthCard();
      renderSyncBar();
      await db.connect();
      toast("가족 공유를 켰어요. 이제 가족 모두의 표와 글이 함께 보입니다.");
    } catch (e2) {
      const code = String((e2 && e2.code) || "");
      err.textContent = /INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(code)
        ? "이메일이나 비밀번호가 맞지 않아요."
        : /TOO_MANY_ATTEMPTS/.test(code) ? "시도가 너무 많아요. 잠시 뒤 다시 해 주세요."
        : "로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
      err.hidden = false;
    }
  });

  $("#auth-skip").addEventListener("click", () => { closeAuthCard(); renderSyncBar(); });
  $("#login-btn").addEventListener("click", () => openAuthCard(""));
  $("#logout-btn").addEventListener("click", () => {
    authClear();
    db.stopLive();
    db.state.connected = false;
    renderSyncBar();
    renderChecklist(); renderPolls(); renderPosts();
    toast("로그아웃했어요. 내 기기에서만 보기로 바뀝니다.");
  });
}

/* ─────────────────────────────────────────────────────────
   ⑯ 라우팅 · 이벤트
   ───────────────────────────────────────────────────────── */
function showView(name) {
  if (!VIEWS.includes(name)) name = "home";

  VIEWS.forEach((v) => {
    const el = $("#view-" + v);
    if (el) el.hidden = (v !== name);
  });

  $$("#tabs .tab").forEach((tab) => {
    if (tab.dataset.nav === name) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });

  window.scrollTo({ top: 0, behavior: "auto" });
}

function currentViewFromHash() {
  const h = (location.hash || "").replace("#", "").trim();
  return VIEWS.includes(h) ? h : "home";
}

function bindGlobalEvents() {
  // 메뉴 · 바로가기 링크
  document.addEventListener("click", (e) => {
    const navEl = e.target.closest("[data-nav]");
    if (navEl) {
      e.preventDefault();
      const target = navEl.dataset.nav;
      if (location.hash !== "#" + target) history.pushState(null, "", "#" + target);
      showView(target);
      return;
    }

    const opt = e.target.closest(".option[data-poll]");
    if (opt) { castVote(opt.dataset.poll, opt.dataset.option); return; }

    const reset = e.target.closest("[data-reset]");
    if (reset) { resetVote(reset.dataset.reset); return; }

    const del = e.target.closest("[data-del]");
    if (del) { deletePost(del.dataset.del); return; }
  });

  // 준비물 체크 (가족 공유)
  $("#checklist").addEventListener("change", (e) => {
    const box = e.target.closest("[data-check]");
    if (!box) return;
    toggleCheck(box.dataset.check, box.checked);
  });

  // 댓글 등록 (이벤트 위임)
  $("#post-list").addEventListener("submit", (e) => {
    const form = e.target.closest("[data-comment-form]");
    if (!form) return;
    e.preventDefault();
    const author = form.querySelector('[name="author"]').value.trim();
    const body = form.querySelector('[name="body"]').value.trim();
    if (!author || !body) return;
    addComment(form.dataset.commentForm, author, body);
  });

  window.addEventListener("popstate", () => showView(currentViewFromHash()));
  window.addEventListener("hashchange", () => showView(currentViewFromHash()));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && db.state.connected && auth.refreshToken) {
      db.readAll().then((ok) => { if (ok) renderAll(); });
    }
  });
}

/* ─────────────────────────────────────────────────────────
   ⑰ 입장 암호 게이트
   ───────────────────────────────────────────────────────── */
async function checkGate(input) {
  if (!CONFIG.gate.enabled) return true;
  if (!window.crypto || !crypto.subtle) {
    const err = $("#gate-error");
    if (err) { err.textContent = "보안 연결(https)로 열어 주세요."; err.hidden = false; }
    return false;
  }
  const hash = await sha256Hex(input);
  return hash === CONFIG.gate.sha256;
}

async function initGate() {
  const gate = $("#gate");
  if (!gate) return true;
  if (!CONFIG.gate.enabled) { gate.hidden = true; return true; }

  let passed = false;
  try { passed = sessionStorage.getItem(CONFIG.gate.storageKey) === "1"; } catch (e) {}

  if (passed) { gate.hidden = true; return true; }

  gate.hidden = false;
  document.body.style.overflow = "hidden";
  const input = $("#gate-password");
  setTimeout(() => input.focus(), 60);

  $("#gate-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = await checkGate(input.value);
    if (ok) {
      try { sessionStorage.setItem(CONFIG.gate.storageKey, "1"); } catch (e2) {}
      gate.hidden = true;
      document.body.style.overflow = "";
      afterGate();
    } else {
      $("#gate-error").hidden = false;
      input.value = "";
      input.focus();
    }
  });
  return false;
}

function afterGate() {
  showView(currentViewFromHash());
  if (auth.refreshToken) {
    db.connect();
  } else {
    renderSyncBar();
    openAuthCard("가족 계정으로 한 번만 로그인하면 투표·글·준비물을 가족 모두가 함께 씁니다.");
  }
}

/* ─────────────────────────────────────────────────────────
   ⑱ 시작
   ───────────────────────────────────────────────────────── */
function renderAll() {
  renderHome();
  renderNotices();
  renderChecklist();
  renderPlan();
  renderMembers();
  renderDues();
  renderPolls();
  renderPosts();
  renderSyncBar();
}

function init() {
  // 작성자 이름 자동완성용 datalist
  const dl = document.createElement("datalist");
  dl.id = "team-names";
  dl.innerHTML = DATA.teams.map((t) => `<option value="${escapeHtml(t.name)}"></option>`).join("");
  document.body.appendChild(dl);

  // 데이터 모델이 바뀌어 예전 기기 저장값은 정리
  store.remove("votes");
  store.remove("posts");
  store.remove("checklist");

  authLoad();
  initTeamPicker();
  renderAll();
  initBoardForm();
  bindGlobalEvents();
  initAuthCard();

  Promise.resolve(initGate()).then((passed) => {
    showView(currentViewFromHash());
    if (passed) afterGate();
  });

  console.log("[가족 여행] 초기화 완료 ·", DATA.teams.length, "팀 /", DATA.polls.length, "개 투표");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
