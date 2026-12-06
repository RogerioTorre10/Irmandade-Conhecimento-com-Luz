// Salas online dos jogos (dama, xadrez): cada jogador no seu aparelho.
// Tudo fica na memória do servidor: sem banco, sem cadastro, sem dados pessoais.
// Uma sala some sozinha depois de 3 horas sem jogadas.
const crypto = require("crypto");
const express = require("express");

const JOGOS = new Set(["dama", "xadrez", "forca", "naval", "catapulta", "velha", "penaltis"]);
const MAX_SALAS = 500;
const VIDA_MS = 3 * 60 * 60 * 1000;
const ESPERA_MS = 25 * 1000;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const salas = new Map();

function codigoNovo() {
  for (let t = 0; t < 50; t++) {
    let c = "";
    for (let i = 0; i < 5; i++) c += LETRAS[crypto.randomInt(LETRAS.length)];
    if (!salas.has(c)) return c;
  }
  return null;
}
const token = () => crypto.randomBytes(16).toString("hex");

function limpa() {
  const agora = Date.now();
  for (const [c, s] of salas) if (agora - s.ultimo > VIDA_MS) { avisa(s); salas.delete(c); }
}
setInterval(limpa, 10 * 60 * 1000).unref();

function estado(s, desde) {
  return {
    jogo: s.jogo,
    jogadas: s.jogadas.slice(desde),
    total: s.jogadas.length,
    jogadores: s.tokens.filter(Boolean).length,
    nomes: s.nomes,
    fim: s.fim || null,
  };
}
function avisa(s) {
  const esperando = s.esperando; s.esperando = [];
  for (const w of esperando) { clearTimeout(w.timer); w.res.json(estado(s, w.desde)); }
}
const limpaNome = (n) => String(n || "").replace(/[<>]/g, "").trim().slice(0, 20);

const router = express.Router();
router.use(express.json({ limit: "4kb" }));

// Cria a sala: quem cria joga com as peças claras/brancas (lado 0).
router.post("/", (req, res) => {
  limpa();
  const jogo = String(req.body && req.body.jogo || "");
  if (!JOGOS.has(jogo)) return res.status(400).json({ erro: "jogo inválido" });
  if (salas.size >= MAX_SALAS) return res.status(503).json({ erro: "muitas salas abertas, tente daqui a pouco" });
  const codigo = codigoNovo();
  if (!codigo) return res.status(503).json({ erro: "tente de novo" });
  const t = token();
  salas.set(codigo, { jogo, tokens: [t, null], nomes: [limpaNome(req.body.nome) || "Jogador 1", ""], jogadas: [], esperando: [], ultimo: Date.now(), fim: null });
  res.json({ codigo, token: t, lado: 0 });
});

// Entra na sala como segundo jogador (peças escuras/pretas, lado 1).
router.post("/:codigo/entrar", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  if (s.tokens[1]) return res.status(409).json({ erro: "a sala já está cheia" });
  s.tokens[1] = token(); s.nomes[1] = limpaNome(req.body && req.body.nome) || "Jogador 2"; s.ultimo = Date.now();
  avisa(s);
  res.json({ codigo: String(req.params.codigo).toUpperCase(), token: s.tokens[1], lado: 1, jogo: s.jogo });
});

// Envia uma jogada. n = número da jogada (para não duplicar nem atropelar a vez).
router.post("/:codigo/jogada", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  const lado = s.tokens.indexOf(String(req.body && req.body.token || ""));
  if (lado < 0) return res.status(403).json({ erro: "você não está nesta sala" });
  if (s.fim) return res.status(409).json({ erro: "a partida já terminou" });
  const { n, jogada, fim, vez } = req.body;
  if (n !== s.jogadas.length) return res.status(409).json({ erro: "fora de ordem", total: s.jogadas.length });
  if (vez !== lado) return res.status(409).json({ erro: "não é a sua vez" });
  const txt = JSON.stringify(jogada || null);
  if (txt.length > 1500) return res.status(400).json({ erro: "jogada grande demais" });
  s.jogadas.push({ lado, jogada: JSON.parse(txt) });
  if (fim) s.fim = String(fim).slice(0, 40);
  s.ultimo = Date.now();
  avisa(s);
  res.json({ ok: true, total: s.jogadas.length });
});

// Desistir / encerrar.
router.post("/:codigo/sair", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.json({ ok: true });
  const lado = s.tokens.indexOf(String(req.body && req.body.token || ""));
  if (lado < 0) return res.status(403).json({ erro: "você não está nesta sala" });
  if (!s.fim) s.fim = "desistiu:" + lado;
  s.ultimo = Date.now(); avisa(s);
  res.json({ ok: true });
});

// Acompanha a sala (espera até 25 s por novidade).
router.get("/:codigo", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  const desde = Math.max(0, Number(req.query.desde) || 0);
  const jogadores = Number(req.query.jogadores) || 0;
  if (s.jogadas.length > desde || s.fim || s.tokens.filter(Boolean).length !== jogadores || req.query.agora) return res.json(estado(s, desde));
  if (s.esperando.length > 20) return res.json(estado(s, desde));
  const w = { res, desde, timer: setTimeout(() => { s.esperando = s.esperando.filter((x) => x !== w); res.json(estado(s, desde)); }, ESPERA_MS) };
  s.esperando.push(w);
  res.on("close", () => { clearTimeout(w.timer); s.esperando = s.esperando.filter((x) => x !== w); });
});

module.exports = router;
