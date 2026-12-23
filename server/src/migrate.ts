import { migrate } from "drizzle-orm/node-postgres/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required to run migrations");
const pool = new Pool({ connectionString });
try {
  await migrate(drizzle(pool), { migrationsFolder: "./server/drizzle" });
} finally {
  await pool.end();
}
