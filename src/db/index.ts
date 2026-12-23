import 'server-only';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
};

function positiveIntEnv(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function createPool(): Pool {
  const created = new Pool({
    connectionString: process.env.DATABASE_URL,
    // Per app replica: keep `max × replicas` (+ migrations/admin tools) below Postgres max_connections.
    max: positiveIntEnv('DB_POOL_MAX', 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    // Server-side guards so one runaway query or abandoned transaction cannot pin a connection.
    statement_timeout: positiveIntEnv('DB_STATEMENT_TIMEOUT_MS', 15_000),
    idle_in_transaction_session_timeout: 30_000,
  });
  // An idle client losing its connection emits 'error' on the pool; unhandled, it crashes the process.
  created.on('error', (err) => {
    console.error('[db] idle client error:', err.message);
  });
  return created;
}

const pool = globalForDb.pgPool ?? createPool();

if (process.env.NODE_ENV !== 'production') {
  globalForDb.pgPool = pool;
}

export const db = drizzle(pool, { schema });
export type Database = typeof db;

/**
 * Returns true when real user queries are using most of the connection pool,
 * so background jobs (auto-hydrate/prefetch) immediately yield and NEVER starve auth/pages.
 */
export function isDbPoolBusy(): boolean {
  const max = pool.options.max ?? 10;
  const active = pool.totalCount - pool.idleCount;
  return pool.waitingCount > 0 || active >= Math.max(2, max - 3);
}
