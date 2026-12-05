/**
 * The fonts a theme can use: free Google Fonts, so any site can load them and Figma has them too. Each lists
 * the weights it has, since Google refuses a request for one it doesn't.
 */

export type FontCategory = "serif" | "sans-serif" | "monospace" | "display";

export interface FontDef {
  family: string;
  category: FontCategory;
  weights: readonly number[];
  italic?: boolean;
  /** Shown beside the name in the editor, e.g. what it stands in for. */
  note?: string;
}

export const FONTS: readonly FontDef[] = [
  { family: "Libre Baskerville", category: "serif", weights: [400, 700], italic: true, note: "close to Century Old Style" },
  { family: "Libre Caslon Text", category: "serif", weights: [400, 700], italic: true },
  { family: "EB Garamond", category: "serif", weights: [400, 500, 600, 700, 800], italic: true },
  { family: "Cormorant Garamond", category: "serif", weights: [400, 500, 600, 700], italic: true },
  { family: "Fraunces", category: "serif", weights: [400, 500, 600, 700, 800, 900], italic: true },
  { family: "Instrument Serif", category: "serif", weights: [400], italic: true },
  { family: "Newsreader", category: "serif", weights: [400, 500, 600, 700, 800], italic: true },
  { family: "Source Serif 4", category: "serif", weights: [400, 500, 600, 700, 800, 900], italic: true },
  { family: "Lora", category: "serif", weights: [400, 500, 600, 700], italic: true },
  { family: "Playfair Display", category: "serif", weights: [400, 500, 600, 700, 800, 900], italic: true },
  { family: "Old Standard TT", category: "serif", weights: [400, 700], italic: true },
  { family: "Inter", category: "sans-serif", weights: [400, 500, 600, 700, 800], italic: true, note: "close to Helvetica Neue" },
  { family: "Arimo", category: "sans-serif", weights: [400, 500, 600, 700], italic: true, note: "Helvetica's letter widths" },
  { family: "Inter Tight", category: "sans-serif", weights: [400, 500, 600, 700, 800], italic: true },
  { family: "Archivo", category: "sans-serif", weights: [400, 500, 600, 700, 800, 900], italic: true },
  { family: "Instrument Sans", category: "sans-serif", weights: [400, 500, 600, 700], italic: true },
  { family: "Hanken Grotesk", category: "sans-serif", weights: [400, 500, 600, 700, 800], italic: true },
  { family: "Public Sans", category: "sans-serif", weights: [400, 500, 600, 700, 800], italic: true },
  { family: "Work Sans", category: "sans-serif", weights: [400, 500, 600, 700, 800], italic: true },
  { family: "DM Sans", category: "sans-serif", weights: [400, 500, 600, 700, 800], italic: true },
  { family: "IBM Plex Sans", category: "sans-serif", weights: [400, 500, 600, 700], italic: true },
  { family: "Space Grotesk", category: "sans-serif", weights: [400, 500, 600, 700] },
  { family: "Manrope", category: "sans-serif", weights: [400, 500, 600, 700, 800] },
  { family: "Montserrat", category: "sans-serif", weights: [400, 500, 600, 700, 800], italic: true },
  { family: "Barlow Condensed", category: "sans-serif", weights: [400, 500, 600, 700, 800], italic: true },
  { family: "IBM Plex Mono", category: "monospace", weights: [400, 500, 600, 700], italic: true },
  { family: "JetBrains Mono", category: "monospace", weights: [400, 500, 600, 700, 800], italic: true },
  { family: "Space Mono", category: "monospace", weights: [400, 700], italic: true },
  { family: "Bebas Neue", category: "display", weights: [400] },
  { family: "Anton", category: "display", weights: [400] },
];

const FALLBACKS: Record<FontCategory, string> = {
  serif: 'Georgia, "Times New Roman", serif',
  "sans-serif": '"Helvetica Neue", Arial, sans-serif',
  monospace: "ui-monospace, Menlo, monospace",
  display: 'Impact, "Arial Narrow", sans-serif',
};

export const findFont = (family: string) => FONTS.find((font) => font.family === family);

/** A CSS font-family value: the family, then fallbacks of its kind. Figma matches the first name. */
export function fontStack(family: string): string {
  return `"${family.replace(/"/g, "")}", ${FALLBACKS[findFont(family)?.category ?? "sans-serif"]}`;
}

/** The Google Fonts stylesheet for one family with all its weights, or null for a font not on the list. */
export function fontHref(family: string): string | null {
  const font = findFont(family);
  if (!font) return null;
  const name = encodeURIComponent(font.family).replace(/%20/g, "+");
  const axes = font.italic
    ? `ital,wght@${[...font.weights.map((weight) => `0,${weight}`), ...font.weights.map((weight) => `1,${weight}`)].join(";")}`
    : `wght@${font.weights.join(";")}`;
  return `https://fonts.googleapis.com/css2?family=${name}:${axes}&display=swap`;
}
