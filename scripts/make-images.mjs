// Draws the PNGs in public/: the link preview card and the two icons.
// Run by hand after changing the logo, the colours or the card, then commit the
// images: node scripts/make-images.mjs
// Not part of the build: each system draws text a little differently, so every
// build would produce new files.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const file = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFile(file(path), "utf8");

const icon = await read("public/favicon.svg");
// The app's own stylesheet, so the card can use var(--sheet) and the rest. Its
// imports can't load here, and the card brings its own fonts.
const colours = (await read("src/index.css")).replace(/^@import .*$/gm, "");

const SQUARE_CORNERS = icon.replace(' rx="14"', "");
if (SQUARE_CORNERS === icon) {
  throw new Error('favicon.svg no longer has rx="14": update this script');
}

async function font(family, path) {
  const data = await readFile(file(`node_modules/@fontsource-variable/${path}`));
  return `@font-face {
    font-family: "${family}";
    font-weight: 200 900;
    src: url(data:font/woff2;base64,${data.toString("base64")});
  }`;
}

const card = `<!doctype html>
<style>
  ${colours}
  ${await font("Literata", "literata/files/literata-latin-opsz-normal.woff2")}
  ${await font("Figtree", "figtree/files/figtree-latin-wght-normal.woff2")}

  body {
    margin: 0;
    height: 100vh;
    overflow: hidden;
    position: relative;
    background: var(--desk);
    color: var(--ink);
    font-family: Figtree;
  }
  .intro { position: absolute; left: 80px; top: 150px; width: 500px; }
  .intro svg { display: block; width: 104px; }
  h1, h2 { margin: 0; font-family: Literata; font-weight: 600; letter-spacing: -0.01em; }
  h1 { margin-top: 28px; font-size: 92px; line-height: 1.1; }
  .intro p { margin: 18px 0 0; font-size: 35px; line-height: 1.35; color: var(--ink-muted); }

  /* The sheet runs off the bottom edge, as a long note does in the app */
  .sheet {
    position: absolute;
    left: 650px;
    top: 72px;
    width: 470px;
    height: 600px;
    box-sizing: border-box;
    padding: 56px 40px 0 92px;
    border-radius: 10px 10px 0 0;
    background: var(--sheet);
    box-shadow: var(--sheet-shadow);
  }
  .sheet::before {
    content: "";
    position: absolute;
    inset: 0 auto 0 58px;
    width: 2px;
    background: var(--margin-line);
  }
  h2 { font-size: 46px; line-height: 1.2; }
  .sheet p { margin: 18px 0 26px; font-size: 27px; line-height: 1.5; }
  .todo { display: flex; align-items: center; gap: 16px; height: 56px; font-size: 27px; }
  .todo input { width: 27px; height: 27px; margin: 0; accent-color: var(--accent); }
  .done { color: var(--ink-muted); text-decoration: line-through; }
</style>
<div class="intro">
  ${icon}
  <h1>Jottavio</h1>
  <p>A block editor for notes that stay in your browser.</p>
</div>
<div class="sheet">
  <h2>Sunday soup</h2>
  <p>Enough for four, with some left for Monday.</p>
  <div class="todo done"><input type="checkbox" checked />Soak the beans</div>
  <div class="todo"><input type="checkbox" />Buy leeks and thyme</div>
  <div class="todo"><input type="checkbox" />Find the big pot</div>
  <div class="todo"><input type="checkbox" />Bake a loaf</div>
</div>`;

const iconPage = (svg) => `<!doctype html>
<style>body { margin: 0 } svg { display: block; width: 100vw }</style>${svg}`;

const images = [
  { name: "preview.png", width: 1200, height: 630, html: card },
  // For browsers that can't show an SVG icon
  { name: "favicon.png", width: 96, height: 96, html: iconPage(icon) },
  // iOS rounds the corners itself, and fills transparent ones with black
  { name: "apple-touch-icon.png", width: 180, height: 180, html: iconPage(SQUARE_CORNERS) },
];

const browser = await chromium.launch();
try {
  for (const { name, width, height, html } of images) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: fileURLToPath(file(`public/${name}`)),
      omitBackground: true, // Keeps the area around the round corners see-through
    });
    await page.close();
    console.log(`public/${name} ${width}x${height}`);
  }
} finally {
  await browser.close();
}
