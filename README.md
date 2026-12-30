# 오늘의 영어 아티클 (daily article site)

매일 아침 보내는 영어 아티클 한 편과 **쉬운 영어 요약**을 휴대폰에서 편하게 읽는 정적 사이트예요.
같은 날의 **레딧 글**도 한 편 올라와요. 요약과 핵심 표현, 원문 링크만 싣고, 원문 전체는 싣지 않아요. 단어 팝업이나 사전 기능은 없어요.

## 파일

| 파일 | 설명 |
|---|---|
| `index.html` | 페이지 뼈대 (모든 화면이 이 한 페이지에서 그려져요) |
| `style.css` | 디자인 (모바일 우선) |
| `app.js` | `articles.json`을 읽어서 화면을 그리는 코드 |
| `articles.json` | **아티클·레딧 데이터. 매일 여기에 항목을 추가하면 돼요.** |
| `sw.js` | 오프라인 읽기용 서비스 워커. 화면 파일을 바꾸면 캐시 이름(`daily-articles-vN`)을 올려요. |
| `screenshots/` | 휴대폰 크기(390px) 미리보기 화면 |

빌드 과정이 없어요. 정적 파일이라 GitHub Pages에 그대로 올라가요. 경로는 모두 상대 경로(`./`, `articles.json`)예요.

## 화면 구성

- 맨 위 탭: **아티클** / **레딧**. 각 탭은 자기 글만 보여 줘요. 아티클과 레딧이 한 목록에 섞이지 않아요.
- 탭은 눌러도 되고, 본문을 **좌우로 밀어도** 넘어가요. 위아래 스크롤, 글자 선택, 링크는 그대로 돼요.
- 고른 탭은 주소(`?tab=reddit`)와 기기에 기억돼요. `?id=`로 레딧 글을 열면 레딧 탭에서 열려요.
- 탭 바로 아래: **오늘** / **지난 글**. 지난 글은 오늘 요약을 끝까지 내리지 않아도 바로 열려요. 지난 글 화면으로 좌우 스와이프하지 않고, 눌러서 바꿔요.
- **오늘**: 그 탭의 가장 최근 글을 **"오늘의 아티클"** 또는 **"오늘의 레딧"**으로 보여 줘요. 제목, 날짜, 주제, 난이도(쉬움/보통/도전), 원문 링크가 있어요. 레딧 글은 서브레딧을 `r/이름`처럼 작은 표시로 보여 줘요.
- 그 아래: 요약 수준 **쉬움 (B1)** / **보통 (B2)** / **원문**. 쉬움은 `easy_summary`, 보통은 `b2_summary`를 보여 줘요. 원문 전체는 싣지 않고, 원문 링크 버튼만 보여 줘요. 고른 수준은 기기에 기억돼요. 수준은 눌러서만 바꾸고, 좌우 스와이프와는 따로예요. `b2_summary`가 없으면 보통 버튼은 숨기고 쉬운 요약을 보여 줘요.
- 그다음: 핵심 표현(영어 + 한국어 뜻) → **한국어 요약 보기**(누르면 펼쳐져요).
- **지난 글**: 목록을 월·날짜별로 묶어서 보여 줘요. 주소는 `?view=past` 또는 `?tab=reddit&view=past`예요. 각 줄에 제목, 한국어 요약 첫 문장, 주제, 난이도가 있어요. 주제로 걸러 볼 수도 있어요.
- 목록에서 글을 누르면 `./?id=<id>` 주소로 그 글이 전체 화면으로 열려요(`#<id>` 형태도 돼요). 위쪽의 **"← 지난 글"**을 누르면 목록으로 돌아가요. 휴대폰 뒤로 가기도 같아요.

## 글의 종류 (`type`)

각 항목은 `type`으로 탭을 나눠요.

- `"article"`: 아티클 탭. `type`이 없으면 아티클로 봐요.
- `"reddit"`: 레딧 탭.

예전 데이터처럼 `type`이 없어도, `id`가 `reddit-`로 시작하거나 `topics`에 `레딧`이 있으면 레딧으로 봐요. 앞으로 넣는 글에는 `type`을 꼭 적어 주세요.

## 매일 아티클 추가하는 방법

`articles.json`의 `articles` 배열 **맨 앞**에 아래 형태의 아티클 하나를 넣어요.

```json
{
  "id": "short-english-slug",
  "type": "article",
  "date": "2026-12-11",
  "title": "Original Article Title",
  "url": "https://x.com/.../status/...",
  "topics": ["영어 공부"],
  "difficulty": "보통",
  "easy_summary": [
    "First paragraph of the easy-English summary.",
    "Second paragraph."
  ],
  "b2_summary": [
    "First paragraph of the B2-level summary.",
    "Second paragraph."
  ],
  "expressions": [
    {"en": "expression", "ko": "한국어 뜻"}
  ],
  "korean_summary": "짧은 한국어 요약이에요."
}
```

같은 날 레딧 글이 있으면, **그 날 아티클 바로 뒤**에 아래 형태로 넣어요.

```json
{
  "id": "reddit-short-english-slug",
  "type": "reddit",
  "subreddit": "explainlikeimfive",
  "date": "2026-12-11",
  "title": "Why do giants in movies move so slowly?",
  "url": "https://www.reddit.com/r/explainlikeimfive/comments/...",
  "topics": ["레딧", "과학"],
  "difficulty": "쉬움",
  "easy_summary": [
    "First paragraph of the easy-English summary.",
    "Second paragraph."
  ],
  "b2_summary": [
    "First paragraph of the B2-level summary.",
    "Second paragraph."
  ],
  "expressions": [
    {"en": "expression", "ko": "한국어 뜻"}
  ],
  "korean_summary": "짧은 한국어 요약이에요."
}
```

규칙
- `id`: 영문 소문자, 숫자, 하이픈만 써요. 다른 글과 겹치면 안 돼요. 주소(`?id=`)에 쓰여요. 레딧 글은 `reddit-`로 시작해요.
- `type`: `article` 또는 `reddit`. 없으면 아티클이에요.
- `date`: `YYYY-MM-DD` 형식이에요. 화면에는 "2026년 12월 11일 (금)"처럼 나와요.
- `difficulty`: `쉬움`, `보통`, `도전` 중 하나예요. 색이 각각 초록, 노랑, 빨강이에요.
- `topics`: 여러 개 넣을 수 있어요. 레딧 글에는 `레딧`을 넣어요.
- `easy_summary`: B1 수준의 쉬운 영어 요약이에요. 문단마다 배열 항목 하나로 넣어요. 따옴표는 `\"`로 써요.
- `b2_summary`: B2(중상급) 수준의 영어 요약이에요. 형식은 `easy_summary`와 같아요. 쉬운 요약보다 문장이 더 자연스럽고, 세부 내용과 뉘앙스를 더 담아요. 한국어 괄호 설명은 넣지 않아요. 없으면 화면에서 보통 버튼이 숨겨져요.
- **레딧 제목**: 원문 제목을 그대로 쓰지 말고, 쉬운 영어로 짧게 요약한 헤드라인을 적어요. 예: `Why do giants in movies move so slowly?`
- **`subreddit`**: `r/` 없이 서브레딧 이름만 적어요. 예: `explainlikeimfive`. 화면에는 `r/explainlikeimfive`로 나와요. 제목 앞에 `Reddit r/...:`를 붙이지 않아요.
- **순서**: 날짜가 최신인 글이 먼저 나와요. 같은 날짜의 글끼리는 `articles.json`에 적힌 순서를 따라요. 아티클 탭에서는 그날 아티클이, 레딧 탭에서는 그날 레딧 글이 "오늘"의 글이 돼요. 그래서 아티클을 맨 앞에 넣고, 레딧 글은 그 아티클 바로 뒤에 넣어요.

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
