# UCS Admin 퍼블리싱 인수인계

[좌측 트리형](https://richosj.github.io/ucsadmin-demo/) · [상단 드롭다운형](https://richosj.github.io/ucsadmin-demo/top.html) · [로그인](https://richosj.github.io/ucsadmin-demo/login.html) · [컴포넌트 가이드](https://richosj.github.io/ucsadmin-demo/guide.html)

소스는 [ucsadmin](https://github.com/richosj/ucsadmin)에, 빌드 결과는 [ucsadmin-demo](https://github.com/richosj/ucsadmin-demo)에 있습니다. GitHub Pages는 ucsadmin-demo 저장소의 main 브랜치에서 배포합니다.

Vite 기반 다중 페이지 프로젝트입니다. 페이지 구조는 HTML로 작성하고, 공통 조각은 Vite에서 합칩니다. SCSS와 바닐라 JavaScript를 사용합니다.

## 실행

Node.js 20.19.0과 npm 10.8.2에서 확인했습니다. package.json이 있는 폴더에서 실행하세요.

```sh
npm ci
npm run dev
```

터미널에 표시되는 로컬 주소로 접속합니다. 기본 주소는 [대시보드](http://localhost:5173/), [로그인](http://localhost:5173/login.html), [컴포넌트 가이드](http://localhost:5173/guide.html)입니다. 모듈과 웹 스토리지 사용을 위해 HTTP 서버로 열어 주세요.

- 체험 계정은 `admin` / `admin1234`입니다. 로그인 화면에서 **자동 입력**을 누를 수 있습니다.
- 처음 루트 주소 또는 top.html로 접속할 때는 대시보드를 바로 확인할 수 있습니다. 로그인 페이지를 먼저 열거나 로그아웃한 뒤에는 로그인 절차를 거칩니다.
- 브라우저 탭별 로그인 시간은 기본 30분입니다. 우측 상단 **연장**을 누르면 설정된 시간으로 돌아갑니다.
- 데모 변경 사항은 해당 브라우저의 localStorage에 남고, 공지 첨부파일과 메인 팝업 데이터는 IndexedDB에 저장됩니다. 별도 시크릿 창에서 새 데이터로 확인할 수 있습니다.
- 화면 시연용입니다. 실제 개인정보나 운영용 비밀번호를 입력하지 마세요.

## 빌드와 검증

[KRDS 적용 범위와 웹 접근성 점검 기록](ACCESSIBILITY.md)에서 화면별 개선 사항, 자동 검사 방법, 실제 서비스 적용 시 추가로 확인할 항목을 볼 수 있습니다.

```sh
npm run build
npm run preview
npm test
```

`dist/` 아래에 독립 HTML 28개와 정적 자산이 생성됩니다. 정적 웹 서버의 하위 경로에도 배치할 수 있도록 상대 경로를 사용합니다. 편집할 때는 `src/`를 수정하고 다시 빌드하세요.

테스트는 빌드 결과를 4188 포트에서 실행합니다. Windows에서 기본 브라우저는 Edge입니다. 다른 OS에서 Playwright 브라우저가 없으면 `npx playwright install chromium` 실행 후 테스트하세요.

## 화면 목록

| 파일 | 기능 |
| --- | --- |
| src/index.html | 좌측 트리형 대시보드. 요약 지표, 방문·기기 통계, 최근 문의·공지, 문의 처리율, 권한별 바로가기, 최근 활동 |
| src/top.html | 상단 드롭다운형 대시보드. 같은 본문과 메뉴를 사용 |
| src/login.html | 로그인, 아이디 저장, 비밀번호 표시, 입력 오류 |
| src/members.html | 회원 검색, 상태 필터, 엑셀·CSV |
| src/member-read.html · member-write.html · member-edit.html | 회원 상세, 삭제, 등록, 수정 |
| src/notices.html | 공지사항 검색, 중요 여부 필터, 엑셀·CSV |
| src/notice-read.html | 공지 상세, 첨부 다운로드, 이전·다음 글, 삭제 |
| src/notice-write.html · notice-edit.html | 공지 등록·수정, 서식 편집기, 첨부 및 미리보기 |
| [src/popups.html](https://richosj.github.io/ucsadmin-demo/popups.html) | 콘텐츠 관리 → 메인 팝업 관리. 상태·제목·파일명 검색, 노출 전환, 엑셀·CSV |
| src/popup-write.html · popup-edit.html · popup-read.html | 이미지 등록·수정, 기간 설정, 상세 및 미리보기, 삭제 |
| src/inquiries.html | 문의 검색, 미답변 필터, 엑셀·CSV |
| src/inquiry-read.html · inquiry-reply.html | 문의 내용과 답변 조회, 답변 등록·수정, 문의 삭제 |
| src/statistics.html | 최근 7·14·30일 차트, 통계 표, 엑셀·CSV |
| src/admins.html | 관리자 계정 검색, 엑셀·CSV |
| src/admin-read.html · admin-write.html · admin-edit.html | 관리자 정보 조회, 계정 등록·수정·삭제 및 권한 설정 |
| src/logs.html | 최근 활동 500건 조회 및 검색 |
| src/settings.html | 시스템 이름, 로그인 유지 시간, 문의 알림 |
| src/profile.html | 로그인한 관리자 이름과 이메일 수정 |
| [src/menus.html](https://richosj.github.io/ucsadmin-demo/menus.html) | 시스템 관리 → 포털 메뉴 관리. 최고관리자 전용 메뉴 및 권한 관리 시연 |
| src/guide.html | 컴포넌트 예제 18개, 분류와 클래스 검색, HTML 보기·복사 |

목록의 이름 또는 제목을 누르면 상세 페이지로 이동합니다. 등록과 수정은 별도 HTML을 사용하고, 삭제 확인은 상세 화면 안에서 진행합니다. 상세에서 목록으로 돌아올 때 검색 조건과 페이지 번호를 유지합니다. 최고관리자는 모든 메뉴, 운영관리자는 회원 및 콘텐츠 관련 기능, 조회 전용 관리자는 목록 조회 및 엑셀·CSV 다운로드를 시연할 수 있습니다. 기본 체험 계정의 아이디·비밀번호·권한·상태는 고정했습니다.

## 메인 팝업 관리

**콘텐츠 관리 → 메인 팝업 관리**에서 포털 메인용 이미지와 노출 정보를 관리합니다. 실제 포털에 게시하거나 별도 창을 열지 않습니다.

- 등록과 수정에서 JPG, PNG, GIF, WebP 이미지 한 장(최대 5MB)을 선택하거나 끌어 놓습니다. 이미지와 해상도는 화면 안에 표시됩니다. 제목과 대체 텍스트는 필수이며 연결 주소는 선택입니다.
- 노출을 켜면 브라우저 현지 시각을 기준으로 시작 전에는 예약, 기간 안에는 노출 중, 기간이 지나면 종료로 표시합니다. 종료 시각의 마지막 분까지 포함합니다. 노출을 끄면 기간과 관계없이 비노출입니다.
- 전체 목록에서 손잡이를 끌거나 위·아래 버튼을 눌러 노출 순서를 바꿀 수 있습니다. 새 팝업은 첫 번째에 추가되며, 페이지 경계에서는 화살표 버튼으로 다음 페이지나 이전 페이지로 이동합니다. 검색 조건을 초기화하면 순서를 바꿀 수 있습니다. 엑셀과 CSV에도 전체 목록 기준의 순서가 표시됩니다.
- 순서 변경과 목록 스위치 조작은 즉시 저장됩니다. 조회 전용 계정은 미리보기와 내보내기를 할 수 있습니다. 등록·수정·삭제와 노출 변경은 최고관리자와 운영관리자가 할 수 있습니다.
- [저장 모듈](src/js/popup-store.js)은 IndexedDB의 `ucs.popups`에 이미지와 설정을 함께 저장합니다. 첫 실행 때만 예시 4건을 만들고, 다른 탭에서 먼저 변경한 항목의 덮어쓰기를 막습니다.

## 포털 메뉴 관리 시연

최고관리자로 로그인한 뒤 좌측형 또는 상단형에서 **시스템 관리 → [포털 메뉴 관리](https://richosj.github.io/ucsadmin-demo/menus.html)**를 선택합니다. [포털 메뉴 예시](src/js/portal-model.js) 23개를 사용하며 변경 결과는 브라우저의 `ucs.demo.portalMenus`에만 저장합니다. 메뉴와 권한 설정은 실제 포털이나 관리자 내비게이션, 관리자 계정에 영향을 주지 않습니다.

- 손잡이를 잡아 행 위쪽이나 아래쪽에 놓으면 순서가 바뀌고, 가운데에 놓으면 하위 메뉴가 됩니다. 같은 행에서 좌우로 끌거나 이동 버튼으로도 단계를 바꿀 수 있습니다. 이동은 즉시 저장되며 마지막 작업은 되돌릴 수 있습니다.
- 비회원, 일반회원, 기업회원, 기관회원별로 노출·조회·등록·수정·삭제를 설정합니다. 권한은 저장을 누르면 반영됩니다. 상위 메뉴의 노출 제한이 하위 메뉴에 우선하며 하위 메뉴 일괄 적용은 확인 후 기존 설정을 덮어씁니다.

## 메뉴 배치와 단계 추가

- 대시보드에서 **좌측형**과 **상단형** 버튼으로 두 HTML 사이를 이동합니다. 다른 화면에서는 작성 중인 입력을 유지한 채 배치만 전환합니다. 선택한 배치와 펼친 항목은 탭별로 기억합니다. 900px 이하에서는 두 배치 모두 상단에 주 메뉴를 항상 표시합니다. 계정 메뉴에서 데스크톱 배치를 바꿀 수 있습니다.
- [공통 메뉴](src/includes/sidebar.html) 하나에서 두 배치를 수정합니다. 최상위는 링크 또는 펼침 버튼으로 구성합니다. 버튼의 `aria-controls`에는 같은 항목의 하위 목록 ID를 지정하고, `aria-expanded="false"`인 하위 목록에는 `hidden`을 붙입니다. 최상위 그룹에는 제목과 목록을 담는 `.nav-panel`을 두고, 그 아래는 중첩된 `ul`을 사용합니다.
- 3단계는 회원 관리 → 상태별 조회 → 휴면 회원에서, 4단계는 시스템 관리 → 활동 이력 → 접속 이력 → 로그인 이력에서 확인할 수 있습니다. [KRDS 메인 메뉴 지침](https://www.krds.go.kr/html/site/component/component_03_02.html)은 최대 3수준을 권장합니다. 4단계는 내부 관리자용 확장 예시입니다. 상단에는 드롭다운 하나만 열고, 깊은 단계는 같은 영역 안에서 펼칩니다.
- [메뉴 동작](src/js/navigation.js)과 [메뉴 스타일](src/scss/_navigation.scss)을 분리했습니다. `data-edit`는 편집 가능 계정, `data-super`는 최고관리자용 항목입니다. 메뉴를 숨길 때는 해당 `li`에 표시합니다. 접근 권한은 실제 서비스의 서버에서도 검증해야 합니다.
- 공통 본문은 [dashboard.html](src/includes/dashboard.html)과 [work-overview.html](src/includes/work-overview.html)입니다. 첫 실행 시 공지 18건, 문의 27건, 활동 이력 43건을 생성한 뒤 체험 로그인부터 새 이력을 남깁니다. 기존 브라우저에서 작성한 데이터는 그대로 두므로 새 예시는 별도 시크릿 창에서 볼 수 있습니다.

## 페이지 추가와 include

`src/` 바로 아래에 HTML 파일을 만들면 다음 빌드부터 자동으로 포함됩니다. `vite.config.js`의 `ucs-html-include` 플러그인이 `transformIndexHtml` 단계에서 공통 조각과 중첩 include를 처리합니다. 개발 서버에서도 같은 규칙을 사용합니다.

```html
<!doctype html>
<html lang="ko">
<head>
  <include src="head.html"></include>
  <title>새 화면</title>
</head>
<body data-page="{{page}}">
  <include src="header.html"></include>
  <main id="content">
    <div class="page-head"><h1>{{title}}</h1></div>
    <section class="panel"><h2>목록</h2></section>
  </main>
  <include src="common.html"></include>
</body>
</html>
```

- include 파일은 `src/includes/`에 둡니다. 파일명은 영문, 숫자, 밑줄, 하이픈과 확장자 .html을 사용합니다.
- `{{page}}`는 확장자를 제외한 파일명이고 `{{title}}`은 페이지의 title 요소 내용입니다.
- `header.html`에는 `masthead.html`, `brand.html`, `sidebar.html`이 포함됩니다. 로그인도 같은 [마스트헤드](src/includes/masthead.html)를 불러옵니다. 공통 알림과 확인 대화상자는 `common.html`에 있습니다.
- 공식 누리집 안내에는 데모임을 알리는 ‘예시’ 표시가 있습니다. 실제 서비스에 적용하기 전에 운영 기관과 안내 문구 및 사용 여부를 확인하세요. 펼침 동작은 `src/js/common.js`의 `setupMasthead`, 스타일은 `src/scss/_masthead.scss`에서 관리합니다.
- 사이드바 링크를 `<a href="./sample.html" data-nav>새 화면</a>` 형식으로 추가하면 해당 화면에서 aria-current 속성이 지정됩니다.
- `src/scss/style.scss`에서 KRDS 공식 스타일을 불러온 뒤 기본, 레이아웃, 대시보드, 관리 화면 스타일을 순서대로 합칩니다.
- `src/js/common.js`에서 공통 메뉴, 알림, 세션 타이머, Lucide 아이콘을 초기화합니다. 아이콘을 추가할 때 import와 createIcons 목록에 등록하세요.
- 목록 열은 HTML의 `th[data-key]`, 상세 필드는 폼의 `name` 속성으로 데이터와 연결합니다. `src/js/list.js`에서 검색과 페이징을, `src/js/exports.js`에서 엑셀과 CSV 내보내기를 처리합니다.

## 공지사항 및 문의 연동

- 목록에서 `notice-read.html?id=6`과 같은 주소로 연결합니다. 공지 등록은 `notice-write.html`, 수정은 `notice-edit.html?id=6`입니다. 공통 폼은 `src/includes/notice-form.html`입니다.
- `js/notice.js`에서 공지 CRUD와 미리보기를 처리합니다. `js/record.js`는 회원, 관리자, 문의의 조회와 편집을 처리합니다. 
- 공지 본문과 문의 답변은 `includes/rich-editor.html`과 `js/editor.js`를 사용합니다. Quill의 서식 데이터 배열을 각각 `delta`, `replyDelta` 필드에, 검색용 일반 텍스트를 `body`, `reply` 필드에 저장합니다. 최대 10,000자입니다.
- `js/notice-files.js`는 공지당 최대 5개, 파일당 10MB까지 첨부하도록 설정했습니다. 운영 연동 시 IndexedDB를 파일 업로드·다운로드·삭제 API로 교체하고 서버가 첨부 권한과 파일 제한을 검증해야 합니다.
- 다운로드에는 조회 조건에 맞는 모든 행이 포함됩니다. `bindDownloads(파일명, 행을 반환하는 함수)`의 첫 번째 행이 열 제목입니다. 공지 내보내기에는 서식이 없는 본문과 첨부파일 이름이 들어갑니다.

## 운영 연동 범위

| 위치 | 교체할 부분 |
| --- | --- |
| js/seed.js, js/store.js | 브라우저 샘플 저장소와 최초 체험 진입을 제거하고 서버 데이터 및 세션 API 연결 |
| js/login.js, login.html | 데모 계정과 자동 입력 제거, 인증 API 및 실패 응답 처리 |
| js/common.js | 세션 만료와 연장, 로그아웃, 미답변 알림을 서버 상태와 연결 |
| js/popup-store.js | 이미지 저장·삭제 API 연결, 권한과 파일 검증, 게시 시간대 및 동시 수정 처리 |
| js/list.js, js/notice.js, js/record.js, js/preferences.js | 서버 검색·페이징·저장·삭제와 오류 응답, 권한별 동작 연결 |
| js/dashboard.js, includes/metrics.html, includes/charts.html | 예시 방문 통계, 기기 비율, 전일 기준값을 집계 API로 교체 |

현재 로그인과 권한 표시는 화면 시연용입니다. 실제 서비스에서는 서버가 요청별 접근 권한과 세션을 검증하고 변경 내역을 기록해야 합니다. 이 프로젝트에는 운영 서버나 DB가 포함되지 않습니다.

## 출처

- 행정안전부 [대한민국 디자인 시스템 KRDS](https://www.krds.go.kr/) 및 [KRDS HTML Component Kit](https://github.com/KRDS-uiux/krds-uiux) 1.1.0의 디자인 토큰, 원형 태극 심벌(`ico_logo_krds.svg`에서 심벌만 사용), Pretendard GOV 글꼴, 버튼, 입력, 선택, 배지, 표, 아코디언 등을 사용했습니다. 공식 마크업 예시는 `node_modules/krds-uiux/html/code/`에 있습니다.
- 아이콘은 [Lucide](https://lucide.dev/)를 사용했습니다. 출처 자료는 `src/public/licenses/`에 포함되어 있습니다.
- 서식 편집기에는 [Quill](https://quilljs.com/), 엑셀 다운로드에는 [write-excel-file](https://www.npmjs.com/package/write-excel-file)을 사용했습니다. 두 기능은 관리자 화면용 확장 예제입니다.
