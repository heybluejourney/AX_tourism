"""비짓제주(VISIT JEJU) 관광정보 오픈API에서 장소 데이터를 받아 JSON으로 저장한다.

실행 (저장소의 backend 폴더에서):
    python scripts/fetch_visitjeju.py             # API에서 새로 받기
    python scripts/fetch_visitjeju.py --from-raw  # 이미 받은 raw/ 원본으로 정리본만 다시 만들기 (키·인터넷 필요 없음)

- 인증키: 저장소 맨 위 .env 의 VISITJEJU_API_KEY (공공데이터포털 키가 아니라 비짓제주에서 메일로 받은 키)
- 표준 라이브러리만 쓴다. 따로 설치할 것 없음.
- 언어 3개(kr·cn·en) × 분류 6개(c1~c6)를 모든 페이지까지 받는다.

저장하는 파일
- database/visitjeju/raw/<언어>_<분류>.json : 받은 그대로의 원본 (커밋하지 않음, .gitignore)
- database/visitjeju/visitjeju.json         : 세 언어를 contentsid 로 합친 정리본 (커밋함)

출처 표시: 화면에 "출처: 제주관광공사 비짓제주"를 붙인다.
"""
from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "database" / "visitjeju"
RAW_DIR = OUT_DIR / "raw"
OUT_FILE = OUT_DIR / "visitjeju.json"

BASE_URL = os.environ.get("VISITJEJU_BASE_URL", "https://api.visitjeju.net/vsjApi/contents/searchList")
CATEGORIES = ["c1", "c2", "c3", "c4", "c5", "c6"]  # 관광지·쇼핑·숙박·음식점·축제행사·테마여행
# 우리 화면 언어 → 비짓제주 locale 후보 (앞에서부터 시도, 결과가 0건이면 다음 후보)
LOCALES = {"ko": ["kr"], "zh-CN": ["cn", "zh"], "en": ["en"]}
INTRO_MAX = 200  # 정리본에 남기는 소개글 길이 (원본에는 전체가 있음)
MAX_PAGES = 300


def read_key() -> str:
    key = os.environ.get("VISITJEJU_API_KEY", "").strip()
    env = ROOT / ".env"
    if not key and env.exists():
        # utf-8 이 아닌 줄(깨진 한글 등)이 있어도 멈추지 않게 읽는다
        for line in env.read_text(encoding="utf-8", errors="replace").splitlines():
            if line.strip().startswith("VISITJEJU_API_KEY="):
                value = line.split("=", 1)[1].strip().strip('"').strip("'")
                if value.isascii() and value:
                    key = value
    if not key:
        sys.exit("✗ .env 에 VISITJEJU_API_KEY 가 없어요. 저장소 맨 위 .env 에 VISITJEJU_API_KEY=키 한 줄을 넣어 주세요.")
    return key


def call(key: str, locale: str, category: str, page: int) -> dict:
    query = urllib.parse.urlencode({"apiKey": key, "locale": locale, "category": category, "page": page})
    req = urllib.request.Request(f"{BASE_URL}?{query}", headers={"User-Agent": "jeju-wellness-ax/1.0"})
    last = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                return json.loads(res.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:  # 키가 들어간 주소는 출력하지 않는다
            last = e
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"{locale}/{category} {page}쪽을 받지 못했어요: {type(last).__name__}: {getattr(last, 'reason', last)}")


def fetch_all(key: str, locale: str, category: str) -> list[dict]:
    items: list[dict] = []
    page = 1
    while page <= MAX_PAGES:
        data = call(key, locale, category, page)
        code = str(data.get("result", "00"))
        if code not in ("00", "0", "200", "SUCCESS"):
            msg = data.get("resultMessage") or data.get("message") or code
            raise RuntimeError(f"비짓제주가 오류를 돌려줬어요 ({locale}/{category}): {msg}")
        batch = data.get("items") or []
        items.extend(batch)
        page_count = int(data.get("pageCount") or 0)
        if not batch or (page_count and page >= page_count):
            break
        page += 1
        time.sleep(0.15)
    return items


def label(obj, field: str = "label") -> str:
    return (obj or {}).get(field, "") if isinstance(obj, dict) else ""


def to_float(v):
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if f else None


def short(text: str) -> str:
    text = " ".join((text or "").split())
    return text if len(text) <= INTRO_MAX else text[: INTRO_MAX - 1].rstrip() + "…"


def merge(by_lang: dict[str, list[dict]]) -> list[dict]:
    merged: dict[str, dict] = {}
    for lang in ["ko", "zh-CN", "en"]:  # 한국어를 먼저 넣어 좌표·사진·전화의 기준으로 삼는다
        for it in by_lang.get(lang, []):
            cid = it.get("contentsid")
            if not cid:
                continue
            rec = merged.setdefault(cid, {
                "id": cid, "category": label(it.get("contentscd"), "value"), "category_label": {},
                "region": label(it.get("region2cd")) or label(it.get("region1cd")),
                "lat": None, "lng": None, "phone": "", "photo": "", "thumb": "",
                "title": {}, "intro": {}, "address": {}, "tags": {},
            })
            photo = (it.get("repPhoto") or {}).get("photoid") or {}
            if rec["lat"] is None:
                rec["lat"], rec["lng"] = to_float(it.get("latitude")), to_float(it.get("longitude"))
            rec["phone"] = rec["phone"] or (it.get("phoneno") or "").strip()
            rec["photo"] = rec["photo"] or photo.get("imgpath") or ""
            rec["thumb"] = rec["thumb"] or photo.get("thumbnailpath") or ""
            rec["category_label"][lang] = label(it.get("contentscd"))
            rec["title"][lang] = (it.get("title") or "").strip()
            rec["intro"][lang] = short(it.get("introduction") or "")
            rec["address"][lang] = (it.get("roadaddress") or it.get("address") or "").strip()
            if lang == "ko":  # 태그는 캐릭터 연결·걸러내기에만 쓰므로 한국어만 (alltag 에 실내·휴식/힐링 같은 정보가 더 있다)
                tags = [t.strip() for t in f"{it.get('tag') or ''},{it.get('alltag') or ''}".split(",") if t.strip()]
                rec["tags"]["ko"] = ",".join(dict.fromkeys(tags))
    return sorted(merged.values(), key=lambda r: (r["category"], r["id"]))


def load_raw() -> tuple[dict[str, list[dict]], dict[str, str]]:
    by_lang: dict[str, list[dict]] = {}
    used_locale: dict[str, str] = {}
    for lang, candidates in LOCALES.items():
        for loc in candidates:
            files = [RAW_DIR / f"{loc}_{cat}.json" for cat in CATEGORIES]
            got = [x for f in files if f.exists() for x in json.loads(f.read_text(encoding="utf-8"))]
            if got:
                by_lang[lang], used_locale[lang] = got, loc
                print(f"  {lang:5} locale={loc:3} 원본 {len(got)}건")
                break
    return by_lang, used_locale


def main() -> None:
    if "--from-raw" in sys.argv:
        by_lang, used_locale = load_raw()
        save(by_lang, used_locale)
        return
    key = read_key()
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    by_lang: dict[str, list[dict]] = {}
    used_locale: dict[str, str] = {}
    for lang, candidates in LOCALES.items():
        for loc in candidates:
            got: list[dict] = []
            for cat in CATEGORIES:
                items = fetch_all(key, loc, cat)
                (RAW_DIR / f"{loc}_{cat}.json").write_text(json.dumps(items, ensure_ascii=False), encoding="utf-8")
                print(f"  {lang:5} locale={loc:3} {cat}: {len(items):5}건")
                got.extend(items)
            if got:
                by_lang[lang], used_locale[lang] = got, loc
                break
            print(f"  ! locale={loc} 은 0건이라 다음 후보로 넘어가요")
        if lang not in by_lang:
            print(f"  ! {lang} 데이터를 받지 못했어요")
    save(by_lang, used_locale)


def save(by_lang: dict[str, list[dict]], used_locale: dict[str, str]) -> None:
    if not by_lang.get("ko"):
        sys.exit("✗ 한국어 데이터가 0건이에요. 키가 맞는지 확인해 주세요.")

    items = merge(by_lang)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    meta = {
        "source": "제주관광공사 비짓제주(VISIT JEJU) 관광정보 오픈API",
        "credit": {"ko": "출처: 제주관광공사 비짓제주", "zh-CN": "来源：济州观光公社 VISIT JEJU", "en": "Source: Jeju Tourism Organization, VISIT JEJU"},
        "fetched_at": datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
        "locales": used_locale,
        "count": len(items),
    }
    # 한 줄에 장소 하나: 다음에 다시 받았을 때 git 차이를 보기 쉽다
    body = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in items)
    head = json.dumps(meta, ensure_ascii=False, separators=(",", ":"))[:-1]
    OUT_FILE.write_text(f'{head},"items":[\n{body}\n]}}\n', encoding="utf-8")

    def has(f):
        return sum(1 for r in items if f(r))
    cats: dict[str, int] = {}
    for r in items:
        cats[r["category"]] = cats.get(r["category"], 0) + 1
    print("\n✓ 저장:", OUT_FILE.relative_to(ROOT), f"({OUT_FILE.stat().st_size / 1_048_576:.1f}MB)")
    print(f"  장소 {len(items)}곳 | 분류별 {dict(sorted(cats.items()))}")
    print(f"  좌표 {has(lambda r: r['lat'])} · 사진 {has(lambda r: r['photo'])} · 소개글 {has(lambda r: r['intro'].get('ko'))}"
          f" · 중문 이름 {has(lambda r: r['title'].get('zh-CN'))} · 영문 이름 {has(lambda r: r['title'].get('en'))}")
    sample = by_lang["ko"][0]
    print("  원본 항목 이름:", ", ".join(sorted(sample.keys())))


if __name__ == "__main__":
    main()
