import { loadEnv } from "./_env";

loadEnv();

async function main() {
  const { getDb, isRemoteDatabase } = await import("../src/lib/db");
  const db = await getDb();
  const rows = await db.execute<{ count: string }>(
    "select count(*)::text as count from information_schema.tables where table_schema = 'public'" as never,
  );
  const count = Array.isArray(rows) ? rows[0]?.count : (rows as { rows?: { count: string }[] }).rows?.[0]?.count;
  console.log(`[db] migrations applied (${isRemoteDatabase ? "postgres" : "pglite"}). public tables: ${count}`);
  process.exit(0);
}

main().catch((error) => {
  console.error("[db] migration failed:", error);
  process.exit(1);
});
