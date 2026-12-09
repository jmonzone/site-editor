import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { setFigmaOnly } from "../src/content.js";
import { renderBlocks } from "../src/render.js";
import { isFigmaOnly, normalizeContent } from "../src/schema.js";
import { combineSvgs } from "../src/server/capture.js";
import { buildTransfer, planImport, readTransfer } from "../src/transfer.js";
import { raw, site } from "./fixtures.js";

const flagged = () =>
  normalizeContent(site, {
    ...raw,
    pages: { home: { blocks: [{ ...raw.pages.home.blocks[0], figmaOnly: true }, raw.pages.home.blocks[1]] } },
  });

describe("blocks only in Figma copies", () => {
  it("keeps the flag when it's true, and drops anything else", () => {
    expect(flagged().pages.home!.blocks.map(isFigmaOnly)).toEqual([true, false]);
    const odd = normalizeContent(site, { pages: { home: { blocks: [{ id: "a", type: "hero", data: {}, figmaOnly: "yes" }, { id: "b", type: "hero", data: {}, figmaOnly: false }] } } });
    expect(odd.pages.home!.blocks.map((entry) => "figmaOnly" in entry)).toEqual([false, false]);
  });

  it("switches on and off, selecting the block and leaving the others alone", () => {
    const content = normalizeContent(site, raw);
    const on = setFigmaOnly(content, "home", "papers1", true);
    expect(on.content.pages.home!.blocks.map(isFigmaOnly)).toEqual([false, true]);
    expect(on.select).toEqual({ root: "papers1", path: [] });
    expect(on.content.pages.home!.blocks[0]).toBe(content.pages.home!.blocks[0]);
    const off = setFigmaOnly(on.content, "home", "papers1", false);
    expect("figmaOnly" in off.content.pages.home!.blocks[1]!).toBe(false);
    expect(setFigmaOnly(content, "home", "missing", true).content).toBe(content);
  });

  it("are left out of the site", () => {
    const components = {
      hero: ({ data }: { data: { eyebrow: string } }) => createElement("p", null, `hero: ${data.eyebrow}`),
      papers: ({ data }: { data: { heading: string } }) => createElement("p", null, `papers: ${data.heading}`),
    };
    const content = flagged();
    const html = renderToStaticMarkup(createElement("div", null, renderBlocks(components as never, content.pages.home!.blocks as never, content.site as never)));
    expect(html).toBe("<div><p>papers: Research</p></div>");
  });

  it("stay only in Figma copies when a page is exported and imported", () => {
    const plan = planImport(site, readTransfer(JSON.parse(JSON.stringify(buildTransfer(site, flagged(), "home", {})))));
    expect(plan.blocks.map(isFigmaOnly)).toEqual([true, false]);
  });

  it("come out below the page in a capture, with a gap", () => {
    const svg = (height: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="${height}" viewBox="0 0 1440 ${height}"/>`;
    const combined = combineSvgs(
      [
        { svg: svg(3000), name: "Release · Desktop" },
        { svg: svg(1800), name: "Release, only in Figma · Desktop" },
      ],
      { name: "Release · Desktop", direction: "column" },
    );
    expect(combined).toContain('id="Release · Desktop" width="1440" height="5000" viewBox="0 0 1440 5000"');
    expect(combined).toContain('<svg id="Release, only in Figma · Desktop" xmlns="http://www.w3.org/2000/svg" width="1440" height="1800" viewBox="0 0 1440 1800" x="0" y="3200"/>');
  });
});
