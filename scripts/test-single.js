#!/usr/bin/env node
/** 最小测试：只转换一个 SWF → GIF，验证 Puppeteer+Ruffle pipeline */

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
const INIT_WAIT_MS = 5000;

const testSwf = path.join(ASSETS_DIR, "GG/Adult/happy/Appear.swf");

async function main() {
  console.log("Test SWF:", testSwf);
  console.log("Exists:", fs.existsSync(testSwf));

  // Find Chrome
  const cacheDir = path.join(os.homedir(), ".cache/puppeteer/chrome");
  const dirs = fs.readdirSync(cacheDir)
    .filter(d => fs.existsSync(path.join(cacheDir, d, "chrome-win64/chrome.exe")));
  const chromePath = path.join(cacheDir, dirs[dirs.length - 1], "chrome-win64/chrome.exe");
  console.log("Chrome:", chromePath);

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: chromePath,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-web-security", "--allow-file-access-from-files"],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: PET_SIZE, height: PET_SIZE });

  // Build temp HTML in Ruffle dir
  const swfFileUrl = `file:///${testSwf.replace(/\\/g, "/")}`;
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin: 0; padding: 0; }
    body { background: #31497D; overflow: hidden; width: ${PET_SIZE}px; height: ${PET_SIZE}px; }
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
      backgroundColor: "#31497D",
      wmode: "opaque",
      unmuteOverlay: "hidden",
      warnOnUnsupportedContent: false,
      letterbox: "off"
    }).then(() => { window.__ruffleReady = true; });
  </script>
</body>
</html>`;

  const tmpHtml = path.join(RUFFLE_DIR, `_test_${Date.now()}.html`);
  fs.writeFileSync(tmpHtml, html, "utf8");
  console.log("Temp HTML:", tmpHtml);

  const htmlUrl = `file:///${tmpHtml.replace(/\\/g, "/")}`;
  console.log("Loading:", htmlUrl);

  await page.goto(htmlUrl, { waitUntil: "load", timeout: 10000 });
  console.log("Page loaded. Waiting for Ruffle...");

  // Wait for Ruffle
  try {
    await page.waitForFunction("window.__ruffleReady === true", { timeout: INIT_WAIT_MS });
    console.log("Ruffle ready!");
  } catch (e) {
    console.log("Ruffle timeout - checking page state...");
    const state = await page.evaluate(() => ({
      ruffleReady: window.__ruffleReady,
      ruffleExists: !!window.RufflePlayer,
      containerChildren: document.getElementById("c")?.children?.length
    }));
    console.log("Page state:", JSON.stringify(state));
  }

  await new Promise(r => setTimeout(r, 1000));

  // Take test screenshot
  const testPng = path.join(os.tmpdir(), "swf_test_frame.png");
  await page.screenshot({ path: testPng, omitBackground: false });
  const stat = fs.statSync(testPng);
  console.log(`Test frame: ${testPng} (${stat.size} bytes)`);

  if (stat.size < 500) {
    console.error("Frame too small - Ruffle likely failed to render");
  }

  // Capture frames for GIF
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "swf2gif-test-"));
  const frameInterval = Math.round(1000 / FRAME_RATE);
  const frameCount = Math.floor(CAPTURE_MS / frameInterval);

  console.log(`Capturing ${frameCount} frames...`);
  for (let i = 0; i < frameCount; i++) {
    await new Promise(r => setTimeout(r, frameInterval));
    await page.screenshot({
      path: path.join(tmpDir, `f${String(i).padStart(4, "0")}.png`),
      omitBackground: false,
    });
  }

  // Make GIF
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const outputPath = path.join(OUTPUT_DIR, "test_Appear.gif");
  const palette = path.join(tmpDir, "palette.png");
  const input = path.join(tmpDir, "f%04d.png");

  console.log("Generating palette...");
  execSync(
    `ffmpeg -y -framerate ${FRAME_RATE} -i "${input}" ` +
    `-vf "fps=${FRAME_RATE},scale=${PET_SIZE}:-1:flags=lanczos,palettegen=max_colors=128" ` +
    `"${palette}"`,
    { stdio: "pipe" }
  );

  console.log("Creating GIF...");
  execSync(
    `ffmpeg -y -framerate ${FRAME_RATE} -i "${input}" -i "${palette}" ` +
    `-lavfi "fps=${FRAME_RATE},scale=${PET_SIZE}:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer" ` +
    `"${outputPath}"`,
    { stdio: "pipe" }
  );

  const outSize = Math.round(fs.statSync(outputPath).size / 1024);
  console.log(`\nDone! GIF: ${outputPath} (${outSize}KB)`);

  // Cleanup
  fs.rmSync(tmpDir, { recursive: true, force: true });
  try { fs.unlinkSync(tmpHtml); } catch {}
  try { fs.unlinkSync(testPng); } catch {}

  await browser.close();
}

main().catch(e => { console.error(e); process.exit(1); });
