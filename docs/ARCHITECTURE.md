# 프로젝트 구조 설계

2026-12-18 작성. README 2번의 첫 추천 **방향 A(제주 식음료·뷰티 소기업의 중국어 상품 정보 작성과 검수)** 를 기준으로 했다. 최종 방향은 아직 정해지지 않았다 `[제안]`.

## 1. 설계 원칙

README에서 가져온 것만 원칙으로 삼았다.

1. **핵심 흐름 1개를 먼저 끝까지 돌린다.** 입력 → 공통 데이터 → 채널별 변환 → 코드 대조 → 사람 승인.
2. **AI는 초안만 만든다.** 가격·용량 같은 수치는 AI에게 다시 묻지 않고 코드로 원본과 대조한다.
3. **모르는 값은 지어내지 않는다.** 빠진 값은 '확인 필요'로 표시하고 업체에 묻는다.
4. **방향이 바뀌어도 흐름은 남는다.** 방향 B(웰니스 안내)로 바뀌면 `schemas.py`의 입력 항목, `channels.py`, `banned_phrases.json`만 바꾸면 된다.
5. **설치를 줄인다.** Node.js 없이 Python만으로 돌아간다. 화면은 서버가 주는 HTML 한 장이다.

## 2. 핵심 흐름

```text
[1 입력]        업체가 상품 정보를 한 번 입력          app/pipeline/intake.py
   │            빠진 필수값 → '확인 필요'
   ▼
[2 공통 데이터]  SQLite에 저장, 고칠 때마다 version+1    app/db.py
   │            값이 바뀌면 예전 초안은 '이전 버전'
   ▼
[3 채널별 변환]  채널마다 중국어 초안 생성              app/pipeline/generate.py, channels.py
   │            키 없으면 시연 모드(정해진 틀)
   ▼
[4 코드 대조]    금지 표현 → '막힘'                    app/pipeline/verify.py
   │            가격 누락·원본에 없는 수치·글자 수 초과 → '확인 필요'
   ▼
[5 사람 승인]    '막힘'과 '이전 버전'은 승인 불가        app/main.py  POST /api/drafts/{id}/approve
```

## 3. 폴더

```text
ax_tourism/
├─ README.md                팀 공용 지침 (결정 기록은 여기 10번)
├─ docs/
│  └─ ARCHITECTURE.md       이 문서
├─ mockups/                 디자인 담당의 HTML 시안 (설치 없이 열기)
├─ app/                     개발 담당의 서버 (FastAPI)
│  ├─ main.py               API 경로와 화면 제공
│  ├─ config.py             .env 읽기, 상태 글자 4개
│  ├─ schemas.py            공통 데이터 항목 (방향이 바뀌면 여기부터)
│  ├─ db.py                 SQLite: products, drafts
│  ├─ pipeline/
│  │  ├─ intake.py          1 입력 정리, 누락 찾기
│  │  ├─ channels.py        3 채널 목록과 규칙
│  │  ├─ generate.py        3 초안 생성 (시연 모드 / 실제 AI 자리)
│  │  ├─ verify.py          4 코드 대조와 상태 판정
│  │  └─ run.py             1~4를 한 번에
│  └─ static/index.html     뼈대 화면 (시안 확정 뒤 교체)
├─ data/
│  ├─ demo/products.json    시연용 가상 상품 2개 ('시연용' 표시)
│  └─ rules/banned_phrases.json  금지 표현 [초안, 규정 확인 필요]
├─ tests/test_pipeline.py   README 8번 시험 표를 코드로
├─ .env.example             키 자리 (진짜 .env 는 커밋 안 함)
└─ requirements.txt
```

## 4. 역할별로 손댈 곳 `[제안]`

같은 파일을 두 사람이 동시에 고치지 않도록 나눴다.

| 역할 | 주로 고칠 곳 |
|---|---|
| 기획 | `app/schemas.py`의 입력 항목 정의(설명만), `data/rules/banned_phrases.json`, `data/demo/` |
| 디자인 | `mockups/` → 확정되면 개발과 함께 `app/static/` |
| 개발 | `app/` 전체, 특히 `generate.py`의 `call_ai()` |
| 팀장 | README 10번 결정 기록 |

## 5. API

| 경로 | 하는 일 |
|---|---|
| `GET /api/health` | 시연 모드인지, 키가 설정됐는지(값은 안 보여 줌) |
| `GET /api/demo/products` | 시연용 상품 |
| `POST /api/products` | 상품 입력 |
| `PUT /api/products/{id}` | 상품 수정 → 버전 올림, 예전 초안 '이전 버전' |
| `GET /api/products/{id}` | 상품과 초안 전부 |
| `POST /api/products/{id}/drafts` | 채널별 초안 생성과 검수 |
| `POST /api/drafts/{id}/approve` | 사람 승인 |

## 6. 실행

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate   /  Mac: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env               # Mac: cp .env.example .env
uvicorn app.main:app --reload        # 브라우저에서 http://127.0.0.1:8000
python -m pytest -q                  # 시험 5개
```

## 7. 아직 정해야 할 것

- 최종 방향. A가 아니면 4번 원칙대로 세 파일을 바꾼다.
- 쓸 AI API. 정해지면 `generate.py`의 `call_ai()`만 채운다.
- 채널 2개(중국어 상품 상세, 샤오홍슈 소개글)가 맞는지. 늦어지면 두 번째 채널부터 뺀다(README 4번).
- 금지 표현 목록의 근거. 식품·화장품 표시·광고 규정을 확인한 뒤 출처와 함께 고친다.
- 시연 모드 초안은 AI가 아니라 정해진 틀이다. 중국어 문장 품질은 실제 AI 연결 뒤에 판단한다.
