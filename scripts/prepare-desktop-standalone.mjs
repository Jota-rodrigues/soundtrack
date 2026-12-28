import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const STANDALONE_SRC = path.join(ROOT, ".next", "standalone");
const STATIC_SRC = path.join(ROOT, ".next", "static");
const PUBLIC_SRC = path.join(ROOT, "public");
const PRISMA_DB_SRC = path.join(ROOT, "prisma", "dev.db");

const STAGE_ROOT = path.join(ROOT, ".desktop-stage");
const STAGE_STANDALONE = path.join(STAGE_ROOT, "standalone");
const STAGE_PRISMA = path.join(STAGE_ROOT, "prisma");

if (!fs.existsSync(path.join(STANDALONE_SRC, "server.js"))) {
  throw new Error(
    `Next.js standalone output not found at ${STANDALONE_SRC}. Ensure output: "standalone" is set and run "npm run build" first.`
  );
}

fs.rmSync(STAGE_ROOT, { recursive: true, force: true });
fs.mkdirSync(STAGE_STANDALONE, { recursive: true });
fs.mkdirSync(STAGE_PRISMA, { recursive: true });

// Dereference junctions/symlinks on Windows so electron-builder bundles clean directories
fs.cpSync(STANDALONE_SRC, STAGE_STANDALONE, {
  recursive: true,
  dereference: true,
});

if (fs.existsSync(STATIC_SRC)) {
  fs.cpSync(STATIC_SRC, path.join(STAGE_STANDALONE, ".next", "static"), {
    recursive: true,
    dereference: true,
  });
}

if (fs.existsSync(PUBLIC_SRC)) {
  fs.cpSync(PUBLIC_SRC, path.join(STAGE_STANDALONE, "public"), {
    recursive: true,
    dereference: true,
  });
}

// Ensure Prisma generated client + engine binaries are present in standalone/node_modules
const prismaCopies = [
  [
    path.join(ROOT, "node_modules", ".prisma"),
    path.join(STAGE_STANDALONE, "node_modules", ".prisma"),
  ],
  [
    path.join(ROOT, "node_modules", "@prisma", "client"),
    path.join(STAGE_STANDALONE, "node_modules", "@prisma", "client"),
  ],
];

for (const [src, dst] of prismaCopies) {
  if (fs.existsSync(src) && !fs.existsSync(dst)) {
    fs.cpSync(src, dst, { recursive: true, dereference: true });
  }
}

// Remove copied .env from distributable stage so secrets are never embedded in the binary;
// sync local .env to %APPDATA%/Soundtrack/soundtrack.env for unified cloud DB on this PC.
const copiedEnv = path.join(STAGE_STANDALONE, ".env");
if (fs.existsSync(copiedEnv)) {
  fs.rmSync(copiedEnv, { force: true });
}

const localEnv = path.join(ROOT, ".env");
if (fs.existsSync(localEnv) && process.env.APPDATA) {
  try {
    const userEnvDir = path.join(process.env.APPDATA, "Soundtrack");
    fs.mkdirSync(userEnvDir, { recursive: true });
    fs.copyFileSync(localEnv, path.join(userEnvDir, "soundtrack.env"));
  } catch {
    // ignore if running inside restricted build environment
  }
}

if (fs.existsSync(PRISMA_DB_SRC)) {
  fs.copyFileSync(PRISMA_DB_SRC, path.join(STAGE_PRISMA, "dev.db"));
}

console.log("Prepared desktop standalone bundle in", STAGE_ROOT);
