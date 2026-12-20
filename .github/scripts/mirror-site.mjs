#!/usr/bin/env node
/**
 * Downloads the deployed site (HTML) and all same-origin assets,
 * solving the Vercel Security Checkpoint with a headless browser.
 * Output goes to _mirror/ (index.html, assets/..., manifest.json).
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = "https://listadecanais-smartedtv.vercel.app/";
const ORIGIN = new URL(BASE).origin;
const OUT = "_mirror";

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  viewport: { width: 1440, height: 900 },
  locale: "pt-BR",
});
const page = await context.newPage();

console.log("Loading", BASE);
await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });

// The Vercel Security Checkpoint is a JS challenge: wait until it resolves.
for (let i = 0; i < 30; i++) {
  const title = await page.title().catch(() => "");
  if (!/security checkpoint/i.test(title)) break;
  console.log(`Checkpoint detected, waiting... (${i + 1})`);
  await page.waitForTimeout(2000);
}
await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1500);

const title = await page.title();
console.log("Final title:", title);
if (/security checkpoint/i.test(title)) {
  console.error("::error::Security checkpoint never resolved");
  process.exit(1);
}

const html = await page.content();
fs.writeFileSync(path.join(OUT, "index.html"), html);
console.log("Saved index.html", html.length, "bytes");

// Collect same-origin URLs referenced by the HTML.
const urls = new Set();
const ASSET_RE =
  /\.(jpg|jpeg|png|webp|gif|svg|ico|avif|css|js|woff2?|ttf|otf|mp4|webm)(\?|$)/i;
for (const m of html.matchAll(/(?:src|href|content|data-src)=["']([^"']+)["']/g)) {
  const raw = m[1].trim();
  if (!raw || /^(data:|#|mailto:|javascript:|tel:)/i.test(raw)) continue;
  let abs;
  try {
    abs = new URL(raw, BASE);
  } catch {
    continue;
  }
  if (abs.origin !== ORIGIN) continue;
  if (ASSET_RE.test(abs.pathname) || abs.pathname.startsWith("/assets/")) {
    urls.add(abs.href);
  }
}

// Scan same-origin stylesheets for url(...) references too.
for (const cssUrl of [...urls].filter((u) => /\.css(\?|$)/i.test(new URL(u).pathname))) {
  try {
    const res = await context.request.get(cssUrl);
    if (!res.ok()) continue;
    const text = await res.text();
    for (const m of text.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
      const raw = m[1].trim();
      if (!raw || raw.startsWith("data:")) continue;
      try {
        const abs = new URL(raw, cssUrl);
        if (abs.origin === ORIGIN) urls.add(abs.href);
      } catch {
        /* ignore */
      }
    }
  } catch (e) {
    console.log("CSS scan failed", cssUrl, e.message);
  }
}

console.log(`Found ${urls.size} same-origin asset URL(s)`);

const saved = [];
const failed = [];
for (const u of urls) {
  try {
    const res = await context.request.get(u);
    if (!res.ok()) {
      console.log("FAIL", res.status(), u);
      failed.push({ url: u, status: res.status() });
      continue;
    }
    const buf = await res.body();
    const rel = decodeURIComponent(new URL(u).pathname).replace(/^\/+/, "");
    const dest = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    saved.push(rel);
    console.log("OK", rel, buf.length, "bytes");
  } catch (e) {
    console.log("ERR", u, e.message);
    failed.push({ url: u, error: e.message });
  }
}

fs.writeFileSync(
  path.join(OUT, "manifest.json"),
  JSON.stringify({ title, saved, failed, urls: [...urls] }, null, 2)
);

await browser.close();
console.log("Done. Saved", saved.length, "asset(s);", failed.length, "failed.");
