// Paredão Doce online: dois celulares, em tempo real.
// Cada aparelho manda várias vezes por segundo a posição do próprio travessão e os "eventos"
// (rebati a bola, deixei passar, recomeço). O servidor só repassa para o outro lado.
// Tudo na memória: sem banco, sem cadastro.
const crypto = require("crypto");
const express = require("express");

const MAX_SALAS = 300;
const VIDA_MS = 60 * 60 * 1000;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const salas = new Map();
const limpaNome = (n) => String(n || "").replace(/[<>&"']/g, "").trim().slice(0, 16);

function codigoNovo() {
  for (let t = 0; t < 50; t++) { let c = ""; for (let i = 0; i < 5; i++) c += LETRAS[crypto.randomInt(LETRAS.length)]; if (!salas.has(c)) return c; }
  return null;
}
setInterval(() => { const agora = Date.now(); for (const [c, s] of salas) if (agora - s.ultimo > VIDA_MS) salas.delete(c); }, 5 * 60 * 1000).unref();

const router = express.Router();
router.use(express.json({ limit: "4kb" }));

router.post("/", (req, res) => {
  if (salas.size >= MAX_SALAS) return res.status(503).json({ erro: "muitas salas abertas, tente daqui a pouco" });
  const codigo = codigoNovo(); if (!codigo) return res.status(503).json({ erro: "tente de novo" });
  const t = crypto.randomBytes(16).toString("hex");
  salas.set(codigo, { tokens: [t, null], nomes: [limpaNome(req.body && req.body.nome) || "Jogador 1", ""], extra: [String(req.body && req.body.id || ""), ""], x: [0.5, 0.5], ev: [[], []], esperando: [[], []], visto: [Date.now(), 0], ultimo: Date.now() });
  res.json({ codigo, token: t, lado: 0 });
});

router.post("/:codigo/entrar", (req, res) => {
  const codigo = String(req.params.codigo).toUpperCase(), s = salas.get(codigo);
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  if (s.tokens[1]) return res.status(409).json({ erro: "a sala já está cheia" });
  s.tokens[1] = crypto.randomBytes(16).toString("hex"); s.nomes[1] = limpaNome(req.body && req.body.nome) || "Jogador 2"; s.extra[1] = String(req.body && req.body.id || "").slice(0, 20); s.visto[1] = Date.now();
  res.json({ codigo, token: s.tokens[1], lado: 1 });
});

// vez: manda o meu travessão (x de 0 a 1) e meus eventos novos; recebe o do outro e os eventos dele desde "desde"
router.post("/:codigo/vez", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  const b = req.body || {};
  const lado = s.tokens.indexOf(String(b.token || ""));
  if (lado < 0) return res.status(403).json({ erro: "você não está nesta sala" });
  const agora = Date.now(); s.visto[lado] = agora; s.ultimo = agora;
  const x = Number(b.x); if (Number.isFinite(x)) s.x[lado] = Math.max(0, Math.min(1, x));
  if (Array.isArray(b.ev)) b.ev.slice(0, 10).forEach((e) => { const txt = JSON.stringify(e); if (txt.length < 300) s.ev[lado].push(JSON.parse(txt)); });
  if (Array.isArray(b.ev) && b.ev.length) avisa(s, 1 - lado);
  if (s.ev[lado].length > 400) { const k = s.ev[lado].length - 300; s.ev[lado].splice(0, k); s.ev[lado].n0 = (s.ev[lado].n0 || 0) + k; }   // guarda só os últimos
  res.json(resposta(s, lado, b.desde));
});

// os eventos levam um número: o primeiro é ev.n0
function resposta(s, lado, desdeTxt) {
  const agora = Date.now(), outro = 1 - lado, desde = Math.max(0, Number(desdeTxt) || 0);
  const lista = s.ev[outro], n0 = lista.n0 || 0, total = n0 + lista.length;
  return {
    x: s.x[outro], ev: lista.slice(Math.max(0, desde - n0)), total,
    nomes: s.nomes, extra: s.extra,
    online: [agora - s.visto[0] < 5000, s.tokens[1] ? agora - s.visto[1] < 5000 : false],
  };
}
// quem está esperando eventos do outro lado recebe na hora
function avisa(s, lado) {
  const lista = s.esperando[lado]; s.esperando[lado] = [];
  lista.forEach((w) => { clearTimeout(w.timer); if (!w.res.writableEnded) w.res.json(resposta(s, lado, w.desde)); });
}
// espera: fica aguardando (até 15 s) um evento novo do outro aparelho
router.get("/:codigo/espera", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  const q = req.query || {}, lado = s.tokens.indexOf(String(q.token || ""));
  if (lado < 0) return res.status(403).json({ erro: "você não está nesta sala" });
  const desde = Math.max(0, Number(q.desde) || 0), lista = s.ev[1 - lado];
  if ((lista.n0 || 0) + lista.length > desde || s.esperando[lado].length > 3) return res.json(resposta(s, lado, desde));
  const w = { res, desde, timer: setTimeout(() => { s.esperando[lado] = s.esperando[lado].filter((x) => x !== w); if (!res.writableEnded) res.json(resposta(s, lado, desde)); }, 15000) };
  s.esperando[lado].push(w);
  res.on("close", () => { clearTimeout(w.timer); s.esperando[lado] = s.esperando[lado].filter((x) => x !== w); });
});

module.exports = router;
