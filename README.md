# 우리 가족 여행 사이트 (2027 봄)

가족 친척 여행 준비 페이지입니다. 순수 HTML/CSS/JS로만 만들어져서 외부 CDN·라이브러리 없이 동작하고,
투표·게시판·준비물 체크는 **Firebase Realtime Database**에 저장되어 가족 모두가 한곳에서 함께 봅니다.

## 파일 구성

| 파일 | 설명 |
| --- | --- |
| `index.html` | 화면 뼈대 (헤더·메뉴 7개·각 화면 영역·입장 암호 게이트·가족 계정 로그인 카드) |
| `styles.css` | 따뜻한 크림/테라코타 톤 디자인, 모바일·PC 반응형 |
| `app.js` | 데이터(공지·참여자·회비 등)와 화면 렌더링, 입장 암호 게이트, RTDB 실시간 동기화 |

## 메뉴 구성

- **홈** — 날짜(2027.3.6~7 확정)/장소(미정)/참여자(확정 8 · 미정 8)/회비 잔액 요약 카드, 주요 공지, 바로 가기
- **공지** — 공지 5건(펼쳐 보기), 준비물 체크리스트(가족 공유)
- **계획** — 1일차(3/6)·2일차(3/7) 타임라인, 숙소 후보, 이동 안내
- **참여자** — 확정 8팀 / 미정 8팀 구분, 공지 확인·회비 상태
- **회비** — 회비 규정(2026년 12월부터 매월 10만 원씩), 총 입금/사용/잔액, 팀별 입금 현황, 사용내역 표
- **투표** — 장소 후보 4곳, 우리 팀 이름으로 한 표(다시 누르면 취소), 가족 전체 집계
- **게시판** — 글 작성(작성자 선택/직접 입력), 목록, 댓글, 글 삭제

## 입장 암호

`app.js`의 `CONFIG.gate`에 **SHA-256 해시만** 들어 있습니다(암호 평문은 코드에 없습니다).
암호를 바꾸려면 새 암호의 SHA-256 값을 구해 `gate.sha256`만 갱신하면 됩니다.

```bash
# 예: 새 암호의 해시 구하기
python3 -c "import hashlib,sys; print(hashlib.sha256(sys.argv[1].encode()).hexdigest())" '새암호'
```

- 클라이언트에서 비교하는 간단한 잠금이라 '가족 아닌 사람의 접속을 막는' 수준입니다. 계좌번호 같은 민감한 정보는 넣지 마세요.

## 가족 공유 (Firebase Realtime Database)

- 프로젝트: `jarvis-family-office` (가족 비서실과 같은 프로젝트)
- 주소: `https://jarvis-family-office-default-rtdb.asia-southeast1.firebasedatabase.app`
- 이 사이트가 쓰는 경로: `/office_fam_7x9k2m4p8q/family_trip_2027`
- 보안 규칙은 비서실과 같은 `auth != null`(로그인 필수)이며, 이 경로 밖(루트)은 모두 막혀 있습니다.
  그래서 **가족 계정으로 한 번 로그인**해야 투표·글쓰기가 저장됩니다. 로그인 정보는 각 기기 브라우저(localStorage)에만 남고,
  저장소·코드에는 계정 비밀번호를 넣지 않습니다.

### 데이터 구조

```
office_fam_7x9k2m4p8q/family_trip_2027/
  votes/{pollId}/{teamId}          = optionId      # 팀별 한 표
  board/{postId}                   = { author, teamId, title, body, ts }
  board/{postId}/comments/{cid}    = { author, body, ts }
  checklist/{itemId}/{teamId}      = ts            # 우리 팀이 챙긴 준비물
  meta/seeded                      = true          # 인사 글 시드 1회 여부
```

- 로그인하지 않으면 페이지는 열리지만 투표·글쓰기·준비물은 저장되지 않고 "내 기기에서만 보기"로 동작합니다.
- 실시간 반영: RTDB 스트림(`EventSource`) + 8초 폴링 폴백.

## 가족에게 알려 줄 것

1. 주소 `https://ansdiqptm-prog.github.io/family-trip/` 와 입장 암호(따로 안내)
2. 열면 나오는 **가족 공유 켜기** 카드에서 가족 계정으로 한 번 로그인 (기기마다 한 번)
3. 위쪽 **우리 팀**을 고르면 그 이름으로 투표·준비물 체크·글 작성자가 됩니다.

## 내용 바꾸는 곳

화면에 보이는 문구·수치·목록은 `app.js`의 `DATA` 객체에서 관리합니다.

- `DATA.trip` — 날짜/장소/회비 규정 문구
- `DATA.teams` — 참여팀 (`confirmed: true` 확정 / `false` 미정, `paid`, `paidDate`)
- `DATA.notices` — 공지사항 (`pinned: true` 인 공지가 홈에 크게 표시)
- `DATA.expenses` — 사용내역 (총 사용액·잔액은 자동 계산)
- `DATA.polls` — 투표 항목 (표는 RTDB에서 집계)
- `DATA.checklist`, `DATA.plan`, `DATA.stays`, `DATA.moves` — 준비물·일정·숙소·이동 안내
