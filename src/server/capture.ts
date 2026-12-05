import type { Browser } from "playwright-core";
import type {} from "../protocol.js";
import type { RawContent } from "../schema.js";

/**
 * Captures a draft page for Figma with a headless Chromium on this machine, as SVG that
 * Figma turns into layers. Local only (`next dev`), using the site's `playwright-core` dev dependency.
 */

export class CaptureError extends Error {}

const PLAYWRIGHT = "playwright-core";
const IDLE_MS = 2 * 60 * 1000;

let browser: Promise<Browser> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;

/** One browser serves every capture, closing after two idle minutes. */
async function getBrowser(): Promise<Browser> {
  if (!browser) {
    browser = (async () => {
      let playwright: typeof import("playwright-core");
      try {
        // Not bundled: it's only on developers' machines, and only loaded when a capture is asked for.
        playwright = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ PLAYWRIGHT);
      } catch {
        throw new CaptureError("Capturing needs playwright-core: run `npm install -D playwright-core` in this site.");
      }
      try {
        return await playwright.chromium.launch();
      } catch (error) {
        throw new CaptureError(`Couldn't start Chromium. Run \`npx playwright install chromium\`. (${(error as Error).message.split("\n")[0]})`);
      }
    })();
    browser.catch(() => {
      browser = null;
    });
  }
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    void browser?.then((instance) => instance.close()).catch(() => undefined);
    browser = null;
  }, IDLE_MS);
  return browser;
}

/**
 * The screen height a capture lays the page out at, from Figma's frame for that width: Desktop 1440×1024, iPad
 * 820×1180, iPhone 390×844. It sets what `100vh` is, so a full-screen section comes out one frame tall.
 */
export const screenHeight = (width: number) => (width <= 480 ? 844 : width <= 1024 ? 1180 : 1024);

/** Runs in the page: scroll to the bottom and back, so lazy images load and scroll-triggered content appears. */
async function scrollThrough() {
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight) {
    window.scrollTo(0, y);
    await frame();
  }
  window.scrollTo(0, 0);
  await frame();
}

/**
 * Runs in the page: like Playwright's `animations: "disabled"` for screenshots. One-off
 * animations and transitions jump to their end, so entrances aren't caught mid-fade; endless ones are cancelled.
 */
async function stopAnimations() {
  for (const animation of document.getAnimations()) {
    try {
      if (animation.effect?.getComputedTiming().iterations === Infinity) animation.cancel();
      else animation.finish();
    } catch {
      animation.cancel();
    }
  }
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

/** Runs in the page: drop dev overlays, load lazy images, and wait for fonts, images and a painted frame. */
async function settle() {
  for (const element of document.querySelectorAll("nextjs-portal")) element.remove();
  for (const image of document.images) if (image.loading === "lazy") image.loading = "eager";
  // Stylesheets added on render (e.g. a theme's fonts) first, so the fonts they declare are waited for too.
  await Promise.all(
    [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((link) =>
      link.sheet ? undefined : new Promise((resolve) => {
        link.addEventListener("load", resolve, { once: true });
        link.addEventListener("error", resolve, { once: true });
      }),
    ),
  );
  await document.fonts.ready;
  await Promise.all(
    [...document.images].map((image) =>
      image.complete ? undefined : new Promise((resolve) => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      }),
    ),
  );
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

/**
 * Names the SVG after a page. Figma calls a pasted SVG's frame by its root element's id, or "Frame" without one,
 * just as dom-to-svg's ids name the layers inside.
 */
export function nameSvg(svg: string, name: string): string {
  const id = name.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return svg.replace(/<svg\b[^>]*>/, (tag) => `<svg id="${id}"${tag.slice(4).replace(/\sid="[^"]*"/, "")}`);
}

/** What Figma calls the pasted frame: the page, then the device it was captured for, e.g. "Home · Phone". */
export function frameName(page: string, device?: unknown): string {
  const clean = typeof device === "string" ? device.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 40) : "";
  return clean ? `${page} · ${clean}` : page;
}

export interface CaptureOptions {
  /** The running site's canvas, e.g. http://localhost:8002/edit/canvas. */
  canvasUrl: string;
  content: RawContent;
  page: string;
  width: number;
  /** What to call the frame Figma makes from the SVG, e.g. the page's label. */
  name?: string;
}

/** The page as SVG for Figma. */
export async function capturePage(options: CaptureOptions): Promise<string> {
  const instance = await getBrowser();
  const context = await instance.newContext({ viewport: { width: options.width, height: screenHeight(options.width) } });
  try {
    const tab = await context.newPage();
    const url = new URL(options.canvasUrl);
    url.searchParams.set("capture", "");
    await tab.goto(url.href, { waitUntil: "load" });
    await tab.waitForFunction(() => !!window.__siteEditorCapture, null, { timeout: 30_000 });
    await tab.evaluate(([content, page]) => window.__siteEditorCapture!.render(content, page), [options.content, options.page] as const);
    // Scrolled through at screen height rather than in a viewport as tall as the page, which would stretch every
    // vh-sized section to the page's height. The SVG reaches past the viewport.
    await tab.evaluate(scrollThrough);
    await tab.evaluate(settle);

    await tab.evaluate(stopAnimations);
    const svg = await tab.evaluate(() => window.__siteEditorCapture!.svg());
    return options.name ? nameSvg(svg, options.name) : svg;
  } finally {
    await context.close();
  }
}
