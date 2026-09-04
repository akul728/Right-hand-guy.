import path from "node:path";
import * as schema from "./schema";

/**
 * Database access layer.
 *
 * Two interchangeable drivers behind one API:
 *  - `DATABASE_URL` set  -> real Postgres (Supabase / Neon / RDS / local) via postgres.js
 *  - `DATABASE_URL` unset -> embedded Postgres (PGlite) persisted to ./.data/pgdata
 *
 * Both are genuine PostgreSQL, so the same migrations and SQL run everywhere.
 * Every caller does `const db = await getDb()`, which guarantees migrations
 * have been applied before the first query.
 */

type Schema = typeof schema;
// The two drivers expose the same query builder surface for our use-cases.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Database = import("drizzle-orm/postgres-js").PostgresJsDatabase<Schema> & { $client?: any };

const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

declare global {
  // eslint-disable-next-line no-var
  var __jeeStudyOsDb: Promise<Database> | undefined;
}

export const isRemoteDatabase = Boolean(process.env.DATABASE_URL);

async function createPostgresDb(): Promise<Database> {
  const [{ default: postgres }, { drizzle }, { migrate }] = await Promise.all([
    import("postgres"),
    import("drizzle-orm/postgres-js"),
    import("drizzle-orm/postgres-js/migrator"),
  ]);
  const client = postgres(process.env.DATABASE_URL!, {
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    prepare: false,
  });
  const db = drizzle(client, { schema });
  if (process.env.DB_AUTO_MIGRATE !== "false") {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  }
  return db as unknown as Database;
}

async function createPgliteDb(): Promise<Database> {
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
  ]);
  const dataDir = process.env.PGLITE_DATA_DIR ?? path.join(process.cwd(), ".data", "pgdata");
  const { mkdirSync } = await import("node:fs");
  mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  await client.waitReady;
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db as unknown as Database;
}

export function getDb(): Promise<Database> {
  if (!globalThis.__jeeStudyOsDb) {
    globalThis.__jeeStudyOsDb = (isRemoteDatabase ? createPostgresDb() : createPgliteDb()).catch((error) => {
      globalThis.__jeeStudyOsDb = undefined;
      throw error;
    });
  }
  return globalThis.__jeeStudyOsDb;
}

export { schema };
