import type { CSSProperties } from "react";

/**
 * The TV look's glyphs, as an early computer drew them: a sparkle, an asterisk, a ring, a plus, a dot and a speck, each
 * a few pixels square ("#" for a pixel on), drawn as one path of squares to be filled (shape-rendering crispEdges).
 */

export const GLYPHS = {
  sparkle: ["...#...", "...#...", "..###..", "#######", "..###..", "...#...", "...#..."],
  star: ["#..#..#", ".#.#.#.", "..###..", "#######", "..###..", ".#.#.#.", "#..#..#"],
  ring: [".###.", "#...#", "#...#", "#...#", ".###."],
  plus: ["..#..", "..#..", "#####", "..#..", "..#.."],
  dot: [".#.", "###", ".#."],
  speck: ["##", "##"],
} as const;

export type GlyphName = keyof typeof GLYPHS;

/** The glyphs in a row, as under the name in the reference: • * ° + · */
export const GLYPH_ROW: readonly GlyphName[] = ["dot", "star", "ring", "plus", "speck"];

/** A glyph's size in pixels: its rows' length and their count. */
export const glyphSize = (name: GlyphName) => ({ width: GLYPHS[name][0]!.length, height: GLYPHS[name].length });

/** A glyph as an SVG path: a square for each pixel on, runs along a row joined into one. */
export function glyphPath(name: GlyphName): string {
  let d = "";
  GLYPHS[name].forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== "#") continue;
      let end = x;
      while (row[end + 1] === "#") end++;
      d += `M${x} ${y}h${end - x + 1}v1h${-(end - x + 1)}z`;
      x = end;
    }
  });
  return d;
}

/**
 * A glyph, in its pixels: as many wide as it has (--px), each as big as blocks.css makes them (--pixel), so glyphs of
 * every size share one grid. Decoration, hidden from screen readers.
 */
export function Glyph({ name, className, style }: { name: GlyphName; className?: string; style?: CSSProperties }) {
  const { width, height } = glyphSize(name);
  return (
    <svg className={className} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false" shapeRendering="crispEdges" style={{ "--px": width, ...style } as CSSProperties}>
      <path d={glyphPath(name)} />
    </svg>
  );
}
