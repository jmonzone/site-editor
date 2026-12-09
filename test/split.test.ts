import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Split from "../src/blocks/components/Split.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

const schema = defineSite({
  name: "Split",
  site: { ...templateSite({ name: "Split", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const render = (data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { pages: { home: { blocks: [{ id: "s", type: "split", data }] } } });
  const block = content.pages.home!.blocks[0]!;
  return { data: block.data, html: renderToStaticMarkup(createElement(Split as never, { id: "s", data: block.data, site: content.site })) };
};

describe("the split hero", () => {
  it("leaves each side's title at its style's size unless both are asked to match", () => {
    const plain = render({});
    expect(plain.data).toMatchObject({ sameTitleSize: false });
    expect(plain.html).not.toContain("data-same-titles");
    expect(render({ sameTitleSize: true }).html).toContain('<section class="t-split" data-height="screen" data-same-titles="true"');
  });
});
