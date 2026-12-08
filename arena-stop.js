// Stop da turma online: de 2 a 8 jogadores, cada um no seu celular.
// O celular do anfitrião (quem criou a sala) comanda a partida: sorteia a letra, mostra os temas e conta os votos.
// O servidor só guarda o último recado de cada um e repassa. Tudo na memória: sem banco, sem cadastro.
const crypto = require("crypto");
const express = require("express");

const MAX_SALAS = 200, MAX_JOG = 8, VIDA_MS = 2 * 60 * 60 * 1000, AUSENTE_MS = 15000;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const salas = new Map();
const limpa = (n, t) => String(n || "").replace(/[<>&"']/g, "").trim().slice(0, t);

function codigoNovo() {
  for (let t = 0; t < 50; t++) { let c = ""; for (let i = 0; i < 5; i++) c += LETRAS[crypto.randomInt(LETRAS.length)]; if (!salas.has(c)) return c; }
  return null;
}
setInterval(() => { const agora = Date.now(); for (const [c, s] of salas) if (agora - s.ultimo > VIDA_MS || s.fechada && agora - s.ultimo > 60000) salas.delete(c); }, 60 * 1000).unref();

const router = express.Router();
router.use(express.json({ limit: "12kb" }));

function novoJogador(b) { return { token: crypto.randomBytes(16).toString("hex"), nome: limpa(b.nome, 14) || "Jogador", id: limpa(b.id, 20), visto: Date.now(), est: null, saiu: false }; }

router.post("/", (req, res) => {
  if (salas.size >= MAX_SALAS) return res.status(503).json({ erro: "muitas salas abertas, tente daqui a pouco" });
  const codigo = codigoNovo(); if (!codigo) return res.status(503).json({ erro: "tente de novo" });
  const j = novoJogador(req.body || {});
  salas.set(codigo, { jog: [j], ultimo: Date.now(), fechada: false });
  res.json({ codigo, token: j.token, lado: 0 });
});

router.post("/:codigo/entrar", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s || s.fechada) return res.status(404).json({ erro: "sala não encontrada" });
  const agora = Date.now();
  // vaga de quem saiu pode ser reaproveitada
  let lado = s.jog.findIndex((j, i) => i > 0 && (j.saiu || agora - j.visto > AUSENTE_MS * 4));
  if (lado < 0) { if (s.jog.length >= MAX_JOG) return res.status(409).json({ erro: "a sala já está cheia (8 jogadores)" }); lado = s.jog.length; s.jog.push(null); }
  const j = novoJogador(req.body || {}); s.jog[lado] = j; s.ultimo = agora;
  res.json({ codigo: String(req.params.codigo).toUpperCase(), token: j.token, lado });
});

function lista(s) { const agora = Date.now(); return s.jog.map((j) => ({ nome: j.nome, id: j.id, online: !j.saiu && agora - j.visto < AUSENTE_MS })); }

// vez: manda o meu recado; o anfitrião recebe o de todos, os outros recebem o do anfitrião
router.post("/:codigo/vez", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  const b = req.body || {}, lado = s.jog.findIndex((j) => j.token === String(b.token || ""));
  if (lado < 0) return res.status(403).json({ erro: "você não está nesta sala" });
  const agora = Date.now(), eu = s.jog[lado]; eu.visto = agora; eu.saiu = false; s.ultimo = agora;
  if (b.est && typeof b.est === "object") { const txt = JSON.stringify(b.est); if (txt.length < 10000) eu.est = JSON.parse(txt); }
  // o anfitrião pode sair rapidinho do navegador (para mandar o convite no WhatsApp): a sala só fecha se ele sair de vez
  const dono = s.jog[0], donoOn = !dono.saiu && agora - dono.visto < 60000;
  if (lado === 0) return res.json({ jogadores: lista(s), est: s.jog.map((j) => j.est) });
  res.json({ jogadores: lista(s), host: dono.est, fechada: s.fechada || !donoOn });
});

router.post("/:codigo/sair", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.json({ ok: true });
  const b = req.body || {}, lado = s.jog.findIndex((j) => j.token === String(b.token || ""));
  if (lado === 0) s.fechada = true;
  if (lado >= 0) s.jog[lado].saiu = true;
  res.json({ ok: true });
});

module.exports = router;
