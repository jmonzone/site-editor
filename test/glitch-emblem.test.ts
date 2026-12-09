import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GlitchEmblem, { nearestTurn } from "../src/blocks/components/GlitchEmblem.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

const schema = defineSite({
  name: "Emblem",
  site: { ...templateSite({ name: "Emblem", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const render = (data: Record<string, unknown>, emblem: { src: string; alt: string } | null = { src: "/images/mark.webp", alt: "The mark" }) => {
  const content = normalizeContent(schema, { site: { emblem }, pages: { home: { blocks: [{ id: "g", type: "glitch", data }] } } });
  const block = content.pages.home!.blocks[0]!;
  return { data: block.data, html: renderToStaticMarkup(createElement(GlitchEmblem as never, { id: "g", data: block.data, site: content.site })) };
};

describe("the glitch emblem", () => {
  it("is the site's emblem at medium size unless it says otherwise", () => {
    const { data, html } = render({});
    expect(data).toMatchObject({ image: { src: "", alt: "" }, size: "medium" });
    expect(html).toContain('<section class="t-glitch" data-size="medium">');
    expect(html).toContain('<img class="t-glitch-face" src="/images/mark.webp" alt="The mark" draggable="false" data-se-field="site:emblem"/>');
    expect(html).toContain('--glitch-mask:url(&quot;/images/mark.webp&quot;)');
  });

  it("can use a mark of its own, edited in the block", () => {
    const { html } = render({ image: { src: "/images/other.webp", alt: "Other" }, size: "small" });
    expect(html).toContain('data-size="small"');
    expect(html).toContain('src="/images/other.webp" alt="Other" draggable="false" data-se-field="image"');
  });

  it("hides its copies from screen readers, leaving one image with alt text", () => {
    const { html } = render({});
    expect(html.match(/class="t-glitch-edge"/g)).toHaveLength(10);
    expect(html.match(/class="t-glitch-slice"/g)).toHaveLength(3);
    expect(html.match(/alt="The mark"/g)).toHaveLength(1);
    expect(html.match(/<img [^>]*alt=""[^>]*>/g)!.every((tag) => tag.includes('aria-hidden="true"'))).toBe(true);
  });

  it("shows nothing without an image or a site emblem", () => {
    expect(render({}, null).html).toBe("");
  });

  it("eases a spin back the short way", () => {
    expect(nearestTurn(350)).toBe(-10);
    expect(nearestTurn(-200)).toBe(160);
    expect(nearestTurn(725)).toBe(5);
    expect(nearestTurn(0)).toBe(0);
  });
});
