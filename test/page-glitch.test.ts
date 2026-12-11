import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { IN_MS, isPagePath, OUT_MS } from "../src/blocks/components/PageGlitch.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
const keyframes = (name: string) => css.slice(css.indexOf(`@keyframes ${name} {`), css.indexOf("\n}\n", css.indexOf(`@keyframes ${name} {`)));

describe("the glitch between pages", () => {
  it("is off unless the site asks for it", () => {
    const schema = defineSite({
      name: "Glitch",
      site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
      blocks: { ...templateBlocks },
      pages: { home: { label: "Home", path: "/" } },
    });
    expect(normalizeContent(schema, { site: {}, pages: {} }).site).toMatchObject({ pageTransition: "" });
    expect(normalizeContent(schema, { site: { pageTransition: "glitch" }, pages: {} }).site).toMatchObject({ pageTransition: "glitch" });
  });

  it("times the page going out and coming in as the script does", () => {
    expect(css).toContain(`:root[data-page-glitch="out"] .t-site {\n  animation: t-ghosts-out ${OUT_MS}ms`);
    expect(css).toContain(`:root[data-page-glitch="in"] .t-site {\n  animation: t-ghosts-in ${IN_MS}ms`);
  });

  it("ghosts in the emblem's red and cyan, and settles back with none", () => {
    const settle = keyframes("t-ghosts-in");
    expect(settle).toContain("rgb(255 42 79");
    expect(settle).toContain("rgb(25 230 255");
    expect(settle.slice(settle.lastIndexOf("100%"))).toMatch(/0 0 0 rgb\(255 42 79 \/ 0\),\s+0 0 0 rgb\(25 230 255 \/ 0\)/);
  });
});

describe("the links that glitch", () => {
  it("are to pages, not files", () => {
    expect(isPagePath("/")).toBe(true);
    expect(isPagePath("/bridge")).toBe(true);
    expect(isPagePath("/work/2026")).toBe(true);
    expect(isPagePath("/press-kit.pdf")).toBe(false);
    expect(isPagePath("/media/cover.jpg")).toBe(false);
  });
});
