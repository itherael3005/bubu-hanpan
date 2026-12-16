// 부부 한 판 — 판 진행 규칙(화면과 분리). 브라우저와 node 시험에서 같이 쓴다.
(function (root) {
  'use strict';
  var BB = root.BB;

  function rng(seed) { // mulberry32
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function byId(id) {
    for (var i = 0; i < BB.CARDS.length; i++) if (BB.CARDS[i].id === id) return BB.CARDS[i];
    for (var j = 0; j < (BB.RETIRED || []).length; j++) if (BB.RETIRED[j].id === id) return BB.RETIRED[j];
    return null;
  }
  // 새 판에 낼 수 있는 카드: 아이 카드는 '아이 있음'일 때만
  function poolOf(m, kids) { return BB.CARDS.filter(function (c) { return c.m === m && (kids || !c.kid); }); }
  function penById(id) { for (var i = 0; i < BB.PENALTIES.length; i++) if (BB.PENALTIES[i].id === id) return BB.PENALTIES[i]; return null; }

  // 안 본 카드를 먼저, 그 안에서는 섞어서 n장 뽑는다. 한 판 안에서 같은 카드는 나오지 않는다.
  function pick(pool, n, r, recent) {
    var seen = {}; (recent || []).forEach(function (id) { seen[id] = 1; });
    var fresh = shuffle(pool.filter(function (c) { return !seen[c.id]; }), r);
    var old = shuffle(pool.filter(function (c) { return seen[c.id]; }), r);
    return fresh.concat(old).slice(0, n);
  }
  function deal(mode, r, recent, kids) {
    var n = BB.PER_GAME;
    if (mode === 1 || mode === 2 || mode === 3) {
      return pick(poolOf(mode, kids), n, r, recent).map(function (c) { return c.id; });
    }
    var big = 1 + Math.floor(r() * 3), out = [];
    [1, 2, 3].forEach(function (m) {
      out = out.concat(pick(poolOf(m, kids), m === big ? 3 : 2, r, recent));
    });
    return shuffle(out, r).map(function (c) { return c.id; });
  }

  function start(o) {
    var seed = o.seed != null ? o.seed : Math.floor(Math.random() * 1e9);
    var r = rng(seed);
    var S = {
      v: 1, mode: o.mode, names: o.names.slice(0, 2), seed: seed, rs: Math.floor(r() * 1e9), kids: o.kids ? 1 : 0, tb: 0,
      deck: deal(o.mode, r, o.recent, o.kids), idx: 0, first: Math.floor(r() * 2),
      pts: [0, 0], ch: [0, 0], tok: [0, 0], log: [], step: null, cur: null, end: null
    };
    begin(S);
    return S;
  }
  function R(S) { S.rs = (S.rs + 1) >>> 0; return rng(S.rs * 7919 + 17)(); }
  function card(S) { return byId(S.deck[S.idx]); }
  // 카드마다 먼저 하는 사람을 번갈아 바꾼다.
  function lead(S) { return (S.first + S.idx) % 2; }

  function begin(S) {
    var c = card(S), p = lead(S);
    S.cur = { id: c.id, a: [null, null] };
    S.step = { t: 'pass', to: p, next: c.m === 1 ? 'pick' : (c.m === 2 ? 'num' : 'self') };
  }

  function act(S, a) {
    var st = S.step, c = card(S), p = lead(S), q = 1 - p;
    if (!st) throw new Error('끝난 판');
    if (st.t === 'pass') { if (a.t !== 'ok') throw new Error('넘기기 화면'); S.step = { t: st.next, who: st.to }; return S; }
    if (st.t === 'pick') { chk(a, 'pick'); opt(c, a.v); S.cur.a[p] = a.v; S.step = { t: 'pass', to: q, next: 'guess' }; return S; }
    if (st.t === 'guess') { chk(a, 'guess'); opt(c, a.v); S.cur.a[q] = a.v; judge(S); return S; }
    if (st.t === 'num') {
      chk(a, 'num'); numOk(c.min, c.max, a.v); S.cur.a[st.who] = a.v;
      if (st.who === p) S.step = { t: 'pass', to: q, next: 'num' }; else judge(S);
      return S;
    }
    if (st.t === 'self') {
      chk(a, 'self'); if (!a.v || a.v.length !== 2) throw new Error('숫자 두 개'); numOk(0, c.max, a.v[0]); numOk(0, c.max, a.v[1]);
      S.cur.a[st.who] = a.v.slice();
      if (st.who === p) S.step = { t: 'pass', to: q, next: 'self' }; else judge(S);
      return S;
    }
    if (st.t === 'judge') {
      if (a.t !== 'next') throw new Error('판정 화면');
      S.idx++;
      if (S.idx >= S.deck.length) finish(S); else begin(S);
      return S;
    }
    throw new Error('알 수 없는 단계 ' + st.t);
  }
  function chk(a, t) { if (a.t !== t) throw new Error(t + ' 단계인데 ' + a.t); }
  function opt(c, v) { if (!(v >= 0 && v < c.o.length && v === Math.floor(v))) throw new Error('보기 번호'); }
  function numOk(mn, mx, v) { if (typeof v !== 'number' || !(v >= mn && v <= mx)) throw new Error('숫자 범위'); }

  // 판정: res = { kind, gain:[0|1,0|1], tok:[..], head, lines:[] }
  function judge(S) {
    var c = card(S), p = lead(S), q = 1 - p, A = S.cur.a, N = S.names, res = { gain: [0, 0], tok: [0, 0], lines: [] };
    if (c.m === 1) {
      S.ch[q]++;
      if (A[q] === A[p]) { res.gain[q] = 1; res.kind = 'hit'; res.head = N[q] + ', 맞혔다!'; }
      else { res.kind = 'miss'; res.head = N[q] + ', 땡!'; }
      res.lines.push(N[p] + '의 답: ' + c.o[A[p]]);
      res.lines.push(N[q] + '의 짐작: ' + c.o[A[q]]);
    } else if (c.m === 2) {
      S.ch[0]++; S.ch[1]++;
      var d = Math.abs(A[0] - A[1]);
      res.lines.push(N[0] + ' ' + A[0] + c.unit + ' · ' + N[1] + ' ' + A[1] + c.unit + ' (차이 ' + d + ')');
      if (d <= c.tol) { res.kind = 'sync'; res.gain = [1, 1]; res.head = '통했다! 둘 다 +1'; res.lines.push('차이 ' + c.tol + ' 이하면 통한 걸로 친다.'); }
      else {
        res.kind = 'apart'; res.head = '따로 놀았다';
        var loser = c.lose === 'high' ? (A[0] > A[1] ? 0 : 1) : (A[0] < A[1] ? 0 : 1);
        res.tok[loser] = 1; res.lines.push(c.lt + ' → ' + N[loser] + ' (쪽지 1장)');
      }
    } else {
      S.ch[0]++; S.ch[1]++;
      // A[i] = [내 숫자, 상대 짐작]. i의 짐작 오차 = |A[i][1] - A[1-i][0]|
      var e0 = Math.abs(A[0][1] - A[1][0]), e1 = Math.abs(A[1][1] - A[0][0]);
      res.lines.push(N[0] + ' — 내 몫 ' + A[0][0] + c.unit + ' · ' + N[1] + ' 몫 짐작 ' + A[0][1] + c.unit);
      res.lines.push(N[1] + ' — 내 몫 ' + A[1][0] + c.unit + ' · ' + N[0] + ' 몫 짐작 ' + A[1][1] + c.unit);
      if (e0 < e1) { res.gain[0] = 1; res.head = N[0] + '의 짐작이 더 가깝다 +1'; }
      else if (e1 < e0) { res.gain[1] = 1; res.head = N[1] + '의 짐작이 더 가깝다 +1'; }
      else if (e0 <= 1) { res.gain = [1, 1]; res.head = '둘 다 거의 정확! 둘 다 +1'; }
      else { res.head = '둘 다 헛짚었다'; }
      res.kind = 'est';
      // 부풀린 정도 = 내가 말한 내 숫자 - 상대가 본 내 숫자
      var inf0 = A[0][0] - A[1][1], inf1 = A[1][0] - A[0][1], sum = A[0][0] + A[1][0];
      if (c.cap != null && sum > c.cap) {
        res.kind = 'fake'; res.lines.push('합 ' + sum + c.unit + ' > ' + c.cap + c.unit + ' — ' + c.over);
        if (inf0 > inf1) res.tok[0] = 1; else if (inf1 > inf0) res.tok[1] = 1; else res.tok = [1, 1];
        var who = res.tok[0] && res.tok[1] ? '둘 다' : N[res.tok[0] ? 0 : 1];
        res.lines.push('더 부풀린 쪽: ' + who + ' (쪽지 1장)');
      } else {
        var big = Math.max(inf0, inf1);
        if (big >= 2) res.lines.push(josa(N[inf0 >= inf1 ? 0 : 1], '은/는') + ' 자기 몫을 ' + big + c.unit + ' 더 크게 기억한다.');
        else res.lines.push('서로 보는 숫자가 거의 같다. 정직한 집.');
      }
    }
    S.pts[0] += res.gain[0]; S.pts[1] += res.gain[1]; S.tok[0] += res.tok[0]; S.tok[1] += res.tok[1];
    S.log.push({ id: c.id, a: JSON.parse(JSON.stringify(A)), gain: res.gain, tok: res.tok });
    S.cur.res = res; S.step = { t: 'judge' };
  }

  // 받침에 따라 조사 고르기: josa('당신','은/는') → '당신은'
  function josa(w, pair) {
    if (w === '나' && pair === '이/가') return '내가';
    var two = pair.split('/'), ch = (w || '').charCodeAt((w || '').length - 1);
    var has = ch >= 0xAC00 && ch <= 0xD7A3 ? (ch - 0xAC00) % 28 !== 0 : false;
    return w + (has ? two[0] : two[1]);
  }
  function rate(S, i) { return S.ch[i] ? S.pts[i] / S.ch[i] : 0; }
  function tied(S) { return Math.abs(rate(S, 0) - rate(S, 1)) <= 1e-9 && S.tok[0] === S.tok[1]; }
  // 비겼을 때 '한 장 더': 각자 적기 카드(짐작이 더 가까운 쪽이 이김) 한 장을 덧붙인다. 최대 MAX_TB장.
  function tieCard(S) {
    if (!tied(S) || (S.tb || 0) >= BB.MAX_TB) return null;
    var pool = poolOf(3, S.kids).filter(function (c) { return S.deck.indexOf(c.id) < 0; });
    if (!pool.length) return null;
    return shuffle(pool, rng(S.seed * 13 + 101 * ((S.tb || 0) + 1)))[0];
  }
  // 승패: 맞힌 비율 → 쪽지 적은 쪽 → 결승 카드 → 그래도 같으면 비김(둘 다 벌칙)
  function finish(S) {
    var tc = tieCard(S);
    if (tc) { S.tb = (S.tb || 0) + 1; S.deck.push(tc.id); begin(S); return; }
    var r0 = rate(S, 0), r1 = rate(S, 1), w = -1, why;
    if (Math.abs(r0 - r1) > 1e-9) { w = r0 > r1 ? 0 : 1; why = '맞힌 비율'; }
    else if (S.tok[0] !== S.tok[1]) { w = S.tok[0] < S.tok[1] ? 0 : 1; why = '비율이 같아 쪽지 수'; }
    else why = S.tb ? '결승 카드까지 같다' : '비율도 쪽지도 같다';
    if (w >= 0 && S.tb) why = '결승 카드 ' + S.tb + '장까지 가서 ' + why;
    var losers = w < 0 ? [0, 1] : [1 - w];
    var bag = shuffle(BB.PENALTIES.map(function (x) { return x.id; }), rng(S.seed * 31 + 7));
    var pen = {}; losers.forEach(function (l, k) { pen[l] = bag[k]; });
    S.end = { win: w, why: why, losers: losers, pen: pen, rerolled: {}, bag: bag, next: losers.length };
    S.step = { t: 'end' };
  }
  // 벌칙 카드 다시 뽑기(사람마다 한 번)
  function reroll(S, who) {
    var E = S.end; if (!E || E.rerolled[who] || E.pen[who] == null) return false;
    E.pen[who] = E.bag[E.next++]; E.rerolled[who] = 1; return true;
  }

  var api = { josa: josa, rng: rng, deal: deal, tied: tied, tieCard: tieCard, poolOf: poolOf, start: start, act: act, card: card, lead: lead, rate: rate, reroll: reroll, byId: byId, penById: penById };
  root.BB = root.BB || {};
  for (var k in api) root.BB[k] = api[k];
  if (typeof module !== 'undefined' && module.exports) module.exports = root.BB;
})(typeof globalThis !== 'undefined' ? globalThis : this);
