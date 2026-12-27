import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "electron", "assets");
const APP_ICON_SVG = path.join(ROOT, "public", "assets", "logos", "app-icon.svg");

fs.mkdirSync(OUT_DIR, { recursive: true });

function buildIcoFromPngBuffers(entries) {
  const count = entries.length;
  const headerSize = 6 + count * 16;
  let offset = headerSize;

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirBuffers = [];
  const dataBuffers = [];

  for (const { size, buffer } of entries) {
    const dir = Buffer.alloc(16);
    dir.writeUInt8(size >= 256 ? 0 : size, 0);
    dir.writeUInt8(size >= 256 ? 0 : size, 1);
    dir.writeUInt8(0, 2); // palette
    dir.writeUInt8(0, 3); // reserved
    dir.writeUInt16LE(1, 4); // planes
    dir.writeUInt16LE(32, 6); // bpp
    dir.writeUInt32LE(buffer.length, 8);
    dir.writeUInt32LE(offset, 12);

    dirBuffers.push(dir);
    dataBuffers.push(buffer);
    offset += buffer.length;
  }

  return Buffer.concat([header, ...dirBuffers, ...dataBuffers]);
}

async function generateAppIcons() {
  const svgBuffer = fs.readFileSync(APP_ICON_SVG);

  // 512x512 master PNG for BrowserWindow / electron-builder
  await sharp(svgBuffer, { density: 384 })
    .resize(512, 512)
    .png()
    .toFile(path.join(OUT_DIR, "icon.png"));

  // 32x32 crisp tray icon
  await sharp(svgBuffer, { density: 256 })
    .resize(32, 32)
    .png()
    .toFile(path.join(OUT_DIR, "tray.png"));

  // Multi-resolution Windows .ico
  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const entries = [];
  for (const size of icoSizes) {
    const buffer = await sharp(svgBuffer, { density: 384 })
      .resize(size, size)
      .png()
      .toBuffer();
    entries.push({ size, buffer });
  }
  fs.writeFileSync(path.join(OUT_DIR, "icon.ico"), buildIcoFromPngBuffers(entries));
}

async function generateThumbarIcons() {
  const icons = {
    "thumbar-prev.png": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><rect x="4" y="5" width="2.4" height="14" rx="1.2" fill="#FFFFFF"/><path d="M18.5 5.8L9.5 12l9 6.2V5.8z" fill="#FFFFFF"/></svg>`,
    "thumbar-next.png": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><rect x="17.6" y="5" width="2.4" height="14" rx="1.2" fill="#FFFFFF"/><path d="M5.5 5.8L14.5 12l-9 6.2V5.8z" fill="#FFFFFF"/></svg>`,
    "thumbar-play.png": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="11" fill="#E11D48"/><path d="M9.5 7.4L17 12l-7.5 4.6V7.4z" fill="#FFFFFF"/></svg>`,
    "thumbar-pause.png": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="11" fill="#E11D48"/><rect x="8.3" y="7.5" width="2.6" height="9" rx="1" fill="#FFFFFF"/><rect x="13.1" y="7.5" width="2.6" height="9" rx="1" fill="#FFFFFF"/></svg>`,
  };

  for (const [filename, svg] of Object.entries(icons)) {
    await sharp(Buffer.from(svg), { density: 256 })
      .resize(24, 24)
      .png()
      .toFile(path.join(OUT_DIR, filename));
  }
}

await generateAppIcons();
await generateThumbarIcons();
console.log("Generated desktop icons in", OUT_DIR);
