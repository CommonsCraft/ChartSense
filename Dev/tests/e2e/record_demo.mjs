// @module: chartsense.tests.e2e.record_demo
// @purpose: Records a short 1280x720 video walkthrough of ChartSense v0.3.0 nice ticks, sort-invariant summaries, threshold lines, and themes.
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
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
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

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, port } = await startStaticServer(DIST_DIR);
  const browser = await chromium.launch({
    executablePath: findChromePath(),
    headless: false,
    args: ["--no-first-run", "--disable-gpu"]
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 860 },
      recordVideo: { dir: OUT_DIR, size: { width: 1280, height: 720 } }
    });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);

    const frameChartPanel = async () => {
      await page.evaluate(() => {
        const el = document.getElementById("trend-summary");
        if (el) el.scrollIntoView({ block: "end", behavior: "instant" });
        window.scrollBy({ top: 18, behavior: "instant" });
      });
    };

    await page.selectOption("#select-sample", "branch-circulation");
    await page.click("#btn-load-sample");
    await frameChartPanel();
    await page.locator("#chart-stage").focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(650);
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(650);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(800);

    await page.selectOption("#select-theme", "dark-hc");
    await page.selectOption("#select-sort", "value-desc");
    await page.fill("#chart-threshold-value", "1200");
    await page.fill("#chart-threshold-label", "Branch Goal");
    await frameChartPanel();
    await page.waitForTimeout(1400);

    await page.selectOption("#select-sample", "town-solar");
    await page.click("#btn-load-sample");
    await page.selectOption("#select-theme", "print-mono");
    await frameChartPanel();
    await page.waitForTimeout(1400);

    await page.evaluate(() => {
      const el = document.getElementById("wcag-panel");
      if (el) el.scrollIntoView({ block: "start", behavior: "instant" });
      window.scrollBy({ top: -16, behavior: "instant" });
    });
    await page.waitForTimeout(1000);

    const video = page.video();
    await context.close();
    const videoPath = video ? await video.path() : "";
    console.log(JSON.stringify({ ok: true, videoPath }));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
