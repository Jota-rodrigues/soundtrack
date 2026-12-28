import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import sharp from "sharp";

const ROOT = process.cwd();

async function generateAndroidLauncherIcons() {
  const svgPath = path.join(ROOT, "public", "assets", "logos", "app-icon.svg");
  const resDir = path.join(ROOT, "android", "app", "src", "main", "res");
  if (!fs.existsSync(svgPath) || !fs.existsSync(resDir)) return;

  const svgBuf = fs.readFileSync(svgPath);
  const densities = [
    { folder: "mipmap-mdpi", launcher: 48, foreground: 108 },
    { folder: "mipmap-hdpi", launcher: 72, foreground: 162 },
    { folder: "mipmap-xhdpi", launcher: 96, foreground: 216 },
    { folder: "mipmap-xxhdpi", launcher: 144, foreground: 324 },
    { folder: "mipmap-xxxhdpi", launcher: 192, foreground: 432 },
  ];

  for (const d of densities) {
    const dir = path.join(resDir, d.folder);
    fs.mkdirSync(dir, { recursive: true });

    await sharp(svgBuf, { density: 384 })
      .resize(d.launcher, d.launcher)
      .png()
      .toFile(path.join(dir, "ic_launcher.png"));

    await sharp(svgBuf, { density: 384 })
      .resize(d.launcher, d.launcher)
      .png()
      .toFile(path.join(dir, "ic_launcher_round.png"));

    const innerSize = Math.round(d.foreground * 0.62);
    const innerPng = await sharp(svgBuf, { density: 384 })
      .resize(innerSize, innerSize)
      .png()
      .toBuffer();

    await sharp({
      create: {
        width: d.foreground,
        height: d.foreground,
        channels: 4,
        background: { r: 10, g: 10, b: 12, alpha: 1 },
      },
    })
      .composite([{ input: innerPng, gravity: "center" }])
      .png()
      .toFile(path.join(dir, "ic_launcher_foreground.png"));
  }

  const bgXmlPath = path.join(resDir, "values", "ic_launcher_background.xml");
  if (fs.existsSync(path.dirname(bgXmlPath))) {
    fs.writeFileSync(
      bgXmlPath,
      `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0A0A0C</color>\n</resources>\n`,
      "utf8"
    );
  }
  console.log("Generated Soundtrack Android launcher icons.");
}

function detectJavaHome() {
  if (
    process.env.JAVA_HOME &&
    fs.existsSync(path.join(process.env.JAVA_HOME, "bin", "javac.exe"))
  ) {
    return process.env.JAVA_HOME;
  }
  const userProfile = process.env.USERPROFILE || "";
  const jdksDir = path.join(userProfile, ".jdks");
  if (fs.existsSync(jdksDir)) {
    const entries = fs
      .readdirSync(jdksDir)
      .filter((d) => fs.existsSync(path.join(jdksDir, d, "bin", "javac.exe")))
      .sort()
      .reverse();
    if (entries.length > 0) {
      return path.join(jdksDir, entries[0]);
    }
  }
  throw new Error("JDK 17+ (javac.exe) not found. Install OpenJDK 17 or 21.");
}

function ensureAndroidSdk(javaHome) {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Android", "Sdk") : "",
    path.join(ROOT, ".android-sdk"),
  ].filter(Boolean);

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "licenses", "android-sdk-license")) && fs.existsSync(path.join(dir, "platform-tools"))) {
      return dir;
    }
  }

  const sdkRoot = path.join(ROOT, ".android-sdk");
  const cmdlineLatest = path.join(sdkRoot, "cmdline-tools", "latest");
  const sdkManagerBat = path.join(cmdlineLatest, "bin", "sdkmanager.bat");

  fs.mkdirSync(sdkRoot, { recursive: true });

  if (!fs.existsSync(sdkManagerBat)) {
    const zipPath = path.join(sdkRoot, "cmdline-tools.zip");
    const extractTmp = path.join(sdkRoot, "_tmp_cmdline");
    const url =
      "https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip";
    console.log("Downloading official Android Command-Line Tools...");
    execSync(`curl.exe -L "${url}" -o "${zipPath}"`, { stdio: "inherit" });

    fs.rmSync(extractTmp, { recursive: true, force: true });
    fs.mkdirSync(extractTmp, { recursive: true });
    execSync(
      `powershell -NoProfile -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${extractTmp}' -Force"`,
      { stdio: "inherit" }
    );

    fs.mkdirSync(path.dirname(cmdlineLatest), { recursive: true });
    fs.rmSync(cmdlineLatest, { recursive: true, force: true });
    fs.renameSync(path.join(extractTmp, "cmdline-tools"), cmdlineLatest);
    fs.rmSync(extractTmp, { recursive: true, force: true });
    fs.rmSync(zipPath, { force: true });
  }

  // Pre-accept Android SDK licenses so sdkmanager and AGP auto-download work non-interactively
  const licensesDir = path.join(sdkRoot, "licenses");
  fs.mkdirSync(licensesDir, { recursive: true });
  fs.writeFileSync(
    path.join(licensesDir, "android-sdk-license"),
    "\n8933bad161af4178b1185d1a37fbf41ea5269c55\nd56f5187479451eabf01fb78af6dfcb131a6481e\n24333f8a63b6825ea9c5514f83c2829b004d1fee\n85435445a95c234340d05367a999a69d7b46701c\n",
    "utf8"
  );
  fs.writeFileSync(
    path.join(licensesDir, "android-sdk-preview-license"),
    "\n84831b9409646a918e30573bab4c9c91346d8abd\n504667f4c0de7af1a06de9f4b1727b84351f2910\n",
    "utf8"
  );

  const env = {
    ...process.env,
    JAVA_HOME: javaHome,
    ANDROID_HOME: sdkRoot,
    ANDROID_SDK_ROOT: sdkRoot,
    PATH: `${path.join(javaHome, "bin")};${process.env.PATH || ""}`,
  };

  console.log("Installing Android platform-tools...");
  execSync(`"${sdkManagerBat}" --sdk_root="${sdkRoot}" "platform-tools"`, {
    stdio: "inherit",
    env,
  });

  return sdkRoot;
}

await generateAndroidLauncherIcons();

const javaHome = detectJavaHome();
console.log("Using JAVA_HOME:", javaHome);

const baseEnv = {
  ...process.env,
  CAPACITOR_TELEMETRY: "false",
  JAVA_HOME: javaHome,
  PATH: `${path.join(javaHome, "bin")};${process.env.PATH || ""}`,
};

execSync("node node_modules/@capacitor/cli/bin/capacitor copy android", {
  stdio: "inherit",
  env: baseEnv,
});

const sdkRoot = ensureAndroidSdk(javaHome);
console.log("Using ANDROID_HOME:", sdkRoot);

const localProps = `sdk.dir=${sdkRoot.replace(/\\/g, "\\\\")}\n`;
fs.writeFileSync(path.join(ROOT, "android", "local.properties"), localProps, "utf8");

const env = {
  ...baseEnv,
  ANDROID_HOME: sdkRoot,
  ANDROID_SDK_ROOT: sdkRoot,
};

console.log("Building Soundtrack Android APK via Gradle...");
execSync("gradlew.bat assembleDebug --no-daemon", {
  cwd: path.join(ROOT, "android"),
  stdio: "inherit",
  env,
});

const builtApk = path.join(
  ROOT,
  "android",
  "app",
  "build",
  "outputs",
  "apk",
  "debug",
  "app-debug.apk"
);
const targetApk = path.join(ROOT, "Soundtrack.apk");

if (!fs.existsSync(builtApk)) {
  throw new Error(`Expected APK not found at ${builtApk}`);
}

fs.copyFileSync(builtApk, targetApk);
const sizeMb = (fs.statSync(targetApk).size / (1024 * 1024)).toFixed(2);
console.log(`Successfully built Soundtrack.apk (${sizeMb} MB) at ${targetApk}`);
