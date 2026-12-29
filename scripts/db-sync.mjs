import { execSync } from "node:child_process";

const dbUrl = process.env.DATABASE_URL ?? "";
const isPostgres =
  dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://");

if (isPostgres) {
  console.log("[SmartQR] Syncing PostgreSQL schema and seed data...");
  execSync("npx prisma db push --skip-generate", { stdio: "inherit" });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
} else {
  console.log(
    "[SmartQR] Skipping PostgreSQL db push (DATABASE_URL is not a Postgres URL)."
  );
}
