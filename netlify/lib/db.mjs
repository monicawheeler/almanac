import { getDatabase } from '@netlify/database';

let pool;
const getPool = () => (pool ??= getDatabase().pool);

export async function query(text, params = []) {
  return (await getPool().query(text, params)).rows;
}

/** Runs `work` in a transaction. Writers take turns, so checks made inside stay true. */
export async function transaction(work) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(1)');
    const result = await work(async (text, params = []) => (await client.query(text, params)).rows);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
