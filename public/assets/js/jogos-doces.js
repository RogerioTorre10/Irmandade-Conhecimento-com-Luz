// Ajudantes comuns dos jogos da Doce Confusão: personagens, sons, confete e recordes.
;(function () {
  'use strict';
  var TURMA = [
    ["brigadeirao","Brigadeirão"],["docileidi","Docileidi"],["pacocadu","Paçocadu"],["baladeiro","Baladeiro"],
    ["chicletina","Chicletina"],["merengudo","Merengudo"],["pirulitando","Pirulitando"],["batatadoze","Batatadoze"],
    ["mariamolem","Mariamolem"],["marshimala","Marshimala"],["suspiriudo","Suspiriudo"],["pipocuda","Pipocuda"],
    ["chocoholmes","Chocoholmes"],["bombucado","Bombucado"],["karolina","Karolina"],["bombozuda","Bombozuda"],
    ["bombalhado","Bombalhado"]
  ];
  var ac = null;
  function som(tipo) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var t = ac.currentTime;
      var tocar = function (freq, ini, dur, forma, vol) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = forma; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, t + ini); g.gain.exponentialRampToValueAtTime(0.001, t + ini + dur);
        o.connect(g); g.connect(ac.destination); o.start(t + ini); o.stop(t + ini + dur + 0.02);
      };
      if (tipo === 'clique') tocar(520, 0, 0.07, 'sine', 0.15);
      if (tipo === 'move') { tocar(330, 0, 0.08, 'triangle', 0.2); }
      if (tipo === 'come') { tocar(440, 0, 0.08, 'square', 0.12); tocar(660, 0.07, 0.12, 'square', 0.12); }
      if (tipo === 'erro') { tocar(220, 0, 0.18, 'square', 0.22); tocar(160, 0.16, 0.3, 'square', 0.22); }
      if (tipo === 'vitoria') { [523, 659, 784, 1046].forEach(function (f, i) { tocar(f, i * 0.12, 0.3, 'triangle', 0.25); }); }
      if (tipo === 'derrota') { [392, 330, 262].forEach(function (f, i) { tocar(f, i * 0.18, 0.35, 'sine', 0.22); }); }
    } catch (_) {}
  }
  function confete() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var cores = ['#ff6fa5', '#ffd54f', '#4fd1c5', '#b388ff', '#5c3317', '#ffffff'];
    for (var i = 0; i < 70; i++) {
      var d = document.createElement('span'); d.className = 'jd-confete';
      d.style.left = Math.random() * 100 + 'vw'; d.style.background = cores[i % cores.length];
      d.style.animationDuration = 2 + Math.random() * 2.5 + 's'; d.style.animationDelay = Math.random() * 0.8 + 's';
      document.body.appendChild(d);
      (function (el) { setTimeout(function () { el.remove(); }, 5500); })(d);
    }
  }
  function ler(chave, padrao) { try { var v = localStorage.getItem(chave); return v == null ? padrao : JSON.parse(v); } catch (_) { return padrao; } }
  function gravar(chave, valor) { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (_) {} }
  function img(id) { return '/assets/img/doce-confusao/' + id + '.webp'; }
  function fmt(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  window.JD = { TURMA: TURMA, som: som, confete: confete, ler: ler, gravar: gravar, img: img, fmt: fmt };
})();
