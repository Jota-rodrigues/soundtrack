import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve } from "node:path";

const schemaPath = resolve(process.cwd(), "prisma/schema.prisma");
const originalSchema = readFileSync(schemaPath, "utf8");

if (!process.env.DATABASE_URL) {
  console.error("ERROR: DATABASE_URL environment variable is not set.");
  process.exit(1);
}

// Switch Prisma datasource provider to postgresql when building on Render
// while keeping sqlite in git for local desktop builds.
const postgresSchema = originalSchema.replace(
  /provider\s*=\s*"sqlite"/,
  'provider = "postgresql"'
);

if (postgresSchema === originalSchema && !originalSchema.includes('"postgresql"')) {
  console.error("ERROR: Could not switch Prisma provider to postgresql.");
  process.exit(1);
}

writeFileSync(schemaPath, postgresSchema, "utf8");
console.log("Updated prisma/schema.prisma provider to postgresql.");

try {
  execSync("npx prisma generate", { stdio: "inherit" });
  execSync("npx prisma db push --accept-data-loss", { stdio: "inherit" });
  execSync("npm run build", { stdio: "inherit" });
} finally {
  writeFileSync(schemaPath, originalSchema, "utf8");
  console.log("Restored original prisma/schema.prisma.");
}
