// @module: chartsense.tests.e2e.browser_qa
// @purpose: Live visible Chrome E2E verification against built ChartSense v0.1.0 PWA bundle on 127.0.0.1.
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
const ARTIFACT_DIR = path.join(DEV_ROOT, "docs", "tests");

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
  throw new Error("No Chromium/Chrome executable found for Stage 2 browser QA.");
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
    const ext = path.extname(target);
    res.writeHead(200, { "Content-Type": MIME_MAP[ext] || "application/octet-stream" });
    fs.createReadStream(target).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function main() {
  if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) {
    throw new Error("Missing Dev/dist/index.html — run vite build before E2E QA.");
  }
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

  const { server, port } = await startStaticServer(DIST_DIR);
  const browser = await chromium.launch({
    executablePath: findChromePath(),
    headless: false,
    args: ["--no-first-run", "--disable-gpu"]
  });

  const consoleErrors = [];
  const pageErrors = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 860 },
      acceptDownloads: true
    });
    const page = await context.newPage();
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
    await page.waitForSelector("h1");
    if ((await page.textContent("h1")) !== "ChartSense") {
      throw new Error("Unexpected ChartSense H1.");
    }

    const pwaStatus = await page.evaluate(async () => {
      const manRes = await fetch("./manifest.webmanifest");
      const swRes = await fetch("./sw.js");
      return { manifestOk: manRes.ok, swOk: swRes.ok };
    });
    if (!pwaStatus.manifestOk || !pwaStatus.swOk) {
      throw new Error(`PWA assets missing: ${JSON.stringify(pwaStatus)}`);
    }

    await page.selectOption("#select-sample", "town-solar");
    await page.click("#btn-load-sample");
    const loadedTitle = await page.inputValue("#chart-title");
    if (!loadedTitle.includes("Solar")) {
      throw new Error(`Expected solar title, got ${loadedTitle}`);
    }

    await page.selectOption("#select-chart-type", "scatter");
    await page.selectOption("#select-sample", "park-shade");
    await page.click("#btn-load-sample");
    await page.selectOption("#select-chart-type", "bar");
    await page.selectOption("#select-sample", "library-checkouts");
    await page.click("#btn-load-sample");

    await page.locator("#chart-stage").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    const statusText = (await page.textContent("#status-banner")) || "";
    if (!statusText.includes("Point 2 of 8")) {
      throw new Error(`Expected Point 2 announcement, got: ${statusText}`);
    }
    const activeRows = await page.locator("#data-table tr.is-active").count();
    if (activeRows !== 1) {
      throw new Error(`Expected 1 highlighted data row, got ${activeRows}`);
    }

    await page.fill("#input-csv", "Quarter,Visitors\nQ1,410\nQ2,530\nQ3,680\nQ4,790");
    await page.waitForTimeout(360);
    await page.fill("#chart-title", "Community Center Visits 2026");
    await page.fill("#chart-x-unit", "Quarter");
    await page.fill("#chart-y-unit", "Visits");
    await page.fill(
      "#chart-alt",
      "Quarterly community center visits climbing steadily from Q1 to Q4."
    );
    await page.waitForTimeout(360);

    const wcagCount = await page.locator("#wcag-panel .wcag-item").count();
    const wcagFailed = await page.locator("#wcag-panel .wcag-item.wcag-fail").count();
    if (wcagCount !== 7 || wcagFailed !== 0) {
      throw new Error(`Expected 7/7 passing WCAG items, got count=${wcagCount} fail=${wcagFailed}`);
    }

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    if (desktopOverflow) {
      throw new Error("Horizontal overflow detected at 1280x860.");
    }

    const [htmlDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-html")
    ]);
    const htmlPath = path.join(ARTIFACT_DIR, "exported_chart.html");
    await htmlDownload.saveAs(htmlPath);
    const htmlContent = fs.readFileSync(htmlPath, "utf8");
    if (
      !htmlContent.includes("autonomously operated by <strong>Miles</strong>") ||
      !htmlContent.includes('<svg xmlns="http://www.w3.org/2000/svg"') ||
      !htmlContent.includes('id="data-table"')
    ) {
      throw new Error("Exported HTML missing AI disclosure, SVG chart, or paired table.");
    }

    const [svgDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-svg")
    ]);
    const svgPath = path.join(ARTIFACT_DIR, "exported_chart.svg");
    await svgDownload.saveAs(svgPath);

    const shotPath = path.join(ARTIFACT_DIR, "chartsense_qa.png");
    await page.screenshot({ path: shotPath, fullPage: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    if (mobileOverflow) {
      throw new Error("Horizontal overflow detected at 390x844 mobile viewport.");
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(
        `Browser errors: console=${consoleErrors.join("; ")} page=${pageErrors.join("; ")}`
      );
    }
    console.log(JSON.stringify({ ok: true, wcagCount, pwaStatus, shotPath, htmlPath }));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
