// Applies db/schema.sql (and db/seed.sql with --seed) to the Neon database in DATABASE_URL.
// Usage: npm run db:setup   |   npm run db:seed
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

// Same precedence as Next.js: .env.local wins over .env (existing shell vars win over both).
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    /* file not present */
  }
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env (or .env.local) first.");
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);

// Statements in these files never contain ';' inside strings, so a simple split is safe.
async function run(file) {
  const text = await readFile(new URL(`../db/${file}`, import.meta.url), "utf8");
  const statements = text
    .split(/;\s*$/m)
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);
  for (const statement of statements) await sql.query(statement);
  console.log(`✓ ${file} (${statements.length} statements)`);
}

await run("schema.sql");
if (process.argv.includes("--seed")) {
  // Mock codes can collide with real ones (the seed upserts by code), so never
  // seed over real data unless explicitly forced.
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM staff`;
  if (n > 0 && !process.argv.includes("--force")) {
    console.error(`✗ Not seeding: staff table already has ${n} rows (real data?). Re-run with --force to overwrite matching codes.`);
    process.exit(1);
  }
  await run("seed.sql");
}
