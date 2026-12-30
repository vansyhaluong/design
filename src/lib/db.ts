import { Pool, QueryResultRow } from 'pg';

const globalForPg = globalThis as unknown as {
  pgPool: Pool | undefined;
};

const isLocal =
  process.env.DATABASE_URL?.includes('localhost') ||
  process.env.DATABASE_URL?.includes('127.0.0.1');

function createPool() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    // Reuse a warm connection across short gaps between gallery requests.
    idleTimeoutMillis: 60_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  });
  // pg removes a disconnected idle client from the pool before emitting this.
  pool.on('error', (error) => console.warn('[pg] Idle connection closed', error.name));
  return pool;
}

export const pool = (globalForPg.pgPool ??= createPool());

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const result = await pool.query<T>(text, params);
  return result.rows;
}
