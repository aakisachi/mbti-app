#!/usr/bin/env node
// ============================================================
//  SNSシェア用の画像（og/default.png）を生成する
//  使い方:
//    npm install            # playwright-core を入れる
//    node tools/build-og-images.js
//  Chromium の場所は環境変数 CHROMIUM_PATH で指定できます。
//  tools/.fonts/ に Google Fonts の ttf と fonts.css（Mochiy Pop One / M PLUS Rounded 1c / Fredoka）を置くと
//  オフラインでも同じフォントで描画します。置かない場合は Google Fonts から読み込みます。
// ============================================================
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const root = path.join(__dirname, "..");
// ナビゲーターの画像はローカルファイルから読む
globalThis.TF = { ASSET_BASE: "file://" + path.join(root, "img") + "/" };
const TF = require("./load-data")();

const outDir = path.join(root, "og");
const cacheDir = path.join(__dirname, ".cache");
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(cacheDir, { recursive: true });

function fontCss() {
  const dir = path.join(__dirname, ".fonts");
  const cssFile = path.join(dir, "fonts.css");
  if (fs.existsSync(cssFile)) {
    // Google Fonts の CSS の URL をローカルファイルに置き換える
    return "<style>" + fs.readFileSync(cssFile, "utf8").replace(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g, (m, u) => {
      return "url(file://" + path.join(dir, path.basename(u)) + ")";
    }) + "</style>";
  }
  return '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mochiy+Pop+One&family=M+PLUS+Rounded+1c:wght@500;800&family=Fredoka:wght@600;700&display=block">';
}

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body { font-family: "M PLUS Rounded 1c", sans-serif; color: #3a2e2c; background: #ffffff; position: relative; }
  .brand { position: absolute; left: 56px; top: 44px; display: flex; align-items: center; gap: 12px; font-family: "Mochiy Pop One"; font-size: 28px; }
  .brand img { width: 52px; height: 52px; border-radius: 14px; background: #e9f7dc; }
  .brand small { display: block; font-family: "Fredoka"; font-weight: 600; font-size: 14px; letter-spacing: .18em; color: #8b807b; }
`;

function defaultHtml() {
  return `<!doctype html><html><head><meta charset="utf-8">${fontCss()}<style>${BASE_CSS}
    .stage { position: absolute; right: 40px; top: 40px; bottom: 40px; width: 500px; border-radius: 40px; background: #e9f7dc; overflow: hidden; }
    .stage::before { content: ""; position: absolute; left: -10%; right: -10%; bottom: -30%; height: 60%; border-radius: 50%; background: #78c93c; opacity: .55; }
    .stage::after { content: ""; position: absolute; right: -50px; top: -50px; width: 220px; height: 220px; border-radius: 50%; background: #fce8f5; }
    .stage img { position: absolute; bottom: -30px; height: 470px; width: auto; z-index: 1; }
    .stage .z { left: 14px; } .stage .m { right: 6px; }
    .copy { position: absolute; left: 56px; top: 132px; width: 600px; }
    h1 { font-family: "Mochiy Pop One"; font-weight: 400; font-size: 64px; line-height: 1.24; }
    h1 .z { color: #3f7d17; } h1 .m { color: #a83786; }
    .lead { font-weight: 800; font-size: 26px; color: #6b605c; margin-top: 18px; }
  </style></head><body>
    <div class="brand"><img src="${TF.ASSET_BASE}zundamon-face.webp"><span><small>16 TYPES</small>せいかくラボ</span></div>
    <div class="copy">
      <h1>あなたの<span class="z">県</span>には、<br>どの<span class="m">タイプ</span>が<br>多い？</h1>
      <p class="lead">県ごとのタイプ集計に参加しよう<br>集めるのはタイプと住んでいる県だけ</p>
    </div>
    <div class="stage">${TF.navArt("zunda", { cls: "z", eager: true, decorative: true })}${TF.navArt("metan", { cls: "m", eager: true, decorative: true })}</div>
  </body></html>`;
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const render = async (html, name) => {
    const file = path.join(cacheDir, name + ".html");
    fs.writeFileSync(file, html);
    await page.goto("file://" + file);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => Promise.all(Array.from(document.images).map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(outDir, name + ".png") });
  };
  await render(defaultHtml(), "default");
  await browser.close();
  console.log("og/default.png を書き出しました");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
