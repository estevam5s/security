const express = require("express");
const { exec } = require("child_process");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const banco = require("./banco");
const app = express();

app.get("/produtos", async (req, res) => {
  const lista = await banco.query("SELECT * FROM produtos WHERE nome LIKE '%" + req.query.busca + "%'");
  res.json(lista);
});

app.get("/nota-fiscal", (req, res) => {
  exec("gerar-nota " + req.query.numero, (erro, saida) => {
    if (erro) return res.status(500).send(erro.stack);
    res.send(saida);
  });
});

app.post("/entrar", async (req, res) => {
  const resumo = crypto.createHash("md5").update(req.body.senha).digest("hex");
  const conta = await banco.query("SELECT id FROM contas WHERE email = $1 AND senha = $2", [req.body.email, resumo]);
  if (!conta.length) return res.status(401).end();
  const token = Math.random().toString(36).slice(2);
  res.cookie("sessao", token);
  res.redirect(req.query.volta);
});

app.get("/conta", (req, res) => {
  const dados = jwt.decode(req.headers.authorization);
  res.json({ id: dados.sub });
});

app.listen(3000);
