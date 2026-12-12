"use client";

import { useEffect, useRef } from "react";

/** The parts of a header over a photo that each take their own text colour. */
const PARTS = ".t-header-brand, .t-header-drop-button, .t-header-nav .t-menu-group, .t-switch, .t-header-nav > .t-menu-pages, .t-side-toggle, .t-header-mobile > summary";
/** Points measured across each part. */
const GRID = { x: 6, y: 3 };
/** The width photos are measured at: enough for the light and dark of an area, cheap to read. */
const SAMPLE_WIDTH = 64;

export type Tone = "light" | "dark";

/** A colour's relative luminance (WCAG), from 0-255 channels. */
export function luminance(r: number, g: number, b: number) {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * The luminance of a photo's pixel as it shows under a shade of black (`--photo-shade`, 0 to 1, such as the glitch
 * emblem's over its background photo), which the browser blends channel by channel.
 */
export function shadedLuminance(r: number, g: number, b: number, shade: number) {
  const keep = 1 - Math.min(1, Math.max(0, shade));
  return luminance(r * keep, g * keep, b * keep);
}

/**
 * White ("light") or black ("dark") text for the luminances under it: whichever has the better contrast where it's
 * hardest to read, the brightest spots for white and the darkest for black (near-extremes, so a speck doesn't decide).
 */
export function chooseTone(samples: number[]): Tone | null {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const darkest = sorted[Math.floor((sorted.length - 1) * 0.1)]!;
  const brightest = sorted[Math.ceil((sorted.length - 1) * 0.9)]!;
  const white = 1.05 / (brightest + 0.05);
  const black = (darkest + 0.05) / 0.05;
  return black > white ? "dark" : "light";
}

/** Where a point of an <img>'s box falls in the image (0-1 each way) under its object-fit and object-position, or null off it. */
export function imagePoint(
  point: { x: number; y: number },
  box: { left: number; top: number; width: number; height: number },
  natural: { width: number; height: number },
  fit: string,
  position: string,
) {
  let width = box.width;
  let height = box.height;
  if (fit === "cover" || fit === "contain") {
    const scale = (fit === "cover" ? Math.max : Math.min)(box.width / natural.width, box.height / natural.height);
    width = natural.width * scale;
    height = natural.height * scale;
  }
  const [px = "50%", py = "50%"] = position.trim().split(/\s+/);
  const offset = (value: string, free: number) => (value.endsWith("%") ? (parseFloat(value) / 100) * free : parseFloat(value) || 0);
  const u = (point.x - box.left - offset(px, box.width - width)) / width;
  const v = (point.y - box.top - offset(py, box.height - height)) / height;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? { u, v } : null;
}

/** Photos read small, once each. */
const photos = new Map<string, { width: number; height: number; data: Uint8ClampedArray } | null>();

function readPhoto(image: HTMLImageElement) {
  const src = image.currentSrc || image.src;
  if (photos.has(src)) return photos.get(src)!;
  let read: { width: number; height: number; data: Uint8ClampedArray } | null = null;
  try {
    const width = SAMPLE_WIDTH;
    const height = Math.max(1, Math.round((image.naturalHeight / image.naturalWidth) * width));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (context) {
      context.drawImage(image, 0, 0, width, height);
      read = { width, height, data: context.getImageData(0, 0, width, height).data };
    }
  } catch {
    // Another site's photo without CORS can't be read; its parts keep white.
    read = null;
  }
  photos.set(src, read);
  return read;
}

/** In a layer fixed over the page, such as an intro, which isn't what the header sits on once it's gone. */
function inFixedLayer(element: Element, known: Map<Element, boolean>): boolean {
  if (element === document.body || !element.parentElement) return false;
  let fixed = known.get(element);
  if (fixed === undefined) {
    fixed = getComputedStyle(element).position === "fixed" || inFixedLayer(element.parentElement, known);
    known.set(element, fixed);
  }
  return fixed;
}

/** The luminance of what's under a point of the screen, below the header: a photo's pixel or a solid background. */
function underneath(x: number, y: number, header: Element, known: Map<Element, boolean>): number | null {
  for (const element of document.elementsFromPoint(x, y)) {
    if (header.contains(element) || inFixedLayer(element, known)) continue;
    const style = getComputedStyle(element);
    if (style.visibility === "hidden" || parseFloat(style.opacity) < 0.5) continue;
    if (element instanceof HTMLImageElement) {
      if (!element.complete || !element.naturalWidth) continue;
      const photo = readPhoto(element);
      if (!photo) return null;
      const at = imagePoint({ x, y }, element.getBoundingClientRect(), { width: element.naturalWidth, height: element.naturalHeight }, style.objectFit, style.objectPosition);
      if (!at) continue;
      const i = (Math.min(photo.height - 1, Math.floor(at.v * photo.height)) * photo.width + Math.min(photo.width - 1, Math.floor(at.u * photo.width))) * 4;
      // A shade over the photo isn't found here (it lets the pointer through to the photo, to edit it): it says how dark.
      const shade = parseFloat(style.getPropertyValue("--photo-shade")) || 0;
      return shadedLuminance(photo.data[i]!, photo.data[i + 1]!, photo.data[i + 2]!, shade);
    }
    const background = style.backgroundColor.match(/[\d.]+/g)?.map(Number);
    if (background && (background[3] ?? 1) > 0.5) return luminance(background[0]!, background[1]!, background[2]!);
  }
  return null;
}

/**
 * For a header over a photo: gives each part (the name, each menu, the Menu button…) white or black text, whichever
 * reads better on the photo right under it, as data-tone="light" or "dark". Measured in the browser once photos
 * load, again when the window or header changes size, when a photo fades in or out (such as a side's photo on hover),
 * when the page under it changes (another page, or sections edited) and once a page transition is over. White until
 * then, and for a photo from another site that doesn't allow reading it.
 */
export default function HeaderTone() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const header = marker.current?.closest<HTMLElement>(".t-header");
    if (!header) return;
    let frame = 0;
    let later = 0;
    /** A part was off screen, where nothing can be measured, so scrolling back measures it. */
    let offScreen = false;
    const measure = () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(later);
      frame = requestAnimationFrame(() => {
        // Staying at the top with its own background (HeaderStick), it isn't over the photo: measured back at the top.
        if (header.hasAttribute("data-stuck")) return;
        // While a view transition plays, such as the glitch between the sides' pages, the screen shows pictures of the
        // two pages and every point lands on <html>, so nothing under the header can be read: measured once it's over.
        const centre = header.getBoundingClientRect();
        if (document.elementFromPoint(centre.left + centre.width / 2, centre.top + centre.height / 2) === document.documentElement) {
          later = window.setTimeout(measure, 100);
          return;
        }
        const known = new Map<Element, boolean>();
        offScreen = false;
        for (const part of header.querySelectorAll<HTMLElement>(PARTS)) {
          const box = part.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) continue;
          if (box.bottom < 0 || box.top > window.innerHeight) {
            offScreen = true;
            continue;
          }
          const samples: number[] = [];
          for (let i = 0; i < GRID.x; i++) {
            for (let j = 0; j < GRID.y; j++) {
              const value = underneath(box.left + ((i + 0.5) / GRID.x) * box.width, box.top + ((j + 0.5) / GRID.y) * box.height, header, known);
              if (value !== null) samples.push(value);
            }
          }
          const tone = chooseTone(samples);
          if (tone) part.dataset.tone = tone;
        }
      });
    };
    const onLoad = (event: Event) => {
      if (event.target instanceof HTMLImageElement) measure();
    };
    const onFade = (event: TransitionEvent) => {
      if (event.target instanceof HTMLImageElement && event.propertyName === "opacity") measure();
    };
    // Only what's on screen can be measured: a page opened scrolled down measures the header once it's back up.
    const onScroll = () => {
      if (offScreen) measure();
    };
    // A change of layout or wording in the editor moves the parts over other parts of the photo.
    const resized = new ResizeObserver(measure);
    resized.observe(header);
    const unstuck = new MutationObserver(measure);
    unstuck.observe(header, { attributes: true, attributeFilter: ["data-stuck"] });
    // Another page, or in the editor sections added, moved or given other colours: something else is under it.
    const site = header.closest(".t-site");
    const changed = new MutationObserver(measure);
    if (site) changed.observe(site, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-colors", "data-side", "src"] });
    for (const part of header.querySelectorAll(PARTS)) resized.observe(part);
    void document.fonts?.ready.then(measure);
    document.addEventListener("load", onLoad, true);
    document.addEventListener("transitionend", onFade);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(later);
      resized.disconnect();
      unstuck.disconnect();
      changed.disconnect();
      document.removeEventListener("load", onLoad, true);
      document.removeEventListener("transitionend", onFade);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return <span ref={marker} hidden />;
}
