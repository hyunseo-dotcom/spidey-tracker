// =========================================================
// community.js : 게시글 쓰기 + 댓글 달기
// =========================================================
//
// 저장 장소는 두 가지 중 하나예요
//   (1) SCRIPT_URL 이 비어 있으면 → 내 브라우저(localStorage)에 저장
//   (2) SCRIPT_URL 에 주소를 넣으면 → Google 시트에 저장 (모두가 같은 글을 봄!)
//
// Google 시트 연결 방법은 README.md 의 "Google 시트 연결하기" 를 보세요.

// ▼▼▼ Apps Script 를 배포하고 받은 "웹 앱 URL" 을 따옴표 안에 붙여넣기 ▼▼▼
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzSXXK9Y1KjKdB45sYwsgdm_1yR-MN4Qi7lLIAH2LdO6ZEZbR7HVkFy7jyHqz5_iGuC/exec";
// ▲▲▲ 예) "https://script.google.com/macros/s/AKfy.../exec" ▲▲▲


// 데이터 모양 (게시글 배열)
// [
//   {
//     id: "1733290000000",
//     nickname: "퀸즈의 네드",
//     title: "제목",
//     body: "내용",
//     date: "2026-12-04 10:30",
//     comments: [ { nickname: "MJ", text: "댓글 내용" }, ... ]
//   },
//   ...
// ]

let posts = []; // 화면에 보여줄 게시글들


// ---------------------------------------------------------
// 1. 작은 도우미 함수들
// ---------------------------------------------------------

// 사용자가 쓴 글을 HTML 에 넣기 전에 안전하게 바꾸기 (map.js 와 같은 함수)
function safe(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

// 지금 시각을 "2026-12-04 10:30" 모양 글자로 만들기
function now() {
  const d = new Date();
  const two = function (n) { return String(n).padStart(2, "0"); }; // 5 → "05"
  return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()) +
    " " + two(d.getHours()) + ":" + two(d.getMinutes());
}

// localStorage 에 저장 (SCRIPT_URL 이 없을 때만 사용)
function saveLocal() {
  localStorage.setItem("posts", JSON.stringify(posts));
}


// ---------------------------------------------------------
// 2. 게시글 불러오기
// ---------------------------------------------------------

function loadPosts() {
  // (1) 시트 연결 안 함 → localStorage 에서 꺼내기
  if (SCRIPT_URL === "https://script.google.com/macros/s/AKfycbzSXXK9Y1KjKdB45sYwsgdm_1yR-MN4Qi7lLIAH2LdO6ZEZbR7HVkFy7jyHqz5_iGuC/exec") {
    posts = JSON.parse(localStorage.getItem("posts"));
    if (posts === null) {
      // 처음이라 저장된 게 없으면 예시 글 하나로 시작
      posts = [
        {
          id: "1",
          nickname: "트래커 관리자",
          title: "스파이디 트래커에 오신 걸 환영해요!",
          body: "스파이더맨을 봤다면 지도 페이지에서 제보해 주세요.\n여기서는 자유롭게 이야기 나눠요 🕷",
          date: "2026-12-01 09:00",
          comments: [{ nickname: "거미덕후", text: "첫 댓글! 어제 남산에서 봤어요" }]
        }
      ];
    }
    renderPosts();
    return;
  }

  // (2) 시트 연결 → Apps Script 에 GET 요청 보내기
  // fetch 는 인터넷으로 데이터를 요청하는 함수. 답이 오면 then 안의 코드가 실행됨
  document.getElementById("post-list").innerHTML = '<p class="empty">불러오는 중...</p>';
  fetch(SCRIPT_URL)
    .then(function (response) {
      return response.json(); // 받은 글자를 배열로 바꾸기
    })
    .then(function (data) {
      posts = data;
      renderPosts();
    })
    .catch(function () {
      document.getElementById("post-list").innerHTML =
        '<p class="empty">게시글을 불러오지 못했어요 😢 SCRIPT_URL 을 확인해 주세요.</p>';
    });
}


// ---------------------------------------------------------
// 3. 새 데이터(글 또는 댓글) 보내기
// ---------------------------------------------------------
// item 예) { type: "post", nickname: "...", title: "...", body: "...", date: "..." }
//      예) { type: "comment", postId: "...", nickname: "...", text: "...", date: "..." }

function sendItem(item) {
  // (1) localStorage 모드: 배열에 직접 넣고 저장
  if (SCRIPT_URL === "https://script.google.com/macros/s/AKfycbzSXXK9Y1KjKdB45sYwsgdm_1yR-MN4Qi7lLIAH2LdO6ZEZbR7HVkFy7jyHqz5_iGuC/exec") {
    if (item.type === "post") {
      posts.push({
        id: String(Date.now()), // 지금 시각(밀리초)을 id 로 쓰면 겹치지 않음
        nickname: item.nickname,
        title: item.title,
        body: item.body,
        date: item.date,
        comments: []
      });
    } else {
      // postId 가 같은 게시글을 찾아서 댓글 추가
      for (let i = 0; i < posts.length; i++) {
        if (posts[i].id === item.postId) {
          posts[i].comments.push({ nickname: item.nickname, text: item.text });
        }
      }
    }
    saveLocal();
    renderPosts();
    return;
  }

  // (2) 시트 모드: Apps Script 에 POST 요청으로 보내고, 끝나면 목록 다시 불러오기
  // Content-Type 을 text/plain 으로 해야 Google 이 요청을 막지 않음(CORS 문제 피하기)
  fetch(SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(item)
  })
    .then(function () {
      loadPosts();
    })
    .catch(function () {
      alert("저장에 실패했어요. 잠시 후 다시 시도해 주세요.");
    });
}


// ---------------------------------------------------------
// 4. 게시글 목록을 화면에 그리기
// ---------------------------------------------------------
// 데이터(posts 배열)가 바뀔 때마다 이 함수를 다시 불러서
// 목록 전체를 새로 그림 → 가장 단순하고 실수가 적은 방법

function renderPosts() {
  const list = document.getElementById("post-list");

  if (posts.length === 0) {
    list.innerHTML = '<p class="empty">아직 글이 없어요. 첫 글을 써보세요!</p>';
    return;
  }

  let html = "";

  // 최신 글이 위로 오도록 배열을 뒤에서부터 돌기
  for (let i = posts.length - 1; i >= 0; i--) {
    const post = posts[i];

    // 댓글 HTML 만들기
    let commentHtml = "";
    for (let j = 0; j < post.comments.length; j++) {
      const c = post.comments[j];
      commentHtml += '<div class="comment"><b>' + safe(c.nickname) + "</b> " + safe(c.text) + "</div>";
    }

    // 게시글 하나의 HTML
    // data-id 에 게시글 id 를 적어두면, 댓글 달 때 어느 글인지 알 수 있음
    html += `
      <article class="post">
        <h3>${safe(post.title)}</h3>
        <div class="meta">${safe(post.nickname)} · ${safe(post.date)} · 댓글 ${post.comments.length}</div>
        <div class="body">${safe(post.body)}</div>
        <div class="comments">
          ${commentHtml}
          <form class="comment-form" data-id="${safe(post.id)}">
            <input type="text" class="nick" placeholder="닉네임" required>
            <input type="text" class="text" placeholder="댓글을 입력하세요" required>
            <button type="submit" class="btn btn-green small">등록</button>
          </form>
        </div>
      </article>
    `;
  }

  list.innerHTML = html;
}


// ---------------------------------------------------------
// 5. 새 글 쓰기
// ---------------------------------------------------------

document.getElementById("post-form").addEventListener("submit", function (event) {
  event.preventDefault(); // 새로고침 막기

  sendItem({
    type: "post",
    nickname: document.getElementById("nickname").value,
    title: document.getElementById("title").value,
    body: document.getElementById("body").value,
    date: now()
  });

  event.target.reset(); // 입력칸 비우기
});


// ---------------------------------------------------------
// 6. 댓글 달기
// ---------------------------------------------------------
// 댓글 폼은 renderPosts 로 계속 새로 만들어지기 때문에
// 폼 하나하나가 아니라 바깥 목록(#post-list)에 이벤트를 한 번만 걸어둠
// (이런 방법을 '이벤트 위임' 이라고 함)

document.getElementById("post-list").addEventListener("submit", function (event) {
  event.preventDefault();

  const form = event.target; // 제출된 댓글 폼

  sendItem({
    type: "comment",
    postId: form.dataset.id, // data-id 값 → 어느 게시글인지
    nickname: form.querySelector(".nick").value,
    text: form.querySelector(".text").value,
    date: now()
  });
});


// 페이지가 열리면 바로 게시글 불러오기
loadPosts();
