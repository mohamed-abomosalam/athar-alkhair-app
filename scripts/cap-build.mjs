import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync } from "node:child_process";

const DUP_FILES = [
  "public/audio/adhan-adel-katib.mp3",
  "public/audio/adhan-adel-katib-fajr.mp3",
];

const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), "athar-cap-bak-"));
const moved = [];

try {
  for (const rel of DUP_FILES) {
    if (fs.existsSync(rel)) {
      const dest = path.join(backupDir, path.basename(rel));
      fs.renameSync(rel, dest);
      moved.push({ rel, dest });
      console.log(`Temporarily excluded duplicate from APK web bundle: ${rel}`);
    }
  }

  execSync("npx next build", {
    stdio: "inherit",
    env: { ...process.env, CAPACITOR_BUILD: "true" },
  });
} finally {
  for (const item of moved) {
    if (fs.existsSync(item.dest)) {
      fs.renameSync(item.dest, item.rel);
      console.log(`Restored for web build: ${item.rel}`);
    }
  }
  fs.rmSync(backupDir, { recursive: true, force: true });
}
