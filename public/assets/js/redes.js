// /assets/js/redes.js — "Siga a Irmandade": convida (sem obrigar) quem usa o site a seguir as redes.
// 1) Uma faixa "Siga a turma" antes do rodapé.
// 2) No fim de cada partida dos jogos, o capítulo mais novo da Doce Confusão com o player do YouTube
//    (o play é da própria pessoa, então conta como visualização no canal) + os botões de seguir.
// Nada aqui bloqueia jogo nenhum. Se algo falhar, a página continua normal.
;(function () {
  'use strict';
  var REDES = [
    { n: 'TikTok', u: 'https://www.tiktok.com/@irmandadeluz', c: '#111111', e: '🎵' },
    { n: 'Kwai', u: 'https://www.kwai.com/@irmandadeluz', c: '#ff7a00', e: '🧡' },
    { n: 'Instagram', u: 'https://www.instagram.com/conhecimento_com_luz', c: '#d62976', e: '📸' },
    { n: 'Facebook', u: 'https://www.facebook.com/IrmandadeConhecimentoComLuz', c: '#1877f2', e: '👍' },
    { n: 'YouTube', u: 'https://www.youtube.com/@ConhecimentoComLuz?sub_confirmation=1', c: '#e62117', e: '▶' },
    { n: 'Telegram', u: 'https://t.me/irmandade_conhecimento_luz', c: '#229ed9', e: '✈' }
  ];
  // usada quando o servidor ainda não respondeu (capítulos já publicados)
  var RESERVA = [
    { id: '9txfv0fwTXk', titulo: 'Doce Confusão — Capítulo 1: Só cabem 5 #Shorts', data: '2026-11-29' },
    { id: 'SdwfpyOrmdA', titulo: 'Hoje é Natal — Doce Confusão | Clipe de Natal | Rogério A S Torres', data: '2026-12-02' }
  ];

  var css = '' +
    '.rd-faixa{max-width:900px;margin:18px auto 6px;padding:12px 14px;border-radius:20px;background:rgba(255,248,236,.95);border:3px solid #5c3317;box-shadow:0 5px 0 rgba(92,51,23,.25);text-align:center;color:#5c3317;font-family:inherit}' +
    '.rd-faixa b{color:#e2457f}' +
    '.rd-tit{font-weight:800;font-size:16px;margin:0 0 8px}' +
    '.rd-botoes{display:flex;flex-wrap:wrap;gap:7px;justify-content:center}' +
    '.rd-btn{display:inline-flex;align-items:center;gap:5px;color:#fff !important;text-decoration:none;font-weight:800;font-size:14px;padding:8px 12px;border-radius:999px;box-shadow:0 3px 0 rgba(0,0,0,.25);line-height:1}' +
    '.rd-btn:active{transform:translateY(2px);box-shadow:none}' +
    '.rd-fim{margin-top:14px;padding-top:12px;border-top:2px dashed #e8d5bd;text-align:center}' +
    '.rd-fim .rd-tit{font-size:15px}' +
    '.rd-video{position:relative;margin:8px auto;border-radius:16px;overflow:hidden;background:#000;cursor:pointer;width:100%}' +
    '.rd-video.v{aspect-ratio:9/16;max-width:210px}.rd-video.h{aspect-ratio:16/9;max-width:420px}' +
    '.rd-video img{width:100%;height:100%;object-fit:cover;display:block;opacity:.92}' +
    '.rd-video .rd-play{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}' +
    '.rd-video .rd-play span{width:64px;height:46px;border-radius:14px;background:#e62117;color:#fff;font-size:24px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,.4)}' +
    '.rd-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}' +
    '.rd-mini{font-size:12px;opacity:.8;margin:6px 0 0}' +
    '.rd-fim .rd-video.v{max-width:150px}';

  function estilo() {
    if (document.getElementById('rd-css')) return;
    var s = document.createElement('style'); s.id = 'rd-css'; s.textContent = css; document.head.appendChild(s);
  }
  function botoes(menor) {
    var d = document.createElement('div'); d.className = 'rd-botoes';
    REDES.forEach(function (r) {
      var a = document.createElement('a'); a.className = 'rd-btn'; a.href = r.u; a.target = '_blank'; a.rel = 'noopener';
      a.style.background = r.c; if (menor) { a.style.fontSize = '12px'; a.style.padding = '7px 10px'; }
      a.textContent = r.e + ' ' + r.n; a.setAttribute('aria-label', 'Seguir a Irmandade no ' + r.n);
      d.appendChild(a);
    });
    return d;
  }
  // Player "leve": mostra a capa; só carrega o YouTube quando a pessoa aperta o play.
  function video(id, titulo, vertical) {
    var v = document.createElement('div');
    v.className = 'rd-video ' + (vertical ? 'v' : 'h');
    v.setAttribute('role', 'button'); v.setAttribute('tabindex', '0'); v.setAttribute('aria-label', 'Assistir: ' + (titulo || 'vídeo'));
    v.innerHTML = '<img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg"><div class="rd-play"><span>▶</span></div>';
    function toca() {
      if (v.querySelector('iframe')) return;
      v.innerHTML = '<iframe src="https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1" title="' + String(titulo || 'Vídeo').replace(/"/g, '') + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    }
    v.addEventListener('click', toca);
    v.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toca(); } });
    return v;
  }
  var cacheVideos = null;
  function videos() {
    if (cacheVideos) return cacheVideos;
    cacheVideos = fetch('/api/youtube').then(function (r) { return r.json(); })
      .then(function (j) { return (j && j.videos && j.videos.length) ? j.videos : RESERVA; })
      .catch(function () { return RESERVA; });
    return cacheVideos;
  }
  var ehVertical = function (v) { return /#shorts|cap[ií]tulo/i.test(v.titulo); };

  function faixa() {
    var alvo = document.querySelector('.jd-rodape, body > footer');
    if (!alvo || document.querySelector('.rd-faixa')) return;
    var f = document.createElement('section'); f.className = 'rd-faixa'; f.setAttribute('aria-label', 'Siga a Irmandade');
    f.innerHTML = '<p class="rd-tit">Curtiu? <b>Siga a turma</b> e acompanhe as novelas, músicas e novidades! 💛</p>';
    f.appendChild(botoes(false));
    var p = document.createElement('p'); p.className = 'rd-mini';
    p.innerHTML = '📺 Novelas e clipes no site: <a href="/novelas" style="color:#e2457f;font-weight:800">assistir aqui</a>';
    f.appendChild(p);
    alvo.parentNode.insertBefore(f, alvo);
  }

  // Fim de partida: quando a janela de "jogar de novo" aparece, mostra o capítulo mais novo.
  function fimDePartida() {
    var modal = document.querySelector('.jd-modal');
    if (!modal) return;
    var caixa = modal.querySelector('.jd-caixa');
    var ok = modal.querySelector('#tela-ok');
    if (!caixa || !ok) return;
    function confere() {
      var ativo = modal.classList.contains('ativa') && /de novo|novamente/i.test(ok.textContent || '');
      var bloco = caixa.querySelector('.rd-fim');
      if (!ativo) { if (bloco) bloco.remove(); return; }   // fecha a janela: para o vídeo
      if (bloco) return;
      bloco = document.createElement('div'); bloco.className = 'rd-fim';
      bloco.innerHTML = '<p class="rd-tit">🍬 A turma tem novela! Já viu o capítulo novo?</p>';
      caixa.appendChild(bloco);
      videos().then(function (vs) {
        var cap = vs.filter(function (v) { return /doce confus[aã]o/i.test(v.titulo) && /cap[ií]tulo/i.test(v.titulo); })[0] || vs[0];
        if (cap && bloco.isConnected) bloco.appendChild(video(cap.id, cap.titulo, ehVertical(cap)));
        var p = document.createElement('p'); p.className = 'rd-tit'; p.style.marginTop = '8px'; p.textContent = 'Siga para não perder o próximo:';
        bloco.appendChild(p); bloco.appendChild(botoes(true));
      });
    }
    new MutationObserver(confere).observe(modal, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(confere).observe(ok, { childList: true, characterData: true, subtree: true });
  }

  function iniciar() {
    try { estilo(); if (!document.body.hasAttribute('data-sem-faixa')) faixa(); fimDePartida(); } catch (_) {}
  }
  window.RedesIrmandade = { REDES: REDES, botoes: function (m) { estilo(); return botoes(m); }, video: function (id, t, v) { estilo(); return video(id, t, v); }, videos: videos, vertical: ehVertical };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
