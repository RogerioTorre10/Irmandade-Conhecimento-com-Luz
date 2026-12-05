// Batalha online da Cobrinha de Bala: cada colega no seu celular, todos na mesma mesa de confeitos.
// Tudo fica na memória do servidor: sem banco, sem cadastro, sem dados pessoais.
// Cada aparelho cuida da própria cobrinha e manda a posição várias vezes por segundo;
// o servidor junta todo mundo, cuida dos confeitos e do placar.
// Quem sai ou cai da internet pode voltar com o mesmo link enquanto a sala existir.
const crypto = require("crypto");
const express = require("express");

const MUNDO = 1600;
const MAX_SALAS = 200;
const MAX_JOGADORES = 12;
const CONFEITOS = 320;
const SUMIU_MS = 12 * 1000;          // sem notícias há 12 s: some da mesa (pode voltar)
const VIDA_SALA_MS = 60 * 60 * 1000; // sala vazia por 1 hora: fecha
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TURMA = new Set(["brigadeirao", "docileidi", "pacocadu", "baladeiro", "chicletina", "merengudo", "pirulitando", "batatadoze", "mariamolem", "marshimala", "suspiriudo", "pipocuda", "chocoholmes", "bombucado", "karolina", "bombozuda", "bombalhado"]);
const CORES = 7;

const salas = new Map();
const token = () => crypto.randomBytes(16).toString("hex");
const limpaNome = (n) => String(n || "").replace(/[<>&"']/g, "").trim().slice(0, 16);
const num = (v, max) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0; };

function codigoNovo() {
  for (let t = 0; t < 50; t++) {
    let c = "";
    for (let i = 0; i < 5; i++) c += LETRAS[crypto.randomInt(LETRAS.length)];
    if (!salas.has(c)) return c;
  }
  return null;
}

// Confeitos: cada mudança vira um evento numerado, para o celular só baixar o que mudou.
function addConfeito(s, x, y, v) {
  const id = ++s.ultimoId;
  const f = [id, num(x, MUNDO), num(y, MUNDO), v || 1, crypto.randomInt(CORES)];
  s.comida.set(id, f);
  s.eventos.push({ v: ++s.versao, a: f });
}
function tiraConfeito(s, id) {
  if (!s.comida.delete(id)) return false;
  s.eventos.push({ v: ++s.versao, d: id });
  return true;
}
function encher(s) {
  while (s.comida.size < CONFEITOS) addConfeito(s, 30 + Math.random() * (MUNDO - 60), 30 + Math.random() * (MUNDO - 60), 1);
  if (s.eventos.length > 1500) s.eventos.splice(0, s.eventos.length - 1000);
}
function novaSala() {
  const s = { jogadores: new Map(), comida: new Map(), eventos: [], versao: 0, ultimoId: 0, criada: Date.now(), ultimo: Date.now() };
  encher(s);
  return s;
}

function limpa() {
  const agora = Date.now();
  for (const [c, s] of salas) {
    for (const [pid, j] of s.jogadores) if (agora - j.visto > SUMIU_MS && j.vivo) { j.vivo = false; }
    if (agora - s.ultimo > VIDA_SALA_MS) salas.delete(c);
  }
}
setInterval(limpa, 60 * 1000).unref();

function entrar(s, nome, personagem) {
  if (s.jogadores.size >= MAX_JOGADORES) {
    // libera a vaga de quem sumiu há bastante tempo
    const agora = Date.now();
    for (const [pid, j] of s.jogadores) if (agora - j.visto > 5 * 60 * 1000) s.jogadores.delete(pid);
    if (s.jogadores.size >= MAX_JOGADORES) return null;
  }
  const pid = crypto.randomBytes(4).toString("hex");
  const t = token();
  s.jogadores.set(pid, { pid, token: t, nome: limpaNome(nome) || "Colega", id: TURMA.has(personagem) ? personagem : "chicletina", vivo: false, x: 0, y: 0, ang: 0, tam: 0, seg: [], engoliu: 0, maior: 0, visto: Date.now() });
  s.ultimo = Date.now();
  return { pid, token: t };
}

function publico(s, euPid) {
  const agora = Date.now();
  const cobras = [];
  for (const j of s.jogadores.values()) {
    if (j.pid === euPid) continue;
    if (!j.vivo || agora - j.visto > SUMIU_MS) continue;
    cobras.push({ p: j.pid, n: j.nome, i: j.id, x: j.x, y: j.y, a: j.ang, t: j.tam, s: j.seg, tb: j.turbo ? 1 : 0, nv: j.nv ? 1 : 0 });
  }
  const placar = [...s.jogadores.values()]
    .filter((j) => agora - j.visto < 60 * 1000)
    .map((j) => ({ p: j.pid, n: j.nome, i: j.id, e: j.engoliu, t: j.vivo ? j.tam : 0, m: j.maior }))
    .sort((a, b) => b.e - a.e || b.t - a.t).slice(0, 12);
  return { cobras, placar };
}

const router = express.Router();
router.use(express.json({ limit: "8kb" }));

router.post("/", (req, res) => {
  limpa();
  if (salas.size >= MAX_SALAS) return res.status(503).json({ erro: "muitas salas abertas, tente daqui a pouco" });
  const codigo = codigoNovo();
  if (!codigo) return res.status(503).json({ erro: "tente de novo" });
  const s = novaSala();
  salas.set(codigo, s);
  const j = entrar(s, req.body && req.body.nome, req.body && req.body.id);
  res.json({ codigo, mundo: MUNDO, ...j });
});

router.post("/:codigo/entrar", (req, res) => {
  const codigo = String(req.params.codigo).toUpperCase();
  const s = salas.get(codigo);
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  const j = entrar(s, req.body && req.body.nome, req.body && req.body.id);
  if (!j) return res.status(409).json({ erro: "a sala está cheia (máximo " + MAX_JOGADORES + ")" });
  res.json({ codigo, mundo: MUNDO, ...j });
});

// O celular manda a própria cobrinha e recebe as dos colegas + confeitos que mudaram.
router.post("/:codigo/vez", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.status(404).json({ erro: "sala não encontrada" });
  const b = req.body || {};
  const j = [...s.jogadores.values()].find((x) => x.token === String(b.token || ""));
  if (!j) return res.status(403).json({ erro: "você não está nesta sala" });
  const agora = Date.now();
  j.visto = agora; s.ultimo = agora;
  if (b.id && TURMA.has(b.id)) j.id = b.id;

  // morreu? vira confeito e o placar de quem engoliu sobe
  if (b.morri && j.vivo) {
    j.vivo = false;
    for (let k = 0; k < j.seg.length; k += 1) { const p = j.seg[k]; addConfeito(s, p[0] + (Math.random() * 14 - 7), p[1] + (Math.random() * 14 - 7), 2); }
    const quem = s.jogadores.get(String(b.morri.por || ""));
    if (quem && quem !== j) quem.engoliu++;
  }
  const c = b.c;
  if (c && !b.morri) {
    j.vivo = true;
    j.x = num(c.x, MUNDO); j.y = num(c.y, MUNDO); j.ang = Math.round((Number(c.a) || 0) * 100) / 100;
    j.tam = num(c.t, 2000); j.turbo = !!c.tb; j.nv = !!c.nv;
    j.seg = Array.isArray(c.s) ? c.s.slice(0, 90).map((p) => [num(p && p[0], MUNDO), num(p && p[1], MUNDO)]) : [];
    j.maior = Math.max(j.maior, j.tam);
  }
  if (Array.isArray(b.comi)) b.comi.slice(0, 40).forEach((id) => tiraConfeito(s, Number(id)));
  if (Array.isArray(b.solta)) b.solta.slice(0, 10).forEach((p) => addConfeito(s, p && p[0], p && p[1], 1)); // turbo gasta bala
  encher(s);

  const fv = Number(b.fv) || 0;
  let comida;
  if (fv === 0 || !s.eventos.length || fv < s.eventos[0].v - 1) comida = { tudo: [...s.comida.values()] };
  else comida = { ev: s.eventos.filter((e) => e.v > fv) };
  res.json({ ...publico(s, j.pid), comida, fv: s.versao });
});

router.post("/:codigo/sair", (req, res) => {
  const s = salas.get(String(req.params.codigo).toUpperCase());
  if (!s) return res.json({ ok: true });
  for (const [pid, j] of s.jogadores) if (j.token === String(req.body && req.body.token || "")) s.jogadores.delete(pid);
  res.json({ ok: true });
});

module.exports = router;
