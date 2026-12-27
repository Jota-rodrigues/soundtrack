const fs = require("node:fs");
const path = require("node:path");

exports.default = async function afterPack(context) {
  const projectRoot = context.packager.projectDir;
  const stageNodeModules = path.join(
    projectRoot,
    ".desktop-stage",
    "standalone",
    "node_modules"
  );

  if (!fs.existsSync(stageNodeModules)) {
    throw new Error(
      `Missing staged standalone node_modules at ${stageNodeModules}. Run "npm run desktop:prepare" first.`
    );
  }

  const resourcesDir =
    context.electronPlatformName === "darwin"
      ? path.join(
          context.appOutDir,
          `${context.packager.appInfo.productFilename}.app`,
          "Contents",
          "Resources"
        )
      : path.join(context.appOutDir, "resources");

  const targetNodeModules = path.join(resourcesDir, "standalone", "node_modules");
  fs.rmSync(targetNodeModules, { recursive: true, force: true });
  fs.cpSync(stageNodeModules, targetNodeModules, {
    recursive: true,
    dereference: true,
  });

  console.log("  • copied standalone node_modules into", targetNodeModules);
};
