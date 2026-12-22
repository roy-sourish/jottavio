// Records docs/demo.gif for the README: builds the app, uses it like a visitor
// would, and turns what the browser draws into a GIF.
// Run by hand after a visible change, then commit the GIF:
// node scripts/record-demo.mjs
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { build, preview } from "vite";

const PORT = 4175;
const SIZE = { width: 960, height: 600 };
const SHORTEST_FRAME = 70; // ms, about 14 frames a second
const LAST_FRAME = 2500; // ms, before the GIF starts again

// Prepared, so recording needs no key and uses none of the Gemini quota
const REPLY = [
  { type: "heading_2", content: "A herb garden in five pots" },
  { type: "paragraph", content: "Start with herbs that forgive a missed watering." },
  { type: "todo", content: "Water when the top of the soil is dry", properties: { checked: false } },
  { type: "todo", content: "Plant thyme, sage and chives", properties: { checked: false } },
  { type: "todo", content: "Buy five pots with drainage holes", properties: { checked: false } },
];

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Headless browsers draw no mouse pointer, so the page gets one. */
function drawPointer() {
  addEventListener("DOMContentLoaded", () => {
    const pointer = document.createElement("div");
    pointer.innerHTML =
      '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2v15l4-3.6 2.7 6 2.8-1.2-2.7-5.9H15z" fill="#111" stroke="#fff" stroke-width="1.4"/></svg>';
    pointer.style.cssText =
      "position:fixed;left:-3px;top:-2px;z-index:9999;pointer-events:none;translate:-50px 0";
    document.body.append(pointer);
    addEventListener(
      "pointermove",
      (e) => (pointer.style.translate = `${e.clientX}px ${e.clientY}px`),
      true,
    );
  });
}

/** Moves the mouse to the middle of an element, slowly enough to follow. */
async function pointAt(page, locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`Not on the screen: ${locator}`);
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await glide(page, x, y);
  return { x, y };
}

let mouse = { x: 620, y: 520 };
async function glide(page, x, y, steps = 22) {
  const from = mouse;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const eased = t * t * (3 - 2 * t);
    await page.mouse.move(from.x + (x - from.x) * eased, from.y + (y - from.y) * eased);
    await pause(16);
  }
  mouse = { x, y };
}

async function click(page, locator) {
  await pointAt(page, locator);
  await pause(120);
  await page.mouse.down();
  await page.mouse.up();
}

async function useTheApp(page) {
  const blocks = page.getByRole("main").locator("[data-block-id]");
  const type = (text) => page.keyboard.type(text, { delay: 38 });

  await click(page, page.getByLabel("Page title"));
  await page.keyboard.press("Control+A");
  await type("Balcony garden");
  await click(page, blocks.first());
  await type("/ai a small herb garden");
  await pause(500);
  await page.keyboard.press("Enter");
  await blocks.filter({ hasText: "Buy five pots" }).waitFor();
  await pause(1400);

  // Drag the last to-do above the other two
  const row = (text) => blocks.filter({ hasText: text });
  await pointAt(page, row("Buy five pots"));
  const target = await row("Water when").boundingBox();
  const handle = page.getByRole("button", { name: "Drag to reorder block" }).last();
  const from = await pointAt(page, handle);
  await page.mouse.down();
  await glide(page, from.x, target.y + target.height / 2, 40);
  await pause(300);
  await page.mouse.up();
  await pause(700);

  await click(page, page.getByRole("checkbox", { name: /Buy five pots/ }));
  await pause(800);
  await click(page, page.getByTitle("Dark theme"));
  await pause(900);
}

/** Every picture the browser drew, with the time it was drawn. */
async function record(browser) {
  const page = await browser.newPage({ viewport: SIZE, colorScheme: "light" });
  await page.addInitScript(drawPointer);
  await page.route("**/api/generate", async (route) => {
    await pause(2600); // Long enough to see the pen write
    await route.fulfill({ json: { blocks: REPLY } });
  });
  await page.goto(`http://localhost:${PORT}/`);
  await page.getByRole("main").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(mouse.x, mouse.y);

  const frames = [];
  const cdp = await page.context().newCDPSession(page);
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    frames.push({ data, time: metadata.timestamp * 1000 });
    void cdp.send("Page.screencastFrameAck", { sessionId });
  });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await pause(500);
  await useTheApp(page);
  await cdp.send("Page.stopScreencast");
  await page.close();
  return frames;
}

/** Drops frames that follow too soon. The last one always stays. */
function thinOut(frames) {
  const kept = [];
  for (const frame of frames) {
    const previous = kept.at(-1);
    if (previous && frame.time - previous.time < SHORTEST_FRAME) continue;
    kept.push(frame);
  }
  const last = frames.at(-1);
  if (kept.at(-1) !== last) kept[kept.length - 1] = { ...last, time: kept.at(-1).time };
  return kept.map(({ data, time }, i) => ({
    data,
    delay: i + 1 < kept.length ? kept[i + 1].time - time : LAST_FRAME,
  }));
}

/** Runs in a browser page, which can already read PNGs. */
async function encode({ frames, library, width, height }) {
  const { GIFEncoder, quantize, applyPalette } = await import(
    `data:text/javascript;base64,${library}`
  );
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const gif = GIFEncoder();
  let shown = null;

  for (const { data, delay } of frames) {
    const png = await (await fetch(`data:image/png;base64,${data}`)).blob();
    context.drawImage(await createImageBitmap(png), 0, 0, width, height);
    const pixels = new Uint32Array(context.getImageData(0, 0, width, height).data.buffer);

    // Only the pixels that changed are stored: the rest stay see-through, which
    // keeps the file small and stops still parts from flickering.
    const changed = [];
    for (let i = 0; i < pixels.length; i++) {
      if (!shown || pixels[i] !== shown[i]) changed.push(i);
    }
    const colours = Uint32Array.from(changed.length ? changed : [0], (i) => pixels[i]);
    const palette = quantize(new Uint8Array(colours.buffer), 255);
    const picked = applyPalette(new Uint8Array(colours.buffer), palette);
    const seeThrough = palette.length;
    const index = new Uint8Array(pixels.length).fill(seeThrough);
    changed.forEach((i, n) => (index[i] = picked[n]));

    gif.writeFrame(index, width, height, {
      palette: [...palette, [0, 0, 0]],
      delay,
      transparent: true,
      transparentIndex: seeThrough,
      dispose: 1,
    });
    shown = pixels;
  }

  gif.finish();
  return gif.bytes().toBase64();
}

await build({ logLevel: "warn" });
const server = await preview({ preview: { port: PORT, strictPort: true } });
const browser = await chromium.launch();
try {
  const frames = thinOut(await record(browser));
  const library = await readFile(
    new URL("../node_modules/gifenc/dist/gifenc.esm.js", import.meta.url),
    "base64",
  );
  const page = await browser.newPage();
  const gif = Buffer.from(await page.evaluate(encode, { frames, library, ...SIZE }), "base64");
  await writeFile(new URL("../docs/demo.gif", import.meta.url), gif);
  const seconds = frames.reduce((sum, { delay }) => sum + delay, 0) / 1000;
  console.log(
    `docs/demo.gif: ${frames.length} frames, ${seconds.toFixed(1)} s, ${(gif.length / 1e6).toFixed(1)} MB`,
  );
} finally {
  await browser.close();
  await server.close();
}
