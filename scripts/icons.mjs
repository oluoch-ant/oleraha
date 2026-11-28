// Renders public/icons/icon.svg to the PNG sizes the manifest needs.
// Uses the Playwright browser already installed; run with `node scripts/icons.mjs`.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
// Playwright isn't a project dependency; use one installed globally (set PLAYWRIGHT_DIR if it lives elsewhere).
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_DIR ? process.env.PLAYWRIGHT_DIR + "/node_modules/playwright" : "playwright");

const svg = readFileSync("public/icons/icon.svg", "utf8");
const browser = await chromium.launch();
const page = await browser.newPage();
async function render(size, { maskable = false } = {}) {
  // Maskable icons need the artwork inside the safe zone (centre 80%), so draw it smaller on a solid background.
  const inner = maskable ? Math.round(size * 0.78) : size;
  const pad = Math.round((size - inner) / 2);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:${maskable ? "#2e6a43" : "transparent"}"><div style="position:absolute;left:${pad}px;top:${pad}px;width:${inner}px;height:${inner}px">${svg.replace("<svg ", `<svg width="${inner}" height="${inner}" `)}</div></body></html>`);
  return page.screenshot({ omitBackground: !maskable, clip: { x: 0, y: 0, width: size, height: size } });
}
writeFileSync("public/icons/icon-192.png", await render(192));
writeFileSync("public/icons/icon-512.png", await render(512));
writeFileSync("public/icons/icon-180.png", await render(180));
writeFileSync("public/icons/icon-maskable-512.png", await render(512, { maskable: true }));
await browser.close();
console.log("Icons written to public/icons/");
