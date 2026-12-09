import { describe, expect, it } from "vitest";
import { matchesNamedList, namedLists, palettePaths, renameSwatch, resolvePalettePath } from "../src/content.js";
import { colorSetCss } from "../src/blocks/Layout.js";
import { FONTS, fontHref, fontStack } from "../src/fonts.js";
import { block, defineSite, f, normalizeContent, normalizeValue } from "../src/schema.js";
import { contrast, themeStyle } from "../src/theme.js";

const palette = [
  { name: "Harbor Blue", color: "#003884" },
  { name: "Signal Orange", color: "#FF6600" },
  { name: "Paper Cream", color: "#F0F0E5" },
];

const site = defineSite({
  name: "Themed",
  site: {
    palette: f.palette(palette),
    colors: f.object({ background: f.swatch({ default: "Paper Cream" }), accentText: f.swatch({ default: "Signal Orange" }) }),
    fonts: f.object({ headings: f.font({ default: "Libre Baskerville" }), text: f.font({ default: "Inter" }) }),
  },
  blocks: { banner: block({ label: "Banner", fields: { tint: f.swatch({ default: "Harbor Blue" }) } }) },
  pages: { home: { label: "Home", path: "/" } },
});

describe("theme fields", () => {
  it("start from their defaults, palette included", () => {
    const content = normalizeContent(site, {});
    expect(content.site.palette).toEqual(palette);
    expect(content.site.colors).toEqual({ background: "Paper Cream", accentText: "Signal Orange" });
    expect(content.site.fonts).toEqual({ headings: "Libre Baskerville", text: "Inter" });
  });

  it("keep valid colours and listed fonts only", () => {
    expect(normalizeValue(f.color({ default: "#000000" }), "#ABCDEF")).toBe("#abcdef");
    expect(normalizeValue(f.color({ default: "#000000" }), "red")).toBe("#000000");
    expect(normalizeValue(f.font({ default: "Inter" }), "Comic Sans")).toBe("Inter");
    expect(normalizeValue(f.font(), "Libre Baskerville")).toBe("Libre Baskerville");
  });
});

describe("themeStyle", () => {
  const theme = themeStyle({
    palette,
    colors: { background: "Paper Cream", accentText: "Signal Orange", text: "#003884", missing: "Gone" },
    fonts: { headings: "Libre Baskerville", text: "Inter", labels: "Inter" },
  });

  it("resolves roles through the palette, with channels, a readable colour on top and darkness", () => {
    expect(theme.vars["--color-background"]).toBe("#f0f0e5");
    expect(theme.vars["--color-accent-text"]).toBe("#ff6600");
    expect(theme.vars["--color-accent-text-rgb"]).toBe("255 102 0");
    expect(theme.vars["--color-accent-text-on"]).toBe("#111111");
    expect(theme.vars["--color-text-on"]).toBe("#ffffff");
    expect(theme.vars["--color-text-dark"]).toBe("1");
    expect(theme.vars["--color-background-dark"]).toBe("0");
    expect(theme.vars["--color-missing"]).toBeUndefined();
  });

  it("sets font stacks and loads each family once", () => {
    expect(theme.vars["--font-headings"]).toBe('"Libre Baskerville", Georgia, "Times New Roman", serif');
    expect(theme.fontHrefs).toHaveLength(2);
    expect(theme.fontHrefs[0]).toBe("https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400;1,700&display=swap");
  });

  it("measures contrast like WCAG", () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21);
    expect(contrast([0, 56, 132], [240, 240, 229])).toBeGreaterThan(9);
  });
});

describe("fonts", () => {
  it("lists each family once, with weights", () => {
    expect(new Set(FONTS.map((font) => font.family)).size).toBe(FONTS.length);
    for (const font of FONTS) expect(font.weights.length).toBeGreaterThan(0);
    expect(fontHref("Space Grotesk")).toBe("https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap");
    expect(fontHref("Not A Font")).toBeNull();
    expect(fontStack("Not A Font")).toBe('"Not A Font", "Helvetica Neue", Arial, sans-serif');
  });
});

describe("renameSwatch", () => {
  it("points the site's and blocks' swatches at the renamed colour", () => {
    expect([...palettePaths(site)]).toEqual(["palette"]);
    const content = normalizeContent(site, { pages: { home: { blocks: [{ id: "b1", type: "banner", data: { tint: "Signal Orange" } }] } } });
    const renamed = renameSwatch(site, content, "palette", "Signal Orange", "Flare Orange");
    expect(renamed.site.colors).toEqual({ background: "Paper Cream", accentText: "Flare Orange" });
    expect(renamed.pages.home!.blocks[0]!.data).toEqual({ tint: "Flare Orange" });
    expect(renameSwatch(site, content, "palette", "Nope", "X")).toEqual(content);
  });
});

describe("colour sets", () => {
  const sets = defineSite({
    name: "Sets",
    site: {
      colorSets: f.list(
        f.object({
          name: f.text({ default: "New colours" }),
          palette: f.palette(palette),
          colors: f.object({ background: f.swatch({ default: "Paper Cream" }), text: f.swatch({ default: "Harbor Blue" }) }),
        }),
        { labelField: "name" },
      ),
    },
    blocks: { section: block({ label: "Section", fields: { colors: f.pick({ from: "colorSets", none: "The page's colours" }) } }) },
    pages: { home: { label: "Home", path: "/" } },
  });
  const content = normalizeContent(sets, {
    site: {
      colorSets: [
        { name: "Original", palette, colors: { background: "Paper Cream", text: "Harbor Blue" } },
        { name: "Night", palette: [{ name: "Black", color: "#000000" }, { name: "Signal Orange", color: "#ff6600" }], colors: { background: "Black", text: "Signal Orange" } },
      ],
    },
    pages: { home: { blocks: [{ id: "s1", type: "section", data: { colors: "Night" } }, { id: "s2", type: "section", data: {} }] } },
  });

  it("find each swatch's palette in its own set", () => {
    expect(resolvePalettePath(content.site, ["colorSets", 1, "colors", "text"], "palette")).toEqual(["colorSets", 1, "palette"]);
    expect(resolvePalettePath({ palette: [] }, ["colors", "text"], "palette")).toEqual(["palette"]);
  });

  it("list the palettes and the lists picks come from", () => {
    expect([...namedLists(sets)].sort()).toEqual(["colorSets", "palette"]);
    expect(matchesNamedList(namedLists(sets), "colorSets.1.palette")).toBe(true);
    expect(matchesNamedList(namedLists(sets), "colorSets")).toBe(true);
    expect(matchesNamedList(namedLists(sets), "colorSets.1.colors")).toBe(false);
  });

  it("rename a colour in one set's palette without touching the other sets", () => {
    const renamed = renameSwatch(sets, content, "colorSets.1.palette", "Signal Orange", "Flare");
    const [original, night] = renamed.site.colorSets as { colors: Record<string, string> }[];
    expect(night!.colors).toEqual({ background: "Black", text: "Flare" });
    expect(original!.colors).toEqual({ background: "Paper Cream", text: "Harbor Blue" });
  });

  it("rename a set where sections pick it", () => {
    const renamed = renameSwatch(sets, content, "colorSets", "Night", "After dark");
    expect(renamed.pages.home!.blocks.map((entry) => entry.data.colors)).toEqual(["After dark", ""]);
  });

  it("become CSS: the first set on the site, a page's set on the page, a section's on the section", () => {
    const css = colorSetCss(content.site.colorSets as never);
    expect(css).toContain(".t-site{--color-background:#f0f0e5;");
    expect(css).toContain('.t-site[data-colors="Night"],.t-site [data-colors="Night"]{--color-background:#000000;');
    expect(css).not.toContain(".t-header");
    expect(colorSetCss([{ name: 'A"</style>', palette: [], colors: {} }])).not.toContain("</style>");
  });
});

describe("a font that can be left unset", () => {
  it("keeps empty as 'same as', fills a missing one with its default, and refuses unknown families", () => {
    const optional = f.font({ none: "Same as headings" });
    expect(normalizeValue(optional, undefined)).toBe("");
    expect(normalizeValue(optional, "")).toBe("");
    expect(normalizeValue(optional, "Space Grotesk")).toBe("Space Grotesk");
    expect(normalizeValue(optional, "Not a font")).toBe("");
    // A font without `none` can't be empty.
    expect(normalizeValue(f.font({ default: "Inter" }), "")).toBe("Inter");
    // Unset gives no variable, so the CSS falls back to the headings font.
    expect(themeStyle({ fonts: { headings: "Fraunces", secondHeadings: "" } }).vars).not.toHaveProperty("--font-second-headings");
    expect(themeStyle({ fonts: { secondHeadings: "Space Grotesk" } }).vars["--font-second-headings"]).toContain("Space Grotesk");
  });
});
