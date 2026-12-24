(function () {
  'use strict';
  var API = window.PUCKERS_API || '', KEY = 'puckers_app_token';
  var HOME = '../', KAKAO = 'https://pf.kakao.com/_hxcnxin/chat';
  var root = document.getElementById('root'), toastEl = document.getElementById('toast');
  var data = null, admin = null, games = null, notices = [], pay = null, tab = 'home', adminTab = '대기', busy = false, installEvt = null, inBrowser = false, lastLoad = 0;

  var ICON = {
    home: '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>', cal: '<path d="M4 5h16v16H4zM4 10h16M8 2v5M16 2v5"/>',
    me: '<path d="M4 21v-9h4v9M10 21V4h4v17M16 21v-6h4v6"/>', game: '<path d="M5 3l9 15h6M19 3l-9 15H4"/>',
    more: '<path d="M4 6h16M4 12h16M4 18h16"/>', share: '<path d="M12 15V3M8 7l4-4 4 4M6 11H4v10h16V11h-2"/>', add: '<path d="M4 4h16v16H4zM12 8v8M8 12h8"/>'
  };
  function svg(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[n] + '</svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function md(d) { var p = d.split('-'); return Number(p[1]) + '월 ' + Number(p[2]) + '일'; }
  function toast(t) { toastEl.textContent = t; toastEl.className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.className = ''; }, 2600); }

  /* ---------- 서버 ---------- */
  function token() {
    var t = localStorage.getItem(KEY);
    if (!t) {
      t = Array.from(crypto.getRandomValues(new Uint8Array(32)), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      localStorage.setItem(KEY, t);
    }
    return t;
  }
  function call(action, body) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 30000);
    return fetch(API, {
      method: 'POST', redirect: 'follow', cache: 'no-store', signal: ctl.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action: action, token: token() }, body))
    }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r.ok) throw Object.assign(new Error(r.error), { code: r.error });
      return r;
    }).finally(function () { clearTimeout(timer); });
  }
  var MSG = {
    'bad-name': '이름을 두 글자 이상 적어 주세요.', 'bad-phone': '휴대폰 번호를 다시 확인해 주세요.',
    busy: '지금 신청이 몰려 있습니다. 잠시 뒤 다시 눌러 주세요.', self: '본인 권한은 여기서 끌 수 없습니다.',
    'bad-date': '지난 일정이거나 없는 일정입니다. 새로고침해 주세요.'
  };
  function why(e) { return MSG[e && e.code] || '연결이 되지 않았습니다. 인터넷을 확인하고 다시 눌러 주세요.'; }
  // 허용이 풀리면 받아 둔 내용을 모두 지우고 처음 화면으로 돌아간다.
  function lost(e) {
    if (!e || (e.code !== 'not-allowed' && e.code !== 'not-admin')) return false;
    data = admin = null; tab = 'home'; start(); return true;
  }
  function act(action, body, done) {
    if (busy) return;
    busy = true; root.setAttribute('aria-busy', 'true');
    root.querySelectorAll('[data-act]').forEach(function (b) { b.disabled = true; });
    call(action, body).then(function (r) { busy = false; done(r); }, function (e) {
      busy = false; if (!lost(e)) { draw(); toast(why(e)); }
    }).finally(function () { root.removeAttribute('aria-busy'); });
  }

  /* ---------- 설치, 신청, 대기 ---------- */
  function gate(h) { root.innerHTML = '<div class="gate"><img src="icons/192.png" alt="퍽커스 로고">' + h + '</div>'; scrollTo(0, 0); }
  function installed() { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; }

  function install() {
    var ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var kakao = /KAKAOTALK/i.test(ua), h = '<h1>퍽커스 어플 설치</h1>';
    if (kakao) {
      h += '<p>카카오톡 안에서는 설치가 되지 않습니다. 아래 버튼으로 인터넷 창을 열어 주세요.</p><div class="stack"><button class="btn" data-go="external">인터넷 창에서 열기</button></div>';
    } else if (ios) {
      h += '<p>사파리에서 세 번만 누르면 홈 화면에 어플이 생깁니다.</p><ol class="steps">' +
        '<li><i>1</i><span>화면의 <b>공유</b> ' + svg('share') + ' 버튼 누르기<br><small>안 보이면 <b>···</b> 버튼 안에 있습니다</small></span></li>' +
        '<li><i>2</i><span>아래로 내려 <b>홈 화면에 추가</b> ' + svg('add') + ' 누르기</span></li>' +
        '<li><i>3</i><span>오른쪽 위 <b>추가</b> 누르기</span></li></ol><p>그다음 홈 화면의 퍽커스 아이콘으로 열어 주세요.</p>';
    } else if (installEvt) {
      h += '<p>버튼을 누르면 홈 화면에 어플이 생깁니다.</p><div class="stack"><button class="btn" data-go="install">어플 설치하기</button></div>';
    } else {
      h += '<p>크롬이나 삼성 인터넷의 메뉴에서 <b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 눌러 주세요. 그다음 홈 화면의 퍽커스 아이콘으로 열어 주세요.</p>';
    }
    if (!kakao) h += '<div class="stack"><button class="btn text" data-go="browser">설치하지 않고 여기서 쓰기</button></div>';
    gate(h);
  }
  function askForm() {
    gate('<h1>사용 신청</h1><p>퍽커스 어플은 운영진이 허용한 사람만 쓸 수 있습니다.</p>' +
      '<form id="ask"><label>이름<input name="name" autocomplete="name" maxlength="20" required></label>' +
      '<label>휴대폰 번호<input name="phone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="16" placeholder="010-0000-0000" required></label>' +
      '<p class="err" role="alert"></p><button class="btn">신청 보내기</button>' +
      '<p class="small">이름과 번호는 회원이 맞는지 확인하는 데만 쓰고 운영진만 봅니다.</p></form>');
  }
  function waiting(s) {
    gate('<h1>' + esc(s.name) + ' 님, 신청이 들어갔습니다</h1><p>운영진이 허용하면 모든 기능이 열립니다. 운영진에게 아래 확인번호를 알려 주시면 더 빨리 확인됩니다.</p>' +
      '<div class="code"><span>확인번호</span><b class="num">' + esc(s.code) + '</b></div>' +
      '<div class="stack"><button class="btn" data-go="check">허용됐는지 확인</button><a class="btn line" href="' + KAKAO + '" target="_blank" rel="noopener">카카오톡으로 알리기</a></div>');
  }
  function start(quiet) {
    if (!installed() && !inBrowser) return install();
    if (!API) return gate('<h1>준비 중입니다</h1><p>곧 열립니다. 조금만 기다려 주세요.</p>');
    if (!quiet) gate('<h1>불러오는 중</h1><p>잠시만 기다려 주세요.</p>');
    return call('status').then(function (s) {
      if (s.status === 'allowed') return load();
      data = admin = null;
      if (s.status === 'waiting') { waiting(s); if (quiet) toast('아직 확인 중입니다.'); }
      else if (s.status === 'blocked') gate('<h1>사용할 수 없습니다</h1><p>이 기기는 어플 사용이 허용되지 않았습니다. 잘못된 것 같으면 운영진에게 문의해 주세요.</p><div class="stack"><a class="btn line" href="' + KAKAO + '" target="_blank" rel="noopener">카카오톡으로 문의</a></div>');
      else askForm();
    }).catch(function (e) {
      if (quiet) return toast(why(e));
      gate('<h1>연결이 되지 않았습니다</h1><p>' + esc(why(e)) + '</p><div class="stack"><button class="btn" data-go="retry">다시 연결</button></div>');
    });
  }
  function getJson(p) { return fetch(HOME + 'data/' + p, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(p); return r.json(); }); }
  function load() {
    return call('home').then(function (r) {
      data = r; lastLoad = Date.now(); draw();
      if (!games) {
        getJson('public_games.json').then(function (g) { games = g.games.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }); if (tab === 'games') draw(); }).catch(function () {});
        getJson('notices.json').then(function (n) { notices = n; if (tab === 'home') draw(); }).catch(function () {});
        getJson('payment.json').then(function (p) { pay = p; if (tab === 'more') draw(); }).catch(function () {});
      }
    });
  }

  /* ---------- 화면 ---------- */
  var TABS = [['home', '홈', 'home'], ['cal', '일정', 'cal'], ['me', '내 기록', 'me'], ['games', '경기', 'game'], ['more', '더보기', 'more']];
  var VIEW = { home: vHome, cal: vCal, me: vMe, games: vGames, more: vMore, admin: vAdmin };
  function draw() {
    if (!data) return;
    root.innerHTML = '<header class="top"><img src="icons/192.png" alt=""><h1>' + (tab === 'admin' ? '어플 관리' : '부산 퍽커스') + '</h1><button data-go="refresh">새로고침</button></header><main>' + VIEW[tab]() + '</main><nav class="tabs" aria-label="메뉴">' +
      TABS.map(function (t) { return '<button data-tab="' + t[0] + '"' + (tab === t[0] || (tab === 'admin' && t[0] === 'more') ? ' aria-current="page"' : '') + '>' + svg(t[2]) + t[1] + '</button>'; }).join('') + '</nav>';
  }
  function sec(t, h) { return '<section><h2>' + t + '</h2>' + h + '</section>'; }
  function upcoming() { return data.schedule.filter(function (s) { return s.date >= data.today; }); }
  function votes(s) {
    var r = s.rsvp;
    return '<div class="pair">' + ['참석', '불참'].map(function (a) {
      return '<button data-act="rsvp" data-date="' + s.date + '" data-answer="' + a + '" aria-pressed="' + (r.mine === a) + '">' + a + '</button>';
    }).join('') + '</div>' + (r.yes.length ? '<details class="names"><summary>참석 ' + r.yes.length + '명 보기</summary><p>' + r.yes.map(esc).join(', ') + '</p></details>' : '<p class="names">아직 참석한다고 답한 사람이 없습니다.</p>');
  }
  function vHome() {
    var m = data.months[0], now = m && m.ym === data.today.slice(0, 7) ? m : null, big, sub = '';
    if (!data.linked) { big = '<div class="big word"><b>환영합니다</b></div>'; sub = '회원 명단과 연결되면 남은 횟수가 보입니다. 운영진에게 말씀해 주세요.'; }
    else if (now && now.exempt) { big = '<div class="big word"><b>회비 면제</b></div>'; sub = '이번 달 출석 ' + (now.used || 0) + '회'; }
    else if (now && now.remaining !== null) { big = '<div class="big"><b class="num">' + now.remaining + '</b><span>회 남음</span></div>'; sub = '이번 달 구입 ' + now.purchased + '회, 출석 ' + now.used + '회'; }
    else { big = '<div class="big word"><b>기록 없음</b></div>'; sub = '이번 달 회비 기록이 아직 없습니다.'; }
    var h = '<div class="score"><p class="who">' + esc(data.name) + (data.back && data.back !== '0' ? ' #' + esc(data.back) : '') + '</p>' + big + '<p class="sub">' + sub + '</p></div>';
    if (data.admin && data.waiting) h += '<button class="alert" data-tab="admin"><span>사용 신청 ' + data.waiting + '명이 기다립니다</span><span>확인하기</span></button>';
    var n = upcoming()[0];
    h += sec('다음 훈련', n ? '<div class="card next"><h3>' + md(n.date) + ' (' + n.weekday + ') ' + esc(n.time) + '</h3><p>' + esc(n.place) + ', ' + esc(n.title) + '</p>' + votes(n) + '</div>' : '<div class="empty">등록된 다음 훈련이 없습니다. 새 일정이 올라오면 여기에 보입니다.</div>');
    if (data.notices.length) h += sec('회원 공지', data.notices.slice(0, 5).map(function (x) { return '<div class="card"><h3>' + esc(x.title) + '</h3><p>' + md(x.date) + '</p><p class="pre">' + esc(x.body) + '</p></div>'; }).join(''));
    if (notices.length) h += sec('홈페이지 공지', notices.slice(0, 3).map(function (x) { return '<div class="card"><h3>' + esc(x.title) + '</h3><p>' + esc(x.summary) + '</p></div>'; }).join(''));
    return h;
  }
  function vCal() {
    var by = {};
    data.schedule.forEach(function (s) { (by[s.date.slice(0, 7)] = by[s.date.slice(0, 7)] || []).push(s); });
    return Object.keys(by).map(function (k) {
      var past = by[k].filter(function (s) { return s.date < data.today; }), next = by[k].filter(function (s) { return s.date >= data.today; });
      return sec(Number(k.slice(5)) + '월 일정', next.concat(past.reverse()).map(function (s) {
        return '<div class="card day' + (s.date < data.today ? ' past' : '') + '"><div class="d"><b class="num">' + Number(s.date.slice(8)) + '</b>' + s.weekday + '</div><div><h3>' + esc(s.title) + '</h3><p>' + esc(s.time) + '<br>' + esc(s.place) + '</p>' + (s.date < data.today ? '' : votes(s)) + '</div></div>';
      }).join(''));
    }).join('') || '<section class="empty">등록된 일정이 없습니다.</section>';
  }
  function vMe() {
    if (!data.linked) return '<section class="empty">아직 회원 명단과 연결되지 않아 기록을 볼 수 없습니다. 운영진에게 말씀해 주세요.</section>';
    if (!data.months.length) return '<section class="empty">아직 기록이 없습니다.</section>';
    function v(x) { return x === null ? '-' : x + '회'; }
    return data.months.map(function (m) {
      return sec(m.ym.slice(0, 4) + '년 ' + Number(m.ym.slice(5)) + '월', '<div class="card"><div class="mon" style="margin-top:0"><div><span>구입</span><b class="num">' + (m.exempt ? '면제' : v(m.purchased)) + '</b></div><div><span>출석</span><b class="num">' + v(m.used) + '</b></div><div><span>남은 횟수</span><b class="num">' + (m.exempt ? '면제' : v(m.remaining)) + '</b></div></div>' +
        (m.dates.length ? '<div class="dates num">' + m.dates.map(function (d) { return '<span>' + Number(d.slice(8)) + '일</span>'; }).join('') + '</div>' : m.used === null ? '<p style="margin-top:12px">이 달은 출석 날짜 기록이 없습니다.</p>' : '') + '</div>');
    }).join('');
  }
  function vGames() {
    if (!games) return '<section class="empty">경기 기록을 불러오는 중입니다.</section>';
    var c = { '승': 0, '무': 0, '패': 0 };
    games.forEach(function (g) { if (g.res in c) c[g.res]++; });
    return sec('대외 경기 ' + games.length + '경기', '<div class="card"><div class="mon" style="margin-top:0">' + Object.keys(c).map(function (k) { return '<div><span>' + k + '</span><b class="num">' + c[k] + '</b></div>'; }).join('') + '</div></div>') +
      sec('경기 기록', games.map(function (g) {
        return '<div class="card game"><div class="res ' + ({ '승': 'w', '패': 'l' }[g.res] || '') + '">' + esc(g.res) + '</div><div><h3>' + esc(g.opp) + '</h3><p>' + esc(g.date.replace(/-/g, '. ')) + '<br>' + esc(g.venue) + '</p></div><div class="s num">' + (g.gf == null ? '' : g.gf + ' : ' + g.ga) + '</div></div>';
      }).join(''));
  }
  function link(t, sub, href) { return '<a class="row" target="_blank" rel="noopener" href="' + esc(href) + '">' + t + '<span>' + sub + '</span></a>'; }
  function vMore() {
    var h = data.admin ? sec('운영진', '<button class="row" data-tab="admin">사용 허용 관리<span>' + (data.waiting ? '대기 ' + data.waiting + '명' : '대기 없음') + '</span></button>') : '';
    if (pay) {
      var a = pay.accounts.membership, p = pay.prices.membership, won = function (n) { return Number(n).toLocaleString('ko-KR') + '원'; };
      h += sec('회비 안내', '<div class="card"><h3>' + esc(a.bank) + ' ' + esc(a.number) + '</h3><p>예금주 ' + esc(a.holder) + '. 매월 1일부터 5일까지 입금해 주세요.</p><div class="mon"><div><span>월 4회</span><b style="font-size:16px">' + won(p.monthly4) + '</b></div><div><span>월 8회</span><b style="font-size:16px">' + won(p.monthly8) + '</b></div><div><span>월 12회</span><b style="font-size:16px">' + won(p.monthly12) + '</b></div></div><div class="acts"><button class="btn" data-go="copy" data-text="' + esc(a.bank + ' ' + a.number) + '">계좌번호 복사</button></div></div>');
    }
    return h + sec('홈페이지 바로가기', link('유니폼 주문', 'SHOP', HOME + '#shop') + link('장비 대여와 보관', 'RENTAL', HOME + '#gear') + link('원데이클래스', '지인에게 소개', HOME + '#oneday') + link('하키 규칙', 'RULES', HOME + '#hockey-rules') + link('오시는 길', '동래, 북구', HOME + '#facilities') + link('카카오톡 문의', '운영진에게', KAKAO));
  }

  /* ---------- 관리자 ---------- */
  function vAdmin() {
    if (!admin) return '<section class="empty">불러오는 중입니다.</section>';
    var cnt = function (s) { return admin.users.filter(function (u) { return u.status === s; }).length; };
    var h = '<div class="seg">' + ['대기', '허용', '차단', '공지'].map(function (s) { return '<button data-seg="' + s + '" aria-pressed="' + (adminTab === s) + '">' + s + (s === '공지' ? '' : ' ' + cnt(s)) + '</button>'; }).join('') + '</div>';
    if (adminTab === '공지') {
      return h + sec('회원 공지 쓰기', '<form class="card" id="notice"><label class="field" style="margin-top:0">제목<input name="title" maxlength="60" required></label><label class="field">내용<textarea name="body" rows="4" maxlength="2000"></textarea></label><div class="acts"><button class="btn" data-act="none">공지 올리기</button></div></form>') +
        (data.notices.length ? sec('올린 공지', data.notices.map(function (n) { return '<div class="card"><h3>' + esc(n.title) + '</h3><p>' + md(n.date) + '</p><div class="acts"><button class="btn line danger" data-act="noticeDelete" data-id="' + n.id + '">공지 삭제</button></div></div>'; }).join('')) : '');
    }
    var list = admin.users.filter(function (u) { return u.status === adminTab; });
    if (!list.length) return h + '<section class="empty">' + { '대기': '기다리는 신청이 없습니다.', '허용': '아직 허용한 사람이 없습니다.', '차단': '차단한 사람이 없습니다.' }[adminTab] + '</section>';
    return h + '<section>' + list.map(person).join('') + '</section>';
  }
  var MATCH = { both: ['ok', '회원 명단과 일치'], inactive: ['no', '지금은 활동 회원이 아님'], name: ['no', '이름은 있으나 번호가 다름'], none: ['no', '회원 명단에 없음'] };
  function person(u) {
    var me = u.id === admin.me, m = MATCH[u.match], btn = function (t, st, cls) { return '<button class="btn ' + cls + '" data-act="set" data-status="' + st + '">' + t + '</button>'; };
    return '<div class="card" data-user="' + u.id + '"><h3>' + esc(u.name) + (me ? ' (나)' : '') + '</h3><p class="num">' + esc(u.phone) + '<br>확인번호 ' + esc(u.code) + ', ' + esc(u.at) + ' 신청</p><p style="margin-top:8px"><span class="tag ' + m[0] + '">' + m[1] + '</span></p>' +
      '<label class="field">연결할 회원<select name="memberId"><option value="">연결 안 함</option>' + admin.members.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === u.memberId ? ' selected' : '') + '>' + esc(x.name) + (x.back ? ' #' + esc(x.back) : '') + '</option>'; }).join('') + '</select></label>' +
      (me ? '' : '<label class="field">권한<select name="role">' + ['회원', '관리자'].map(function (r) { return '<option' + (r === u.role ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></label>') +
      '<div class="acts">' + (u.status === '허용' ? btn('바꾼 내용 저장', '허용', '') + (me ? '' : btn('차단', '차단', 'line danger')) : btn('허용', '허용', '') + (u.status === '대기' ? btn('차단', '차단', 'line danger') : '')) + '</div></div>';
  }
  function openAdmin() { admin = null; draw(); act('admin.list', {}, gotAdmin); }
  function gotAdmin(r) { admin = r; data.waiting = r.users.filter(function (u) { return u.status === '대기'; }).length; draw(); }

  /* ---------- 누르기 ---------- */
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var d = b.dataset;
    if (d.tab) { if (busy) return; tab = d.tab; scrollTo(0, 0); return tab === 'admin' ? openAdmin() : draw(); }
    if (d.seg) { adminTab = d.seg; return draw(); }
    if (d.go === 'browser') { inBrowser = true; return start(); }
    if (d.go === 'external') { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); return; }
    if (d.go === 'install') { installEvt.prompt(); return; }
    if (d.go === 'retry') return start();
    if (d.go === 'check') return start(true);
    if (d.go === 'refresh') return tab === 'admin' ? openAdmin() : refresh(true);
    if (d.go === 'copy') return navigator.clipboard.writeText(d.text).then(function () { toast('계좌번호를 복사했습니다.'); }, function () { toast('복사가 되지 않았습니다. 번호를 길게 눌러 복사해 주세요.'); });
    if (d.act === 'rsvp') {
      var on = b.getAttribute('aria-pressed') === 'true';
      return act('rsvp', { date: d.date, answer: on ? '' : d.answer }, function (r) { data = r; draw(); toast(on ? '응답을 지웠습니다.' : d.answer + '으로 저장했습니다.'); });
    }
    if (d.act === 'set') {
      var c = b.closest('[data-user]'), role = c.querySelector('[name=role]'), name = c.querySelector('h3').textContent;
      if (d.status === '차단' && !confirm(name + ' 님의 어플 사용을 막을까요?')) return;
      return act('admin.set', { id: Number(c.dataset.user), status: d.status, role: role ? role.value : '관리자', memberId: c.querySelector('[name=memberId]').value }, function (r) { gotAdmin(r); toast(name + ' 님을 ' + d.status + '했습니다.'); });
    }
    if (d.act === 'noticeDelete' && confirm('이 공지를 삭제할까요?')) return act('admin.noticeDelete', { id: Number(d.id) }, function (r) { data.notices = r.notices; draw(); toast('공지를 삭제했습니다.'); });
  });
  root.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    if (f.id === 'notice') return act('admin.notice', { title: f.title.value, body: f.body.value }, function (r) { data.notices = r.notices; draw(); toast('공지를 올렸습니다.'); });
    if (busy) return;
    var err = f.querySelector('.err'), btn = f.querySelector('button');
    busy = true; btn.disabled = true; btn.textContent = '보내는 중'; err.textContent = '';
    call('request', { name: f.elements.name.value, phone: f.elements.phone.value }).then(function (s) { busy = false; return s.status === 'waiting' ? waiting(s) : start(); })
      .catch(function (x) { busy = false; btn.disabled = false; btn.textContent = '신청 보내기'; err.textContent = why(x); });
  });
  function refresh(say) {
    if (busy || !data) return;
    load().then(function () { if (say) toast('새로 불러왔습니다.'); }).catch(function (e) { if (!lost(e) && say) toast(why(e)); });
  }
  // 다시 열 때마다 허용 여부를 새로 확인한다.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && data && tab !== 'admin' && Date.now() - lastLoad > 60000) refresh();
  });
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; if (!installed() && !inBrowser) install(); });
  addEventListener('appinstalled', function () { gate('<h1>설치됐습니다</h1><p>홈 화면의 퍽커스 아이콘으로 열어 주세요.</p>'); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  start();
})();
