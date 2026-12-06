# 🕷 스파이디 트래커 (코드 설명서)

가상의 스파이더맨 목격 정보를 지도에 표시하고, 제보하고, 커뮤니티에서 이야기하는 웹사이트입니다.
HTML, CSS, JavaScript 파일만으로 만들어서 **서버나 설치 없이** 바로 실행되고, GitHub Pages에 그대로 올릴 수 있어요.

---

## 1. 파일 구성

| 파일 | 하는 일 |
|---|---|
| `index.html` | 지도 페이지의 뼈대 (지도 칸, 제보 폼) |
| `community.html` | 커뮤니티 페이지의 뼈대 (글쓰기 폼, 게시판 칸) |
| `style.css` | 두 페이지가 같이 쓰는 픽셀 디자인 |
| `map.js` | Google 지도 그리기, 마커 찍기, 목격 제보 저장 |
| `community.js` | 게시글 쓰기, 댓글 달기 (localStorage 또는 Google 시트에 저장) |
| `google-apps-script.gs` | **웹사이트에 올리지 않는 파일.** Google 시트의 Apps Script 편집기에 붙여넣는 코드 |

**역할 나누기:** HTML = 무엇이 있는지(구조), CSS = 어떻게 보이는지(디자인), JS = 어떻게 움직이는지(동작).

---

## 2. 실행하는 법

1. 폴더를 통째로 내려받아 VS Code로 엽니다.
2. `index.html`을 더블클릭해서 브라우저로 열면 바로 됩니다.
   (VS Code 확장 **Live Server**를 쓰면 저장할 때마다 자동 새로고침돼서 편해요.)
3. 지도와 폰트는 인터넷에서 불러오므로 **인터넷이 연결돼 있어야** 합니다.
4. 지도가 보이려면 **Google 지도 API 키**가 필요해요. 아래 "Google 지도 API 키 발급받기"를 보세요.

---

## 3. 데이터는 어디에 저장될까? → localStorage + Google 시트

이 사이트는 데이터를 **두 곳**에 나눠서 저장해요.

| 데이터 | 저장 장소 | 누가 볼 수 있나 |
|---|---|---|
| 목격 제보, "나도 봤어요" 수 (`map.js`) | 브라우저의 **localStorage** | 나만 (내 브라우저) |
| 커뮤니티 게시글, 댓글 (`community.js`) | **Google 시트** (`posts`, `comments` 탭) | 사이트에 들어온 모든 사람 |

### ① 목격 제보 → localStorage
localStorage는 **브라우저 안의 작은 저장소**예요. 서버 없이 바로 쓸 수 있어요.

```js
localStorage.setItem("이름", "값");   // 저장
localStorage.getItem("이름");         // 꺼내기
```

localStorage는 **글자(문자열)만** 저장할 수 있어서, 배열을 저장할 땐 변환이 필요합니다.

```js
JSON.stringify(배열)  // 배열 → 글자 (저장할 때)
JSON.parse(글자)      // 글자 → 배열 (꺼낼 때)
```

⚠️ **알아둘 점:** localStorage는 *내 브라우저에만* 저장돼요. 그래서 친구가 GitHub Pages 주소로 들어가면 내가 쓴 제보는 안 보이고, 각자 자기 것만 보입니다. 처음 접속해서 저장된 게 없을 때는 예시 목격 정보(남산타워, 경복궁, 강남역)가 보여요.

### ② 커뮤니티 → Google 시트
커뮤니티 글과 댓글은 **Google 시트를 데이터베이스처럼** 써서 저장해요. 그래서 **모든 방문자가 같은 글과 댓글을 봐요.**

- 웹사이트와 시트 사이는 **Apps Script 웹 앱**이 연결해 줘요 (`google-apps-script.gs`).
- `community.js` 맨 위의 `SCRIPT_URL`에 배포한 웹 앱 주소가 들어 있어요.
  - 글 목록 불러오기: `fetch(SCRIPT_URL)` → `doGet`이 시트에서 읽어서 돌려줌
  - 글, 댓글 쓰기: `fetch(SCRIPT_URL, { method: "POST", ... })` → `doPost`가 시트에 한 줄 추가
- 만약 `SCRIPT_URL`을 `""`(빈칸)으로 두면, 커뮤니티도 localStorage에 저장되는 테스트 모드로 동작해요.

연결 방법은 아래 **6번**에 자세히 적어 두었어요.

---

## 4. 지도 페이지 (`map.js`) 동작 순서

> 지도는 **Google 지도**를 써요. 먼저 아래 **"Google 지도 API 키 발급받기"** 를 따라 키를 받아서 `index.html`에 넣어야 지도가 보여요.

### ① 지도 불러오기 — `index.html`
```html
<script async src="https://maps.googleapis.com/maps/api/js?key=내API키&callback=initMap&language=ko&loading=async"></script>
```
- `key=` → 내 API 키 (Google이 누가 쓰는지 확인하는 열쇠)
- `callback=initMap` → Google 지도가 다 불러와지면 `map.js`의 `initMap()` 함수를 **자동으로 실행**해 줘요. 그래서 지도 관련 코드는 전부 `initMap()` 안에 있어요.

### ② 지도 만들기 + 파란 픽셀 스타일
```js
map = new google.maps.Map(document.getElementById("map"), {
  center: { lat: 37.5565, lng: 126.9900 },  // 서울 시내
  zoom: 12,                                 // 확대 정도
  styles: pixelMapStyle                     // 색 바꾸기
});
```
- `pixelMapStyle` 배열에서 땅은 남색, 도로는 하늘색, 큰 도로는 주황, 강은 진한 남색, 공원은 초록으로 바꿨어요. 가게 이름, 지하철역 표시는 숨겨서 게임 화면처럼 깔끔하게 만들었어요.
- 색을 바꾸고 싶으면 `"#1b2f73"` 같은 색 코드만 고치면 돼요.

### ③ 마커 찍기 + 말풍선
```js
const marker = new google.maps.Marker({ position: {...}, map: map, icon: makeIcon("#ff7f7f") });
marker.addListener("click", function () {
  infoWindow.setContent(html);   // 말풍선 내용 바꾸기
  infoWindow.open(map, marker);  // 마커 위에 열기
});
```
- `makeIcon()`은 그림 파일 없이 **SVG(코드로 그리는 그림)** 로 동그란 거미 마커를 만들어요.
- 말풍선(`InfoWindow`)은 하나만 만들어 두고 내용만 바꿔서 써요. 그래서 한 번에 하나만 열려요.
- 참고: Google은 `google.maps.Marker` 대신 새 방식(AdvancedMarkerElement)을 권장하지만, 새 방식은 위의 `styles` 색 바꾸기를 쓸 수 없고 설정이 더 복잡해서 이 과제에서는 쉬운 기존 방식을 썼어요. 기존 방식은 지금도 잘 동작하고, Google은 없애기 전에 최소 12개월 전에 미리 알려준다고 했어요.

### ④ 지도를 클릭해서 위치 고르기
```js
map.addListener("click", function (event) {
  selectedLatLng = { lat: event.latLng.lat(), lng: event.latLng.lng() };
  ...
});
```
클릭한 곳에 통통 튀는 초록 마커가 생기고, 위치 칸에 좌표가 써져요.

### ⑤ 사진 첨부
- `FileReader`가 사진 파일을 읽어서 글자 형태(data URL)로 바꿔요.
- 휴대폰 사진은 몇 MB나 돼서 localStorage(약 5MB)가 금방 꽉 차요. 그래서 `shrinkImage()`가 **canvas에 작게 다시 그려서** 가로 400px로 줄인 뒤 저장해요.

### ⑥ 제보하기 버튼
```js
form.addEventListener("submit", function (event) {
  event.preventDefault();   // 페이지가 새로고침되는 기본 동작 막기
  ...
  sightings.push(newSighting);  // 배열에 추가
  saveSightings();              // localStorage에 저장
  addMarker(newSighting);       // 지도에 마커
});
```

---

### ⑦ 알림 배너 (`showBanner`)
- `index.html`의 `<div id="alert-banner">`는 평소 지도 칸 위쪽 바깥(`top: -120px`)에 숨어 있어요.
- `showBanner("장소")`가 `.show` 클래스를 붙이면 `top: 64px`로 내려오고, `setTimeout`으로 4초 뒤에 클래스를 떼서 다시 숨겨요.
- `transition: top 0.3s steps(4)` → 부드럽지 않고 뚝뚝 끊겨 내려와서 픽셀 게임 느낌이 나요.
- 페이지를 열 때(가장 최근 목격)와 새 제보를 올렸을 때 떠요.

### ⑧ "나도 봤어요" 버튼 (`seeToo`)
- 목격 정보마다 `seen`(공감 수)과 `iSaw`(내가 눌렀는지)를 저장해요.
- 말풍선 HTML은 `makePopupHtml(index)`가 만들고, 버튼에 `onclick="seeToo(2)"`처럼 몇 번째 정보인지 적어둬요.
- 누르면 `seen + 1`, `iSaw = true` → 저장 → 말풍선을 다시 그려요. 한 번 누르면 초록 "✔" 버튼으로 바뀌고 다시 못 눌러요.
- 공감 수도 localStorage에 저장돼서 *내 브라우저 기준*이에요. (모두의 공감 수를 합치려면 커뮤니티처럼 Google 시트에 저장해야 해요.)

---

## 4-1. Google 지도 API 키 발급받기

Google 지도를 웹사이트에 넣으려면 **API 키**(Google이 "누가 지도를 쓰는지" 확인하는 열쇠)가 필요해요. 두 가지 방법이 있어요.

### 방법 A. 카드 없이 바로: Maps Demo Key (먼저 테스트할 때 추천)
1. [Maps Demo Key 페이지](https://mapsplatform.google.com/maps-demo-key/)에서 **Try for free** 를 눌러요.
2. Google 계정으로 로그인하고 약관에 동의하면 API 키가 나와요. 복사해 두세요.
- 신용카드가 필요 없고 돈이 나가지 않아요.
- 대신 **하루 사용량 제한**이 있어서, 넘으면 그날은 지도가 멈춰요. 개발·테스트용이라 발표 전 확인용으로 좋아요.

### 방법 B. 정식 키: Google Cloud 콘솔 (GitHub Pages에 오래 올려둘 때)
1. [Google Cloud 콘솔](https://console.cloud.google.com/)에 Google 계정으로 로그인해요.
2. 위쪽 프로젝트 선택 → **새 프로젝트** → 이름 `spidey-tracker` → 만들기.
3. 왼쪽 메뉴 **결제(Billing)** → 결제 계정 만들기 → 카드 등록.
   - 😥 카드를 등록해야 하지만, **지도 불러오기는 한 달에 10,000번까지 무료**예요. 과제용으로는 거의 돈이 나가지 않아요.
   - 걱정되면 **결제 → 예산 및 알림**에서 예산을 1,000원 정도로 정해 두면 넘을 때 메일이 와요.
4. 검색창에 **Maps JavaScript API** 검색 → **사용(Enable)** 클릭.
5. 왼쪽 메뉴 **API 및 서비스 → 사용자 인증 정보** → **+ 사용자 인증 정보 만들기 → API 키** → 키가 나오면 복사.

### 🔒 키 보호하기 (꼭 하세요!)
API 키는 `index.html` 안에 들어가서 **누구나 볼 수 있어요.** 남이 내 키를 훔쳐 쓰지 못하게, 내 사이트에서만 쓰이도록 막아 두세요.
1. 사용자 인증 정보 화면에서 만든 키 이름을 클릭해요.
2. **애플리케이션 제한사항 → 웹사이트** 를 고르고 아래 주소들을 추가해요.
   - `http://127.0.0.1:5500/*` (VS Code Live Server로 테스트할 때)
   - `https://내아이디.github.io/*` (GitHub Pages)
3. **API 제한사항 → 키 제한** → `Maps JavaScript API` 만 체크 → 저장.
(Demo Key도 콘솔의 사용자 인증 정보에서 똑같이 제한을 걸 수 있어요.)

### 키를 웹사이트에 넣기
`index.html` 맨 아래쪽에서 `YOUR_API_KEY`를 찾아 복사한 키로 바꿔요.
```html
src="https://maps.googleapis.com/maps/api/js?key=AIzaSy여기에내키&callback=initMap&language=ko&loading=async"
```
저장하고 새로고침하면 파란 Google 지도가 나와요! 🎉

### 지도가 안 나올 때
- 지도 칸이 회색이거나 "이 페이지에서 Google 지도를 제대로 로드할 수 없습니다"라고 나오면 → 키가 틀렸거나, Maps JavaScript API를 **사용** 안 했거나, 결제 계정이 연결 안 된 거예요.
- 브라우저에서 **F12 → Console** 탭을 보면 `ApiNotActivatedMapError`, `RefererNotAllowedMapError` 같은 이유가 나와요.
  - `RefererNotAllowedMapError` → 키 제한에 지금 주소가 빠져 있어요. 위 "키 보호하기"의 주소를 확인하세요.
- `index.html`을 더블클릭해서 열면(주소가 `file:///...`) 키 제한 때문에 막힐 수 있어요. **Live Server**로 여는 걸 추천해요.

---

## 5. 커뮤니티 페이지 (`community.js`) 동작 순서

### 데이터 모양
게시글 하나 안에 댓글 배열이 들어 있는 구조예요.
```js
{ nickname: "정은", title: "제목", body: "내용", date: "2026-12-04 10:30",
  comments: [ { nickname: "MJ", text: "댓글" } ] }
```

### 핵심 아이디어: `renderPosts()`
데이터가 바뀌면(글 추가, 댓글 추가) → **저장하고 → 목록 전체를 처음부터 다시 그린다.**
가장 단순하고 실수가 적은 방법이에요.

### 댓글 달기 — "이벤트 위임"
댓글 폼은 `renderPosts()`가 그릴 때마다 새로 생겨서, 폼마다 이벤트를 걸면 사라져 버려요.
그래서 바깥의 `#post-list`에 **한 번만** 이벤트를 걸고, 어느 글의 폼인지는 `data-id`(게시글 번호)로 알아냅니다.
```html
<form class="comment-form" data-id="1733290000000">
```
```js
postId: form.dataset.id
```

### 저장은 `sendItem()` 한 곳에서
새 글이든 댓글이든 `sendItem({ type: "post" 또는 "comment", ... })`을 부르면 돼요.
- `SCRIPT_URL`이 비어 있으면 → 배열에 넣고 localStorage에 저장
- `SCRIPT_URL`이 있으면 → `fetch`로 Google에 보내고, 끝나면 목록을 다시 불러옴

---

## 6. Google 시트 연결하기 (커뮤니티 데이터베이스)

Google 시트를 데이터베이스처럼 쓰고, **Apps Script**가 웹사이트와 시트 사이에서 다리 역할을 해요.

```
웹사이트 ──fetch(GET)──▶ Apps Script doGet ──▶ 시트에서 읽어서 돌려줌
웹사이트 ──fetch(POST)─▶ Apps Script doPost ─▶ 시트에 한 줄 추가
```

### ① 시트 만들기
1. [Google 시트](https://sheets.new)에서 새 스프레드시트를 만들어요. (이름 예: `스파이디 트래커 DB`)
2. 아래 탭의 `시트1` 이름을 **`posts`** 로 바꾸고, 1행에 제목을 적어요.

   | A | B | C | D | E |
   |---|---|---|---|---|
   | id | nickname | title | body | date |

3. `+` 를 눌러 탭을 하나 더 만들고 이름을 **`comments`** 로, 1행은:

   | A | B | C | D |
   |---|---|---|---|
   | postId | nickname | text | date |

   ⚠️ 탭 이름은 **소문자, 철자까지 똑같이** 써야 해요.

### ② Apps Script 코드 넣기
1. 시트 메뉴 **확장 프로그램 → Apps Script** 를 눌러요.
2. 편집기에 있던 `function myFunction() {}` 을 모두 지우고, `google-apps-script.gs` 파일 내용을 통째로 붙여넣어요.
3. 💾 저장 버튼(Ctrl+S)을 눌러요.

### ③ 웹 앱으로 배포하기
1. 오른쪽 위 **배포 → 새 배포** 를 눌러요.
2. 톱니바퀴(유형 선택) → **웹 앱** 을 골라요.
3. 설정:
   - **다음 사용자 인증 정보로 실행:** `나`
   - **액세스 권한이 있는 사용자:** `모든 사용자` ← 꼭 이걸로! (그래야 방문자가 글을 쓸 수 있어요)
4. **배포** → 권한 승인 창이 뜨면 내 계정 선택 → "고급" → "(안전하지 않은 페이지)로 이동" → 허용.
   (내가 만든 스크립트라서 Google이 확인 안 된 앱이라고 경고하는 거예요. 괜찮아요.)
5. 나오는 **웹 앱 URL** (`https://script.google.com/macros/s/.../exec`)을 복사해요.

### ④ 웹사이트에 주소 넣기
`community.js` 맨 위를 이렇게 바꿔요.
```js
const SCRIPT_URL = "https://script.google.com/macros/s/복사한주소/exec";
```
저장하고 `community.html`을 새로고침 → 글을 써보면 시트에 한 줄이 생겨요! 🎉

### 문제가 생기면
- **"불러오지 못했어요"** → 주소가 `/exec`로 끝나는지, 액세스 권한이 `모든 사용자`인지 확인.
- **Apps Script 코드를 고쳤는데 반영이 안 돼요** → 배포 → **배포 관리** → 연필 아이콘 → 버전을 **새 버전**으로 바꾸고 배포. (안 그러면 예전 코드가 계속 돌아가요)
- 글을 지우고 싶으면 시트에서 그 줄을 직접 삭제하면 돼요.
- 웹 앱 주소를 아는 사람은 누구나 글을 쓸 수 있어요. 과제용으로는 괜찮지만, 시트에 중요한 정보는 넣지 마세요.

---

## 7. 보안 한 가지: `safe()` 함수

사용자가 쓴 글을 `innerHTML`로 그냥 넣으면, 누가 `<script>` 같은 코드를 적었을 때 실행될 수 있어요.
`safe()`는 `<`, `>`, `&`를 화면용 기호로 바꿔서 **글자로만** 보이게 해줍니다.

---

## 8. 픽셀 디자인 비법 (`style.css`)

| 효과 | 방법 |
|---|---|
| 픽셀 폰트 | 한글이 되는 무료 픽셀 폰트 **갈무리(Galmuri)** |
| 딱딱한 그림자 | `box-shadow: 0 4px 0 남색;` (번짐을 0으로) |
| 눌리는 버튼 | `:active`에서 `translateY(4px)` + 그림자 없애기 |
| 깜빡임 | `animation`에 `steps(2)` → 부드럽지 않고 '딱딱' 끊김 |
| 점 무늬 배경 | `radial-gradient`로 점 하나 그리고 16px마다 반복 |
| 색 관리 | `:root`에 `--sky`, `--salmon` 같은 변수로 모아둠 |

색을 바꾸고 싶으면 `style.css` 맨 위 `:root`만 고치면 전체가 바뀌어요.

---

## 9. GitHub Pages에 올리기

1. GitHub에서 새 저장소(repository)를 만듭니다. 예) `spidey-tracker`
2. 이 폴더의 파일들을 저장소에 올립니다. (`index.html`이 맨 바깥에 있어야 해요. `google-apps-script.gs`는 올려도 상관없지만 웹사이트에서는 안 쓰여요)
3. 저장소의 **Settings → Pages** → Branch를 `main` / `(root)`로 고르고 Save.
4. 1~2분 뒤 `https://내아이디.github.io/spidey-tracker/` 주소로 접속돼요.

---

## 10. 더 해보고 싶다면 (도전 과제)

- 제보나 게시글 **삭제 버튼** 만들기 → `배열.splice(index, 1)` 후 저장하고 다시 그리기
- 날짜별로 마커 **필터링**하기
- 지도 목격 제보도 Google 시트에 저장하기 → `sightings` 탭을 만들고 커뮤니티와 같은 방식으로 연결 (단, 사진은 시트 칸에 넣기엔 커서 사진 없이 저장하거나 Google 드라이브에 올려야 해요)
- 마커를 직접 그린 픽셀 아트 이미지로 바꾸기 → `icon: "내그림.png"`

> 과제용 팬 프로젝트입니다. 영화나 공식 사이트의 로고·이미지는 사용하지 않았고, 디자인은 분위기만 참고해 새로 만들었습니다.
