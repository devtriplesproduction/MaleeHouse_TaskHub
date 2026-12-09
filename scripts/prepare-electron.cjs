const fs = require("node:fs");
const path = require("node:path");

const rootDir = path.join(__dirname, "..");
const standaloneDir = path.join(rootDir, ".next", "standalone");
const staticSrc = path.join(rootDir, ".next", "static");
const staticDest = path.join(standaloneDir, ".next", "static");
const publicSrc = path.join(rootDir, "public");
const publicDest = path.join(standaloneDir, "public");
const dataSrc = path.join(rootDir, "data");
const seedDest = path.join(rootDir, "electron", "seed-data");

if (!fs.existsSync(standaloneDir)) {
  throw new Error("Missing .next/standalone. Run `npm run build` first.");
}

if (fs.existsSync(staticSrc)) {
  fs.cpSync(staticSrc, staticDest, { recursive: true, force: true });
}

if (fs.existsSync(publicSrc)) {
  fs.cpSync(publicSrc, publicDest, { recursive: true, force: true });
}

fs.rmSync(seedDest, { recursive: true, force: true });
fs.mkdirSync(seedDest, { recursive: true });

if (fs.existsSync(dataSrc)) {
  for (const entry of fs.readdirSync(dataSrc)) {
    if (!entry.endsWith(".json") || entry === "seed-example.json") continue;
    const srcPath = path.join(dataSrc, entry);
    const destPath = path.join(seedDest, entry);
    if (entry === "users.json") {
      // Ensure packaged .exe starts with first-time ID & Password setup
      fs.writeFileSync(destPath, "[]\n", "utf-8");
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

console.log("Prepared Electron standalone bundle & seed-data.");
