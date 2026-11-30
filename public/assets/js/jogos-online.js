// Partidas online (cada jogador no seu aparelho) para os jogos da Irmandade.
// Usa as salas do servidor em /api/salas. Sem cadastro: quem tem o link entra.
;(function () {
  'use strict';
  var API = '/api/salas';
  function post(url, corpo) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw Object.assign(new Error(j.erro || 'erro'), { status: r.status, dados: j }); return j; }); });
  }
  function guarda(info) { try { sessionStorage.setItem('sala:' + info.codigo, JSON.stringify(info)); } catch (_) {} }
  function recupera(codigo) { try { return JSON.parse(sessionStorage.getItem('sala:' + codigo) || 'null'); } catch (_) { return null; } }

  function Partida(jogo) {
    this.jogo = jogo; this.info = null; this.aplicadas = 0; this.jogadores = 0; this.parado = false; this.aoMudar = null;
  }
  Partida.prototype.criar = function (nome) {
    var self = this;
    return post(API, { jogo: this.jogo, nome: nome }).then(function (i) { self.info = i; guarda(i); return i; });
  };
  Partida.prototype.entrar = function (codigo, nome) {
    var self = this, salvo = recupera(codigo);
    if (salvo) { self.info = salvo; return Promise.resolve(salvo); }   // recarregou a página: volta para o mesmo lugar
    return post(API + '/' + encodeURIComponent(codigo) + '/entrar', { nome: nome }).then(function (i) { self.info = i; guarda(i); return i; });
  };
  // Começa a acompanhar a sala. aoMudar(estado, novasJogadas) é chamado a cada novidade.
  Partida.prototype.ouvir = function (aoMudar) {
    var self = this; self.aoMudar = aoMudar; self.parado = false;
    var falhas = 0;
    (function laco(primeira) {
      if (self.parado) return;
      var url = API + '/' + encodeURIComponent(self.info.codigo) + '?desde=' + self.aplicadas + '&jogadores=' + self.jogadores + (primeira ? '&agora=1' : '');
      fetch(url, { cache: 'no-store' }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw Object.assign(new Error(j.erro || 'erro'), { status: r.status }); return j; }); })
        .then(function (st) {
          falhas = 0;
          var inicio = st.total - st.jogadas.length, novas = [];
          st.jogadas.forEach(function (j, k) { if (inicio + k >= self.aplicadas) novas.push(j); });
          self.aplicadas = Math.max(self.aplicadas, st.total);
          self.jogadores = st.jogadores;
          aoMudar(st, novas);
          if (!st.fim) laco(false);
        })
        .catch(function (e) {
          if (e.status === 404) { aoMudar({ perdida: true }, []); return; }
          falhas++; setTimeout(function () { laco(true); }, Math.min(10000, 1000 * falhas));
        });
    })(true);
  };
  Partida.prototype.enviar = function (jogada, fim) {
    var self = this, n = self.aplicadas;
    self.aplicadas++;   // já aplicada no próprio aparelho
    return post(API + '/' + encodeURIComponent(self.info.codigo) + '/jogada', { token: self.info.token, n: n, vez: self.info.lado, jogada: jogada, fim: fim || null })
      .catch(function (e) { self.aplicadas = n; throw e; });
  };
  Partida.prototype.sair = function () {
    this.parado = true;
    if (this.info) post(API + '/' + encodeURIComponent(this.info.codigo) + '/sair', { token: this.info.token }).catch(function () {});
  };
  Partida.prototype.link = function () { return location.origin + location.pathname + '?sala=' + this.info.codigo; };
  Partida.prototype.compartilhar = function (titulo) {
    var link = this.link(), texto = titulo + ' — vem jogar comigo! Código da sala: ' + this.info.codigo;
    if (navigator.share) return navigator.share({ title: titulo, text: texto, url: link }).catch(function () {});
    window.open('https://wa.me/?text=' + encodeURIComponent(texto + '\n' + link), '_blank', 'noopener');
  };
  window.JDOnline = { Partida: Partida };
})();
