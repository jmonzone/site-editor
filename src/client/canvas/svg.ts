/** Converts the rendered page to SVG that Figma imports as layers: text stays text, images are embedded. */

/** Figma matches fonts by one family name, so keep the first of a CSS stack ("Inter, Inter Fallback"). */
export const firstFontFamily = (stack: string) =>
  stack
    .split(",")[0]!
    .trim()
    .replace(/^["']|["']$/g, "");

interface Size {
  width: number;
  height: number;
}

/**
 * Where an image of `natural` size is drawn inside its `box`, per its computed object-fit and object-position.
 * The result may overflow the box (cover, none); drawing it on a box-sized canvas crops it like the browser does.
 */
export function placeImage(objectFit: string, objectPosition: string, natural: Size, box: Size) {
  let { width, height } = box;
  if (objectFit !== "fill") {
    const fit = Math.min(box.width / natural.width, box.height / natural.height);
    const scale = objectFit === "cover" ? Math.max(box.width / natural.width, box.height / natural.height) : objectFit === "none" ? 1 : objectFit === "scale-down" ? Math.min(fit, 1) : fit;
    width = natural.width * scale;
    height = natural.height * scale;
  }
  const [x = "50%", y = "50%"] = objectPosition.trim().split(/\s+/);
  // A percentage places that point of the image on the same point of the box; a length is an offset from the edge.
  const offset = (value: string, free: number) => (value.endsWith("%") ? (parseFloat(value) / 100) * free : parseFloat(value) || 0) + 0; // no -0
  return { x: offset(x, box.width - width), y: offset(y, box.height - height), width, height };
}

/**
 * Where one tile of a CSS background image goes in its box, per the computed background-size (cover, contain,
 * auto or lengths) and background-position. The tile may overflow the box, like a cover image.
 */
export function placeBackground(size: string, positionX: string, positionY: string, natural: Size, box: Size) {
  let width: number;
  let height: number;
  if (size === "cover" || size === "contain") {
    const scale = (size === "cover" ? Math.max : Math.min)(box.width / natural.width, box.height / natural.height);
    width = natural.width * scale;
    height = natural.height * scale;
  } else {
    const [cssWidth = "auto", cssHeight = "auto"] = size.trim().split(/\s+/);
    const length = (value: string, whole: number) => (value === "auto" ? null : value.endsWith("%") ? (parseFloat(value) / 100) * whole : parseFloat(value));
    const w = length(cssWidth, box.width);
    const h = length(cssHeight, box.height);
    width = w ?? (h !== null ? (h * natural.width) / natural.height : natural.width);
    height = h ?? (w !== null ? (w * natural.height) / natural.width : natural.height);
  }
  const offset = (value: string, free: number) => (value.trim().endsWith("%") ? (parseFloat(value) / 100) * free : parseFloat(value) || 0) + 0; // no -0
  return { x: offset(positionX, box.width - width), y: offset(positionY, box.height - height), width, height };
}

/** The URL of a background that is exactly one image (no gradients or other layers), or null. */
export function backgroundUrl(backgroundImage: string): string | null {
  if (/gradient\(/.test(backgroundImage) || /\)\s*,/.test(backgroundImage)) return null;
  return /^url\(\s*(["']?)(.+)\1\s*\)$/.exec(backgroundImage.trim())?.[2] ?? null;
}

/** Pixels per CSS pixel in embedded images, so photos stay sharp when the design is viewed or exported at 2×. */
const SCALE = 2;

/** The smallest srcset candidate at least `width` pixels wide (else the largest), or null without w descriptors. */
function sourceFor(image: HTMLImageElement, width: number): string | null {
  const candidates = image.srcset
    .split(",")
    .map((entry) => entry.trim().split(/\s+/))
    .filter(([url, descriptor]) => url && descriptor?.endsWith("w"))
    .map(([url, descriptor]) => ({ url: new URL(url!, document.baseURI).href, width: parseInt(descriptor!, 10) }))
    .sort((a, b) => a.width - b.width);
  return (candidates.find((candidate) => candidate.width >= width) ?? candidates.at(-1))?.url ?? null;
}

/**
 * The image as it looks on the page: cropped and scaled to its box, so Figma, which ignores preserveAspectRatio and
 * stretches every image to its frame, gets one already in the frame's shape. Throws if the image can't be read.
 */
async function croppedImage(image: HTMLImageElement, box: Size): Promise<string> {
  const styles = getComputedStyle(image);
  const placed = placeImage(styles.objectFit, styles.objectPosition, { width: image.naturalWidth, height: image.naturalHeight }, box);

  let source = image;
  const larger = image.naturalWidth < placed.width * SCALE ? sourceFor(image, placed.width * SCALE) : null;
  if (larger && larger !== image.currentSrc) {
    const candidate = new Image();
    candidate.src = larger;
    await candidate.decode().then(
      () => (source = candidate),
      () => undefined,
    );
  }

  return encode(
    render(box, filtersOn(image), (context, area) => {
      const at = placeImage(styles.objectFit, styles.objectPosition, { width: image.naturalWidth, height: image.naturalHeight }, area);
      context.drawImage(source, at.x, at.y, at.width, at.height);
    }),
  );
}

/** The CSS filters on an element and its ancestors, innermost first. dom-to-svg drops them, so images get them baked in. */
function filtersOn(element: Element): string {
  const filters: string[] = [];
  for (let node: Element | null = element; node; node = node.parentElement) {
    const filter = getComputedStyle(node).filter;
    if (filter && filter !== "none" && !filter.includes("url(")) filters.push(filter);
  }
  return filters.join(" ");
}

/** A filter's lengths in canvas pixels, which transforms don't scale. */
export const scaleFilter = (filter: string, scale: number) => filter.replace(/(-?\d*\.?\d+)px/g, (_, value: string) => `${parseFloat(value) * scale}px`);

const totalBlur = (filter: string) => [...filter.matchAll(/blur\((\d*\.?\d+)px\)/g)].reduce((sum, match) => sum + parseFloat(match[1]!), 0);

/**
 * A box-sized canvas with `draw` run on it through `filter`. A blur pulls transparent pixels in from past the
 * edges, so a blurred image is drawn on a larger canvas and cropped, keeping its edges as solid as on the page.
 */
function render(box: Size, filter: string, draw: (context: CanvasRenderingContext2D, area: Size) => void): HTMLCanvasElement {
  const { canvas, context } = boxCanvas(box);
  if (!filter) {
    draw(context, box);
    return canvas;
  }
  const pad = totalBlur(filter) * 3;
  const padded = boxCanvas({ width: box.width + 2 * pad, height: box.height + 2 * pad });
  padded.context.filter = scaleFilter(filter, SCALE);
  draw(padded.context, { width: box.width + 2 * pad, height: box.height + 2 * pad });
  context.drawImage(padded.canvas, pad * SCALE, pad * SCALE, box.width * SCALE, box.height * SCALE, 0, 0, box.width, box.height);
  return canvas;
}

function boxCanvas(box: Size) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(box.width * SCALE);
  canvas.height = Math.round(box.height * SCALE);
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.scale(SCALE, SCALE);
  return { canvas, context };
}

/** JPEG keeps photos small, whatever file they came from, but only when nothing in the box is left transparent. */
function encode(canvas: HTMLCanvasElement): string {
  const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let alpha = 3; alpha < pixels.length; alpha += 4) {
    if (pixels[alpha]! < 255) return canvas.toDataURL("image/png");
  }
  return canvas.toDataURL("image/jpeg", 0.9);
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  // Another site's image can only be drawn and read back when it allows CORS.
  if (new URL(url, document.baseURI).origin !== window.location.origin) image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();
  return image;
}

/** The first positions of tiles along one axis that cover 0 to `length`, given where one tile sits. */
function tileStarts(position: number, size: number, length: number, repeat: boolean): number[] {
  if (!repeat || size < 1) return [position];
  let start = position % size;
  if (start > 0) start -= size;
  const starts: number[] = [];
  for (let at = start; at < length && starts.length < 500; at += size) starts.push(at);
  return starts;
}

/**
 * dom-to-svg turns a repeating background into an SVG pattern placed by its background-position as if that were
 * an offset (so a centred cover photo comes out as four tiles), and Figma stretches background images to their box.
 * So each photo background is drawn here first, as the browser draws it, into an image the size of its box, and the
 * element shows that while the SVG is made. Returns a function that puts the backgrounds back.
 */
async function flattenBackgrounds(root: Element): Promise<() => void> {
  const restores: (() => void)[] = [];
  await Promise.all(
    [...root.querySelectorAll<HTMLElement>("*")].map(async (element) => {
      const styles = getComputedStyle(element);
      const url = backgroundUrl(styles.backgroundImage);
      const rect = element.getBoundingClientRect();
      if (!url || url.startsWith("data:") || !(rect.width > 0 && rect.height > 0)) return;
      try {
        const image = await loadImage(url);
        const box = { width: rect.width, height: rect.height };
        const natural = { width: image.naturalWidth, height: image.naturalHeight };
        const [repeatX, repeatY] = repeatAxes(styles.backgroundRepeat);
        const canvas = render(box, filtersOn(element), (context, area) => {
          const tile = placeBackground(styles.backgroundSize, styles.backgroundPositionX, styles.backgroundPositionY, natural, area);
          for (const x of tileStarts(tile.x, tile.width, area.width, repeatX)) {
            for (const y of tileStarts(tile.y, tile.height, area.height, repeatY)) context.drawImage(image, x, y, tile.width, tile.height);
          }
        });
        const flat = encode(canvas);
        const style = element.getAttribute("style");
        element.style.setProperty("background-image", `url("${flat}")`, "important");
        element.style.setProperty("background-size", "100% 100%", "important");
        element.style.setProperty("background-position", "0 0", "important");
        element.style.setProperty("background-repeat", "no-repeat", "important");
        restores.push(() => (style === null ? element.removeAttribute("style") : element.setAttribute("style", style)));
      } catch (error) {
        // Unreadable (e.g. another site's image without CORS): dom-to-svg gets it as it is.
        console.warn(`Copy for Figma couldn't flatten a background (${url}):`, error);
      }
    }),
  );
  return () => restores.forEach((restore) => restore());
}

/** Colour functions newer than rgb(). Chrome keeps them in computed styles: Tailwind 4's palette is oklch(), and its colours with an /opacity are oklab(). */
const MODERN_COLOR = /\b(?:oklab|oklch|lab|lch|hwb|color)\([^()]*\)/g;

/** `value` with each modern colour function in it replaced by what `toRgb` makes of it. */
export const replaceModernColors = (value: string, toRgb: (color: string) => string) => value.replace(MODERN_COLOR, (color) => toRgb(color));

/** A colour function without its alpha, and the alpha (1 when it has none): "oklab(1 0 0 / 95%)" → ["oklab(1 0 0)", 0.95]. */
export function splitAlpha(color: string): [string, number] {
  const match = /^(.*?)\s*\/\s*([^\s/)]+)\s*\)$/.exec(color);
  if (!match) return [color, 1];
  const value = parseFloat(match[2]!) / (match[2]!.endsWith("%") ? 100 : 1);
  return [`${match[1]})`, Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0];
}

let pixel: CanvasRenderingContext2D | null = null;
const rgbColors = new Map<string, string>();

/**
 * A colour as rgb() or rgba(). A canvas gives oklch() and the like back as they are, so the colour is drawn as a
 * pixel and read. It's drawn without its alpha, since a nearly clear 8-bit pixel loses its hue; the alpha is the
 * colour's own.
 */
function rgbColor(color: string): string {
  let rgb = rgbColors.get(color);
  if (rgb) return rgb;
  pixel ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!pixel) return color;
  const [opaque, alpha] = splitAlpha(color);
  pixel.clearRect(0, 0, 1, 1);
  pixel.fillStyle = "#000";
  pixel.fillStyle = opaque;
  pixel.fillRect(0, 0, 1, 1);
  const [red, green, blue] = pixel.getImageData(0, 0, 1, 1).data;
  rgb = alpha < 1 ? `rgba(${red}, ${green}, ${blue}, ${+alpha.toFixed(3)})` : `rgb(${red}, ${green}, ${blue})`;
  rgbColors.set(color, rgb);
  return rgb;
}

/**
 * dom-to-svg's gradient parser throws on a modern colour function, which failed the whole copy (a card's
 * `via-white/95` fade, say). Gradients get rgb() colours while the SVG is made; returns a function that puts
 * them back. Other colours are converted in the SVG (svgRgbColors).
 */
function rgbGradients(root: Element): () => void {
  const restores: (() => void)[] = [];
  for (const element of [root, ...root.querySelectorAll("*")]) {
    if (!(element instanceof HTMLElement)) continue;
    const image = getComputedStyle(element).backgroundImage;
    if (!image.includes("gradient(")) continue;
    const converted = replaceModernColors(image, rgbColor);
    if (converted === image) continue;
    const style = element.getAttribute("style");
    element.style.setProperty("background-image", converted, "important");
    restores.push(() => (style === null ? element.removeAttribute("style") : element.setAttribute("style", style)));
  }
  return () => restores.forEach((restore) => restore());
}

const COLOR_ATTRIBUTES = ["fill", "stroke", "stop-color", "flood-color", "lighting-color", "color", "style"];

/** dom-to-svg copies computed colours as they are; Figma doesn't read oklch() and the like, so they become rgb(). */
function svgRgbColors(svg: Element) {
  for (const element of svg.querySelectorAll("*")) {
    for (const name of COLOR_ATTRIBUTES) {
      const value = element.getAttribute(name);
      if (!value) continue;
      const converted = replaceModernColors(value, rgbColor);
      if (converted !== value) element.setAttribute(name, converted);
    }
  }
}

/** `value` with its quoted references to ids written plain: url("#glow") → url(#glow). */
export const plainUrls = (value: string) => value.replace(/url\(\s*(["'])#([\w.:-]+)\1\s*\)/g, "url(#$2)");

/**
 * Chrome gives references in computed styles quoted (fill: url("#glow")), and dom-to-svg copies them so into
 * attributes; its own masks are written plain, which Figma reads. A shape masked or filled through a quoted one
 * (hero shapes, a glow) didn't come into Figma, so they're written plain too.
 */
function plainReferences(svg: Element) {
  for (const element of svg.querySelectorAll("*")) {
    for (const { name, value } of [...element.attributes]) {
      if (name.endsWith("href") || !value.includes("url(")) continue;
      const plain = plainUrls(value);
      if (plain !== value) element.setAttribute(name, plain);
    }
  }
}

/** A style attribute without its declarations that use var():"fill: var(--a); opacity: 0.2" → "opacity: 0.2". */
export const withoutVariables = (style: string) =>
  style
    .split(";")
    .filter((declaration) => declaration.trim() && !declaration.includes("var("))
    .map((declaration) => declaration.trim())
    .join("; ");

/**
 * An inline <svg> on the page is copied with its style attributes, where var() has nothing to read (the copy has no
 * custom properties), so `style="fill: var(--brand)"` turned the shape black. dom-to-svg also wrote the computed
 * values as attributes, so those declarations go.
 */
function dropVariables(svg: Element) {
  for (const element of svg.querySelectorAll("[style]")) {
    const style = element.getAttribute("style")!;
    if (!style.includes("var(")) continue;
    const kept = withoutVariables(style);
    if (kept) element.setAttribute("style", kept);
    else element.removeAttribute("style");
  }
}

/**
 * A gradient that runs down, the default, has no direction in computed styles, and dom-to-svg then gives it no
 * length (every end at 0%): one flat colour, the last, so a cream-to-sand hero came in sand and a fade over a photo
 * not at all. It runs top to bottom again.
 */
function downGradients(svg: Element) {
  for (const gradient of svg.querySelectorAll("linearGradient")) {
    if (["x1", "y1", "x2", "y2"].every((end) => gradient.getAttribute(end) === "0%")) gradient.setAttribute("y2", "100%");
  }
}

/**
 * CSS mixes a gradient's colours with their alpha, so white fading to transparent stays white; SVG mixes colour and
 * opacity apart, so white to transparent (black at no opacity) went grey on the way. A clear stop takes the colour
 * next to it (two stops in one place, one each side, when the colours on its sides differ).
 */
function clearStops(svg: Element) {
  for (const gradient of svg.querySelectorAll("linearGradient, radialGradient")) {
    const stops = [...gradient.children].filter((child) => child.localName === "stop");
    const seen = (stop: Element | undefined) => stop && Number(stop.getAttribute("stop-opacity") ?? 1) > 0;
    stops.forEach((stop, index) => {
      if (seen(stop)) return;
      const before = stops.slice(0, index).reverse().find(seen);
      const after = stops.slice(index + 1).find(seen);
      const color = (from: Element | undefined) => from?.getAttribute("stop-color") ?? "rgb(0,0,0)";
      if (!before && !after) return;
      stop.setAttribute("stop-color", color(before ?? after));
      if (before && after && color(before) !== color(after)) {
        const twin = stop.cloneNode() as Element;
        twin.setAttribute("stop-color", color(after));
        stop.after(twin);
      }
    });
  }
}

/**
 * dom-to-svg reads text through the selection, and inert content can't be selected, so an inert teaser (a closed
 * card's first lines under a fade, say) came in without its words. Inert is lifted while the SVG is made; returns a
 * function that puts it back.
 */
function liftInert(root: Element): () => void {
  const lifted = [...root.querySelectorAll("[inert]")].map((element) => [element, element.getAttribute("inert")!] as const);
  for (const [element] of lifted) element.removeAttribute("inert");
  return () => lifted.forEach(([element, value]) => element.setAttribute("inert", value));
}

const TEXT_FIELDS = new Set(["", "text", "email", "search", "tel", "url", "password", "number"]);

/**
 * dom-to-svg draws an input's value but not its placeholder, and nothing in a textarea, so a form came in as empty
 * boxes. Each empty field's placeholder is laid over it as text while the SVG is made; returns a function that
 * takes them away.
 */
function showPlaceholders(root: Element): () => void {
  const added: HTMLElement[] = [];
  for (const field of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[placeholder], textarea[placeholder]")) {
    if (field.value || !field.placeholder.trim()) continue;
    if (field instanceof HTMLInputElement && !TEXT_FIELDS.has(field.getAttribute("type")?.toLowerCase() ?? "")) continue;
    const box = field.getBoundingClientRect();
    const style = getComputedStyle(field);
    if (!(box.width > 0 && box.height > 0) || style.visibility !== "visible") continue;
    const placeholder = getComputedStyle(field, "::placeholder");
    const multiline = field instanceof HTMLTextAreaElement;
    const text = document.createElement("span");
    text.textContent = field.placeholder;
    text.setAttribute("aria-hidden", "true");
    for (const [property, value] of Object.entries({
      position: "absolute",
      left: "0",
      top: "0",
      margin: "0",
      "box-sizing": "border-box",
      width: `${box.width}px`,
      height: `${box.height}px`,
      padding: style.padding,
      "border-style": "solid",
      "border-color": "transparent",
      "border-width": style.borderWidth,
      display: multiline ? "block" : "flex",
      "align-items": "center",
      "justify-content": { center: "center", right: "flex-end", end: "flex-end" }[style.textAlign] ?? "flex-start",
      "text-align": style.textAlign,
      overflow: "hidden",
      "white-space": multiline ? "pre-wrap" : "pre",
      "font-family": style.fontFamily,
      "font-size": style.fontSize,
      "font-weight": style.fontWeight,
      "font-style": style.fontStyle,
      "letter-spacing": style.letterSpacing,
      "line-height": style.lineHeight,
      color: placeholder.color,
      opacity: placeholder.opacity,
      "z-index": "2147483647",
      "pointer-events": "none",
    })) {
      text.style.setProperty(property, value, "important");
    }
    document.body.append(text);
    // Placed by where it landed, so it lines up whatever the body's own position.
    const origin = text.getBoundingClientRect();
    text.style.setProperty("left", `${box.left - origin.left}px`, "important");
    text.style.setProperty("top", `${box.top - origin.top}px`, "important");
    added.push(text);
  }
  return () => added.forEach((text) => text.remove());
}

function repeatAxes(repeat: string): [boolean, boolean] {
  if (repeat === "repeat-x") return [true, false];
  if (repeat === "repeat-y") return [false, true];
  const [x = "repeat", y = x] = repeat.split(/\s+/);
  return [x !== "no-repeat", y !== "no-repeat"];
}

/**
 * dom-to-svg treats an element as a stacking context unless its computed `maskBorder` is "none". Chrome has no
 * mask-border, so the value is undefined and every element counts as one, which keeps z-indexed content from
 * rising above its parent's siblings. Reads as "none" while the SVG is made; returns a function that undoes it.
 */
function patchMaskBorder(): () => void {
  if ("maskBorder" in document.documentElement.style) return () => {};
  Object.defineProperty(CSSStyleDeclaration.prototype, "maskBorder", { configurable: true, get: () => "none" });
  return () => delete (CSSStyleDeclaration.prototype as { maskBorder?: string }).maskBorder;
}

/**
 * The root's overflow is the window's: it scrolls or clips the window, never the page. (When the root's is
 * visible the body's goes to the window instead.) dom-to-svg masks any overflow to the element's box, so with
 * `html { height: 100%; overflow-x: clip }` everything below the first screen was cut off. That element reads as
 * overflow: visible while the SVG is made; returns a function that undoes it.
 */
function unclipViewport(): () => void {
  const original = window.getComputedStyle;
  const root = document.documentElement;
  const owner = original(root).overflow === "visible" ? document.body : root;
  if (!owner || original(owner).overflow === "visible") return () => {};
  const visible = new Set<PropertyKey>(["overflow", "overflowX", "overflowY"]);
  window.getComputedStyle = function (element: Element, pseudo?: string | null) {
    const styles = original.call(this, element, pseudo);
    if (element !== owner || pseudo) return styles;
    return new Proxy(styles, {
      get(target, key) {
        if (visible.has(key)) return "visible";
        const value: unknown = Reflect.get(target, key, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  };
  return () => {
    window.getComputedStyle = original;
  };
}

const RAISED_LAYERS = ["childStackingContextsWithStackLevelZeroAndPositionedDescendantsWithStackLevelZero", "childStackingContextsWithPositiveStackLevels"];

/**
 * dom-to-svg starts each stacking context with its layer groups and appends ordinary content after them (its
 * in-flow test is inverted, so ordinary content never gets a layer). Positioned and z-indexed content, such as a
 * header over a hero or a caption over a photo, then sits under the content it should cover. Moves those layers
 * to the end of their context, where the browser paints them.
 */
export function raisePositionedLayers(svg: Element) {
  for (const context of [svg, ...svg.querySelectorAll('[data-stacking-context="true"]')]) {
    for (const name of RAISED_LAYERS) {
      const layer = [...context.children].find((child) => child.getAttribute("data-stacking-layer") === name);
      if (layer) context.append(layer);
    }
  }
}

/**
 * The page's background (the root's, or the body's when the root has none) belongs to the canvas, under even
 * negative z-index content such as a fixed backdrop. dom-to-svg draws it as a box in the page, covering that.
 */
export function lowerPageBackground(svg: Element) {
  const backgroundOf = (tag: string) => {
    const group = svg.querySelector(`[data-tag="${tag}"]`);
    const host = group?.querySelector(':scope > [data-stacking-layer="rootBackgroundAndBorders"]') ?? group;
    const first = host?.firstElementChild;
    return first?.localName === "rect" ? first : null;
  };
  const background = backgroundOf("html") ?? backgroundOf("body");
  if (!background) return;
  const doc = svg.ownerDocument;
  let canvas = svg.querySelector(':scope > [data-stacking-layer="rootBackgroundAndBorders"]');
  if (!canvas) {
    canvas = doc.createElementNS(svg.namespaceURI, "g");
    canvas.setAttribute("data-stacking-layer", "rootBackgroundAndBorders");
  }
  // Before everything drawn, including the negative layer.
  const firstDrawn = [...svg.children].find((child) => child.localName === "g");
  if (canvas !== firstDrawn) svg.insertBefore(canvas, firstDrawn ?? null);
  canvas.prepend(background);
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** The weights each loaded font family has: [lightest, heaviest] per face, wider for a variable font. */
function loadedWeights(): Map<string, [number, number][]> {
  const weights = new Map<string, [number, number][]>();
  for (const face of document.fonts) {
    if (face.status !== "loaded") continue;
    const family = firstFontFamily(face.family);
    const [min = 400, max = min] = face.weight.split(/\s+/).map(Number);
    if (!weights.has(family)) weights.set(family, []);
    weights.get(family)!.push([min, max]);
  }
  return weights;
}

/** The weight a font actually has that's closest to the one asked for (what the browser drew). */
export function nearestWeight(available: readonly (readonly [number, number])[], weight: number): number {
  let best = weight;
  let distance = Infinity;
  for (const [min, max] of available) {
    const candidate = Math.min(Math.max(weight, min), max);
    const gap = Math.abs(candidate - weight);
    // Ties go heavier for bold weights and lighter for light ones, as CSS font matching does.
    if (gap < distance || (gap === distance && (weight > 500 ? candidate > best : candidate < best))) {
      best = candidate;
      distance = gap;
    }
  }
  return best;
}

/**
 * Browsers draw an 800 in a font that stops at 700 as its 700; Figma looks for an 800 face, doesn't find one and
 * swaps in another font. Each weight becomes one the font has.
 */
function snapFontWeights(svg: Element) {
  const weights = loadedWeights();
  for (const element of svg.querySelectorAll("[font-weight]")) {
    const available = weights.get(element.getAttribute("font-family") ?? element.closest("[font-family]")?.getAttribute("font-family") ?? "");
    const weight = Number(element.getAttribute("font-weight"));
    if (available?.length && Number.isFinite(weight)) element.setAttribute("font-weight", String(nearestWeight(available, weight)));
  }
}

/**
 * dom-to-svg places each line by its bottom edge (dominant-baseline="text-after-edge"), which Figma ignores and
 * reads as the baseline, so text lands lower there, by the font's descent: enough to push big type out of its
 * frame. Each line is placed on its baseline instead, using the descent this browser measures for the font.
 */
function baselineText(svg: Element) {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return;
  for (const text of svg.querySelectorAll('text[dominant-baseline="text-after-edge"]')) {
    const family = text.getAttribute("font-family") ?? "sans-serif";
    context.font = `${text.getAttribute("font-style") ?? "normal"} ${text.getAttribute("font-weight") ?? "400"} ${text.getAttribute("font-size") ?? "16px"} "${family}"`;
    const descent = context.measureText("Hg").fontBoundingBoxDescent;
    if (!Number.isFinite(descent)) continue;
    for (const line of [text, ...text.querySelectorAll("tspan")]) {
      const y = line.getAttribute("y");
      if (y !== null && y !== "" && Number.isFinite(Number(y))) line.setAttribute("y", String(Number(y) - descent));
    }
    text.removeAttribute("dominant-baseline");
  }
}

/**
 * Figma sets each pasted line of text itself, without word spacing, so spaced-out words ("By   way   of") close up
 * and shift. While the SVG is made, each word of text with word spacing is a span of its own, which dom-to-svg
 * places where the browser drew it; the spaces between them keep the page's spacing. Returns a function that puts
 * the text back as it was.
 */
export function splitSpacedWords(root: Element): () => void {
  const texts: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node as Text);
  const spaced = new Map<Element, boolean>();
  const replaced: [Text, ChildNode[]][] = [];
  for (const text of texts) {
    const parent = text.parentElement;
    if (!parent || !/\S\s+\S/.test(text.data)) continue;
    let wide = spaced.get(parent);
    if (wide === undefined) {
      wide = Math.abs(parseFloat(getComputedStyle(parent).wordSpacing) || 0) > 0.5;
      spaced.set(parent, wide);
    }
    if (!wide) continue;
    const parts = text.data
      .split(/(\s+)/)
      .filter(Boolean)
      .map((part) => {
        if (!part.trim()) return document.createTextNode(part);
        const word = document.createElement("span");
        word.textContent = part;
        return word;
      });
    text.replaceWith(...parts);
    replaced.push([text, parts]);
  }
  return () => {
    for (const [text, parts] of replaced) {
      parts[0]!.parentNode?.insertBefore(text, parts[0]!);
      for (const part of parts) part.remove();
    }
  };
}

/** How text is anchored in SVG for a CSS text-align: by its middle when centred, its end when set right. */
export function anchorFor(textAlign: string, direction: string): "start" | "middle" | "end" {
  if (textAlign === "center" || textAlign === "-webkit-center") return "middle";
  const right = textAlign === "right" || textAlign === "-webkit-right" || (textAlign === "end" && direction !== "rtl") || (textAlign === "start" && direction === "rtl");
  return right ? "end" : "start";
}

/** Where a line drawn from `x`, `length` wide, is anchored: its start, middle or end. */
export const anchoredX = (x: number, length: number, anchor: string) => (anchor === "middle" ? x + length / 2 : anchor === "end" ? x + length : x);

/**
 * Figma sets pasted text in its own copy of the font, from where each line starts, so a line that comes out a little
 * wider or narrower than in the browser drifts off a centre or a right edge. While the SVG is made, the element
 * holding each piece of text says how it's aligned (text-anchor, which dom-to-svg copies onto the text; it does
 * nothing on the page); anchorLines then places each line by that point. Only in parts that ask for it with
 * `--se-figma-anchor: on` (inherited), while it's unproven that every Figma reads the anchor. Returns a function
 * that puts the styles back.
 */
function markTextAnchors(root: Element): () => void {
  const marked: [HTMLElement, string, string][] = [];
  const seen = new Set<Element>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!(parent instanceof HTMLElement) || seen.has(parent) || !node.textContent?.trim()) continue;
    seen.add(parent);
    const style = getComputedStyle(parent);
    if (style.getPropertyValue("--se-figma-anchor").trim() !== "on") continue;
    marked.push([parent, parent.style.getPropertyValue("text-anchor"), parent.style.getPropertyPriority("text-anchor")]);
    // Set on every one, start too, so none inherits a centred parent's.
    parent.style.setProperty("text-anchor", anchorFor(style.textAlign, style.direction));
  }
  return () => {
    for (const [element, value, priority] of marked) {
      if (value) element.style.setProperty("text-anchor", value, priority);
      else element.style.removeProperty("text-anchor");
      if (!element.getAttribute("style")) element.removeAttribute("style");
    }
  };
}

/** Moves each line of centred or right-set text from its start to its middle or end (see markTextAnchors). */
function anchorLines(svg: Element) {
  for (const text of svg.querySelectorAll("text")) {
    const anchor = text.getAttribute("text-anchor");
    if (anchor !== "middle" && anchor !== "end") continue;
    for (const line of text.querySelectorAll("tspan")) {
      const x = parseFloat(line.getAttribute("x") ?? "");
      const length = parseFloat(line.getAttribute("textLength") ?? "");
      if (Number.isFinite(x) && Number.isFinite(length)) line.setAttribute("x", String(anchoredX(x, length, anchor)));
    }
  }
}

interface TextStroke {
  width: number;
  color: string;
  /** Drawn under the letters (paint-order: stroke first), a ring round them; otherwise over them, as by default. */
  under: boolean;
}

/** An element's text stroke (-webkit-text-stroke) from its computed style, or null when it has none that shows. */
export function textStrokeOf(width: string, color: string, paintOrder: string): TextStroke | null {
  const size = parseFloat(width);
  if (!(size > 0) || !color || color === "transparent" || /^rgba\(.*,\s*0\)$/.test(color)) return null;
  return { width: size, color, under: /^stroke\b/.test(paintOrder.trim()) };
}

const STROKE_MARK = "se-text-stroke-";

/**
 * dom-to-svg leaves out text strokes (-webkit-text-stroke), such as a ring of the page's colour round type over a
 * photo. Marks each element with a class where a stroke starts (dom-to-svg copies classes onto the element's group;
 * added last, the mark doesn't change the layer's name) and notes the stroke; strokeText() then draws it in the SVG.
 * Returns the strokes and a function that takes the marks off.
 */
function markTextStrokes(root: Element): { strokes: Map<string, TextStroke>; restore: () => void } {
  const strokes = new Map<string, TextStroke>();
  const marked: [Element, string][] = [];
  const strokeOf = (style: CSSStyleDeclaration) =>
    textStrokeOf(style.getPropertyValue("-webkit-text-stroke-width"), style.getPropertyValue("-webkit-text-stroke-color"), style.getPropertyValue("paint-order"));
  for (const element of root.querySelectorAll("body [class]")) {
    const stroke = strokeOf(getComputedStyle(element));
    if (!stroke) continue;
    // The stroke is inherited: mark only where it starts or changes.
    const parent = element.parentElement && strokeOf(getComputedStyle(element.parentElement));
    if (parent && parent.width === stroke.width && parent.color === stroke.color && parent.under === stroke.under) continue;
    const mark = `${STROKE_MARK}${strokes.size}`;
    strokes.set(mark, stroke);
    element.classList.add(mark);
    marked.push([element, mark]);
  }
  return {
    strokes,
    restore: () => {
      for (const [element, mark] of marked) element.classList.remove(mark);
    },
  };
}

/**
 * Draws the strokes markTextStrokes() noted on the text in each marked group (not in a group marked inside it). A
 * stroke under the letters becomes a copy of the text beneath them, filled and stroked in the stroke's colour, so it
 * rings them as on the page, also in Figma, which draws a text's stroke over its fill. One over them goes on the text.
 */
function strokeText(svg: Element, strokes: Map<string, TextStroke>) {
  for (const [mark, stroke] of strokes) {
    for (const group of svg.querySelectorAll(`.${mark}`)) {
      for (const text of group.querySelectorAll("text")) {
        if (text.parentElement?.closest(`[class*="${STROKE_MARK}"]`) !== group) continue;
        const target = stroke.under ? (text.cloneNode(true) as Element) : text;
        if (stroke.under) {
          target.setAttribute("fill", stroke.color);
          text.before(target);
        }
        target.setAttribute("stroke", stroke.color);
        target.setAttribute("stroke-width", String(stroke.width));
      }
    }
  }
  for (const group of svg.querySelectorAll(`[class*="${STROKE_MARK}"]`)) {
    const kept = [...group.classList].filter((name) => !name.startsWith(STROKE_MARK));
    if (kept.length) group.setAttribute("class", kept.join(" "));
    else group.removeAttribute("class");
  }
}

interface Underline {
  /** Its thickness, in pixels. */
  thickness: number;
  /** How far under the baseline it starts, in pixels. */
  offset: number;
  color: string;
}

/**
 * An element's underline, from its computed text-decoration-line, -thickness, text-underline-offset and
 * text-decoration-color at `fontSize`, or null when it has none that shows. "auto" or "from-font" thickness is about a
 * sixteenth of the size (at least a pixel); "auto" offset, about a tenth.
 */
export function underlineOf(line: string, thickness: string, offset: string, color: string, fontSize: number): Underline | null {
  if (!/\bunderline\b/.test(line) || !color || color === "transparent" || /^rgba\(.*,\s*0\)$/.test(color)) return null;
  const width = parseFloat(thickness);
  const gap = parseFloat(offset);
  return {
    thickness: width > 0 ? width : Math.max(1, Math.round(fontSize / 16)),
    offset: Number.isFinite(gap) ? gap : Math.round(fontSize) / 10,
    color,
  };
}

/** Out of the line its parent's text runs in, where none of the parent's decorations reach. */
const outOfLine = (style: CSSStyleDeclaration) => style.position === "absolute" || style.position === "fixed" || style.float !== "none" || /^inline-(block|flex|grid|table)$/.test(style.display);

/**
 * dom-to-svg leaves out most underlines: it copies a text's own text-decoration, which a link's words in a span of
 * their own don't have, and Figma may not draw it anyway. While the SVG is made, each underlined line of text gets
 * its underline as a thin box of its colour, inside the element that declares it (so Figma keeps it with the link),
 * where the browser draws it: its offset under the baseline (measured as baselineText does), as thick; and that
 * element's own decoration is turned off. Returns a function that takes the boxes away and the decorations back.
 */
export function drawUnderlines(root: Element): () => void {
  const context = document.createElement("canvas").getContext("2d");
  const boxes: HTMLElement[] = [];
  const owners = new Map<HTMLElement, [string, string]>();
  if (!context) return () => {};
  const texts: Text[] = [];
  const walker = document.createTreeWalker(root.ownerDocument.body ?? root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node as Text);
  for (const text of texts) {
    const parent = text.parentElement;
    if (!parent || !text.data.trim() || parent.closest("svg, script, style, noscript, template")) continue;
    // The element whose underline reaches this text, if any: decorations reach in-line descendants only.
    let owner: HTMLElement | null = null;
    let underline: Underline | null = null;
    for (let element: Element | null = parent; element && element !== root; element = element.parentElement) {
      const style = getComputedStyle(element);
      underline = underlineOf(style.textDecorationLine, style.textDecorationThickness, style.textUnderlineOffset, style.textDecorationColor, parseFloat(style.fontSize));
      if (underline) {
        owner = element instanceof HTMLElement ? element : null;
        break;
      }
      if (outOfLine(style)) break;
    }
    if (!owner || !underline) continue;
    const style = getComputedStyle(parent);
    if (style.visibility !== "visible") continue;
    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const descent = context.measureText("Hg").fontBoundingBoxDescent;
    if (!Number.isFinite(descent)) continue;
    const range = document.createRange();
    range.selectNodeContents(text);
    for (const line of range.getClientRects()) {
      if (line.width < 1) continue;
      const box = document.createElement("span");
      box.setAttribute("aria-hidden", "true");
      box.style.cssText = `position:absolute;left:0;top:0;display:block;margin:0;padding:0;border:0;pointer-events:none;width:${line.width}px;height:${underline.thickness}px;background:${underline.color}`;
      owner.append(box);
      // Placed from where its containing block puts 0, 0.
      const origin = box.getBoundingClientRect();
      box.style.left = `${line.left - origin.left}px`;
      box.style.top = `${line.bottom - descent + underline.offset - origin.top}px`;
      boxes.push(box);
    }
    if (!owners.has(owner)) {
      owners.set(owner, [owner.style.getPropertyValue("text-decoration-line"), owner.style.getPropertyPriority("text-decoration-line")]);
      owner.style.setProperty("text-decoration-line", "none", "important");
    }
  }
  return () => {
    for (const box of boxes) box.remove();
    for (const [owner, [value, priority]] of owners) {
      if (value) owner.style.setProperty("text-decoration-line", value, priority);
      else owner.style.removeProperty("text-decoration-line");
      if (!owner.getAttribute("style")) owner.removeAttribute("style");
    }
  };
}

/**
 * A closed <details> (a "Menu" button, say) doesn't draw what's inside it, but dom-to-svg still measures and
 * draws it, leaving a box under the button. Its contents are hidden while the SVG is made; returns a function
 * that puts them back.
 */
function hideClosedDetails(root: Element): () => void {
  const hidden: [HTMLElement, string | null][] = [];
  for (const details of root.querySelectorAll("details:not([open])")) {
    for (const child of details.children) {
      if (child.localName === "summary" || !(child instanceof HTMLElement)) continue;
      hidden.push([child, child.getAttribute("style")]);
      child.style.setProperty("display", "none", "important");
    }
  }
  return () => hidden.forEach(([child, style]) => (style === null ? child.removeAttribute("style") : child.setAttribute("style", style)));
}

/**
 * An inline <svg> in something that isn't drawn (display: none, as an icon or a decoration for another screen
 * size is, or a closed <details> above) has no box, but dom-to-svg still draws its shapes, at the page's top left.
 * Such SVGs are set aside while the SVG is made; returns a function that puts them back.
 */
function setAsideUndrawnSvgs(root: Element): () => void {
  const aside: [SVGSVGElement, Comment][] = [];
  for (const svg of root.querySelectorAll("svg")) {
    // One inside another goes with it; one with a box is drawn
    if (svg.parentElement?.closest("svg") || svg.getClientRects().length) continue;
    const mark = svg.ownerDocument.createComment("");
    svg.replaceWith(mark);
    aside.push([svg, mark]);
  }
  return () => aside.forEach(([svg, mark]) => mark.replaceWith(svg));
}

/** A corner's radii: across (x) and down (y), in pixels. */
export interface Corner {
  x: number;
  y: number;
}

/** A box's corners: top left, top right, bottom right, bottom left. */
export type Corners = [Corner, Corner, Corner, Corner];

const SQUARE: Corner = { x: 0, y: 0 };

/**
 * A box's corners as the browser draws them, from computed radii ("16px", "16px 8px", "50%") in the same order: a
 * corner with a zero radius either way is square, and radii that would overlap shrink together. Null when every
 * corner is square.
 */
export function cornerRadii(values: readonly string[], width: number, height: number): Corners | null {
  const length = (part: string, whole: number) => (part.endsWith("%") ? (parseFloat(part) / 100) * whole : parseFloat(part) || 0);
  const corners = values.map((value) => {
    const [across = "0", down = across] = value.trim().split(/\s+/);
    const corner = { x: length(across, width), y: length(down, height) };
    return corner.x > 0 && corner.y > 0 ? corner : SQUARE;
  }) as Corners;
  if (corners.every((corner) => corner === SQUARE)) return null;
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  const room = (space: number, used: number) => (used > 0 ? space / used : 1);
  const scale = Math.min(
    1,
    room(width, topLeft.x + topRight.x),
    room(width, bottomLeft.x + bottomRight.x),
    room(height, topLeft.y + bottomLeft.y),
    room(height, topRight.y + bottomRight.y),
  );
  return corners.map((corner) => ({ x: corner.x * scale, y: corner.y * scale })) as Corners;
}

const short = (value: number) => String(Math.round(value * 1000) / 1000);

/** A rectangle with these corners as path data, clockwise from the end of the top-left corner. */
export function roundedRectPath(x: number, y: number, width: number, height: number, corners: Corners): string {
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  const arc = (corner: Corner, toX: number, toY: number) => (corner.x && corner.y ? ` A${short(corner.x)} ${short(corner.y)} 0 0 1 ${short(toX)} ${short(toY)}` : "");
  return (
    `M${short(x + topLeft.x)} ${short(y)} H${short(x + width - topRight.x)}${arc(topRight, x + width, y + topRight.y)}` +
    ` V${short(y + height - bottomRight.y)}${arc(bottomRight, x + width - bottomRight.x, y + height)}` +
    ` H${short(x + bottomLeft.x)}${arc(bottomLeft, x, y + height - bottomLeft.y)} V${short(y + topLeft.y)}${arc(topLeft, x + topLeft.x, y)} Z`
  );
}

const RADII = ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"] as const;

// How near (px) an image's corner must be to the corner of the box clipping it to be rounded with it.
const CORNER_SLACK = 1.5;

/**
 * The corners of a box's inside (its padding box, where overflow clips) from its outer corners and border widths
 * (top, right, bottom, left): each radius shrinks by the border beside it, and a corner left without a radius
 * either way is square.
 */
export function innerCorners(corners: Corners, [top, right, bottom, left]: readonly [number, number, number, number]): Corners {
  const inner = (corner: Corner, across: number, down: number): Corner => {
    const x = corner.x - across;
    const y = corner.y - down;
    return x > 0 && y > 0 ? { x, y } : SQUARE;
  };
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  return [inner(topLeft, left, top), inner(topRight, right, top), inner(bottomRight, right, bottom), inner(bottomLeft, left, bottom)];
}

/**
 * The corners an image is drawn with: its own rounded ones, and wherever its corner meets the corner of a rounded
 * box that clips it (overflow hidden, a photo in a card), that box's. Null when they're all square.
 */
function imageCorners(image: HTMLImageElement): Corners | null {
  const box = image.getBoundingClientRect();
  if (!(box.width > 0 && box.height > 0)) return null;
  const style = getComputedStyle(image);
  const corners = (cornerRadii(RADII.map((name) => style[name]), box.width, box.height) ?? [SQUARE, SQUARE, SQUARE, SQUARE]).slice() as Corners;
  const points = (rect: DOMRect) => [
    [rect.left, rect.top],
    [rect.right, rect.top],
    [rect.right, rect.bottom],
    [rect.left, rect.bottom],
  ];
  const own = points(box);
  for (let node = image.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const clipStyle = getComputedStyle(node);
    if (clipStyle.overflow === "visible") continue;
    const outer = node.getBoundingClientRect();
    const outerCorners = cornerRadii(RADII.map((name) => clipStyle[name]), outer.width, outer.height);
    if (!outerCorners) continue;
    // Overflow clips at the padding box: inside the border, with its corners shrunk by it
    const borders = [clipStyle.borderTopWidth, clipStyle.borderRightWidth, clipStyle.borderBottomWidth, clipStyle.borderLeftWidth].map((width) => parseFloat(width) || 0) as [number, number, number, number];
    const [top, right, bottom, left] = borders;
    const clip = innerCorners(outerCorners, borders);
    const area = new DOMRect(outer.left + left, outer.top + top, outer.width - left - right, outer.height - top - bottom);
    points(area).forEach(([x, y], i) => {
      const [ownX, ownY] = own[i]!;
      const meets = Math.abs(ownX! - x!) <= CORNER_SLACK && Math.abs(ownY! - y!) <= CORNER_SLACK;
      if (meets && clip[i]!.x * clip[i]!.y > corners[i]!.x * corners[i]!.y) corners[i] = clip[i]!;
    });
  }
  return corners.every((corner) => corner.x === 0 || corner.y === 0) ? null : corners;
}

const ROUND_MARK = "se-round-";

/**
 * dom-to-svg draws every image square, so a photo in a rounded box, or rounded itself, lost its corners. Marks each
 * image with rounded corners with a temporary class (copied to its group in the SVG, and added last so it doesn't
 * change layer ids) and notes its corners for roundImages().
 */
function markRoundImages(root: Element): { corners: Map<string, Corners>; restore: () => void } {
  const corners = new Map<string, Corners>();
  const marked: [Element, string][] = [];
  for (const image of root.querySelectorAll("img")) {
    const found = imageCorners(image);
    if (!found) continue;
    const mark = `${ROUND_MARK}${corners.size}`;
    image.classList.add(mark);
    corners.set(mark, found);
    marked.push([image, mark]);
  }
  return { corners, restore: () => marked.forEach(([image, mark]) => image.classList.remove(mark)) };
}

/**
 * Draws each marked image as Figma writes a rounded image itself, so it pastes as one rounded layer filled with the
 * picture: a rect with rx (a path when the corners differ) filled with a pattern that shows the image.
 */
function roundImages(svg: Element, corners: Map<string, Corners>) {
  const doc = svg.ownerDocument;
  const ns = svg.namespaceURI;
  let defs = svg.querySelector(":scope > defs");
  for (const group of svg.querySelectorAll(`[class*="${ROUND_MARK}"]`)) {
    const classes = (group.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);
    const mark = classes.find((name) => name.startsWith(ROUND_MARK));
    const rest = classes.filter((name) => !name.startsWith(ROUND_MARK));
    if (rest.length) group.setAttribute("class", rest.join(" "));
    else group.removeAttribute("class");
    const found = mark ? corners.get(mark) : undefined;
    const image = group.querySelector(":scope > image");
    if (!found || !image) continue;
    const [x, y, width, height] = ["x", "y", "width", "height"].map((name) => Number(image.getAttribute(name)));
    if (![x, y, width, height].every(Number.isFinite) || !(width! > 0 && height! > 0)) continue;

    if (!defs) {
      defs = doc.createElementNS(ns, "defs");
      svg.prepend(defs);
    }
    const id = image.id || `${group.id}-image`;
    const picture = doc.createElementNS(ns, "image");
    picture.id = `${id}-picture`;
    picture.setAttribute("width", String(width));
    picture.setAttribute("height", String(height));
    picture.setAttribute("preserveAspectRatio", "none");
    picture.setAttribute("xlink:href", image.getAttribute("xlink:href") ?? "");
    const pattern = doc.createElementNS(ns, "pattern");
    pattern.id = `${id}-fill`;
    pattern.setAttribute("patternContentUnits", "objectBoundingBox");
    pattern.setAttribute("width", "1");
    pattern.setAttribute("height", "1");
    const use = doc.createElementNS(ns, "use");
    use.setAttribute("xlink:href", `#${picture.id}`);
    use.setAttribute("transform", `scale(${1 / width!} ${1 / height!})`);
    pattern.append(use);
    defs.append(pattern, picture);

    const [first] = found;
    const even = found.every((corner) => corner.x === first.x && corner.y === first.y);
    const shape = doc.createElementNS(ns, even ? "rect" : "path");
    if (even) {
      for (const [name, value] of [["x", x], ["y", y], ["width", width], ["height", height], ["rx", first.x], ["ry", first.y]] as const) shape.setAttribute(name, short(value!));
    } else {
      shape.setAttribute("d", roundedRectPath(x!, y!, width!, height!, found));
    }
    shape.id = id;
    shape.setAttribute("fill", `url(#${pattern.id})`);
    image.replaceWith(shape);
  }
}

export async function pageToSvg(): Promise<string> {
  const { elementToSVG, inlineResources } = await import("dom-to-svg");
  const root = document.documentElement;

  // dom-to-svg points each <image> at the <img>'s currentSrc; keep the elements to crop from.
  const images = new Map<string, HTMLImageElement>();
  for (const image of document.images) {
    const url = image.currentSrc || image.src;
    if (!images.has(url)) images.set(url, image);
  }

  const restoreBackgrounds = await flattenBackgrounds(root);
  const restoreGradients = rgbGradients(root);
  const restoreDetails = hideClosedDetails(root);
  const hidePlaceholders = showPlaceholders(root);
  const restoreInert = liftInert(root);
  // Before spaced words are split, so the spaces between them are underlined too.
  const restoreUnderlines = drawUnderlines(root);
  const restoreWords = splitSpacedWords(root);
  const restoreAnchors = markTextAnchors(root);
  const textStrokes = markTextStrokes(root);
  const roundImageMarks = markRoundImages(root);
  const unpatch = patchMaskBorder();
  const reclipViewport = unclipViewport();
  // Last, once the details are closed and the placeholders shown
  const restoreSvgs = setAsideUndrawnSvgs(root);
  let svgDocument: XMLDocument;
  try {
    svgDocument = elementToSVG(root, {
      keepLinks: false,
      captureArea: new DOMRect(0, 0, root.scrollWidth, root.scrollHeight),
    });
  } finally {
    restoreSvgs();
    reclipViewport();
    unpatch();
    roundImageMarks.restore();
    textStrokes.restore();
    restoreAnchors();
    restoreWords();
    restoreUnderlines();
    restoreInert();
    hidePlaceholders();
    restoreDetails();
    restoreGradients();
    restoreBackgrounds();
  }
  const svg = svgDocument.documentElement;
  // Text that's only spaces (between words split above, or between inline elements) draws nothing; in Figma it
  // would be an empty text layer.
  for (const text of svg.querySelectorAll("text")) if (!text.textContent?.trim()) text.remove();
  strokeText(svg, textStrokes.strokes);
  anchorLines(svg);
  svgRgbColors(svg);
  dropVariables(svg);
  plainReferences(svg);
  downGradients(svg);
  clearStops(svg);
  raisePositionedLayers(svg);
  lowerPageBackground(svg);
  // Figma uses its own copies of fonts; embedded @font-face rules would only bloat the paste.
  for (const style of svg.querySelectorAll("style")) style.remove();

  // dom-to-svg's inlineResources() can't read the un-namespaced xlink:href it writes, so photos stayed links that
  // Figma can't load. Embed images here instead; only SVG images go through it, to become shapes.
  await Promise.all(
    [...svg.querySelectorAll("image")].map(async (element) => {
      const url = element.getAttribute("xlink:href");
      const box = { width: Number(element.getAttribute("width")), height: Number(element.getAttribute("height")) };
      if (url?.startsWith("data:")) return; // a background flattened above
      try {
        if (!url) throw new Error("no image URL");
        if (!(box.width > 0 && box.height > 0)) throw new Error("no size");
        const image = images.get(url);
        if (image && !/\.svg\b/i.test(decodeURIComponent(url))) {
          try {
            element.setAttribute("xlink:href", await croppedImage(image, box));
            element.setAttribute("preserveAspectRatio", "none");
            return;
          } catch {
            // Another site's image without CORS taints the canvas; embed the file as it is below.
          }
        }
        const blob = await (await fetch(url)).blob();
        if (blob.type === "image/svg+xml") {
          element.setAttribute("href", url); // the attribute inlineResources() can read
          element.removeAttribute("xlink:href");
          await inlineResources(element);
        } else if (blob.type.startsWith("image/")) {
          element.setAttribute("xlink:href", await toDataUrl(blob));
        } else {
          throw new Error(`not an image: ${blob.type}`);
        }
      } catch (error) {
        console.warn(`Copy for Figma left out an image (${url}):`, error);
        element.remove();
      }
    }),
  );

  roundImages(svg, roundImageMarks.corners);

  for (const element of svg.querySelectorAll("[font-family]")) {
    element.setAttribute("font-family", firstFontFamily(element.getAttribute("font-family")!));
  }
  snapFontWeights(svg);
  baselineText(svg);
  return new XMLSerializer().serializeToString(svgDocument);
}
