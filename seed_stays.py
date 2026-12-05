#!/usr/bin/env python3
"""family-trip 숙소 후보 4곳을 '여행 장소 후보'(place) 투표에 넣는 스크립트.

기존 후보·표는 건드리지 않고 정해진 id의 후보만 덮어쓴다(다시 실행해도 안전).
2026-12-04 사용자가 최종 선정한 대부도펜션타운 3곳 + 2026-12-05 추가한 포천 밸리애 펜션.

사용:
    TRIP_GATE_PW='입장암호' python3 seed_stays.py
"""
import hashlib, json, os, time, urllib.parse, urllib.request

BASE = "https://jarvis-family-office-default-rtdb.asia-southeast1.firebasedatabase.app/family_trip_2027"
API_KEY = "AIzaSyBzqrzbaqOY2qsyFFtvCRNJifVzssiF9YU"
TRIP_EMAIL = "trip@jarvis.local"

gate_pw = os.environ.get("TRIP_GATE_PW") or input("입장 암호: ").strip()
password = hashlib.sha256(("ft2027|" + gate_pw + "|jarvis-family-office").encode("utf-8")).hexdigest()

signin = urllib.request.Request(
    "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + API_KEY,
    data=json.dumps({"email": TRIP_EMAIL, "password": password, "returnSecureToken": True}).encode("utf-8"),
    headers={"Content-Type": "application/json", "Referer": "https://ansdiqptm-prog.github.io/"},
    method="POST")
with urllib.request.urlopen(signin, timeout=20) as r:
    ID_TOKEN = json.loads(r.read().decode())["idToken"]


def url(path):
    return BASE + path + ".json?auth=" + urllib.parse.quote(ID_TOKEN)


def put(path, data):
    req = urllib.request.Request(
        url(path), data=json.dumps(data, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"}, method="PUT")
    with urllib.request.urlopen(req, timeout=15) as r:
        r.read()


now = int(time.time() * 1000)

STAYS = [
    ("stay_container_top", {
        "label": "더컨테이너 TOP & NEW",
        "note": "130평 · 방10 · 욕실6 · 기준25/최대40명\n기준 1,200,000원 + 추가 0원\n(성인 15명, 7세 이상 8명, 7세 미만 2명 기준)\n대부도 📍 안산 단원구 참살이2길 8",
        "link": "https://www.ddtown.co.kr/room/44",
        "ts": now,
    }),
    ("stay_bilbao", {
        "label": "빌바오 (BILBAO)",
        "note": "140평 · 방10 · 욕실7 · 기준20/최대40명\n기준 1,300,000원 + 추가 80,000원 · 실내온수풀 +100,000원\n(성인 15명, 7세 이상 8명, 7세 미만 2명 기준)\n대부도 📍 안산 단원구 참살이해안길 17",
        "link": "https://www.ddtown.co.kr/room/161",
        "ts": now + 1,
    }),
    ("stay_daybyday", {
        "label": "데이바이D",
        "note": "135평 · 방8 · 욕실7 · 기준20/최대30명\n기준 1,300,000원 + 추가 80,000원 · 실내온수풀 +150,000원\n(성인 15명, 7세 이상 8명, 7세 미만 2명 기준)\n대부도 📍 안산 단원구 참살이4길 19-9",
        "link": "https://www.ddtown.co.kr/room/43",
        "ts": now + 2,
    }),
    # 2026-12-05 사용자 확정(전화 완료): 단체 대관 1,300,000원, 추가 인원 비용 없음
    ("stay_valleyae", {
        "label": "포천 밸리애 펜션",
        "note": "복층 3객실(별빛·달빛·햇빛누리) · 방7 · 욕실3\n"
                "대형 식사장소 달빛관 단독 이용 · 아름누리방 제외\n"
                "기준 1,300,000원 + 추가 0원\n"
                "(성인 15명, 7세 이상 8명, 7세 미만 2명 · 단체 대관 기준)\n"
                "포천 📍 경기 포천시 영중면 물안길 166-3",
        "link": "https://pcmap.place.naver.com/accommodation/1831658636/home",
        "ts": now + 3,
    }),
]

# 이미 있는 후보는 기존 ts를 그대로 유지하고, 새 후보만 기존 최대 ts 뒤에 붙인다.
with urllib.request.urlopen(url("/polls/place/options"), timeout=15) as r:
    existing = json.loads(r.read().decode()) or {}
next_ts = max([(v or {}).get("ts") or 0 for v in existing.values()] + [0]) + 1

for opt_id, body in STAYS:
    prev_ts = (existing.get(opt_id) or {}).get("ts")
    if prev_ts:
        body["ts"] = prev_ts
    else:
        body["ts"] = next_ts
        next_ts += 1
    put("/polls/place/options/" + opt_id, body)
    print("등록:", opt_id, "→", body["label"])

with urllib.request.urlopen(url("/polls/place"), timeout=15) as r:
    print(json.dumps(json.loads(r.read().decode()), ensure_ascii=False, indent=2))
