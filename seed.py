#!/usr/bin/env python3
"""family-trip 초기 데이터 시드 (RTDB /family_trip_2027). 한 번만 실행.

/family_trip_2027 은 Firebase 로그인이 필요하므로, 여행 사이트 전용 계정
(trip@jarvis.local)으로 로그인한 뒤 ?auth=<idToken> 으로 씁니다.
계정 비밀번호는 코드에 두지 않고, 입장 암호에서 유도합니다.

사용:
    TRIP_GATE_PW='입장암호' python3 seed.py
"""
import hashlib, json, os, time, urllib.parse, urllib.request

BASE = "https://jarvis-family-office-default-rtdb.asia-southeast1.firebasedatabase.app/family_trip_2027"
API_KEY = "AIzaSyBzqrzbaqOY2qsyFFtvCRNJifVzssiF9YU"
TRIP_EMAIL = "trip@jarvis.local"
AUTH_SALT = "ft2027|"
AUTH_SUFFIX = "|jarvis-family-office"

gate_pw = os.environ.get("TRIP_GATE_PW") or input("입장 암호: ").strip()
password = hashlib.sha256((AUTH_SALT + gate_pw + AUTH_SUFFIX).encode("utf-8")).hexdigest()

signin = urllib.request.Request(
    "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + API_KEY,
    data=json.dumps({"email": TRIP_EMAIL, "password": password, "returnSecureToken": True}).encode("utf-8"),
    headers={"Content-Type": "application/json", "Referer": "https://ansdiqptm-prog.github.io/"},
    method="POST")
with urllib.request.urlopen(signin, timeout=20) as r:
    ID_TOKEN = json.loads(r.read().decode())["idToken"]


def url(path):
    return BASE + path + ".json?auth=" + urllib.parse.quote(ID_TOKEN)

TEAMS = [
    ("gibyung", "기병이네", "confirmed"), ("aekyung", "애경이네", "confirmed"),
    ("munhee", "문희네", "confirmed"), ("esther", "에스더네", "confirmed"),
    ("kyungmin", "경민이네", "confirmed"), ("esra", "에스라네", "confirmed"),
    ("yabes", "야베스네", "confirmed"), ("sungyi", "성이", "confirmed"),
    ("sumin", "수민+효진", "confirmed"),
    ("sunwoo", "선우네", "pending"), ("bunseung", "분승이네", "pending"),
    ("boram", "보람이네", "pending"), ("euncheol", "은철이네", "pending"),
    ("sewon", "세원이", "pending"), ("hyun", "현이네", "pending"),
    ("suhyun", "수현이", "pending"),
]

now = int(time.time() * 1000)
DAY = 24 * 3600 * 1000

data = {
    "teams": {tid: {"status": st} for tid, _, st in TEAMS},
    "notices": {
        "n_date": {
            "title": "여행 날짜 확정 — 2027년 3월 6일(토) ~ 7일(일)",
            "body": ("여행 날짜가 확정됐습니다.\n\n"
                     "• 일정: 2027년 3월 6일(토) ~ 3월 7일(일) · 1박 2일\n"
                     "• 장소: 대부도 빌바오펜션 (경기 안산시 단원구 참살이해안길 17) · 입실 14:00\n"
                     "• 참여: 참여 8팀 · 미정 8팀 (회신 오는 대로 참여로 바꿔 주세요)\n"
                     "• 회비: 기혼 10만 원 · 미혼 5만 원\n\n"
                     "투표·게시판·회비·준비물은 이 페이지에서 가족 모두가 함께 보고 쓸 수 있습니다."),
            "tag": "중요", "pinned": True, "date": "2026-11-29", "ts": now,
        },
        "n_teams": {
            "title": "참여팀 현황 — 참여 9팀 · 미정 7팀",
            "body": ("참여팀 현황입니다.\n\n"
                     "• 참여 9팀: 기병이네 · 애경이네 · 문희네 · 에스더네 · 경민이네 · 에스라네 · 야베스네 · 성이 · 수민+효진\n"
                     "• 미정 7팀: 선우네 · 분승이네 · 보람이네 · 은철이네 · 세원이 · 현이네 · 수현이\n\n"
                     "[참여자] 화면에서 팀별 참여·미정·불참 상태와 인원(성인·아이), 메모를 바로 바꿀 수 있습니다."),
            "tag": "안내", "pinned": False, "date": "2026-11-29", "ts": now - DAY,
        },
        "n_dues": {
            "title": "회비 안내 — 기혼자 매월 10만 원 · 미혼자 매월 5만 원",
            "body": ("여행 참여 팀이 매달 납부합니다.\n\n"
                     "12월부터 3월까지 총 4회 걷을 예정이고 매달 말일까지 납부해 주시면 됩니다.\n"
                     "다만 3월 회비는 3월 5일 이전에 부탁드려요!\n"
                     "(2월에 한 번에 보내주셔도 좋아요ㅎㅎ)\n\n"
                     "• 모임통장: 카카오뱅크 79423934656 (예금주 문야베스)\n"
                     "• 부족한 돈/남은 돈은 1/N 예정\n"
                     "• 학생 회비 제외"),
            "tag": "안내", "pinned": False, "date": "2026-11-29", "ts": now - 2 * DAY,
        },
    },
    "polls": {
        "place": {
            "title": "여행 장소 후보",
            "desc": "마음에 드는 곳을 골라 주세요. (복수 선택 가능)\n투표 마감시간 : 12월 6일(일) 오전 11시",
            "deadline": "",
            "ts": now,
        }
    },
}

req = urllib.request.Request(
    url(""), data=json.dumps(data).encode("utf-8"),
    headers={"Content-Type": "application/json"}, method="PUT")
with urllib.request.urlopen(req, timeout=15) as r:
    print(r.status, r.read().decode()[:200])

with urllib.request.urlopen(url("") + "&shallow=true", timeout=15) as r:
    print(r.read().decode())
