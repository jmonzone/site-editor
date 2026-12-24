import type { Browser } from "playwright-core";
import type { CapturePart } from "../protocol.js";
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

/**
 * Runs in the page: drop dev overlays, wait for parts still drawing (`data-se-busy`), load lazy images, and wait for
 * fonts, images and a painted frame (by which time anything sized to its text, such as a name fitted to the width,
 * has measured again in the right font).
 */
async function settle() {
  for (const element of document.querySelectorAll("nextjs-portal")) element.remove();
  // Parts that draw after rendering (a 3D scene made into a picture, say) are marked data-se-busy until they're done.
  const until = performance.now() + 15_000;
  while (document.querySelector("[data-se-busy]") && performance.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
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
  // Every face the page's text uses, loaded before measuring. A browser fetches a font only once text needs it, so
  // fonts.ready can settle before one has been asked for, leaving the page laid out in a fallback face; Figma then
  // sets the text in the real one, at other widths (a name fitted to the width runs past it, say).
  const wanted = new Map<string, Set<string>>();
  for (const element of document.body.querySelectorAll("*")) {
    let text = "";
    for (const node of element.childNodes) if (node.nodeType === Node.TEXT_NODE) text += node.textContent ?? "";
    if (!text.trim()) continue;
    const style = getComputedStyle(element);
    const font = `${style.fontStyle} ${style.fontWeight} 16px ${style.fontFamily}`;
    const characters = wanted.get(font) ?? new Set<string>();
    for (const character of text) characters.add(character);
    wanted.set(font, characters);
  }
  await Promise.all([...wanted].map(([font, characters]) => document.fonts.load(font, [...characters].join("")).catch(() => [])));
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

const escapeAttribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Names the SVG after a page. Figma calls a pasted SVG's frame by its root element's id, or "Frame" without one,
 * just as dom-to-svg's ids name the layers inside.
 */
export function nameSvg(svg: string, name: string): string {
  const id = escapeAttribute(name);
  return svg.replace(/<svg\b[^>]*>/, (tag) => `<svg id="${id}"${tag.slice(4).replace(/\sid="[^"]*"/, "")}`);
}

/**
 * Gives the ids that something in the SVG points at (clip paths, masks, gradients) a prefix, with the references,
 * so pages put in one SVG don't borrow each other's. Other ids name Figma's layers and stay as they are.
 */
export function prefixIds(svg: string, prefix: string): string {
  const referenced = new Set<string>();
  for (const match of svg.matchAll(/url\(\s*(?:['"]|&quot;)?#([^)'"&\s]+)/g)) referenced.add(match[1]!);
  for (const match of svg.matchAll(/href="#([^"]+)"/g)) referenced.add(match[1]!);
  if (!referenced.size) return svg;
  return svg
    .replace(/(\sid=")([^"]+)"/g, (all, start: string, id: string) => (referenced.has(id) ? `${start}${prefix}${id}"` : all))
    .replace(/(url\(\s*(?:['"]|&quot;)?#)([^)'"&\s]+)/g, (all, start: string, id: string) => (referenced.has(id) ? `${start}${prefix}${id}` : all))
    .replace(/(href="#)([^"]+)"/g, (all, start: string, id: string) => (referenced.has(id) ? `${start}${prefix}${id}"` : all));
}

/** An SVG's size, from its root's width and height, else its viewBox. */
function svgSize(svg: string): { width: number; height: number } {
  const tag = /<svg\b[^>]*>/.exec(svg)?.[0] ?? "";
  const number = (name: string) => Number(new RegExp(`\\s${name}="([\\d.]+)`).exec(tag)?.[1] ?? NaN);
  const box = /\sviewBox="[\d.\s-]*?([\d.]+)\s+([\d.]+)"/.exec(tag);
  const width = number("width");
  const height = number("height");
  return { width: Number.isFinite(width) ? width : Number(box?.[1] ?? 0), height: Number.isFinite(height) ? height : Number(box?.[2] ?? 0) };
}

/**
 * Several captured SVGs as one, with a gap between: side by side (several pages), or one under the other
 * (`direction: "column"`, a page with its Figma-only blocks below). Figma makes a frame of the root, named `name`,
 * with a frame for each part inside, named after it.
 */
export function combineSvgs(
  parts: readonly { svg: string; name: string }[],
  options: { name: string; gap?: number; direction?: "row" | "column" },
): string {
  const gap = options.gap ?? 200;
  const column = options.direction === "column";
  let along = 0;
  let across = 0;
  const frames = parts.map((part, index) => {
    const svg = part.svg.replace(/^\s*<\?xml[^>]*\?>\s*/, "");
    const size = svgSize(svg);
    const [x, y] = column ? [0, along] : [along, 0];
    const placed = nameSvg(prefixIds(svg, `p${index + 1}-`), part.name).replace(
      /<svg\b([^>]*?)(\/?)>/,
      (_, attributes: string, close: string) => `<svg${attributes.replace(/\s[xy]="[^"]*"/g, "")} x="${x}" y="${y}"${close}>`,
    );
    along += (column ? size.height : size.width) + gap;
    across = Math.max(across, column ? size.width : size.height);
    return placed;
  });
  const length = Math.max(0, along - gap);
  const [width, height] = column ? [across, length] : [length, across];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" id="${escapeAttribute(options.name)}" ` +
    `width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${frames.join("")}</svg>`
  );
}

/** A captured page on a board: its SVG and frame name, with its title written above it. */
export interface BoardFrame {
  svg: string;
  name: string;
  title: string;
}

/** Frames side by side; a line divides one group from the next. */
export interface BoardGroup {
  frames: readonly BoardFrame[];
}

const BOARD_FONT = "Inter, Helvetica, Arial, sans-serif";
const INK = "#fafafa";
const MUTED = "#a1a1aa";
/**
 * Type sizes for a desktop frame's 1440px: big enough to read with the whole board on screen in Figma, zoomed out
 * to a few percent.
 */
const TYPE = { title: 400, subtitle: 160, label: 200 };
const LEADING = 1.15;

/**
 * About how wide a character is set in a semibold sans such as Inter, in ems: on the wide side, so a line measured
 * with it fits where it's put, whichever font Figma sets it in.
 */
function emWidth(char: string): number {
  if (char === " ") return 0.3;
  if ("ijlI.,:;'’!|".includes(char)) return 0.32;
  if ("frt()[]-/".includes(char)) return 0.45;
  if ("mwMW".includes(char)) return 0.98;
  if (/[A-Z&]/.test(char)) return 0.76;
  if (/[0-9]/.test(char)) return 0.66;
  return 0.64;
}

/** How wide a line of text is set at `size`, about (see emWidth). */
export const textWidth = (text: string, size: number) => [...text].reduce((sum, char) => sum + emWidth(char), 0) * size;

/** A title on one line within `width`: at `size`, or as much smaller as it takes to fit. */
export function fitTitle(text: string, size: number, width: number): { line: string; size: number } {
  const line = text.trim().replace(/\s+/g, " ");
  const wide = textWidth(line, size);
  return { line, size: wide > width ? Math.floor((size * width) / wide) : size };
}

const escapeText = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Lines of type as Figma text layers, one a line, the first's top at `top`; returns the SVG and the bottom. */
function textLines(lines: readonly string[], options: { name: string; x: number; top: number; size: number; weight: number; fill: string }) {
  const { size } = options;
  const leading = Math.round(size * LEADING);
  const svg = lines
    .map(
      (line, index) =>
        `<text id="${escapeAttribute(lines.length > 1 ? `${options.name} ${index + 1}` : options.name)}" x="${options.x}" y="${Math.round(options.top + index * leading + size * 0.95)}" ` +
        `font-family="${BOARD_FONT}" font-size="${size}" font-weight="${options.weight}" fill="${options.fill}">${escapeText(line)}</text>`,
    )
    .join("");
  return { svg, bottom: options.top + lines.length * leading };
}

/**
 * Captured pages laid out as a board to read in Figma: a title over it all, then the frames side by side, each with
 * its title over it on one line, set smaller where it's needed to stay within the frame's width, and a line dividing one group of frames from the next. Type is
 * sized to the frames' width, so a board of phone frames looks as one of desktop frames does zoomed out. No ground:
 * light type, for Figma's dark canvas.
 */
export function boardSvg(groups: readonly BoardGroup[], options: { name: string; title?: string; subtitle?: string }): string {
  const placed = groups.filter((group) => group.frames.length);
  const frames = placed.flatMap((group) => group.frames.map((frame) => ({ ...frame, svg: frame.svg.replace(/^\s*<\?xml[^>]*\?>\s*/, "") })));
  const sizes = frames.map((frame) => svgSize(frame.svg));
  const widest = Math.max(240, ...sizes.map((size) => size.width));
  // Type and spacing in proportion to a desktop frame's 1440px, so a board of phone frames looks the same zoomed out.
  const unit = Math.max(0.25, Math.min(1.5, widest / 1440));
  const px = (value: number) => Math.round(value * unit);
  const pad = px(240);
  const gap = px(240);
  const between = px(720);
  const rule = px(12);
  const parts: string[] = [];

  let top = pad;
  if (options.title) {
    const title = textLines([options.title], { name: "Title", x: pad, top, size: px(TYPE.title), weight: 700, fill: INK });
    parts.push(title.svg);
    top = title.bottom + px(24);
  }
  if (options.subtitle) {
    const subtitle = textLines([options.subtitle], { name: "Subtitle", x: pad, top, size: px(TYPE.subtitle), weight: 400, fill: MUTED });
    parts.push(subtitle.svg);
    top = subtitle.bottom;
  }
  if (options.title || options.subtitle) top += px(240);

  // Every frame's title, so the frames can all start at one height under the tallest.
  const titles = frames.map((frame, index) => fitTitle(frame.title, px(TYPE.label), sizes[index]!.width));
  const largest = Math.max(0, ...titles.map((title) => title.size));
  const framesTop = top + Math.round(largest * LEADING) + px(120);
  const tallest = Math.max(0, ...sizes.map((size) => size.height));

  let x = pad;
  let index = 0;
  placed.forEach((group, groupIndex) => {
    // In the middle of the space between the last group's last frame and this group's first.
    if (groupIndex > 0) parts.push(`<rect id="Divider" x="${x - Math.round((between + rule) / 2)}" y="${top}" width="${rule}" height="${framesTop + tallest - top}" fill="#52525b"/>`);
    group.frames.forEach((frame, frameIndex) => {
      const size = sizes[index]!;
      const title = titles[index]!;
      // On one baseline with the largest title, whatever its size.
      const lower = Math.round((largest - title.size) * 0.95);
      parts.push(textLines([title.line], { name: `${frame.title}, title`, x, top: top + lower, size: title.size, weight: 600, fill: INK }).svg);
      parts.push(
        nameSvg(prefixIds(frame.svg, `p${index + 1}-`), frame.name).replace(
          /<svg\b([^>]*?)(\/?)>/,
          (_, attributes: string, close: string) => `<svg${attributes.replace(/\s[xy]="[^"]*"/g, "")} x="${x}" y="${framesTop}"${close}>`,
        ),
      );
      index++;
      x += size.width + (frameIndex < group.frames.length - 1 ? gap : between);
    });
  });
  const width = x - between + pad;
  const height = framesTop + tallest + pad;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" id="${escapeAttribute(options.name)}" ` +
    `width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`
  );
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
  /** The page as the site shows it (the default), or only its blocks that are only in Figma copies. */
  part?: CapturePart;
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
    await tab.evaluate(([content, page, part]) => window.__siteEditorCapture!.render(content, page, part), [options.content, options.page, options.part ?? "page"] as const);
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
