// Controle comum de dama e xadrez: tela de início, modos (computador, 2 jogadores, online),
// vez de cada um, fim de jogo. Cada jogo fornece o "motor" (regras + computador) e o desenho.
;(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  function iniciar(cfg) {
    var M = cfg.motor;
    var est, modo = null, nivel = 'medio', humanos = [true, true], embaixo = 0, hist = [], ultimo = null, acabou = false;
    var online = null, pensando = false;

    // ---------- telas ----------
    function mostra(qual) { $('inicio').style.display = qual === 'inicio' ? 'grid' : 'none'; $('partida').style.display = qual === 'partida' ? 'block' : 'none'; }
    function placa() {
      for (var l = 0; l < 2; l++) {
        var el = $('jog' + l);
        el.querySelector('.bolinha').style.backgroundImage = 'url(' + JD.img(cfg.rostos[l]) + ')';
        var nome = cfg.nomesLados[l];
        if (modo === 'cpu') nome += humanos[l] ? ' (você)' : ' (computador)';
        if (modo === 'online') nome += l === online.info.lado ? ' (você)' : ' (amigo)';
        el.querySelector('.nome').textContent = nome;
        el.classList.toggle('vez', !acabou && M.lado(est) === l);
      }
      // quem joga embaixo aparece embaixo
      var p = $('placa'); p.style.flexDirection = embaixo === 0 ? 'row-reverse' : 'row';
    }
    function aviso(t) { $('aviso').innerHTML = t; }
    function desenha() {
      var vez = M.lado(est);
      var pode = !acabou && !pensando && humanos[vez] && (modo !== 'online' || (online.info.lado === vez && online.jogadores === 2));
      cfg.desenha(est, { podeMexer: pode, embaixo: embaixo, ultimo: ultimo, aoEscolher: jogarHumano });
      placa();
      $('desfazer').style.display = modo === 'online' ? 'none' : '';
      $('desfazer').disabled = !hist.length || pensando;
    }

    // ---------- partida ----------
    function comeca(m, opc) {
      modo = m; opc = opc || {};
      est = M.inicial(); hist = []; ultimo = null; acabou = false; pensando = false;
      humanos = m === 'cpu' ? [true, false] : [true, true];
      embaixo = m === 'online' ? online.info.lado : 0;
      $('fim').classList.remove('ativa'); mostra('partida');
      desenha(); anuncia();
      if (m === 'cpu') vezDoComputador();
    }
    function anuncia() {
      if (acabou) return;
      var vez = M.lado(est), extra = M.aviso ? M.aviso(est) : '';
      if (modo === 'online' && online.jogadores < 2) return aviso('Esperando o amigo entrar na sala <b>' + online.info.codigo + '</b>…');
      if (modo === 'cpu') aviso(humanos[vez] ? 'Sua vez! ' + extra : '<span class="pensando">O computador está pensando…</span>');
      else if (modo === 'online') aviso(vez === online.info.lado ? 'Sua vez! ' + extra : 'Vez do amigo… ' + extra);
      else aviso('Vez das <b>' + cfg.nomesLados[vez].toLowerCase() + '</b>. ' + extra);
    }
    function aplica(lance) {
      hist.push({ est: est, ultimo: ultimo });
      est = M.aplica(est, lance); ultimo = lance;
      JD.som(lance.comeu ? 'come' : 'move');
      var f = M.fim(est);
      if (f) { termina(f); return f; }
      desenha(); anuncia();
      return null;
    }
    function jogarHumano(lance) {
      if (acabou || pensando) return;
      var f = aplica(lance);
      if (modo === 'online') {
        online.enviar(M.serializa ? M.serializa(lance) : lance, f ? textoFim(f) : null).catch(function () {
          aviso('Não consegui enviar a jogada. Verifique a internet; ela será reenviada ao reconectar.');
        });
      }
      if (!f && modo === 'cpu') vezDoComputador();
    }
    function vezDoComputador() {
      if (acabou || humanos[M.lado(est)]) return;
      pensando = true; desenha(); anuncia();
      setTimeout(function () {
        var lance = M.ia(est, nivel);
        pensando = false;
        if (lance) aplica(lance);
      }, 350);
    }
    function textoFim(f) { return f.vencedor == null ? 'empate' : 'venceu:' + f.vencedor; }
    function termina(f) {
      acabou = true; desenha();
      var t = $('fim-t'), p = $('fim-p'), eu = modo === 'online' ? online.info.lado : (modo === 'cpu' ? 0 : null);
      if (f.vencedor == null) { t.textContent = '🤝 Empate!'; JD.som('move'); }
      else if (eu == null) { t.textContent = '🏆 Vitória das ' + cfg.nomesLados[f.vencedor].toLowerCase() + '!'; JD.som('vitoria'); JD.confete(); }
      else if (f.vencedor === eu) { t.textContent = '🏆 Você venceu!'; JD.som('vitoria'); JD.confete(); }
      else { t.textContent = modo === 'cpu' ? '🍫 O computador venceu' : '🍫 O amigo venceu'; JD.som('derrota'); }
      p.textContent = f.motivo || '';
      aviso(t.textContent);
      $('revanche').style.display = modo === 'online' ? 'none' : '';
      $('fim').classList.add('ativa');
    }

    // ---------- online ----------
    function ligaOnline() {
      online.ouvir(function (st, novas) {
        if (st.perdida) { aviso('Essa sala não existe mais. Crie uma nova.'); return; }
        novas.forEach(function (j) {
          var lance = M.desserializa ? M.desserializa(est, j.jogada) : j.jogada;
          if (lance) aplica(lance);
        });
        if (st.fim && /^desistiu:/.test(st.fim) && !acabou) {
          var quem = Number(st.fim.split(':')[1]);
          termina({ vencedor: 1 - quem, motivo: quem === online.info.lado ? 'Você desistiu da partida.' : 'O amigo desistiu da partida.' });
        }
        desenha(); anuncia();
      });
    }
    function criaSala() {
      online = new JDOnline.Partida(cfg.jogo);
      $('btn-criar').disabled = true;
      online.criar().then(function (i) {
        $('sala-box').style.display = 'block';
        $('sala-cod').textContent = i.codigo;
        $('sala-link').textContent = online.link();
        history.replaceState(null, '', '?sala=' + i.codigo);
        comeca('online'); ligaOnline();
      }).catch(function (e) { aviso2('Não deu para criar a sala: ' + e.message); $('btn-criar').disabled = false; });
    }
    function entraSala(codigo) {
      codigo = String(codigo || '').trim().toUpperCase();
      if (!codigo) return aviso2('Digite o código da sala.');
      online = new JDOnline.Partida(cfg.jogo);
      online.entrar(codigo).then(function (i) {
        if (i.jogo && i.jogo !== cfg.jogo) { location.href = '/jogo-' + i.jogo + '?sala=' + codigo; return; }
        history.replaceState(null, '', '?sala=' + codigo);
        $('sala-box').style.display = i.lado === 0 ? 'block' : 'none';
        $('sala-cod').textContent = codigo; $('sala-link').textContent = online.link();
        comeca('online'); ligaOnline();
      }).catch(function (e) {
        aviso2(e.status === 404 ? 'Sala não encontrada. Confira o código.' : e.status === 409 ? 'Essa sala já tem dois jogadores.' : 'Não deu para entrar: ' + e.message);
        mostra('inicio');
      });
    }
    function aviso2(t) { $('aviso-inicio').textContent = t; }

    // ---------- botões ----------
    document.querySelectorAll('[data-nivel]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('[data-nivel]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        nivel = b.dataset.nivel;
      });
    });
    $('btn-cpu').addEventListener('click', function () { comeca('cpu'); });
    $('btn-local').addEventListener('click', function () { comeca('local'); });
    $('btn-criar').addEventListener('click', criaSala);
    $('btn-entrar').addEventListener('click', function () { entraSala($('cod-entrar').value); });
    $('cod-entrar').addEventListener('keydown', function (e) { if (e.key === 'Enter') entraSala(this.value); });
    $('btn-compartilhar').addEventListener('click', function () { online && online.compartilhar(cfg.titulo); });
    $('desfazer').addEventListener('click', function () {
      if (!hist.length || modo === 'online') return;
      var volta = modo === 'cpu' ? (humanos[M.lado(hist[hist.length - 1].est)] ? 1 : 2) : 1;
      while (volta-- > 0 && hist.length) { var h = hist.pop(); est = h.est; ultimo = h.ultimo; }
      acabou = false; $('fim').classList.remove('ativa'); desenha(); anuncia();
      if (modo === 'cpu') vezDoComputador();
    });
    $('menu').addEventListener('click', function () {
      if (modo === 'online' && online && !acabou && !confirm('Sair da partida online? Isso conta como desistência.')) return;
      if (modo === 'online' && online) { online.sair(); history.replaceState(null, '', location.pathname); }
      online = null; modo = null; $('fim').classList.remove('ativa'); $('sala-box').style.display = 'none'; mostra('inicio');
    });
    $('revanche').addEventListener('click', function () { comeca(modo); });
    $('fim-menu').addEventListener('click', function () { $('menu').click(); });
    $('fim-fecha').addEventListener('click', function () { $('fim').classList.remove('ativa'); });

    var q = new URLSearchParams(location.search).get('sala');
    if (q) entraSala(q); else mostra('inicio');
  }
  window.JT = { iniciar: iniciar };
})();
