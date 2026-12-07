// Come-Come da turma online: dois celulares, em tempo real.
// O aparelho de quem criou a sala roda o jogo e manda o retrato da partida; o outro manda a posição do próprio personagem.
// O servidor só guarda o último retrato de cada lado e repassa. Tudo na memória: sem banco, sem cadastro.
const crypto = require("crypto");
const express = require("express");

const MAX_SALAS = 300;
const VIDA_MS = 60 * 60 * 1000;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const salas = new Map();
const limpa = (n, t) => String(n || "").replace(/[<>&"']/g, "").trim().slice(0, t);

function codigoNovo() {
  for (let t = 0; t < 50; t++) { let c = ""; for (let i = 0; i < 5; i++) c += LETRAS[crypto.randomInt(LETRAS.length)]; if (!salas.has(c)) return c; }
  return null;
}
setInterval(() => { const agora = Date.now(); for (const [c, s] of salas) if (agora - s.ultimo > VIDA_MS) salas.delete(c); }, 5 * 60 * 1000).unref();

const router = express.Router();
router.use(express.json({ limit: "6kb" }));

router.post("/", (req, res) => {
  if (salas.size >= MAX_SALAS) return res.status(503).json({ erro: "muitas salas abertas, tente daqui a pouco" });
  const codigo = codigoNovo(); if (!codigo) return res.status(503).json({ erro: "tente de novo" });
  const b = req.body || {}, t = crypto.randomBytes(16).toString("hex");
  salas.set(codigo, { tokens: [t, null], extra: [limpa(b.id, 20), ""], papel: b.papel === "C" ? "C" : "F", est: [null, null], visto: [Date.now(), 0], ultimo: Date.now() });
  res.json({ codigo, token: t, lado: 0 });
});

router.post("/:codigo/entrar", (req, res) => {
  const codigo = String(req.params.codigo).toUpperCase(), s = salas.get(codigo);
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  if (s.tokens[1]) return res.status(409).json({ erro: "a sala já está cheia" });
  s.tokens[1] = crypto.randomBytes(16).toString("hex"); s.extra[1] = limpa(req.body && req.body.id, 20); s.visto[1] = Date.now();
  res.json({ codigo, token: s.tokens[1], lado: 1, papelDono: s.papel });
});

// vez: manda o meu retrato e recebe o do outro
router.post("/:codigo/vez", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  const b = req.body || {}, lado = s.tokens.indexOf(String(b.token || ""));
  if (lado < 0) return res.status(403).json({ erro: "você não está nesta sala" });
  const agora = Date.now(); s.visto[lado] = agora; s.ultimo = agora;
  if (b.est && typeof b.est === "object") { const txt = JSON.stringify(b.est); if (txt.length < 5000) s.est[lado] = JSON.parse(txt); }
  res.json({
    est: s.est[1 - lado], extra: s.extra, papelDono: s.papel,
    online: [agora - s.visto[0] < 5000, s.tokens[1] ? agora - s.visto[1] < 5000 : false],
  });
});

module.exports = router;
