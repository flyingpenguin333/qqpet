#!/usr/bin/env node
/** 测试：透明背景 SWF → GIF */

const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync } = require("child_process");

const ASSETS_DIR = path.resolve(__dirname, "../qqpet_automation/qq-pet-macos/src/assets/Action");
const RUFFLE_DIR = path.resolve(__dirname, "../qqpet_automation/qq-pet-macos/src/windows/js/ruffle");
const OUTPUT_DIR = path.resolve(__dirname, "../assets/gif");

const PET_SIZE = 200;
const FRAME_RATE = 12;
const CAPTURE_MS = 3000;

const testSwf = path.join(ASSETS_DIR, "GG/Adult/happy/Appear.swf");

async function main() {
  const cacheDir = path.join(os.homedir(), ".cache/puppeteer/chrome");
  const dirs = fs.readdirSync(cacheDir)
    .filter(d => fs.existsSync(path.join(cacheDir, d, "chrome-win64/chrome.exe")));
  const chromePath = path.join(cacheDir, dirs[dirs.length - 1], "chrome-win64/chrome.exe");

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: chromePath,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-web-security", "--allow-file-access-from-files"],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: PET_SIZE, height: PET_SIZE });

  const swfFileUrl = `file:///${testSwf.replace(/\\/g, "/")}`;
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin: 0; padding: 0; }
    body { background: transparent; overflow: hidden; width: ${PET_SIZE}px; height: ${PET_SIZE}px; }
  </style>
</head>
<body>
  <div id="c"></div>
  <script src="./ruffle.js"></script>
  <script>
    window.RufflePlayer = window.RufflePlayer || {};
    const ruffle = window.RufflePlayer.newest();
    const player = ruffle.createPlayer();
    player.style.cssText = "width:${PET_SIZE}px;height:${PET_SIZE}px;display:block";
    document.getElementById("c").appendChild(player);
    player.load({
      url: "${swfFileUrl}",
      autoplay: "on",
      backgroundColor: null,
      wmode: "transparent",
      unmuteOverlay: "hidden",
      warnOnUnsupportedContent: false,
      letterbox: "off"
    }).then(() => { window.__ruffleReady = true; });
  </script>
</body>
</html>`;

  const tmpHtml = path.join(RUFFLE_DIR, `_test_trans_${Date.now()}.html`);
  fs.writeFileSync(tmpHtml, html, "utf8");

  const htmlUrl = `file:///${tmpHtml.replace(/\\/g, "/")}`;
  await page.goto(htmlUrl, { waitUntil: "load", timeout: 10000 });

  try {
    await page.waitForFunction("window.__ruffleReady === true", { timeout: 10000 });
    console.log("Ruffle ready!");
  } catch {
    console.log("Ruffle timeout");
  }
  await new Promise(r => setTimeout(r, 1000));

  // Test single frame - transparent
  const testPng = path.join(os.tmpdir(), "swf_trans_test.png");
  await page.screenshot({ path: testPng, omitBackground: true });
  console.log("Test frame size:", fs.statSync(testPng).size, "bytes");

  // Capture frames
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "swf2gif-trans-"));
  const frameInterval = Math.round(1000 / FRAME_RATE);
  const frameCount = Math.floor(CAPTURE_MS / frameInterval);

  console.log(`Capturing ${frameCount} frames with transparent background...`);
  for (let i = 0; i < frameCount; i++) {
    await new Promise(r => setTimeout(r, frameInterval));
    await page.screenshot({
      path: path.join(tmpDir, `f${String(i).padStart(4, "0")}.png`),
      omitBackground: true,
    });
  }

  // Transparent GIF: palettegen with transparency=1
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const outputPath = path.join(OUTPUT_DIR, "test_Appear_trans.gif");
  const palette = path.join(tmpDir, "palette.png");
  const input = path.join(tmpDir, "f%04d.png");

  console.log("Generating transparent palette...");
  execSync(
    `ffmpeg -y -framerate ${FRAME_RATE} -i "${input}" ` +
    `-vf "fps=${FRAME_RATE},scale=${PET_SIZE}:-1:flags=lanczos,palettegen=reserve_transparent=1" ` +
    `"${palette}"`,
    { stdio: "pipe" }
  );

  console.log("Creating transparent GIF...");
  execSync(
    `ffmpeg -y -framerate ${FRAME_RATE} -i "${input}" -i "${palette}" ` +
    `-lavfi "fps=${FRAME_RATE},scale=${PET_SIZE}:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:alpha_threshold=128" ` +
    `"${outputPath}"`,
    { stdio: "pipe" }
  );

  const outSize = Math.round(fs.statSync(outputPath).size / 1024);
  console.log(`\nDone! Transparent GIF: ${outputPath} (${outSize}KB)`);

  fs.rmSync(tmpDir, { recursive: true, force: true });
  try { fs.unlinkSync(tmpHtml); } catch {}
  try { fs.unlinkSync(testPng); } catch {}

  await browser.close();
}

main().catch(e => { console.error(e); process.exit(1); });
