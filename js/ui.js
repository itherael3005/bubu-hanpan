// 부부 한 판 — 화면. 상태는 BB.start/act가 바꾸고, 여기서는 그리기와 저장만 한다.
(function () {
  'use strict';
  var KEY = 'bubu1';
  var $ = function (id) { return document.getElementById(id); };
  var app = $('app'), top = $('top'), main = $('main'), foot = $('foot');
  var M = BB.MODES, S = null, D = load(), tmp = {};

  function load() {
    var d = null; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    d = d || {}; d.names = d.names || ['나', '당신']; d.recent = d.recent || []; d.rec = d.rec || { w: [0, 0], tie: 0 }; d.game = d.game || null; d.kids = d.kids ? 1 : 0;
    return d;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* 저장 못 해도 판은 계속 */ } }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var J = function (w, p) { return esc(BB.josa(w, p)); };
  var N = function (i) { return esc(S.names[i]); };

  var ICONS = {
    1: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>',
    2: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h16M4 15h16"/><circle cx="9" cy="9" r="2.2" fill="currentColor"/><circle cx="15" cy="15" r="2.2" fill="currentColor"/></svg>',
    3: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v16M5 8h14l-2.5 5h-3L5 8zM7 20h10"/></svg>',
    0: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.3 5.7L20 11l-5.7 2.3L12 19l-2.3-5.7L4 11l5.7-2.3z"/></svg>',
    chev: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    hero: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="12" height="15" rx="3"/><path d="M15 8h3a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9"/><path d="M7.5 11.5c.8-1 2.2-1 3 0 .8 1 0 2.5-1.5 3.5-1.5-1-2.3-2.5-1.5-3.5z"/></svg>',
    lock: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="18" rx="3"/><path d="M10 17h4"/><path d="M9.5 10.5V9a2.5 2.5 0 0 1 5 0v1.5"/><rect x="9" y="10.5" width="6" height="4.5" rx="1"/></svg>'
  };

  function header() {
    if (!S) { top.innerHTML = ''; return; }
    var c = BB.card(S) || {}, m = S.step.t === 'end' ? S.mode : c.m;
    app.className = 'm' + (m || 0);
    var pips = '';
    for (var i = 0; i < S.deck.length; i++) pips += '<i class="pip ' + (i < S.idx || S.step.t === 'end' ? 'done' : (i === S.idx ? 'on' : '')) + '"></i>';
    top.innerHTML = '<span class="chip">' + (S.step.t === 'end' ? '결과' : (S.idx >= BB.PER_GAME ? '결승 카드' + (S.tb > 1 ? ' ' + S.tb : '') : M[c.m].name + ' ' + (S.idx + 1) + '/' + BB.PER_GAME)) + '</span>' +
      '<span class="sc">' + N(0) + ' <b>' + S.pts[0] + '</b> · ' + N(1) + ' <b>' + S.pts[1] + '</b></span>' +
      '<button class="home" data-a="home" aria-label="처음으로">처음</button>';
    var old = document.querySelector('.pips'); if (old) old.remove();
    if (S.step.t !== 'end') top.insertAdjacentHTML('afterend', '<div class="pips">' + pips + '</div>');
  }

  function render() {
    tmp = {};
    var old = document.querySelector('.pips'); if (old) old.remove();
    if (!S) return home();
    header();
    var st = S.step, c = BB.card(S);
    main.scrollTop = 0;
    if (st.t === 'pass') return pass(st);
    if (st.t === 'pick' || st.t === 'guess') return choose(st, c);
    if (st.t === 'num') return num(st, c);
    if (st.t === 'self') return self(st, c);
    if (st.t === 'judge') return judge(c);
    if (st.t === 'end') return end();
  }

  function home() {
    app.className = 'm0'; top.innerHTML = '';
    var r = D.rec, has = D.game && D.game.step && D.game.step.t !== 'end';
    var modes = [1, 2, 3, 0].map(function (k) {
      var col = k ? 'var(--m' + k + ')' : 'var(--m0)';
      return '<button class="mode" data-a="mode" data-v="' + k + '"><span class="dot" style="color:' + col + '">' + ICONS[k] + '</span><div class="mbody"><b>' + M[k].name + '</b><span>' + M[k].how + '</span></div><span class="chev">' + ICONS.chev + '</span></button>';
    }).join('');
    main.innerHTML = '<div class="logo"><div class="hero-ico">' + ICONS.hero + '</div><span class="stamp">폰 하나 · 둘이서</span><h1>부부 한 판</h1><div class="sub">한 판에 카드 7장. 끝나면 누가 상대를 더 잘 아는지 나온다.<br>진 사람은 벌칙 카드.</div></div>' +
      '<div class="card"><div class="names"><label>첫째 사람<input id="n0" maxlength="6" value="' + esc(D.names[0]) + '"></label><label>둘째 사람<input id="n1" maxlength="6" value="' + esc(D.names[1]) + '"></label></div>' +
      '<button class="kids' + (D.kids ? ' on' : '') + '" data-a="kids" aria-pressed="' + (D.kids ? 'true' : 'false') + '"><i>' + (D.kids ? '✓' : '') + '</i><span>우리 집에 아이가 있다 <small>육아 카드 넣기</small></span></button></div>' +
      (has ? '<button class="mode cont" data-a="cont"><span class="dot" style="color:var(--m0)">▶</span><div class="mbody"><b>하던 판 이어 하기</b><span>' + M[D.game.mode].name + ' · ' + (D.game.idx + 1) + '번째 카드</span></div><span class="chev">' + ICONS.chev + '</span></button>' : '') +
      '<div class="modes">' + modes + '</div>' +
      '<div class="rec">지금까지 ' + esc(D.names[0]) + ' ' + r.w[0] + '승 · ' + esc(D.names[1]) + ' ' + r.w[1] + '승 · 비김 ' + r.tie + '</div>';
    foot.innerHTML = '';
  }

  function pass(st) {
    var o = 1 - st.to, what = { pick: '몰래 고를 차례', guess: '맞힐 차례', num: '숫자를 넣을 차례', self: '적을 차례' }[st.next];
    main.innerHTML = '<div class="pass"><div class="shield">' + ICONS.lock + '</div><div class="big"><b>' + N(st.to) + '</b>에게<br>폰을 넘겨 주세요</div>' +
      '<div class="warn">넘겨 준 사람은 화면을 보지 마세요</div><div class="sub">' + (S.idx >= BB.PER_GAME && st.next === 'self' && st.to === BB.lead(S) ? '동점이라 결승 카드 한 장 더! 짐작이 더 가까운 쪽이 이깁니다.<br>' : '') + N(st.to) + '의 ' + what + '입니다.</div></div>';
    foot.innerHTML = '<button class="btn pri" data-a="ok">' + N(st.to) + '입니다, 받았어요</button>';
  }

  function qcard(c, extra) {
    return '<div class="card"><span class="tag">' + M[c.m].name + '</span><p class="q">' + esc(c.q) + '</p>' + (extra || '') + '</div>';
  }

  function choose(st, c) {
    var p = st.who, other = 1 - p;
    var who = st.t === 'pick' ? '<div class="who"><b>' + N(p) + '</b>라면? 솔직하게 고르세요. 상대가 맞힙니다.</div>' : '<div class="who"><b>' + J(S.names[other], '은/는') + '</b> 뭘 골랐을까?</div>';
    main.innerHTML = qcard(c, who) + '<div class="opts">' + c.o.map(function (t, i) {
      return '<button class="opt" data-a="opt" data-v="' + i + '"><i>' + (i + 1) + '</i><span>' + esc(t) + '</span></button>';
    }).join('') + '</div>';
    foot.innerHTML = '<button class="btn pri" data-a="choose" disabled>' + (st.t === 'pick' ? '골랐어요 · 넘기기' : '이걸로 맞힐래요') + '</button>';
  }

  function stepper(k, lab, mn, mx, step, unit, v) {
    tmp[k] = v;
    return '<div class="num" data-k="' + k + '"><div class="lab">' + lab + '</div><div class="row"><button class="pm" data-a="dec" data-k="' + k + '" aria-label="줄이기">−</button>' +
      '<div class="val"><span id="v_' + k + '">' + v + '</span><small>' + esc(unit) + '</small></div><button class="pm" data-a="inc" data-k="' + k + '" aria-label="늘리기">+</button></div>' +
      '<input type="range" id="r_' + k + '" min="' + mn + '" max="' + mx + '" step="' + step + '" value="' + v + '" data-k="' + k + '" aria-label="' + esc(lab.replace(/<[^>]+>/g, '')) + '"></div>';
  }

  function num(st, c) {
    var p = st.who;
    main.innerHTML = qcard(c, '<div class="who"><b>' + N(p) + '</b>의 생각. 상대는 아직 못 봅니다. 차이가 ' + c.tol + c.unit + ' 이하면 통한 걸로 칩니다.</div>') +
      stepper('a', '<b>' + N(p) + '</b>의 숫자', c.min, c.max, c.step, c.unit, c.min);
    foot.innerHTML = '<button class="btn pri" data-a="num">' + (BB.lead(S) === p ? '적었어요 · 넘기기' : '적었어요 · 결과 보기') + '</button>';
  }

  function self(st, c) {
    var p = st.who, o = 1 - p;
    main.innerHTML = qcard(c, '<div class="who">각자 적기. <b>' + N(p) + '</b>의 숫자와, ' + '<b>' + N(o) + '</b> 몫이 몇일지 짐작을 적으세요.</div>') +
      stepper('a', '<b>' + N(p) + '</b> 본인', 0, c.max, 1, c.unit, 0) + stepper('b', '<b>' + N(o) + '</b> (짐작)', 0, c.max, 1, c.unit, 0);
    foot.innerHTML = '<button class="btn pri" data-a="self">' + (BB.lead(S) === p ? '적었어요 · 넘기기' : '적었어요 · 결과 보기') + '</button>';
  }

  function judge(c) {
    var r = S.cur.res, gain = r.gain.map(function (g, i) { return g ? N(i) + ' +1' : ''; }).filter(Boolean).join(' · ');
    var tok = r.tok.map(function (t, i) { return t ? N(i) + ' 쪽지' : ''; }).filter(Boolean).join(' · ');
    var stamp = { hit: '정답', miss: '땡', sync: '통함', apart: '따로', fake: '조작', est: '판정' }[r.kind];
    main.innerHTML = qcard(c) + '<div class="card res ' + r.kind + '"><div class="rtop"><div class="head">' + esc(r.head) + '</div><span class="stampbig">' + stamp + '</span></div><ul>' +
      r.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="mini"><div>' + N(0) + ' <b>' + S.pts[0] + '</b>점 · <span class="nw">쪽지 ' + S.tok[0] + '</span></div><div>' + N(1) + ' <b>' + S.pts[1] + '</b>점 · <span class="nw">쪽지 ' + S.tok[1] + '</span></div></div>' +
      (gain || tok ? '<p class="small">이번 카드: ' + [gain, tok].filter(Boolean).join(' / ') + '</p>' : '');
    var last = S.idx + 1 >= S.deck.length, more = last && BB.tied(S) && (S.tb || 0) < BB.MAX_TB;
    foot.innerHTML = '<button class="btn pri" data-a="next">' + (more ? '동점! 결승 카드' : (last ? '점수판 보기' : '다음 카드')) + '</button>';
  }

  function end() {
    var E = S.end, w = E.win;
    var pl = [0, 1].map(function (i) {
      var pc = Math.round(BB.rate(S, i) * 100);
      return '<div class="pl' + (w === i ? ' win' : '') + '">' + (w === i ? '<span class="crown">더 잘 안다</span>' : '') + '<div class="nm">' + N(i) + '</div><div class="pc">' + pc + '%</div><div class="dt">' + S.pts[i] + '/' + S.ch[i] + ' 맞힘 · 쪽지 ' + S.tok[i] + '</div></div>';
    }).join('');
    var v = w < 0 ? '비겼다! 둘 다 벌칙 한 장씩' : J(S.names[w], '이/가') + ' 상대를 더 잘 안다!';
    var pens = E.losers.map(function (l) {
      if (!tmp['open' + l]) return '<div class="pen back"><div class="for">' + N(l) + '의 벌칙 카드</div><button class="flip" data-a="flip" data-v="' + l + '">뒤집기</button></div>';
      var P = BB.penById(E.pen[l]);
      return '<div class="pen"><div class="for">' + N(l) + '의 벌칙</div><div class="t">' + esc(P.t) + '</div><div class="d">' + esc(P.d) + '</div>' +
        '<button class="rr" data-a="rr" data-v="' + l + '"' + (E.rerolled[l] ? ' disabled' : '') + '>' + (E.rerolled[l] ? '다시 뽑기 썼음' : '한 번만 다시 뽑기') + '</button></div>';
    }).join('');
    main.innerHTML = '<h2 style="text-align:center">점수판</h2><div class="board">' + pl + '</div><div class="verdict">' + v + '</div><p class="small">' + esc(E.why) + '로 정했습니다. 점수는 맞힌 수 ÷ 기회 수.</p>' + pens;
    foot.innerHTML = '<button class="btn" data-a="home">처음으로</button><button class="btn pri" data-a="again">한 판 더</button>';
  }

  function setV(k, v) {
    var r = $('r_' + k); if (!r) return;
    var mn = +r.min, mx = +r.max; v = Math.max(mn, Math.min(mx, v)); tmp[k] = v;
    $('v_' + k).textContent = v; r.value = v;
  }

  function newGame(mode) {
    var n0 = ($('n0') && $('n0').value.trim()) || '나', n1 = ($('n1') && $('n1').value.trim()) || '당신';
    if (n0 === n1) n1 = n1 + '2';
    D.names = [n0, n1];
    S = BB.start({ mode: mode, names: D.names, recent: D.recent, kids: D.kids });
    D.recent = S.deck.concat(D.recent.filter(function (id) { return S.deck.indexOf(id) < 0; })).slice(0, 20);
    D.game = S; save(); render();
  }
  function step(a) {
    BB.act(S, a);
    if (S.step.t === 'end') {
      if (S.end.win < 0) D.rec.tie++; else D.rec.w[S.end.win]++;
    }
    D.game = S; save(); render();
  }

  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-a'), v = b.getAttribute('data-v');
    if (a === 'mode') return newGame(+v);
    if (a === 'kids') { D.kids = D.kids ? 0 : 1; save(); return home(); }
    if (a === 'cont') { S = D.game; return render(); }
    if (a === 'home') { S = null; return render(); }
    if (a === 'again') { var m = S.mode; S = null; render(); return newGame(m); }
    if (a === 'ok') return step({ t: 'ok' });
    if (a === 'opt') {
      tmp.opt = +v;
      Array.prototype.forEach.call(main.querySelectorAll('.opt'), function (x) { x.classList.toggle('on', x === b); });
      foot.querySelector('[data-a=choose]').disabled = false; return;
    }
    if (a === 'choose') { if (tmp.opt == null) return; return step({ t: S.step.t, v: tmp.opt }); }
    if (a === 'inc' || a === 'dec') { var k = b.getAttribute('data-k'), r = $('r_' + k); return setV(k, tmp[k] + (a === 'inc' ? 1 : -1) * (+r.step || 1)); }
    if (a === 'num') return step({ t: 'num', v: tmp.a });
    if (a === 'self') return step({ t: 'self', v: [tmp.a, tmp.b] });
    if (a === 'next') return step({ t: 'next' });
    if (a === 'flip') { tmp['open' + v] = 1; return end(); }
    if (a === 'rr') { BB.reroll(S, +v); D.game = S; save(); return end(); }
  });
  app.addEventListener('input', function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-k');
    if (k && e.target.type === 'range') setV(k, +e.target.value);
    if (e.target.id === 'n0' || e.target.id === 'n1') { D.names[e.target.id === 'n0' ? 0 : 1] = e.target.value.trim() || (e.target.id === 'n0' ? '나' : '당신'); save(); }
  });

  render();
})();
