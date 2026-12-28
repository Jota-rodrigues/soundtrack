import { execSync } from "node:child_process";

if (!process.env.DATABASE_URL) {
  console.error("ERROR: DATABASE_URL environment variable is not set.");
  process.exit(1);
}

execSync("npx prisma generate", { stdio: "inherit" });
execSync("npx prisma db push --accept-data-loss", { stdio: "inherit" });
execSync("npm run build", { stdio: "inherit" });
