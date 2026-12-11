import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GLITCH_MS, glitchIn, inHeader, SLACK } from "../src/blocks/components/EmblemDock.js";
import GlitchEmblem, { easeToRest, nearestTurn, REST_MS } from "../src/blocks/components/GlitchEmblem.js";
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

  it("can sit over a darkened background photo, decorative and editable, the emblem white over it", () => {
    expect(render({}).html).not.toContain("t-glitch-backdrop");
    expect(render({ background: { src: "", alt: "" } }).html).not.toContain("data-backdrop");
    const { html } = render({ background: { src: "/images/night.webp", alt: "A street at night" } });
    expect(html).toContain('<section class="t-glitch" data-size="medium" data-backdrop="">');
    // Behind the stage, the shade over it.
    expect(html).toContain('<img class="t-glitch-backdrop" src="/images/night.webp" alt="" aria-hidden="true" draggable="false" data-se-field="background"/><span class="t-glitch-shade" aria-hidden="true"></span><div class="t-glitch-stage">');
    expect(html.match(/alt="The mark"/g)).toHaveLength(1);
    const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
    expect(css).toContain(".t-glitch > :is(.t-glitch-backdrop, .t-glitch-shade) {\n  --photo-shade: 0.6;");
    expect(css).toContain(".t-glitch-shade {\n  background: rgb(0 0 0 / var(--photo-shade));");
    // At the top of the page, the first screen down to just above the floating switch; under a header over it, room
    // for the header at its top.
    expect(css).toContain("  min-height: calc(100svh - var(--header-height, 0px) - var(--float-room, 0px));\n  padding-block: var(--hero-pad);");
    expect(css).toContain(".t-site:has(> .t-header[data-overlay]):not(:has(> .t-header-space)) > main > .t-glitch:first-child:is([data-backdrop], [data-text]) {\n  min-height: calc(100svh - var(--float-room, 0px));\n  padding-top: calc(var(--header-height, 73px) + var(--hero-pad));");
    // The switch's room: its gap, the pill and the line above it, as .t-float-switch places them.
    expect(css).toContain("--float-bottom: max(20px, env(safe-area-inset-bottom));\n  --float-pill: calc(2 * (1.5px + 3px + 7px) + 15px * var(--display-leading));");
    expect(css).toContain("  --float-room: calc(max(20px, env(safe-area-inset-bottom)) + 2 * (1.5px + 3px + 7px) + 15px * var(--display-leading) + 6px + 18px + 16px);");
    expect(css).toContain(".t-float-lead {\n  bottom: calc(var(--float-bottom) + var(--float-pill) + 6px);");
    expect(css).toContain(".t-glitch[data-backdrop] > .t-glitch-stage {\n  --bg: var(--dark);\n  --emblem-filter: none;\n}");
    // Even a white part of the photo, at 40%, against the white emblem.
    const channel = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    expect((1 + 0.05) / (channel(0.4) + 0.05)).toBeGreaterThan(4.5);
  });

  it("makes one hero with its words: an eyebrow, a statement and a button below it, white over a photo", () => {
    expect(render({}).html).not.toContain("t-glitch-text");
    expect(render({ button: { label: "Work with us", href: "" } }).html).not.toContain("data-text");
    const { data, html } = render({
      background: { src: "/images/night.webp", alt: "" },
      eyebrow: "BRIDGE",
      text: "Photography, video production and design.",
      button: { label: "Work with us", href: "mailto:hello@example.com" },
    });
    expect(data).toMatchObject({ layout: "below" });
    expect(html).toContain('<section class="t-glitch" data-size="medium" data-backdrop="" data-text="below">');
    // After the emblem, in the same section.
    expect(html).toMatch(/<\/div><\/div><div class="t-glitch-text"><p class="t-kicker" data-se-field="eyebrow">BRIDGE<\/p><p class="t-statement-text" data-se-field="text">Photography, video production and design.<\/p><a class="t-button" href="mailto:hello@example.com"><span data-se-field="button.label">Work with us<\/span><svg class="t-arrow"[^>]*>.*<\/svg><\/a><\/div><\/section>$/);
    expect(render({ text: "Words", layout: "beside" }).html).toContain('data-text="beside"');
    const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
    expect(css).toContain(".t-glitch[data-backdrop] > .t-glitch-text {\n  --accent: #fff;\n  --accent-text: #fff;\n  color: #fff;\n}");
  });

  it("can become the header's emblem: the site's emblem only, the header's left out while it's in the page", () => {
    expect(render({}).data).toMatchObject({ dock: false });
    expect(render({}).html).not.toContain("data-dock");
    expect(render({ dock: true }).html).toContain('<section class="t-glitch" data-size="medium" data-dock="">');
    expect(render({ dock: true }).html).toMatch(/<span hidden=""><\/span><\/section>$/);
    // A mark of its own isn't the header's.
    expect(render({ dock: true, image: { src: "/images/other.webp", alt: "Other" } }).html).not.toContain("data-dock");
    const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
    // From the first paint, before the script, as specific as needed to beat the big name's emblem size.
    expect(css).toContain(".t-site:has(> main .t-glitch[data-dock]) > .t-header:not([data-emblem]) .t-brand-emblem {\n  width: 0;\n  margin-right: -12px;\n  opacity: 0;\n}");
  });

  it("glitches into the header once it's gone up behind it, and out once it comes back below, not flickering at the edge", () => {
    // Its place's bottom against the header's.
    expect(inHeader(101, 100, false)).toBe(false);
    expect(inHeader(100, 100, false)).toBe(true);
    // In the header, it stays until its place is out below the header by SLACK.
    expect(inHeader(110, 100, true)).toBe(true);
    expect(inHeader(100 + SLACK, 100, true)).toBe(false);
    expect(GLITCH_MS).toBeGreaterThanOrEqual(300);
    expect(GLITCH_MS).toBeLessThanOrEqual(700);
  });

  it("slides in from the left in jumps, cut to strips and split red and cyan, and lands plain with its own filter", () => {
    const frames = glitchIn("invert(1)");
    expect(frames[0]).toMatchObject({ offset: 0, opacity: 0, transform: "translateX(-320%) skewX(-14deg)" });
    expect(frames.at(-1)).toEqual({ offset: 1, opacity: 1, transform: "none", clipPath: "inset(0 0 0 0)", filter: "invert(1)" });
    // Nearer each jump, with none in between.
    const xs = frames.slice(0, -1).map((frame) => Math.abs(parseFloat(String(frame.transform).slice(11))));
    for (let i = 1; i < 6; i++) expect(xs[i]).toBeLessThan(xs[i - 1]!);
    expect(frames.slice(0, -1).every((frame) => frame.easing === "steps(1, end)")).toBe(true);
    expect(frames.some((frame) => frame.clipPath !== "inset(0 0 0 0)")).toBe(true);
    // The emblem's own filter kept under the split; none when it has none.
    expect(frames[1]!.filter).toBe("invert(1) drop-shadow(-5px 0 #ff2a4f) drop-shadow(5px 0 #19e6ff)");
    expect(glitchIn("none")[1]!.filter).toBe("drop-shadow(-5px 0 #ff2a4f) drop-shadow(5px 0 #19e6ff)");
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

describe("the emblem left alone", () => {
  it("settles back soon after the pointer stops moving", () => {
    expect(REST_MS).toBeGreaterThanOrEqual(1000);
    expect(REST_MS).toBeLessThanOrEqual(2000);
  });

  it("ends level, with nothing too small to see left over", () => {
    expect(easeToRest({ x: 0.004, y: -0.009 }, 0.002)).toEqual({ tilt: { x: 0, y: 0 }, spin: 0, still: true });
    expect(easeToRest({ x: 3, y: 0 }, 0)).toMatchObject({ still: false });
    expect(easeToRest({ x: 0, y: 0 }, -12)).toMatchObject({ spin: -12, still: false });
  });
});

describe("the emblem at rest", () => {
  const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");

  it("hides the glitch's strips, even though the site shows every image (.t-site img)", () => {
    expect(css).toContain(".t-site img {\n  display: block;");
    expect(css).toContain(".t-glitch-object > :is(.t-glitch-ghost, .t-glitch-slice, .t-glitch-scan) {\n  display: none;");
    expect(css.indexOf(".t-glitch-object > :is(.t-glitch-ghost")).toBeGreaterThan(css.indexOf(".t-site img {"));
  });

  it("keeps its edge right behind the face, enlarged by as much as the perspective shrinks it", () => {
    expect(css).toContain("perspective: calc(var(--glitch-perspective) * 1px);");
    expect(css).toContain("translateZ(calc(var(--depth) * -1px)) scale(calc(1 + var(--depth) / var(--glitch-perspective)))");
  });
});
