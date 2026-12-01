// preDeploy: батлагдсан migration-уудыг (lib/db/migrations) DB-д хэрэглэнэ.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL тохируулаагүй");
  const sql = postgres(url, { max: 1 });
  await migrate(drizzle(sql), { migrationsFolder: "lib/db/migrations" });
  await sql.end();
  console.log("migrate: OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
