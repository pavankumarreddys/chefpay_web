#!/usr/bin/env node
/**
 * Pre-extracts winCodeSign to electron-builder's cache WITHOUT the -snl (symlink) flag.
 * This avoids "Cannot create symbolic link : A required privilege is not held by the client"
 * errors on Windows machines where Developer Mode is disabled.
 *
 * When electron-builder finds winCodeSign already extracted, it skips the download entirely.
 */

if (process.platform !== "win32") {
  process.exit(0);
}

const https = require("https");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const os = require("os");

const VERSION = "winCodeSign-2.6.0";
const CACHE_BASE = path.join(
  process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"),
  "electron-builder",
  "Cache",
  "winCodeSign"
);
const CACHE_DIR = path.join(CACHE_BASE, VERSION);
const SEVEN_ZIP = path.join(
  __dirname,
  "..",
  "node_modules",
  "7zip-bin",
  "win",
  "x64",
  "7za.exe"
);

// Check if already properly extracted (windows-10 subfolder is the marker)
if (fs.existsSync(path.join(CACHE_DIR, "windows-10"))) {
  console.log(`[setup-win-codesign] Cache already present: ${CACHE_DIR}`);
  process.exit(0);
}

const ARCHIVE_URL = `https://github.com/electron-userland/electron-builder-binaries/releases/download/${VERSION}/${VERSION}.7z`;
const TEMP_ARCHIVE = path.join(CACHE_BASE, `_tmp-${Date.now()}.7z`);

function downloadFile(urlStr, dest) {
  return new Promise((resolve, reject) => {
    const follow = (u) => {
      https
        .get(u, { headers: { "User-Agent": "electron-builder-setup" } }, (res) => {
          if (res.statusCode === 301 || res.statusCode === 302 || res.statusCode === 307 || res.statusCode === 308) {
            follow(res.headers.location);
            return;
          }
          if (res.statusCode !== 200) {
            reject(new Error(`HTTP ${res.statusCode} for ${u}`));
            return;
          }
          const out = fs.createWriteStream(dest);
          res.pipe(out);
          out.on("finish", resolve);
          out.on("error", reject);
        })
        .on("error", reject);
    };
    follow(urlStr);
  });
}

async function main() {
  console.log(`[setup-win-codesign] Downloading ${VERSION}...`);
  fs.mkdirSync(CACHE_BASE, { recursive: true });

  await downloadFile(ARCHIVE_URL, TEMP_ARCHIVE);
  console.log(`[setup-win-codesign] Downloaded to ${TEMP_ARCHIVE}`);

  // Wipe any previous partial extraction
  fs.rmSync(CACHE_DIR, { recursive: true, force: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  console.log(`[setup-win-codesign] Extracting (no symlinks)...`);
  // NOTE: We exclude the 'darwin' directory which contains macOS-only symlinks
  // that 7-Zip tries to create as filesystem symlinks (requiring admin/developer-mode).
  // The darwin signing tools are not needed for Windows builds.
  execFileSync(
    SEVEN_ZIP,
    ["x", "-bd", TEMP_ARCHIVE, `-o${CACHE_DIR}`, "-y", "-x!darwin"],
    { stdio: "inherit" }
  );

  fs.unlinkSync(TEMP_ARCHIVE);
  console.log(`[setup-win-codesign] Ready at ${CACHE_DIR}`);
}

main().catch((e) => {
  console.error("[setup-win-codesign] Error:", e.message);
  try {
    fs.unlinkSync(TEMP_ARCHIVE);
  } catch {}
  process.exit(1);
});
