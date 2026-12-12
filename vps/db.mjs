// Camada de dados: as 3 "stores" (recados, pedidos, cpf_index) em tabelas Postgres no Supabase.
// Conexão direta com o papel dedicado `funil_vps` (só o servidor usa; nunca no navegador).
import pg from 'pg';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Carrega o .env da pasta do servidor (o PM2 não faz isso sozinho).
const aqui = dirname(fileURLToPath(import.meta.url));
try {
  for (const linha of readFileSync(join(aqui, '.env'), 'utf8').split('\n')) {
    const m = linha.match(/^([A-Z_0-9]+)=(.*)$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim();
  }
} catch (e) { /* sem .env: usa só as variáveis do ambiente */ }

const { Pool } = pg;
const pool = new Pool({
  host: process.env.PGHOST || 'db.bqgxhfezgauotjfmqbkl.supabase.co',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'postgres',
  user: process.env.PGUSER || 'funil_vps',
  password: process.env.PGPASSWORD,
  ssl: { rejectUnauthorized: false },
  max: 10,
});

export function store(nome) {
  const t = nome === 'recados' || nome === 'pedidos' || nome === 'cpf_index' ? nome : 'pedidos';
  return {
    async get(key, { type = 'text' } = {}) {
      const { rows } = await pool.query('SELECT data FROM ' + t + ' WHERE chave = $1', [key]);
      if (!rows.length) return null;
      return type === 'json' ? rows[0].data : JSON.stringify(rows[0].data);
    },
    async setJSON(key, value) {
      await pool.query(
        'INSERT INTO ' + t + ' (chave, data) VALUES ($1, $2) ON CONFLICT (chave) DO UPDATE SET data = $2, atualizado_em = now()',
        [key, JSON.stringify(value)],
      );
    },
    // Lista chaves com um prefixo (a varredura do /api/meus-pedidos usa).
    async *list({ prefix = '' } = {}) {
      const { rows } = await pool.query('SELECT chave FROM ' + t + ' WHERE chave LIKE $1', [prefix + '%']);
      for (const row of rows) yield { key: row.chave };
    },
  };
}
