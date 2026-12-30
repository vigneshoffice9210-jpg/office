import mysql, { type Pool, type PoolConnection, type ResultSetHeader } from "mysql2/promise";
import { env } from "./env";

const g = globalThis as unknown as { __ocPool?: Pool };

function pool(): Pool {
  if (!g.__ocPool) {
    g.__ocPool = mysql.createPool({ uri: env.databaseUrl, connectionLimit: 12, timezone: "Z", charset: "utf8mb4", supportBigNumbers: true });
    g.__ocPool.pool.on("connection", (c) => {
      c.query("SET SESSION sql_mode='STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO', time_zone='+00:00'");
    });
  }
  return g.__ocPool;
}
type Param = string | number | boolean | Date | null | string[];
type Q = Pool | PoolConnection;

export interface Db {
  all<T = any>(sql: string, params?: Param[]): Promise<T[]>;
  one<T = any>(sql: string, params?: Param[]): Promise<T | null>;
  run(sql: string, params?: Param[]): Promise<ResultSetHeader>;
}
// query() escapes every placeholder client-side and expands arrays for IN (?). SQL text itself is never built from input.
const wrap = (get: () => Q): Db => ({
  all: async (sql, p = []) => (await get().query(sql, p))[0] as any,
  one: async (sql, p = []) => ((await get().query(sql, p))[0] as any[])[0] ?? null,
  run: async (sql, p = []) => (await get().query(sql, p))[0] as ResultSetHeader,
});
export const db: Db = wrap(pool);

export async function tx<T>(fn: (t: Db) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const conn = await pool().getConnection();
    try {
      await conn.beginTransaction();
      const out = await fn(wrap(() => conn));
      await conn.commit();
      return out;
    } catch (e: any) {
      await conn.rollback().catch(() => {});
      if ((e?.code === "ER_LOCK_DEADLOCK" || e?.code === "ER_LOCK_WAIT_TIMEOUT") && attempt < 3) continue;
      throw e;
    } finally { conn.release(); }
  }
}
export const closeDb = async () => { await g.__ocPool?.end(); g.__ocPool = undefined; };
