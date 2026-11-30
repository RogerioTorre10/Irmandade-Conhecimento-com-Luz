// Motor de xadrez: regras completas (roque, en passant, promoção, xeque-mate, afogamento,
// empates) e um adversário com busca alfa-beta. Casas 0..63: linha 0 = 8ª fileira (pretas).
// Peças: P N B R Q K brancas (lado 0), p n b r q k pretas (lado 1).
;(function (raiz) {
  'use strict';
  var N = -8, S = 8, E = 1, W = -1;
  var DIR = { N: [-17, -15, -10, -6, 6, 10, 15, 17], B: [-9, -7, 7, 9], R: [-8, -1, 1, 8], K: [-9, -8, -7, -1, 1, 7, 8, 9] };
  DIR.Q = DIR.B.concat(DIR.R);
  var VAL = { P: 100, N: 300, B: 320, R: 500, Q: 900, K: 0 };
  var col = function (i) { return i & 7; };
  var lin = function (i) { return i >> 3; };
  var lado = function (p) { return p === p.toUpperCase() ? 0 : 1; };
  // passo válido sem "dar a volta" no tabuleiro
  function passo(i, d, tipo) {
    var j = i + d; if (j < 0 || j > 63) return -1;
    var dc = Math.abs(col(j) - col(i));
    if (tipo === 'N') return dc <= 2 ? j : -1;
    return dc <= 1 ? j : -1;
  }

  function inicial() {
    var t = 'rnbqkbnrpppppppp' + '                                ' + 'PPPPPPPPRNBQKBNR';
    var e = { b: t.split('').map(function (x) { return x === ' ' ? '' : x; }), vez: 0, roque: 'KQkq', ep: -1, meio: 0, num: 1, hist: [] };
    e.hist = [chave(e)];
    return e;
  }
  function chave(e) { return e.b.map(function (x) { return x || '.'; }).join('') + e.vez + e.roque + e.ep; }
  function copia(e) { return { b: e.b.slice(), vez: e.vez, roque: e.roque, ep: e.ep, meio: e.meio, num: e.num, hist: e.hist }; }

  function atacada(b, i, por) {
    // peões
    var pz = por === 0 ? 'P' : 'p', dirP = por === 0 ? [7, 9] : [-7, -9];
    for (var k = 0; k < 2; k++) { var j = passo(i, dirP[k]); if (j >= 0 && b[j] === pz) return true; }
    var cav = por === 0 ? 'N' : 'n', rei = por === 0 ? 'K' : 'k';
    for (k = 0; k < 8; k++) { j = passo(i, DIR.N[k], 'N'); if (j >= 0 && b[j] === cav) return true; }
    for (k = 0; k < 8; k++) { j = passo(i, DIR.K[k]); if (j >= 0 && b[j] === rei) return true; }
    var bis = por === 0 ? 'BQ' : 'bq', tor = por === 0 ? 'RQ' : 'rq';
    for (k = 0; k < 8; k++) {
      var d = DIR.K[k], diag = DIR.B.indexOf(d) >= 0, alvo = diag ? bis : tor, at = i;
      while ((at = passo(at, d)) >= 0) { if (b[at]) { if (alvo.indexOf(b[at]) >= 0) return true; break; } }
    }
    return false;
  }
  function reiDe(b, l) { return b.indexOf(l === 0 ? 'K' : 'k'); }
  function emXeque(e) { return atacada(e.b, reiDe(e.b, e.vez), 1 - e.vez); }

  function pseudo(e) {
    var b = e.b, l = e.vez, out = [];
    for (var i = 0; i < 64; i++) {
      var p = b[i]; if (!p || lado(p) !== l) continue;
      var t = p.toUpperCase();
      if (t === 'P') {
        var f = l === 0 ? -8 : 8, ini = l === 0 ? 6 : 1, ult = l === 0 ? 0 : 7, j = i + f;
        var add = function (de, para, extra) {
          if (lin(para) === ult) ['Q', 'R', 'B', 'N'].forEach(function (pr) { out.push(Object.assign({ de: de, para: para, promo: pr }, extra)); });
          else out.push(Object.assign({ de: de, para: para }, extra));
        };
        if (j >= 0 && j < 64 && !b[j]) { add(i, j, {}); if (lin(i) === ini && !b[j + f]) out.push({ de: i, para: j + f, duplo: true }); }
        [f - 1, f + 1].forEach(function (d) {
          var c = passo(i, d); if (c < 0) return;
          if (b[c] && lado(b[c]) !== l) add(i, c, { cap: b[c] });
          else if (c === e.ep) out.push({ de: i, para: c, enp: true, cap: l === 0 ? 'p' : 'P' });
        });
      } else if (t === 'N' || t === 'K') {
        var ds = DIR[t];
        for (var k = 0; k < ds.length; k++) { var q = passo(i, ds[k], t); if (q >= 0 && (!b[q] || lado(b[q]) !== l)) out.push({ de: i, para: q, cap: b[q] || undefined }); }
        if (t === 'K') {
          var r = l === 0 ? 'KQ' : 'kq', base = l === 0 ? 60 : 4;
          if (i === base && !atacada(b, i, 1 - l)) {
            if (e.roque.indexOf(r[0]) >= 0 && !b[i + 1] && !b[i + 2] && b[i + 3] === (l === 0 ? 'R' : 'r') && !atacada(b, i + 1, 1 - l) && !atacada(b, i + 2, 1 - l)) out.push({ de: i, para: i + 2, roque: 'curto' });
            if (e.roque.indexOf(r[1]) >= 0 && !b[i - 1] && !b[i - 2] && !b[i - 3] && b[i - 4] === (l === 0 ? 'R' : 'r') && !atacada(b, i - 1, 1 - l) && !atacada(b, i - 2, 1 - l)) out.push({ de: i, para: i - 2, roque: 'longo' });
          }
        }
      } else {
        ds = DIR[t];
        for (k = 0; k < ds.length; k++) {
          var at = i;
          while ((at = passo(at, ds[k])) >= 0) { if (b[at]) { if (lado(b[at]) !== l) out.push({ de: i, para: at, cap: b[at] }); break; } out.push({ de: i, para: at }); }
        }
      }
    }
    return out;
  }
  function aplica(e, m) {
    var n = copia(e), b = n.b, p = b[m.de], l = e.vez;
    b[m.para] = m.promo ? (l === 0 ? m.promo : m.promo.toLowerCase()) : p; b[m.de] = '';
    if (m.enp) b[m.para + (l === 0 ? 8 : -8)] = '';
    if (m.roque === 'curto') { b[m.de + 1] = b[m.de + 3]; b[m.de + 3] = ''; }
    if (m.roque === 'longo') { b[m.de - 1] = b[m.de - 4]; b[m.de - 4] = ''; }
    var tira = function (s) { n.roque = n.roque.replace(s, ''); };
    if (p === 'K') { tira('K'); tira('Q'); } if (p === 'k') { tira('k'); tira('q'); }
    [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']].forEach(function (x) { if (m.de === x[0] || m.para === x[0]) tira(x[1]); });
    n.ep = m.duplo ? (m.de + m.para) / 2 : -1;
    n.meio = (p.toUpperCase() === 'P' || m.cap) ? 0 : e.meio + 1;
    if (l === 1) n.num++;
    n.vez = 1 - l;
    n.hist = e.hist.concat(chave(n));
    return n;
  }
  function lances(e) {
    return pseudo(e).filter(function (m) { var n = aplica(e, m); return !atacada(n.b, reiDe(n.b, l0(e)), 1 - l0(e)); });
  }
  function l0(e) { return e.vez; }
  function materialInsuficiente(b) {
    var resto = b.filter(function (x) { return x && x.toUpperCase() !== 'K'; });
    if (!resto.length) return true;
    return resto.length === 1 && 'NnBb'.indexOf(resto[0]) >= 0;
  }
  function fim(e) {
    var ls = lances(e);
    if (!ls.length) return emXeque(e) ? { vencedor: 1 - e.vez, motivo: 'Xeque-mate!' } : { vencedor: null, motivo: 'Afogamento: quem tem a vez não pode mexer, mas não está em xeque.' };
    if (e.meio >= 100) return { vencedor: null, motivo: '50 lances sem captura nem movimento de peão.' };
    if (materialInsuficiente(e.b)) return { vencedor: null, motivo: 'Não sobrou material para dar xeque-mate.' };
    var k = e.hist[e.hist.length - 1], rep = e.hist.filter(function (x) { return x === k; }).length;
    if (rep >= 3) return { vencedor: null, motivo: 'A mesma posição se repetiu três vezes.' };
    return null;
  }

  // ---------- computador ----------
  // tabelas simples de posição (vista das brancas; linha 0 = 8ª fileira)
  var PST = {
    P: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    N: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    B: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    R: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    Q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    K: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
  };
  function avalia(e) {
    var v = 0;
    for (var i = 0; i < 64; i++) {
      var p = e.b[i]; if (!p) continue;
      var t = p.toUpperCase(), branca = p === t;
      var x = VAL[t] + PST[t][branca ? i : (7 - lin(i)) * 8 + col(i)];
      v += branca ? x : -x;
    }
    return e.vez === 0 ? v : -v;
  }
  function ordena(ms) {
    return ms.sort(function (a, b) {
      var va = (a.cap ? 10 * VAL[a.cap.toUpperCase()] : 0) + (a.promo ? 800 : 0);
      var vb = (b.cap ? 10 * VAL[b.cap.toUpperCase()] : 0) + (b.promo ? 800 : 0);
      return vb - va;
    });
  }
  var nos = 0, limite = 0, estourou = false;
  function quies(e, alfa, beta, prof) {
    var parado = avalia(e);
    if (parado >= beta) return beta;
    if (parado > alfa) alfa = parado;
    if (prof > 6) return alfa;
    var ms = ordena(pseudo(e).filter(function (m) { return m.cap || m.promo === 'Q'; }));
    for (var k = 0; k < ms.length; k++) {
      if (ms[k].promo && ms[k].promo !== 'Q') continue;
      var n = aplica(e, ms[k]); if (atacada(n.b, reiDe(n.b, e.vez), 1 - e.vez)) continue;
      var v = -quies(n, -beta, -alfa, prof + 1);
      if (v >= beta) return beta;
      if (v > alfa) alfa = v;
    }
    return alfa;
  }
  function busca(e, prof, alfa, beta, ply) {
    if ((++nos & 255) === 0 && Date.now() > limite) estourou = true;
    if (estourou) return 0;
    if (ply > 0 && (e.meio >= 100 || e.hist.indexOf(e.hist[e.hist.length - 1]) < e.hist.length - 1)) return 0;
    if (prof <= 0) return quies(e, alfa, beta, 0);
    var ms = ordena(pseudo(e)), legais = 0;
    for (var k = 0; k < ms.length; k++) {
      if (ms[k].promo && ms[k].promo !== 'Q') continue;
      var n = aplica(e, ms[k]); if (atacada(n.b, reiDe(n.b, e.vez), 1 - e.vez)) continue;
      legais++;
      var v = -busca(n, prof - 1, -beta, -alfa, ply + 1);
      if (estourou) return 0;
      if (v >= beta) return beta;
      if (v > alfa) alfa = v;
    }
    if (!legais) return emXeque(e) ? -100000 + ply : 0;
    return alfa;
  }
  function ia(e, nivel) {
    var ms = lances(e).filter(function (m) { return !m.promo || m.promo === 'Q'; });
    if (!ms.length) return null;
    for (var i = ms.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = ms[i]; ms[i] = ms[j]; ms[j] = t; }
    if (nivel === 'facil' && Math.random() < 0.3) return ms[0];
    var profMax = nivel === 'facil' ? 1 : nivel === 'medio' ? 3 : 6;
    limite = Date.now() + (nivel === 'dificil' ? 2500 : 1000); estourou = false; nos = 0;
    ms = ordena(ms);
    var melhor = ms[0];
    for (var prof = 1; prof <= profMax; prof++) {
      var alfa = -Infinity, escolha = null;
      for (var k = 0; k < ms.length; k++) {
        var v = -busca(aplica(e, ms[k]), prof - 1, -Infinity, -alfa, 1);
        if (estourou) break;
        if (v > alfa) { alfa = v; escolha = ms[k]; }
      }
      if (estourou) break;
      if (escolha) { melhor = escolha; ms = [melhor].concat(ms.filter(function (m) { return m !== melhor; })); }
      if (alfa > 90000) break;   // achou mate
    }
    return melhor;
  }
  raiz.Xadrez = { inicial: inicial, lances: lances, aplica: aplica, fim: fim, ia: ia, emXeque: emXeque, reiDe: reiDe, lado: lado };
})(typeof window !== 'undefined' ? window : module.exports);
