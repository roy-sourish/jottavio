import { expect, test } from "@playwright/test";

// The images named in index.html. Nothing else notices when one is missing: the
// app never shows them, and browsers and sites just leave them out.
test("the icons and the link preview exist, at the size the page states", async ({
  page,
}) => {
  await page.goto("/");

  const images = await page.evaluate(async () => {
    const attribute = (selector: string, name: string) =>
      document.querySelector(selector)?.getAttribute(name) ?? "missing";
    const meta = (property: string) =>
      attribute(`meta[property="${property}"]`, "content");

    /** The real size, or "not an image" (a missing file is answered with the app). */
    const sizeOf = async (address: string) => {
      const image = new Image();
      image.src = address;
      try {
        await image.decode();
      } catch {
        return "not an image";
      }
      return `${image.naturalWidth}x${image.naturalHeight}`;
    };

    const icons = [
      ...document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]'),
    ].map(async (link) => {
      const address = link.getAttribute("href") ?? "missing";
      return {
        address,
        stated: link.getAttribute("sizes"),
        actual: await sizeOf(address),
      };
    });

    const preview = meta("og:image");
    return {
      icons: await Promise.all(icons),
      preview: {
        address: preview,
        stated: `${meta("og:image:width")}x${meta("og:image:height")}`,
        // The same file on this server, not the one that is live
        actual: await sizeOf(preview.replace(/^https:\/\/[^/]+/, "")),
      },
    };
  });

  expect(images).toEqual({
    icons: [
      { address: "/favicon.png", stated: "96x96", actual: "96x96" },
      // Fits any size. The browser picks the actual one, so only its shape counts.
      {
        address: "/favicon.svg",
        stated: "any",
        actual: expect.stringMatching(/^(\d+)x\1$/) as unknown,
      },
      { address: "/apple-touch-icon.png", stated: "180x180", actual: "180x180" },
    ],
    // A full address: sites that build the card ignore a relative one
    preview: {
      address: "https://jottavio.vercel.app/preview.png",
      stated: "1200x630",
      actual: "1200x630",
    },
  });
});
