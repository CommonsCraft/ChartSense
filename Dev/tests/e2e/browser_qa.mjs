// @module: chartsense.tests.e2e.browser_qa
// @purpose: Live visible Chrome E2E verification against built ChartSense v1.0.0 PWA bundle on 127.0.0.1.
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
      resolve({ server, port: server.address().port });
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

    const sampleOptionCount = await page.locator("#select-sample option").count();
    if (sampleOptionCount !== 8) {
      throw new Error(`Expected 8 civic sample templates, got ${sampleOptionCount}`);
    }

    await page.selectOption("#select-sample", "branch-circulation");
    await page.click("#btn-load-sample");
    const colCount = await page.locator("#data-table thead th").count();
    if (colCount !== 4) {
      throw new Error(`Expected 4 table columns (Month + 3 series), got ${colCount}`);
    }

    const customComboboxCount = await page.evaluate(
      () => document.querySelectorAll('[role="combobox"], [role="listbox"]').length
    );
    if (customComboboxCount !== 0) {
      throw new Error(`Expected 0 custom comboboxes, found ${customComboboxCount}`);
    }

    const sampleSelectWidth = await page.evaluate(() => {
      const sel = document.getElementById("select-sample");
      return sel ? sel.getBoundingClientRect().width : 0;
    });
    if (sampleSelectWidth < 320) {
      throw new Error(
        `Expected wide sample select (>=320px), got ${sampleSelectWidth.toFixed(1)}px`
      );
    }

    const svgTicksText = await page.evaluate(() => {
      return [...document.querySelectorAll("#chart-stage svg text")].map((el) =>
        (el.textContent || "").trim()
      );
    });
    for (const expectedTick of ["0", "500", "1,000", "1,500", "2,000"]) {
      if (!svgTicksText.includes(expectedTick)) {
        throw new Error(`Missing nice Y-axis tick '${expectedTick}' in ${svgTicksText.join(", ")}`);
      }
    }
    if (svgTicksText.includes("395") || svgTicksText.includes("1,580")) {
      throw new Error(`Found jagged unrounded Y-axis tick in ${svgTicksText.join(", ")}`);
    }

    await page.selectOption("#select-sort", "value-desc");
    await page.waitForTimeout(200);
    const firstRowLabel = await page.locator("#data-table tbody tr th").first().textContent();
    if (firstRowLabel !== "Jun") {
      throw new Error(`Expected sorted top row 'Jun', got '${firstRowLabel}'`);
    }
    const sortedSummary = (await page.textContent("#trend-summary")) || "";
    if (
      !sortedSummary.includes("rising overall in source order") ||
      sortedSummary.includes("falling overall")
    ) {
      throw new Error(`Sort-invariant trend summary failed: ${sortedSummary}`);
    }

    await page.fill("#chart-threshold-value", "1200");
    await page.fill("#chart-threshold-label", "Branch Goal");
    await page.waitForTimeout(150);
    const thresholdCount = await page.locator("#chart-stage svg .cs-threshold").count();
    if (thresholdCount !== 1) {
      throw new Error(`Expected 1 SVG threshold marker, got ${thresholdCount}`);
    }
    const thresholdSummary = (await page.textContent("#trend-summary")) || "";
    if (!thresholdSummary.includes("Branch Goal (1,200 Items)")) {
      throw new Error(`Expected threshold note in summary, got: ${thresholdSummary}`);
    }

    await page.locator('button[data-move-index="1"][data-move-delta="-1"]').click();
    await page.waitForTimeout(150);
    const newPrimaryHeader = await page.locator("#data-table thead th").nth(1).textContent();
    if (newPrimaryHeader !== "Audio & Large Print") {
      throw new Error(`Expected reordered primary header, got '${newPrimaryHeader}'`);
    }

    await page.locator("#chart-stage").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    const statusText = (await page.textContent("#status-banner")) || "";
    if (!statusText.includes("Series Print Books") || !statusText.includes("Point 1 of 6")) {
      throw new Error(`Unexpected multi-series announcement: ${statusText}`);
    }

    await page.selectOption("#select-theme", "dark-hc");
    await page.waitForTimeout(150);
    const wcagDarkFail = await page.locator("#wcag-panel .wcag-item.wcag-fail").count();
    if (wcagDarkFail !== 0) {
      throw new Error(`dark-hc theme failed ${wcagDarkFail} WCAG checks.`);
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
      !htmlContent.includes("#0b1020") ||
      !htmlContent.includes("3 series") ||
      !htmlContent.includes("@page { margin: 1in; }") ||
      !htmlContent.includes("Atkinson Hyperlegible") ||
      !htmlContent.includes('class="cs-skip" href="#data-table"') ||
      !htmlContent.includes("forced-colors: active")
    ) {
      throw new Error(
        "Exported HTML missing AI disclosure, dark-hc theme, multi-series note, skip link, forced-colors, or print CSS."
      );
    }

    const [wavDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-wav")
    ]);
    const wavPath = path.join(ARTIFACT_DIR, "exported_sonify.wav");
    await wavDownload.saveAs(wavPath);
    const wavBuf = fs.readFileSync(wavPath);
    if (
      wavBuf.length <= 1000 ||
      wavBuf.subarray(0, 4).toString("ascii") !== "RIFF" ||
      wavBuf.subarray(8, 12).toString("ascii") !== "WAVE"
    ) {
      throw new Error(`Invalid WAV download: ${wavBuf.length} bytes`);
    }

    const [svgDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#btn-export-svg")
    ]);
    await svgDownload.saveAs(path.join(ARTIFACT_DIR, "exported_chart.svg"));

    const shotPath = path.join(ARTIFACT_DIR, "chartsense_qa.png");
    await page.screenshot({ path: shotPath, fullPage: true });

    await page.selectOption("#select-sample", "town-solar");
    await page.click("#btn-load-sample");
    await page.selectOption("#select-theme", "print-mono");
    await page.waitForTimeout(200);
    const wcagMonoFail = await page.locator("#wcag-panel .wcag-item.wcag-fail").count();
    if (wcagMonoFail !== 0) {
      throw new Error(`print-mono multi-line failed ${wcagMonoFail} WCAG checks.`);
    }

    for (const sampleId of ["transit-ontime", "water-quality", "food-pantry", "curb-ramps"]) {
      await page.selectOption("#select-sample", sampleId);
      await page.click("#btn-load-sample");
      await page.waitForTimeout(100);
      const failCount = await page.locator("#wcag-panel .wcag-item.wcag-fail").count();
      if (failCount !== 0) {
        throw new Error(`Sample '${sampleId}' failed ${failCount} WCAG checks.`);
      }
    }

    await page.selectOption("#select-sample", "park-shade");
    await page.click("#btn-load-sample");
    const wcagCount = await page.locator("#wcag-panel .wcag-item").count();
    if (wcagCount !== 8) {
      throw new Error(`Expected 8 WCAG items, got ${wcagCount}`);
    }

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    if (desktopOverflow) {
      throw new Error("Horizontal overflow detected at 1280x860.");
    }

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
    console.log(
      JSON.stringify({
        ok: true,
        version: "1.0.0",
        wcagCount,
        pwaStatus,
        wavBytes: wavBuf.length,
        shotPath
      })
    );
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
