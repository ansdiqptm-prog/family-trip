/* =========================================================
   우리 가족 여행 · 2026 겨울 — app.js
   순수 바닐라 JS (외부 라이브러리·CDN 없음)
   ========================================================= */

/* ─────────────────────────────────────────────────────────
   ① 설정 (CONFIG)
   - gate.enabled 를 true 로 바꾸면 입장 암호 화면이 켜집니다.
   - gate.password 에 원하는 암호를 넣으세요.
   - GitHub Pages 등에 공개 배포할 때 true 로 두는 것을 권장합니다.
     ※ 클라이언트 암호라 '가족 아닌 사람의 접근을 막는 잠금장치' 수준이며,
        진짜 보안(개인정보·계좌번호 보관)에는 쓰지 마세요.
   ───────────────────────────────────────────────────────── */
const CONFIG = {
  siteTitle: "우리 가족 여행",
  gate: {
    enabled: true,             // ← 켜져 있음 (공개 배포용) · 끄려면 false
    password: "(가족암호)",    // ← 원하는 입장 암호
    storageKey: "familyTrip2026.gate",
    rememberInSession: true    // 탭을 닫으면 다시 물어보게 하려면 true
  },
  storagePrefix: "familyTrip2026.v1."
};

/* ─────────────────────────────────────────────────────────
   ② 데이터 (화면에 보이는 내용은 전부 여기서 관리)
   ───────────────────────────────────────────────────────── */
const DATA = {
  trip: {
    title: "다 같이 떠나는 겨울 여행",
    subtitle: "확정 8팀과 미정 8팀이 함께 준비하고 있어요. 날짜와 장소는 지금 투표로 정하는 중입니다.",
    dateText: "미정",
    dateDetail: "투표·조율 중",
    placeText: "미정",
    placeDetail: "후보지 투표 중",
    dues: {
      monthly: 100000,
      monthLabel: "12월분",
      rule: "2026년 12월부터 매월 10만 원씩"
    },
    voteDeadline: "12월 1일(화)까지"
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
      title: "참여팀 확정·미정 현황과 회비 규정 안내",
      tag: "중요",
      pinned: true,
      body:
"참여팀 현황과 회비 기준을 정리해 공지드립니다.\n\n" +
"• 확정(공지 확인 완료) 8팀: 기병이네 · 애경이네 · 문희네 · 경민이네 · 에스라네 · 야베스네 · 성이 · 수민이\n" +
"• 미정 8팀: 보람이네 · 에스더네 · 현이네 · 선우네 · 분승이네 · 세원이 · 효진이 · 수현이 — 회신이 오는 대로 확정으로 바꿔 올릴게요.\n" +
"• 회비 규정: 2026년 12월부터 매월 10만 원씩\n\n" +
"[참여자] 메뉴에서 확정·미정 현황을, [회비] 메뉴에서 입금·사용 내역을 확인하실 수 있습니다."
    },
    {
      id: "n1",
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
      id: "n2",
      date: "2026-11-28",
      title: "장소·일정 투표 참여 부탁드려요",
      tag: "중요",
      body:
"여행 날짜와 장소를 정하려고 합니다. 아래 [투표] 메뉴에서 한 팀당 한 번씩 투표해 주세요.\n\n" +
"• 희망 날짜: 12월 19~20일 / 12월 26~27일 / 1월 9~10일 / 1월 16~17일\n" +
"• 장소 후보: 가평 풀빌라 / 양평 펜션 / 강화도 독채 / 춘천 펜션\n" +
"• 마감: 12월 1일(화)까지\n\n" +
"가장 많은 표를 받은 후보로 예약을 진행하고, 확정되면 다시 공지드릴게요."
    },
    {
      id: "n3",
      date: "2026-11-26",
      title: "친척 여행 안내 공지 완료",
      tag: "중요",
      body:
"이번 겨울 친척 여행 준비 공지입니다.\n\n" +
"• 대상: 확정 8팀 (기병이네 · 애경이네 · 문희네 · 경민이네 · 에스라네 · 야베스네 · 성이 · 수민이)\n" +
"• 미정 8팀은 회신이 오는 대로 확정으로 안내드릴게요.\n" +
"• 일정·장소: 투표로 정한 뒤 다시 공지드릴게요.\n" +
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
      date: "날짜 미정",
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
      date: "날짜 미정",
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

  polls: [
    {
      id: "place",
      title: "여행 장소 후보",
      desc: "숙소 후보 4곳입니다. 마음에 드는 곳 한 곳을 골라 주세요.",
      deadline: "12월 1일(화)까지",
      options: [
        { id: "gapyeong", label: "가평 풀빌라", note: "예약금 결제됨 · 단체 바비큐 가능", votes: 3 },
        { id: "yangpyeong", label: "양평 펜션", note: "강변 뷰 · 주차 넉넉함", votes: 2 },
        { id: "ganghwa", label: "강화도 독채", note: "조용한 독채 · 이동 시간 김", votes: 1 },
        { id: "chuncheon", label: "춘천 펜션", note: "호수 근처 · 겨울 액티비티", votes: 1 }
      ]
    },
    {
      id: "date",
      title: "희망 날짜",
      desc: "가족 모두가 참석할 수 있는 주말을 골라 주세요.",
      deadline: "12월 1일(화)까지",
      options: [
        { id: "d1219", label: "12월 19일(토) ~ 20일(일)", note: "크리스마스 전 주말", votes: 3 },
        { id: "d1226", label: "12월 26일(토) ~ 27일(일)", note: "연말 분위기", votes: 2 },
        { id: "d0109", label: "1월 9일(토) ~ 10일(일)", note: "새해 첫 여행", votes: 2 },
        { id: "d0116", label: "1월 16일(토) ~ 17일(일)", note: "늦은 일정", votes: 1 }
      ]
    },
    {
      id: "length",
      title: "여행 기간",
      desc: "1박 2일과 2박 3일 중 어느 쪽이 좋으신가요?",
      deadline: "12월 1일(화)까지",
      options: [
        { id: "1n2d", label: "1박 2일", note: "부담 없이 다녀오기", votes: 5 },
        { id: "2n3d", label: "2박 3일", note: "여유 있게 머물기", votes: 2 }
      ]
    }
  ],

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

/* ─────────────────────────────────────────────────────────
   ④ 회비 계산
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
   ⑤ 홈
   ───────────────────────────────────────────────────────── */
function renderHome() {
  const d = duesSummary();
  const pinned = DATA.notices.find((n) => n.pinned) || DATA.notices[0];
  const confirmed = DATA.teams.filter((t) => t.confirmed);
  const teamChips = confirmed.map((t) => `<span>${escapeHtml(t.name)}</span>`).join("");

  $("#home-summary").innerHTML = `
    <article class="summary-card">
      <p class="summary-label">🗓️ 날짜 · 시간</p>
      <p class="summary-value">${escapeHtml(DATA.trip.dateText)} <small>(${escapeHtml(DATA.trip.dateDetail)})</small></p>
      <p class="summary-detail">가족 모두의 일정이 맞는 주말로 정할 예정이에요.</p>
      <a class="summary-link" href="#vote" data-nav="vote">희망 날짜 투표하기 →</a>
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
      <div class="team-name-list">${teamChips}</div>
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
    { nav: "vote", emoji: "🗳️", title: "투표", sub: "날짜 · 장소 정하기" },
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
   ⑥ 공지 + 준비물 체크리스트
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

function renderChecklist() {
  const checked = store.get("checklist", {});
  $("#checklist").innerHTML = DATA.checklist.map((c) => `
    <li>
      <label class="check-item">
        <input type="checkbox" data-check="${c.id}" ${checked[c.id] ? "checked" : ""}>
        <span class="check-box" aria-hidden="true"></span>
        <span class="check-text">${escapeHtml(c.label)}</span>
      </label>
    </li>
  `).join("");
  updateChecklistProgress();
}

function updateChecklistProgress() {
  const checked = store.get("checklist", {});
  const total = DATA.checklist.length;
  const done = DATA.checklist.filter((c) => checked[c.id]).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  $("#checklist-counter").textContent = `${done} / ${total}`;
  $("#checklist-progress").style.width = pct + "%";
}

/* ─────────────────────────────────────────────────────────
   ⑦ 여행 계획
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
   ⑧ 참여자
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
   ⑨ 회비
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
   ⑩ 투표
   ───────────────────────────────────────────────────────── */
function getVotes() {
  const v = store.get("votes", {});
  return (v && typeof v === "object") ? v : {};
}

function renderPolls() {
  const myVotes = getVotes();

  $("#poll-wrap").innerHTML = DATA.polls.map((poll) => {
    const myChoice = myVotes[poll.id] || null;
    const baseTotal = poll.options.reduce((s, o) => s + (o.votes || 0), 0);
    const total = baseTotal + (myChoice ? 1 : 0);
    const chosenLabel = myChoice ? (poll.options.find((o) => o.id === myChoice) || {}).label : "";

    const optionsHtml = poll.options.map((o) => {
      const count = (o.votes || 0) + (myChoice === o.id ? 1 : 0);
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
          <span>👥 총 ${total}표</span>
        </div>
        <div class="poll-options">${optionsHtml}</div>
        <div class="poll-foot">
          <span class="vote-mine">${myChoice ? "내 선택: " + escapeHtml(chosenLabel) : "항목을 누르면 투표됩니다"}</span>
          ${myChoice ? `<button class="btn-mini" type="button" data-reset="${poll.id}">투표 취소</button>` : ""}
        </div>
      </section>
    `;
  }).join("");
}

function castVote(pollId, optionId) {
  const votes = getVotes();
  if (votes[pollId] === optionId) {
    delete votes[pollId];          // 같은 항목을 다시 누르면 취소
  } else {
    votes[pollId] = optionId;
  }
  store.set("votes", votes);
  renderPolls();
}

function resetVote(pollId) {
  const votes = getVotes();
  delete votes[pollId];
  store.set("votes", votes);
  renderPolls();
}

/* ─────────────────────────────────────────────────────────
   ⑪ 게시판
   ───────────────────────────────────────────────────────── */
function getPosts() {
  const saved = store.get("posts", null);
  if (Array.isArray(saved)) return saved;
  const seed = DATA.boardSeed.map((p) => ({ ...p, comments: p.comments.slice() }));
  store.set("posts", seed);
  return seed;
}

function savePosts(posts) { store.set("posts", posts); }

function renderPosts() {
  const posts = getPosts().slice().sort((a, b) => b.ts - a.ts);
  const list = $("#post-list");

  if (!posts.length) {
    list.innerHTML = `<p class="empty">아직 글이 없습니다. 첫 글을 남겨 주세요!</p>`;
    return;
  }

  list.innerHTML = posts.map((p) => {
    const comments = p.comments || [];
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
          <input class="input" type="text" name="author" list="team-names" placeholder="이름" maxlength="20" required>
          <input class="input" type="text" name="body" placeholder="댓글을 남겨 주세요" maxlength="300" required>
          <button class="btn-mini" type="submit">등록</button>
        </form>
      </article>
    `;
  }).join("");
}

function addPost(author, title, body) {
  const posts = getPosts();
  posts.unshift({ id: uid(), author, title, body, ts: Date.now(), comments: [] });
  savePosts(posts);
  renderPosts();
}

function addComment(postId, author, body) {
  const posts = getPosts();
  const post = posts.find((p) => p.id === postId);
  if (!post) return;
  post.comments = post.comments || [];
  post.comments.push({ id: uid(), author, body, ts: Date.now() });
  savePosts(posts);
  renderPosts();
}

function deletePost(postId) {
  if (!window.confirm("이 글을 삭제할까요? 삭제하면 되돌릴 수 없습니다.")) return;
  savePosts(getPosts().filter((p) => p.id !== postId));
  renderPosts();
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

  authorSelect.addEventListener("change", () => {
    const isCustom = authorSelect.value === "__custom";
    customWrap.hidden = !isCustom;
    if (isCustom) customInput.focus();
  });

  $("#post-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const author = authorSelect.value === "__custom"
      ? customInput.value.trim()
      : authorSelect.value;
    const title = $("#post-title").value.trim();
    const body = $("#post-body").value.trim();

    if (!author) { customInput.focus(); customInput.reportValidity(); return; }
    if (!title || !body) return;

    addPost(author, title, body);
    $("#post-title").value = "";
    $("#post-body").value = "";
    if (authorSelect.value === "__custom" && customInput.value.trim()) {
      // 직접 입력한 이름은 남겨 두어 연속 작성이 편하도록
      customInput.value = "";
    }
    $("#post-list").scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

/* ─────────────────────────────────────────────────────────
   ⑫ 라우팅 · 이벤트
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
      if (location.hash !== "#" + target) {
        history.pushState(null, "", "#" + target);
      }
      showView(target);
      return;
    }

    // 투표 옵션
    const opt = e.target.closest(".option[data-poll]");
    if (opt) {
      castVote(opt.dataset.poll, opt.dataset.option);
      return;
    }

    // 투표 취소
    const reset = e.target.closest("[data-reset]");
    if (reset) {
      resetVote(reset.dataset.reset);
      return;
    }

    // 글 삭제
    const del = e.target.closest("[data-del]");
    if (del) {
      deletePost(del.dataset.del);
      return;
    }
  });

  // 준비물 체크
  $("#checklist").addEventListener("change", (e) => {
    const box = e.target.closest("[data-check]");
    if (!box) return;
    const checked = store.get("checklist", {});
    if (box.checked) checked[box.dataset.check] = true;
    else delete checked[box.dataset.check];
    store.set("checklist", checked);
    updateChecklistProgress();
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

  // 뒤로 가기 / 앞으로 가기
  window.addEventListener("popstate", () => showView(currentViewFromHash()));
  window.addEventListener("hashchange", () => showView(currentViewFromHash()));
}

/* ─────────────────────────────────────────────────────────
   ⑬ 입장 암호 게이트
   ───────────────────────────────────────────────────────── */
function initGate() {
  const gate = $("#gate");
  if (!gate) return true;   // 게이트 요소가 없으면 통과

  if (!CONFIG.gate.enabled) { gate.hidden = true; return true; }

  let passed = false;
  try { passed = sessionStorage.getItem(CONFIG.gate.storageKey) === "1"; } catch (e) {}

  if (passed) { gate.hidden = true; return true; }

  gate.hidden = false;
  document.body.style.overflow = "hidden";
  const input = $("#gate-password");
  setTimeout(() => input.focus(), 60);

  $("#gate-form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (input.value === CONFIG.gate.password) {
      try { sessionStorage.setItem(CONFIG.gate.storageKey, "1"); } catch (e2) {}
      gate.hidden = true;
      document.body.style.overflow = "";
      showView(currentViewFromHash());
    } else {
      $("#gate-error").hidden = false;
      input.value = "";
      input.focus();
    }
  });

  return false;
}

/* ─────────────────────────────────────────────────────────
   ⑭ 시작
   ───────────────────────────────────────────────────────── */
function init() {
  // 작성자 이름 자동완성용 datalist
  const dl = document.createElement("datalist");
  dl.id = "team-names";
  dl.innerHTML = DATA.teams.map((t) => `<option value="${escapeHtml(t.name)}"></option>`).join("");
  document.body.appendChild(dl);

  renderHome();
  renderNotices();
  renderChecklist();
  renderPlan();
  renderMembers();
  renderDues();
  renderPolls();
  renderPosts();
  initBoardForm();
  bindGlobalEvents();

  initGate();
  showView(currentViewFromHash());

  // 테스트용 표시 (콘솔에서 확인)
  console.log("[가족 여행] 초기화 완료 ·", DATA.teams.length, "팀 /", DATA.polls.length, "개 투표");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
