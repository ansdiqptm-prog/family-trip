#!/usr/bin/env python3
"""family-trip 초기 데이터 시드 (RTDB /family_trip_2027). 한 번만 실행."""
import json, time, urllib.request

BASE = "https://jarvis-family-office-default-rtdb.asia-southeast1.firebasedatabase.app/family_trip_2027"

TEAMS = [
    ("gibyung", "기병이네", "confirmed"), ("aekyung", "애경이네", "confirmed"),
    ("munhee", "문희네", "confirmed"), ("kyungmin", "경민이네", "confirmed"),
    ("esra", "에스라네", "confirmed"), ("yabes", "야베스네", "confirmed"),
    ("sungyi", "성이", "confirmed"), ("sumin", "수민이", "confirmed"),
    ("boram", "보람이네", "pending"), ("esther", "에스더네", "pending"),
    ("hyun", "현이네", "pending"), ("sunwoo", "선우네", "pending"),
    ("bunseung", "분승이네", "pending"), ("sewon", "세원이", "pending"),
    ("hyojin", "효진이", "pending"), ("suhyun", "수현이", "pending"),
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
                     "• 장소: 미정 — [투표]에서 장소 후보를 정합니다\n"
                     "• 참여: 확정 8팀 · 미정 8팀 (회신 오는 대로 확정으로 바꿔 주세요)\n"
                     "• 회비: 2026년 12월부터 매월 10만 원씩\n\n"
                     "투표·게시판·회비·준비물은 이 페이지에서 가족 모두가 함께 보고 쓸 수 있습니다."),
            "tag": "중요", "pinned": True, "date": "2026-11-29", "ts": now,
        },
        "n_teams": {
            "title": "참여팀 현황 — 확정 8팀 · 미정 8팀",
            "body": ("참여팀 현황입니다.\n\n"
                     "• 확정 8팀: 기병이네 · 애경이네 · 문희네 · 경민이네 · 에스라네 · 야베스네 · 성이 · 수민이\n"
                     "• 미정 8팀: 보람이네 · 에스더네 · 현이네 · 선우네 · 분승이네 · 세원이 · 효진이 · 수현이\n\n"
                     "[참여자] 화면에서 팀별 확정·미정·불참 상태와 인원(성인·아이), 메모를 바로 바꿀 수 있습니다."),
            "tag": "안내", "pinned": False, "date": "2026-11-29", "ts": now - DAY,
        },
        "n_dues": {
            "title": "회비 안내 — 2026년 12월부터 매월 10만 원",
            "body": ("회비는 2026년 12월부터 매월 10만 원씩입니다.\n\n"
                     "• 입금되면 [회비] 화면의 월별 입금 현황에서 해당 팀을 체크해 주세요.\n"
                     "• 사용내역은 [회비] 화면 아래에서 날짜·항목·금액을 적어 추가하면 됩니다.\n"
                     "• 총 입금·총 사용·잔액은 자동으로 계산됩니다."),
            "tag": "안내", "pinned": False, "date": "2026-11-29", "ts": now - 2 * DAY,
        },
    },
    "polls": {
        "place": {
            "title": "여행 장소 후보",
            "desc": "마음에 드는 곳 한 곳을 골라 주세요. 후보는 아래에서 누구나 추가할 수 있습니다.",
            "deadline": "추후 공지",
            "ts": now,
        }
    },
}

req = urllib.request.Request(
    BASE + ".json", data=json.dumps(data).encode("utf-8"),
    headers={"Content-Type": "application/json"}, method="PUT")
with urllib.request.urlopen(req, timeout=15) as r:
    print(r.status, r.read().decode()[:200])

with urllib.request.urlopen(BASE + ".json?shallow=true", timeout=15) as r:
    print(r.read().decode())
