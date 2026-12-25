// @module: chartsense.tests.e2e.record_demo
// @purpose: Captures crisp settled 16:9 keyframes of ChartSense v1.0.0 in live Chrome for clean MP4 assembly.
// @depends-on: playwright-core, node:http, node:fs, node:path
// @exports: none

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEV_ROOT = path.resolve(HERE, "../..");
const DIST_DIR = path.join(DEV_ROOT, "dist");
const OUT_DIR = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(DEV_ROOT, "docs", "tests");

const MIME_MAP = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function findChromePath() {
  const candidates = [
    process.env["CHROME_PATH"],
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/chromium",
    "/usr/bin/google-chrome"
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  throw new Error("Chrome executable not found.");
}

function startStaticServer(rootDir) {
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || "/").split("?")[0] || "/";
    const relPath = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
    const target = path.resolve(rootDir, relPath);
    if (!target.startsWith(path.resolve(rootDir)) || !fs.existsSync(target)) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": MIME_MAP[path.extname(target)] || "application/octet-stream"
    });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function settleAndShot(page, outPath) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      })
  );
  await page.screenshot({ path: outPath });
}

async function scrollElementCenter(page, selector) {
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (el) el.scrollIntoView({ block: "center", behavior: "instant" });
  }, selector);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, port } = await startStaticServer(DIST_DIR);
  const browser = await chromium.launch({
    executablePath: findChromePath(),
    headless: false,
    args: ["--no-first-run", "--disable-gpu"]
  });

  const shots = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 810 },
      deviceScaleFactor: 1
    });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);

    const s0 = path.join(OUT_DIR, "shot_01_landing.png");
    await settleAndShot(page, s0);
    shots.push(s0);

    await page.selectOption("#select-sample", "transit-ontime");
    await page.click("#btn-load-sample");
    await page.waitForTimeout(200);
    await scrollElementCenter(
      page,
      'section[aria-label="Interactive chart preview and audio sonification"]'
    );
    const s1 = path.join(OUT_DIR, "shot_02_transit_light.png");
    await settleAndShot(page, s1);
    shots.push(s1);

    await page.locator("#chart-stage").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    await scrollElementCenter(
      page,
      'section[aria-label="Interactive chart preview and audio sonification"]'
    );
    const s2 = path.join(OUT_DIR, "shot_03_transit_focus.png");
    await settleAndShot(page, s2);
    shots.push(s2);

    await page.selectOption("#select-theme", "dark-hc");
    await page.selectOption("#select-sort", "value-desc");
    await page.waitForTimeout(200);
    await scrollElementCenter(
      page,
      'section[aria-label="Interactive chart preview and audio sonification"]'
    );
    const s3 = path.join(OUT_DIR, "shot_04_transit_dark_sorted.png");
    await settleAndShot(page, s3);
    shots.push(s3);

    await page.selectOption("#select-sample", "water-quality");
    await page.click("#btn-load-sample");
    await page.selectOption("#select-theme", "print-mono");
    await page.waitForTimeout(450);
    await scrollElementCenter(
      page,
      'section[aria-label="Interactive chart preview and audio sonification"]'
    );
    const s4 = path.join(OUT_DIR, "shot_05_water_mono.png");
    await settleAndShot(page, s4);
    shots.push(s4);

    await page.evaluate(() => {
      const el = document.getElementById("wcag-panel");
      if (el) el.scrollIntoView({ block: "end", behavior: "instant" });
      window.scrollBy({ top: 9999, behavior: "instant" });
    });
    await page.waitForTimeout(200);
    const s5 = path.join(OUT_DIR, "shot_06_wcag_preflight.png");
    await settleAndShot(page, s5);
    shots.push(s5);

    await context.close();
    console.log(JSON.stringify({ ok: true, shots }));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
