# 오늘의 영어 아티클 (daily article site)

매일 아침 보내는 영어 아티클 한 편과 **쉬운 영어 요약**을 휴대폰에서 편하게 읽는 정적 사이트예요.
요약과 핵심 표현, 원문 링크만 싣고, 원문 전체는 싣지 않아요. 단어 팝업이나 사전 기능은 없어요.

## 파일

| 파일 | 설명 |
|---|---|
| `index.html` | 페이지 뼈대 (모든 화면이 이 한 페이지에서 그려져요) |
| `style.css` | 디자인 (모바일 우선) |
| `app.js` | `articles.json`을 읽어서 화면을 그리는 코드 |
| `articles.json` | **아티클 데이터. 매일 여기에 한 항목만 추가하면 돼요.** |
| `screenshots/` | 휴대폰 크기(390px) 미리보기 화면 |

빌드 과정이 없어요. 정적 파일이라 GitHub Pages에 그대로 올라가요. 경로는 모두 상대 경로(`./`, `articles.json`)예요.

## 화면 구성

- 맨 위: 가장 최근 아티클을 **"오늘의 아티클"**로 보여 줘요. 제목, 날짜, 주제, 난이도(쉬움/보통/도전), **원문 보기** 링크가 있어요.
- 그 아래: 쉬운 영어 요약 → 핵심 표현(영어 + 한국어 뜻) → **한국어 요약 보기**(누르면 펼쳐져요).
- 맨 아래: **지난 아티클** 목록을 날짜별로 묶어서 보여 줘요. 지금 보고 있는 글은 목록에서 빠져요.
- 목록에서 글을 누르면 `./?id=<id>` 주소로 그 글이 위에 열려요(`#<id>` 형태도 돼요). 위쪽의 "← 최신 아티클로"를 누르면 최신 글로 돌아가요.

## 매일 아티클 추가하는 방법

`articles.json`의 `articles` 배열 **맨 앞**에 아래 형태의 항목 하나를 넣어요.

```json
{
  "id": "short-english-slug",
  "date": "2026-12-11",
  "title": "Original Article Title",
  "url": "https://x.com/.../status/...",
  "topics": ["영어 공부"],
  "difficulty": "보통",
  "easy_summary": [
    "First paragraph of the easy-English summary.",
    "Second paragraph."
  ],
  "expressions": [
    {"en": "expression", "ko": "한국어 뜻"}
  ],
  "korean_summary": "짧은 한국어 요약이에요."
}
```

규칙
- `id`: 영문 소문자, 숫자, 하이픈만 써요. 다른 글과 겹치면 안 돼요. 주소(`?id=`)에 쓰여요.
- `date`: `YYYY-MM-DD` 형식이에요. 화면에는 "2026년 12월 11일 (금)"처럼 나와요.
- `difficulty`: `쉬움`, `보통`, `도전` 중 하나예요. 색이 각각 초록, 노랑, 빨강이에요.
- `topics`: 여러 개 넣을 수 있어요.
- `easy_summary`: 문단마다 배열 항목 하나로 넣어요. 따옴표는 `\"`로 써요.
- **순서**: 날짜가 최신인 글이 먼저 나와요. 같은 날짜의 글끼리는 `articles.json`에 적힌 순서를 따라요. 그래서 맨 앞에 넣은 글이 "오늘의 아티클"이 돼요.

추가한 뒤 확인
```bash
python3 -m json.tool articles.json > /dev/null && echo "JSON OK"
python3 -m http.server 8765 --bind 127.0.0.1   # 브라우저에서 http://127.0.0.1:8765/ 열기
```
(`articles.json`은 `fetch`로 읽기 때문에 파일을 직접 더블클릭해서 열면(`file://`) 안 보여요. 로컬 서버나 GitHub Pages로 열어야 해요.)

## 로컬 미리보기

```bash
cd /workspace/daily-articles-site
python3 -m http.server 8765 --bind 127.0.0.1
```

아직 어디에도 게시하거나 푸시하지 않았어요.
