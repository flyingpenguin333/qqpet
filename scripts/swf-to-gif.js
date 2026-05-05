#!/usr/bin/env node
/**
 * SWF → GIF 批量转换脚本
 * 原理：Puppeteer 无头浏览器 + Ruffle 渲染 SWF → 截帧 PNG → ffmpeg 合成 GIF
 *
 * 关键：用临时 HTML 文件落盘 + page.goto() 加载，避免 file:// CORS 问题
 *
 * 用法：
 *   node swf-to-gif.js                    # 转换全部
 *   node swf-to-gif.js GG/Adult/happy     # 只转换指定子目录
 *   node swf-to-gif.js --dry-run          # 只列出文件，不转换
 */

const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execSync } = require("child_process");

// ── 配置 ──────────────────────────────────────────────────────────────────────
const ASSETS_DIR = path.resolve(
  __dirname,
  "../qqpet_automation/qq-pet-macos/src/assets/Action"
);
const RUFFLE_DIR = path.resolve(
  __dirname,
  "../qqpet_automation/qq-pet-macos/src/windows/js/ruffle"
);
const OUTPUT_DIR = path.resolve(__dirname, "../assets/gif");

const PET_SIZE = 200;       // 宠物渲染尺寸（px）
const FRAME_RATE = 12;      // GIF 帧率
const CAPTURE_MS = 3000;    // 每个 SWF 截取时长（ms）
const INIT_WAIT_MS = 2000;  // Ruffle 初始化等待时间（ms）
// ─────────────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const filterPath = args.find((a) => !a.startsWith("--"));

function findSwfFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findSwfFiles(full));
    } else if (entry.name.endsWith(".swf")) {
      results.push(full);
    }
  }
  return results;
}

function swfToOutputPath(swfPath) {
  const rel = path.relative(ASSETS_DIR, swfPath);
  return path.join(OUTPUT_DIR, rel.replace(/\.swf$/i, ".gif"));
}

/**
 * 生成一个临时 HTML 文件，放在 RUFFLE_DIR 旁边以保证 ruffle.js 相对路径可用。
 * SWF 用绝对 file:// URL 加载。
 */
function buildTempHtml(swfPath) {
  const swfFileUrl = `file:///${swfPath.replace(/\\/g, "/")}`;
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin: 0; padding: 0; }
    body {
      background: transparent;
      overflow: hidden;
      width: ${PET_SIZE}px;
      height: ${PET_SIZE}px;
    }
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
  const tmpFile = path.join(RUFFLE_DIR, `_convert_${Date.now()}.html`);
  fs.writeFileSync(tmpFile, html, "utf8");
  return tmpFile;
}

async function convertOne(browser, swfPath) {
  const outputPath = swfToOutputPath(swfPath);

  if (fs.existsSync(outputPath)) {
    console.log(`  skip: ${path.relative(ASSETS_DIR, swfPath)}`);
    return;
  }

  const tmpHtml = buildTempHtml(swfPath);
  const page = await browser.newPage();

  try {
    await page.setViewport({ width: PET_SIZE, height: PET_SIZE });

    // 用 file:// 打开临时 HTML（ruffle.js 通过相对路径 ./ruffle.js 加载）
    const htmlUrl = `file:///${tmpHtml.replace(/\\/g, "/")}`;
    await page.goto(htmlUrl, { waitUntil: "load", timeout: 10000 });

    // 等待 Ruffle 初始化
    await page.waitForFunction("window.__ruffleReady === true", { timeout: INIT_WAIT_MS + 5000 })
      .catch(() => { /* 超时就继续截帧，可能已经渲染了一部分 */ });
    await new Promise((r) => setTimeout(r, 500));

    // 截帧
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "swf2gif-"));
    const frameInterval = Math.round(1000 / FRAME_RATE);
    const frameCount = Math.floor(CAPTURE_MS / frameInterval);

    for (let i = 0; i < frameCount; i++) {
      await new Promise((r) => setTimeout(r, frameInterval));
      await page.screenshot({
        path: path.join(tmpDir, `f${String(i).padStart(4, "0")}.png`),
        omitBackground: true,
      });
    }

    // 检查截帧是否有内容（第一帧和最后一帧不应该完全相同）
    const firstFrame = fs.statSync(path.join(tmpDir, "f0000.png")).size;
    if (firstFrame < 500) {
      throw new Error(`帧太小(${firstFrame}B)，Ruffle 可能未渲染`);
    }

    // ffmpeg 合成 GIF
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    const palette = path.join(tmpDir, "palette.png");
    const input = path.join(tmpDir, "f%04d.png");

    execSync(
      `ffmpeg -y -framerate ${FRAME_RATE} -i "${input}" ` +
      `-vf "fps=${FRAME_RATE},scale=${PET_SIZE}:-1:flags=lanczos,palettegen=reserve_transparent=1" ` +
      `"${palette}"`,
      { stdio: "pipe" }
    );
    execSync(
      `ffmpeg -y -framerate ${FRAME_RATE} -i "${input}" -i "${palette}" ` +
      `-lavfi "fps=${FRAME_RATE},scale=${PET_SIZE}:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:alpha_threshold=128" ` +
      `"${outputPath}"`,
      { stdio: "pipe" }
    );

    fs.rmSync(tmpDir, { recursive: true, force: true });

    const sizeKB = Math.round(fs.statSync(outputPath).size / 1024);
    console.log(`  ✓ ${path.relative(ASSETS_DIR, swfPath)} (${sizeKB}KB)`);
  } catch (err) {
    console.error(`  ✗ ${path.relative(ASSETS_DIR, swfPath)}: ${err.message}`);
  } finally {
    await page.close();
    try { fs.unlinkSync(tmpHtml); } catch {}
  }
}

async function main() {
  const searchDir = filterPath ? path.join(ASSETS_DIR, filterPath) : ASSETS_DIR;

  if (!fs.existsSync(searchDir)) {
    console.error(`目录不存在: ${searchDir}`);
    process.exit(1);
  }

  const files = findSwfFiles(searchDir);
  console.log(`找到 ${files.length} 个 SWF 文件`);

  if (dryRun) {
    files.forEach((f) => console.log(" ", path.relative(ASSETS_DIR, f)));
    return;
  }
  if (files.length === 0) return;

  console.log(`输出目录: ${OUTPUT_DIR}`);
  console.log(`帧率: ${FRAME_RATE}fps，截取: ${CAPTURE_MS}ms\n`);

  // 找 Chrome
  const cacheDir = path.join(os.homedir(), ".cache/puppeteer/chrome");
  let chromePath;
  if (fs.existsSync(cacheDir)) {
    const dirs = fs.readdirSync(cacheDir)
      .filter((d) => fs.existsSync(path.join(cacheDir, d, "chrome-win64/chrome.exe")));
    if (dirs.length > 0) {
      chromePath = path.join(cacheDir, dirs[dirs.length - 1], "chrome-win64/chrome.exe");
    }
  }
  if (!chromePath) throw new Error("找不到 Chrome，请运行: npx puppeteer browsers install chrome");
  console.log(`Chrome: ${chromePath}\n`);

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: chromePath,
    protocolTimeout: 30000,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-web-security", "--allow-file-access-from-files"],
  });

  let success = 0, fail = 0;
  try {
    for (let i = 0; i < files.length; i++) {
      try {
        await convertOne(browser, files[i]);
        success++;
      } catch {
        fail++;
      }
      if ((i + 1) % 5 === 0 || i === files.length - 1) {
        console.log(`  进度: ${i + 1}/${files.length} (成功${success} 失败${fail})`);
      }
    }
  } finally {
    await browser.close();
  }

  console.log(`\n完成！成功 ${success}，失败 ${fail}`);
  console.log(`输出到: ${OUTPUT_DIR}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
