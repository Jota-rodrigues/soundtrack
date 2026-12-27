import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const electronBinary = require("electron");

const child = spawn(electronBinary, ["."], {
  stdio: "inherit",
  env: {
    ...process.env,
    SOUNDTRACK_DESKTOP_PROD: "1",
  },
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
