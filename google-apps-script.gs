// =========================================================
// google-apps-script.gs
// 이 코드는 웹사이트 폴더가 아니라 "Google Apps Script" 편집기에 붙여넣는 코드예요!
// (Google 시트 → 확장 프로그램 → Apps Script)
//
// 하는 일: 우리 웹사이트와 Google 시트 사이의 '연결 다리'
//   - doGet  : 웹사이트가 게시글 목록을 달라고 하면 시트에서 읽어서 보내줌
//   - doPost : 웹사이트가 새 글/댓글을 보내면 시트에 한 줄 추가함
//
// 시트 준비: 아래 이름의 시트(탭) 2개와 첫 줄 제목이 있어야 해요
//   posts    : id | nickname | title | body | date
//   comments : postId | nickname | text | date
// =========================================================


// 웹사이트가 "게시글 목록 주세요" 할 때 실행됨 (GET 요청)
function doGet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();

  // getDataRange().getValues() : 시트 내용을 2차원 배열로 가져옴
  // slice(1) : 첫 줄(제목 줄)은 빼기
  const postRows = book.getSheetByName("posts").getDataRange().getValues().slice(1);
  const commentRows = book.getSheetByName("comments").getDataRange().getValues().slice(1);

  // 게시글 한 줄 한 줄을 객체로 바꾸기
  const posts = [];
  for (let i = 0; i < postRows.length; i++) {
    const row = postRows[i];
    const post = {
      id: String(row[0]),
      nickname: row[1],
      title: row[2],
      body: row[3],
      date: formatDate(row[4]),
      comments: []
    };

    // 이 게시글(id)에 달린 댓글만 골라서 넣기
    for (let j = 0; j < commentRows.length; j++) {
      const c = commentRows[j];
      if (String(c[0]) === post.id) {
        post.comments.push({ nickname: c[1], text: c[2] });
      }
    }
    posts.push(post);
  }

  // 배열을 JSON 글자로 바꿔서 웹사이트에 돌려주기
  return ContentService
    .createTextOutput(JSON.stringify(posts))
    .setMimeType(ContentService.MimeType.JSON);
}


// 시트는 "2026-12-04 10:30" 같은 글자를 날짜로 자동 변환해 버려서
// 다시 같은 모양의 글자로 바꿔주는 함수
function formatDate(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, "Asia/Seoul", "yyyy-MM-dd HH:mm");
  }
  return String(value);
}


// 웹사이트가 새 글이나 댓글을 보낼 때 실행됨 (POST 요청)
function doPost(e) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const data = JSON.parse(e.postData.contents); // 웹사이트가 보낸 내용

  // 글자 앞에 = 이 있으면 시트가 수식으로 착각하므로 ' 를 붙여서 그냥 글자로 저장
  function clean(text) {
    text = String(text);
    if (text.charAt(0) === "=") {
      text = "'" + text;
    }
    return text;
  }

  if (data.type === "post") {
    // 새 게시글 → posts 시트 맨 아래에 한 줄 추가
    // id 는 지금 시각(밀리초)으로 만들어서 겹치지 않게 함
    book.getSheetByName("posts").appendRow([
      String(Date.now()), clean(data.nickname), clean(data.title), clean(data.body), clean(data.date)
    ]);
  } else if (data.type === "comment") {
    // 새 댓글 → comments 시트에 한 줄 추가
    book.getSheetByName("comments").appendRow([
      clean(data.postId), clean(data.nickname), clean(data.text), clean(data.date)
    ]);
  }

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
