/**
 * The TV look's loose lines (CutoutPointer draws them): each a hand-drawn curve from a link, or a section's heading, to
 * its cut-out's pin, bowed a little to one side and, while it moves, redrawn a few times a second with a different
 * bow, as hand-drawn animation boils.
 */

interface Point {
  x: number;
  y: number;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** How often a moving line is redrawn (its boil), in milliseconds: about eight times a second. */
export const BOIL_MS = 125;

/** How far short of a pin's middle its line stops, in pixels: clear of a TV's sparkle; on a web page, at the photo's edge. */
export const PIN_RING = { tv: 11, web: 0 } as const;

/** How far a line bows, at most, as a share of its length. */
export const BOW = 0.12;

/**
 * A line's bow for the `step`th redraw: from −1 to 1, the same for the same line and step (so a still line keeps
 * its shape), different for each line (`seed`) and step.
 */
export function bowAt(seed: number, step: number): number {
  const x = Math.sin(seed * 127.1 + step * 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/**
 * A loose line from `start` towards `end`, bowed `bow` (−1 to 1) of BOW to one side, stopping `ring` short of `end`
 * (its pin), `drawn` (0 to 1) of the way along; "" if there's no start, or it's too short to draw.
 */
export function loosePath(start: Point | null, end: Point, bow: number, ring: number, drawn = 1): string {
  if (!start) return "";
  const [dx, dy] = [end.x - start.x, end.y - start.y];
  const length = Math.hypot(dx, dy);
  if (length <= ring + 1 || drawn <= 0) return "";
  // Stopped short of the pin, along the straight line to it.
  const stop = { x: end.x - (dx / length) * ring, y: end.y - (dy / length) * ring };
  const middle = { x: (start.x + stop.x) / 2 - (dy / length) * length * BOW * bow, y: (start.y + stop.y) / 2 + (dx / length) * length * BOW * bow };
  // The curve's first `drawn` of the way (de Casteljau): its control point, and where it stops.
  const t = Math.min(1, drawn);
  const control = { x: start.x + (middle.x - start.x) * t, y: start.y + (middle.y - start.y) * t };
  const u = 1 - t;
  const reach = { x: u * u * start.x + 2 * u * t * middle.x + t * t * stop.x, y: u * u * start.y + 2 * u * t * middle.y + t * t * stop.y };
  return `M${round(start.x)} ${round(start.y)}Q${round(control.x)} ${round(control.y)} ${round(reach.x)} ${round(reach.y)}`;
}

/** The TV look's fonts, on Google Fonts as the themes' are: a plain sans with Arial's widths, and an early terminal's. */
export const TV_FONTS = ["https://fonts.googleapis.com/css2?family=Arimo:wght@400;700&display=swap", "https://fonts.googleapis.com/css2?family=VT323&display=swap"] as const;
