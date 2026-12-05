import { fontHref, fontStack } from "./fonts.js";

/**
 * Turns a site's theme settings into CSS custom properties, for the site's root element:
 *
 *   const theme = themeStyle({ palette: site.palette, colors: site.colors, fonts: site.fonts });
 *   <div style={theme.vars}>…</div>
 *   {theme.fontHrefs.map((href) => <link key={href} rel="stylesheet" href={href} precedence="default" />)}
 *
 * For each colour role (e.g. `accentText`, a swatch name from the palette, or a hex code):
 *   --color-accent-text        the colour
 *   --color-accent-text-rgb    its channels, for tints: rgb(var(--color-accent-text-rgb) / 0.6)
 *   --color-accent-text-on     white or near-black, whichever reads better on it
 *   --color-accent-text-dark   1 if it's dark, else 0, e.g. filter: invert(calc(1 - var(--color-…-dark)))
 * For each font role (e.g. `headings`): --font-headings, the family and fallbacks.
 * Everything comes out as plain hex and rgb, which Copy for Figma carries into layers.
 */

export interface Swatch {
  name: string;
  color: string;
}

export interface ThemeInput {
  palette?: readonly Swatch[] | null;
  colors?: Readonly<Record<string, string>> | null;
  fonts?: Readonly<Record<string, string>> | null;
}

export interface ThemeStyle {
  vars: Record<string, string>;
  /** Google Fonts stylesheets for the fonts in use, one per family. */
  fontHrefs: string[];
}

const HEX = /^#[0-9a-f]{6}$/i;
const NEAR_BLACK: [number, number, number] = [17, 17, 17];
const WHITE: [number, number, number] = [255, 255, 255];

const kebab = (key: string) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).replace(/[^a-z0-9-]/g, "-");

export function hexToRgb(hex: string): [number, number, number] | null {
  if (!HEX.test(hex)) return null;
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as [number, number, number];
}

/** WCAG relative luminance. */
export function luminance([r, g, b]: readonly number[]): number {
  const linear = (channel: number) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r!) + 0.7152 * linear(g!) + 0.0722 * linear(b!);
}

/** WCAG contrast ratio between two colours, from 1 to 21. */
export function contrast(a: readonly number[], b: readonly number[]): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

/** The colour a role names: a palette swatch by name, or a hex code. */
export function resolveColor(palette: readonly Swatch[] | null | undefined, value: string): string | null {
  const swatch = palette?.find((entry) => entry.name === value);
  const hex = swatch?.color ?? value;
  return HEX.test(hex) ? hex.toLowerCase() : null;
}

export function themeStyle(theme: ThemeInput): ThemeStyle {
  const vars: Record<string, string> = {};
  for (const [role, value] of Object.entries(theme.colors ?? {})) {
    const hex = resolveColor(theme.palette, value);
    const rgb = hex ? hexToRgb(hex) : null;
    if (!hex || !rgb) continue;
    const name = `--color-${kebab(role)}`;
    const onWhite = contrast(rgb, WHITE) >= contrast(rgb, NEAR_BLACK);
    vars[name] = hex;
    vars[`${name}-rgb`] = rgb.join(" ");
    vars[`${name}-on`] = onWhite ? "#ffffff" : "#111111";
    vars[`${name}-dark`] = onWhite ? "1" : "0";
  }
  const families = new Set<string>();
  for (const [role, family] of Object.entries(theme.fonts ?? {})) {
    if (!family) continue;
    vars[`--font-${kebab(role)}`] = fontStack(family);
    families.add(family);
  }
  return { vars, fontHrefs: [...families].map(fontHref).filter((href): href is string => href !== null) };
}
