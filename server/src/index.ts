import { buildApp } from "./app.js";
import { PostgresGameStore } from "./db/postgres-store.js";
import { MemoryGameStore } from "./store.js";

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "0.0.0.0";
const databaseUrl = process.env.DATABASE_URL;
const store = databaseUrl
  ? await PostgresGameStore.connect(databaseUrl)
  : new MemoryGameStore();
const app = await buildApp({ store });

try {
  await app.listen({ port, host });
  app.log.info(`Story API listening on ${host}:${port}`);
} catch (error) {
  app.log.error(error);
  await app.close();
  process.exitCode = 1;
}
