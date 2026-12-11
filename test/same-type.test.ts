import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Layout from "../src/blocks/Layout.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

const schema = defineSite({
  name: "Same type",
  site: { ...templateSite({ name: "Two sides", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const site = (sameType?: unknown) => normalizeContent(schema, { site: sameType === undefined ? {} : { sameType }, pages: {} }).site;
const render = (sameType?: unknown) => renderToStaticMarkup(createElement(Layout as never, { site: site(sameType), page: {}, children: null }));

describe("type on both sides", () => {
  it("is each side's own unless set to one side's", () => {
    expect(site().sameType).toBe("");
    expect(site("b").sameType).toBe("b");
    expect(site("c").sameType).toBe("");
    expect(render()).not.toContain("data-same-type");
    expect(render("b")).toContain('data-same-type="b"');
  });

  it("covers the same type settings for each side and both ways", () => {
    const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
    const rule = (selector: string) => css.slice(css.indexOf(`${selector} {`), css.indexOf("}", css.indexOf(`${selector} {`)));
    const names = (text: string, prefix: string) => [...text.matchAll(new RegExp(`--${prefix}-([a-z-]+):`, "g"))].map((match) => match[1]).sort();
    const moods = rule('.t-site[data-look="moods"]');
    const settings = names(moods, "a");
    expect(settings).toHaveLength(8);
    expect(names(moods, "b")).toEqual(settings);
    expect(names(rule('.t-site[data-same-type="a"]'), "b")).toEqual(settings);
    expect(names(rule('.t-site[data-same-type="b"]'), "a")).toEqual(settings);
  });
});
