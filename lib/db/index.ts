import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { storeSql?: ReturnType<typeof postgres> };

function client() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL тохируулаагүй");
  globalForDb.storeSql ??= postgres(url, { max: 10 });
  return globalForDb.storeSql;
}

export function getDb() {
  return drizzle(client(), { schema });
}
