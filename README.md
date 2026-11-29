# 우리 가족 여행 사이트 (2027 봄)

친척 가족이 함께 쓰는 여행 준비 페이지입니다.
**입장 암호 하나만 입력하면 끝** — 계정 로그인 없이 바로 열리고, 투표·게시판·회비·참여자가 가족 모두에게 실시간으로 함께 보입니다.

- 주소: <https://ansdiqptm-prog.github.io/family-trip/>
- 입장 암호: 따로 안내 (SHA-256 해시만 코드에 있습니다)
- 여행: **2027년 3월 6일(토) ~ 3월 7일(일) · 1박 2일 · 봄 여행**
- 장소: 미정 (투표로 결정) / 회비: 2026년 12월부터 매월 10만 원

## 파일 구성

| 파일 | 설명 |
| --- | --- |
| `index.html` | 화면 뼈대 — 입장 게이트, 상단 메뉴(6개), 각 화면, 입력 폼 |
| `styles.css` | 세이지·포레스트 그린 톤 디자인, 모바일 390px 우선 반응형 |
| `app.js` | 여행 기본 정보·팀 명단, 화면 렌더링, 입장 게이트, RTDB 실시간 동기화 |
| `seed.py` | RTDB 초기 데이터(팀·공지·투표 틀)를 넣는 1회용 스크립트 |

## 화면

- **홈** — 날짜·시간(미정)·장소(미정)·회비 규정, 현황 수치(확정 팀 수, 모인 회비, 진행 중 투표, 최근 글), 주요 공지, 바로 가기
- **공지** — 공지 목록(펼쳐 보기) + 새 공지 등록·삭제(중요/안내, 맨 위 고정)
- **투표** — 투표 만들기, 후보 추가·삭제, 항목을 누르면 뜨는 **누가 투표하나요?** 시트에서 이름 1탭으로 바로 투표, 실시간 집계와 투표한 팀 표시
  - **한 기기당 1표 잠금**: 이 기기의 선택 팀을 `localStorage`(`familyTrip2027.deviceVotes.v1`)에 투표별로 기억합니다. 표가 없는 기기는 이름 선택 시트가 열리고, 이미 표가 있으면 **다른 항목 탭 = 그 항목으로 표 이동 / 같은 항목 탭 = 취소**로 동작합니다(다른 팀 추가 불가).
  (기본 투표 2개: `place` 여행 장소 후보 — 후보 추가 가능 / `unmarried_fee` 미혼 참여자 회비 — 후보 추가 대신 **💬 의견 남기기**, 이 의견 영역은 **접이식**(기본 접힘 → `💬 의견 남기기 (N)` 버튼을 누르면 의견 목록·작성 폼이 열리고, 등록 후 다시 접힘))
- **참여자** — 확정 8팀 / 미정 8팀 / 불참, **한 줄 컴팩트 리스트**(팀 이름·상태 선택·성인·아이·메모 토글)로 상태·인원 실시간 저장, 메모는 📝 버튼으로 펼쳐 입력
- **회비** — 회비 규정, 총 입금·총 사용·잔액, 월별(2026-12 ~ 2027-03) 입금 체크, 사용내역 추가·삭제
- **게시판** — **새 글 쓰기는 접이식**(기본 접힘 → `✏️ 새 글 쓰기` 버튼을 누르면 작성창, 등록·닫기 후 다시 접힘), 글 작성(작성자 선택/직접 입력)·삭제, 댓글 작성·삭제

## 데이터 (Firebase Realtime Database)

- 프로젝트: `jarvis-family-office` (비서실과 같은 프로젝트, 다른 경로)
- 주소: `https://jarvis-family-office-default-rtdb.asia-southeast1.firebasedatabase.app`
- 이 사이트가 쓰는 **독립 경로**: `/family_trip_2027` — 로그인 없이 읽고 쓰는 열린 경로입니다.
  비서실 경로(`/office_fam_7x9k2m4p8q`)와 완전히 분리되어 있어, 이 사이트를 열어도 비서실 자료는 보이지 않습니다.
- 실시간 반영: RTDB 스트림(EventSource) + 10초 폴링 폴백.

```
family_trip_2027/
  teams/{teamId}          = { status: confirmed|pending|declined, adults, kids, memo }
  notices/{id}            = { title, body, tag, pinned, author, date, ts }
  polls/{pollId}          = { title, desc, deadline, ts, options/{optId} = { label, note, ts } }
  votes/{pollId}/{teamId} = optionId
  dues/{teamId}/{YYYY-MM} = 금액 (원)
  expenses/{id}           = { date, item, amount, note, ts }
  board/{postId}          = { author, title, body, ts, comments/{cid} = { author, body, ts } }
  poll_comments/{pollId}/{id} = { author, body, ts }   ← 투표별 '의견 남기기'(unmarried_fee)
```

## 내용 바꾸는 곳

- **여행 기본 정보·팀 명단**: `app.js` 위쪽 `TOUR` · `TEAMS`
- **입장 암호**: `app.js`의 `CONFIG.gate.sha256`만 새 해시로 교체

```bash
python3 -c "import hashlib,sys; print(hashlib.sha256(sys.argv[1].encode()).hexdigest())" '새암호'
```

- **공지·회비·투표·게시판 내용**: 사이트 화면에서 직접 (DB에 저장)

## 주의

- 입장 암호는 브라우저에서 비교하는 간단한 잠금이고, DB 경로 자체는 열려 있습니다.
  주소를 아는 사람은 페이지를 열 수 있으니 **계좌번호·주민번호 같은 민감한 정보는 올리지 마세요**.
- 같은 이유로 누구나 글을 지울 수 있습니다. 가족끼리 쓰는 페이지 기준입니다.
