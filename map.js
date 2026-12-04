// =========================================================
// map.js : 지도 + 목격 제보 기능
// =========================================================
//
// 흐름 요약
// 1) 저장된 목격 정보를 localStorage 에서 꺼낸다
// 2) Google 지도를 만들고, 목격 정보마다 마커를 찍는다 (initMap 함수)
// 3) 지도를 클릭하면 제보할 위치를 고른다
// 4) 폼을 제출하면 새 목격 정보를 저장하고 마커를 추가한다


// ---------------------------------------------------------
// 1. 저장된 데이터 불러오기
// ---------------------------------------------------------

// localStorage 에 저장할 때 쓰는 이름(열쇠)
const STORAGE_KEY = "sightings";

// 처음 접속해서 저장된 게 하나도 없을 때 보여줄 예시 데이터
const sampleSightings = [
  {
    lat: 37.5512, lng: 126.9882,
    place: "남산타워 근처",
    date: "2026-11-28",
    content: "타워 꼭대기에서 빨간 옷 입은 사람이 거미줄을 타고 내려왔어요!",
    photo: ""
  },
  {
    lat: 37.5796, lng: 126.9770,
    place: "경복궁 앞",
    date: "2026-11-30",
    content: "관광객 가방을 훔친 소매치기를 순식간에 잡았대요.",
    photo: ""
  },
  {
    lat: 37.5172, lng: 127.0473,
    place: "강남역 사거리",
    date: "2026-12-01",
    content: "빌딩 사이를 휙휙 날아다니는 걸 봤어요. 진짜 빨라요!",
    photo: ""
  }
];

// localStorage 에서 꺼내기
// 저장된 값은 '글자(문자열)' 이라서 JSON.parse 로 다시 배열로 바꿔야 함
let sightings = JSON.parse(localStorage.getItem(STORAGE_KEY));

// 저장된 게 없으면(null) 예시 데이터로 시작
if (sightings === null) {
  sightings = sampleSightings;
}

// 배열을 localStorage 에 저장하는 함수
// 배열은 그대로 저장이 안 돼서 JSON.stringify 로 글자로 바꿔서 저장
function saveSightings() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sightings));
}


// ---------------------------------------------------------
// 2. 지도 꾸미기 설정 (파란 픽셀 게임 느낌)
// ---------------------------------------------------------
// Google 지도는 styles 배열로 색을 바꿀 수 있어요
//   featureType : 무엇을 바꿀지 (all=전부, road=도로, water=물 ...)
//   elementType : 어느 부분을 (geometry=모양, labels=글자 ...)
//   stylers     : 어떻게 (color=색, visibility=보이기/숨기기)

const pixelMapStyle = [
  { elementType: "geometry", stylers: [{ color: "#1b2f73" }] },           // 땅 = 남색
  { elementType: "labels.text.fill", stylers: [{ color: "#fff1d6" }] },   // 글자 = 크림색
  { elementType: "labels.text.stroke", stylers: [{ color: "#0f1d4a" }] }, // 글자 테두리
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#4fb4f0" }] },        // 도로 = 하늘색
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#ffb86b" }] }, // 큰 도로 = 주황
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0f1d4a" }] },       // 강 = 진한 남색
  { featureType: "park", elementType: "geometry", stylers: [{ color: "#2f6b4f" }] },        // 공원 = 초록
  { featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] },          // 가게 이름 숨기기
  { featureType: "transit", stylers: [{ visibility: "off" }] }                              // 지하철역 표시 숨기기
];


// ---------------------------------------------------------
// 3. 마커 아이콘 만들기
// ---------------------------------------------------------
// 그림 파일 없이 SVG(코드로 그리는 그림)로 동그란 스파이디 마커를 만들어요
// color : 마커 배경색

function makeIcon(color) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36">' +
    '<circle cx="18" cy="18" r="15" fill="' + color + '" stroke="#0f1d4a" stroke-width="3"/>' +
    '<text x="18" y="24" font-size="16" text-anchor="middle">🕷</text>' +
    "</svg>";

  return {
    // SVG 글자를 그림 주소(data URL)로 바꾸기
    url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg),
    scaledSize: new google.maps.Size(36, 36), // 그림 크기
    anchor: new google.maps.Point(18, 18)     // 그림의 가운데가 그 위치에 오도록
  };
}


// 사용자가 쓴 글을 HTML 에 넣기 전에 안전하게 바꾸는 함수
// 예) 누가 내용에 <script> 를 적어도 코드로 실행되지 않고 글자로만 보이게 함
function safe(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}


// 목격 수 계기판 숫자 바꾸기 (예: 3 → "0000003")
function updateCount() {
  document.getElementById("count").textContent =
    String(sightings.length).padStart(7, "0");
}


// ---------------------------------------------------------
// 4. 지도 만들기 + 마커 찍기
// ---------------------------------------------------------

let map = null;          // Google 지도 (initMap 에서 만들어짐)
let infoWindow = null;   // 마커를 누르면 뜨는 말풍선 (하나만 만들어서 돌려 씀)
let selectedLatLng = null; // 사용자가 고른 제보 위치 (아직 없음)
let tempMarker = null;     // 고른 위치에 보여줄 임시 초록 마커


// 몇 번째(index) 목격 정보의 말풍선 HTML 을 만드는 함수
// "나도 봤어요" 를 누르면 숫자가 바뀌어서 다시 만들어야 하니까 함수로 따로 뺐어요
function makePopupHtml(index) {
  const sighting = sightings[index];

  // 옛날에 저장된 정보에는 seen(공감 수)이 없을 수 있어서 없으면 0 으로
  if (sighting.seen === undefined) {
    sighting.seen = 0;
  }

  let html = '<div class="popup">';
  html += "<h3>📍 " + safe(sighting.place) + "</h3>";
  html += '<div class="date">' + sighting.date + "</div>";
  html += "<p>" + safe(sighting.content) + "</p>";
  // 사진이 있을 때만 이미지 넣기
  if (sighting.photo !== "") {
    html += '<img src="' + sighting.photo + '" alt="목격 사진">';
  }

  // "나도 봤어요" 버튼
  // onclick="seeToo(2)" → 버튼을 누르면 seeToo 함수에 몇 번째 정보인지 알려줌
  if (sighting.iSaw === true) {
    // 이미 누른 경우: 버튼을 못 누르게(disabled) 하고 글자를 바꿈
    html += '<button class="btn btn-green small seen-btn" disabled>✔ 나도 봤어요 ' + sighting.seen + "</button>";
  } else {
    html += '<button class="btn btn-orange small seen-btn" onclick="seeToo(' + index + ')">👀 나도 봤어요 ' + sighting.seen + "</button>";
  }

  html += "</div>";
  return html;
}


// "나도 봤어요" 버튼을 누르면 실행되는 함수
function seeToo(index) {
  sightings[index].seen = sightings[index].seen + 1; // 공감 수 +1
  sightings[index].iSaw = true;                      // 내가 눌렀다고 표시 (한 번만 누를 수 있게)
  saveSightings();                                   // 저장
  infoWindow.setContent(makePopupHtml(index));       // 말풍선을 새 숫자로 다시 그리기
}


// 몇 번째(index) 목격 정보를 지도에 마커로 찍는 함수
function addMarker(index) {
  const sighting = sightings[index];

  // 마커 만들기
  const marker = new google.maps.Marker({
    position: { lat: sighting.lat, lng: sighting.lng },
    map: map,
    icon: makeIcon("#ff7f7f"), // 분홍빛 빨강
    title: sighting.place      // 마우스를 올리면 나오는 글자
  });

  // 마커를 클릭하면 → 말풍선 내용을 만들고 → 그 마커 위에 열기
  marker.addListener("click", function () {
    infoWindow.setContent(makePopupHtml(index));
    infoWindow.open(map, marker);
  });
}


// ---------------------------------------------------------
// 알림 배너 보여주기
// ---------------------------------------------------------
// index.html 의 <div id="alert-banner"> 에 글자를 넣고 4초 동안 보여줘요

let bannerTimer = null; // 배너를 숨기는 타이머

function showBanner(place) {
  const banner = document.getElementById("alert-banner");
  document.getElementById("banner-place").textContent = place;

  // CSS 의 .show 클래스를 붙이면 배너가 위에서 내려와요
  banner.classList.add("show");

  // 전에 걸어둔 타이머가 있으면 취소 (배너가 연속으로 뜰 때를 위해)
  clearTimeout(bannerTimer);
  // 4000ms(4초) 뒤에 .show 를 떼서 다시 숨기기
  bannerTimer = setTimeout(function () {
    banner.classList.remove("show");
  }, 4000);
}


// ★ Google 지도 스크립트가 다 불러와지면 Google 이 이 함수를 자동으로 실행해요
//   (index.html 의 주소 끝에 callback=initMap 이라고 적어둔 덕분)
function initMap() {
  // 지도 만들기: 어디에(div#map), 어디를 중심으로, 얼마나 확대해서
  map = new google.maps.Map(document.getElementById("map"), {
    center: { lat: 37.5565, lng: 126.9900 }, // 서울 시내
    zoom: 12,
    styles: pixelMapStyle,  // 위에서 만든 파란 픽셀 스타일
    mapTypeControl: false,  // '지도/위성' 버튼 숨기기
    streetViewControl: false // 노란 사람(거리뷰) 버튼 숨기기
  });

  infoWindow = new google.maps.InfoWindow();

  // 저장된 모든 목격 정보에 마커 찍기
  for (let i = 0; i < sightings.length; i++) {
    addMarker(i);
  }
  updateCount();

  // 페이지가 열리면 가장 최근 목격 정보로 알림 배너 띄우기
  if (sightings.length > 0) {
    showBanner(sightings[sightings.length - 1].place);
  }

  // 지도를 클릭하면 제보할 위치 고르기
  map.addListener("click", function (event) {
    // event.latLng 는 Google 의 좌표 객체 → 숫자로 꺼내서 저장
    selectedLatLng = { lat: event.latLng.lat(), lng: event.latLng.lng() };

    // 전에 찍은 임시 마커가 있으면 지우기 (하나만 보이도록)
    if (tempMarker !== null) {
      tempMarker.setMap(null);
    }
    tempMarker = new google.maps.Marker({
      position: selectedLatLng,
      map: map,
      icon: makeIcon("#6ad68f"),                // 초록색
      animation: google.maps.Animation.BOUNCE   // 통통 튀는 애니메이션
    });

    // 위치 칸에 좌표 보여주기 (소수점 4자리까지)
    document.getElementById("position").value =
      selectedLatLng.lat.toFixed(4) + ", " + selectedLatLng.lng.toFixed(4);
  });
}


// ---------------------------------------------------------
// 5. 사진 고르기 + 미리보기
// ---------------------------------------------------------

let photoData = ""; // 사진을 글자(data URL) 로 바꾼 값

// 오늘 날짜를 "2026-12-04" 모양 글자로 만드는 함수 (내 컴퓨터 시간 기준)
function today() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0"); // 월은 0부터 시작해서 +1
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + month + "-" + day;
}

// 날짜 칸의 기본값을 오늘로
document.getElementById("date").value = today();

document.getElementById("photo").addEventListener("change", function (event) {
  const file = event.target.files[0]; // 고른 파일
  if (!file) {
    return;
  }

  // FileReader : 파일을 읽어서 브라우저에서 쓸 수 있는 형태로 바꿔줌
  const reader = new FileReader();
  reader.onload = function () {
    // 사진을 그대로 저장하면 너무 커서 localStorage(약 5MB)가 금방 꽉 참
    // 그래서 작게 줄여서 저장함
    shrinkImage(reader.result, function (smallImage) {
      photoData = smallImage;
      const preview = document.getElementById("preview");
      preview.src = photoData;
      preview.style.display = "block";
    });
  };
  reader.readAsDataURL(file); // 다 읽으면 위의 onload 가 실행됨
});

// 사진을 가로 최대 400px 로 줄이는 함수
// canvas(그림판) 에 작게 그린 다음, 그걸 다시 이미지 글자로 바꿈
function shrinkImage(dataUrl, done) {
  const img = new Image();
  img.onload = function () {
    const maxWidth = 400;
    const scale = Math.min(1, maxWidth / img.width); // 이미 작으면 그대로(1배)
    const canvas = document.createElement("canvas");
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    done(canvas.toDataURL("image/jpeg", 0.7)); // 품질 70% JPG 로
  };
  img.src = dataUrl;
}


// ---------------------------------------------------------
// 6. 제보하기 버튼
// ---------------------------------------------------------

document.getElementById("report-form").addEventListener("submit", function (event) {
  event.preventDefault(); // 폼의 기본 동작(페이지 새로고침) 막기

  // 위치를 안 골랐으면 알려주고 멈추기
  if (selectedLatLng === null) {
    alert("먼저 지도를 클릭해서 목격 위치를 골라주세요!");
    return;
  }

  // 입력한 값들을 모아서 객체 하나로 만들기
  const newSighting = {
    lat: selectedLatLng.lat,
    lng: selectedLatLng.lng,
    place: document.getElementById("place").value,
    date: document.getElementById("date").value,
    content: document.getElementById("content").value,
    photo: photoData,
    seen: 0,     // "나도 봤어요" 수
    iSaw: false  // 내가 "나도 봤어요" 를 눌렀는지
  };

  // 배열에 추가 → 저장 → 지도에 마커 찍기 → 숫자 갱신
  sightings.push(newSighting);
  try {
    saveSightings();
  } catch (error) {
    // 저장 공간이 꽉 차면 여기로 옴
    sightings.pop();
    alert("저장 공간이 부족해요. 사진 없이 다시 제보해 주세요.");
    return;
  }
  addMarker(sightings.length - 1); // 방금 추가한 건 배열의 맨 마지막
  updateCount();
  showBanner(newSighting.place);   // 알림 배너 띄우기

  // 폼과 임시 마커 정리하기
  tempMarker.setMap(null); // 임시 마커 지우기
  tempMarker = null;
  selectedLatLng = null;
  photoData = "";
  event.target.reset(); // 폼 입력칸 모두 비우기
  document.getElementById("date").value = today();
  document.getElementById("preview").style.display = "none";
  // (예전의 alert 창 대신 알림 배너가 떠요)
});
