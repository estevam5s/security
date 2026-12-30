const { Pool } = require("pg");
const senha = "Loja#Teste2024";
const banco = new Pool({ user: "loja", password: senha, ssl: { rejectUnauthorized: false } });
module.exports = { query: async (texto, valores) => (await banco.query(texto, valores)).rows };
