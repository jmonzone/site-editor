import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { dropDate, dropTime, timeLeft } from "../src/blocks/components/Countdown.js";
import Marketplace from "../src/blocks/components/Marketplace.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

const schema = defineSite({
  name: "Market",
  site: { ...templateSite({ name: "Market", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const render = (data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { pages: { home: { blocks: [{ id: "market-1", type: "marketplace", data }] } } });
  return renderToStaticMarkup(createElement(Marketplace as never, { id: "market-1", data: content.pages.home!.blocks[0]!.data, site: content.site }));
};

const drops = [
  {
    title: "teenaqe lust and sins",
    line: "Released with the film",
    image: { src: "/images/still.webp", alt: "A still" },
    link: { label: "Watch the film", href: "https://youtu.be/x" },
    products: [
      { image: { src: "/images/tee.webp", alt: "Tee, front" }, back: { src: "/images/tee-back.webp", alt: "Tee, back" }, name: "Tee", price: "$60", status: "available" },
      { image: { src: "/images/cap.webp", alt: "Cap" }, back: null, name: "Cap", price: "$30", status: "sold" },
    ],
  },
  {
    title: "Richmond Hood",
    line: null,
    image: { src: "/images/rh.webp", alt: "A rooftop" },
    link: null,
    products: [{ image: { src: "/images/hat.webp", alt: "Hat" }, back: { src: "/images/hat-2.webp", alt: "Hat, side" }, name: "Hat", price: null, status: "limited" }],
  },
];

const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");

describe("the next drop's time", () => {
  it("reads a date and time in New York, in winter and summer", () => {
    expect(dropTime("2027-01-15 12:00")).toBe(Date.UTC(2027, 0, 15, 17, 0));
    expect(dropTime("2027-07-01 12:00")).toBe(Date.UTC(2027, 6, 1, 16, 0));
    expect(dropTime("2027-01-15")).toBe(Date.UTC(2027, 0, 15, 5, 0));
    expect(dropTime("Friday")).toBeNull();
  });

  it("is written out in New York time, and counted down in days, hours, minutes and seconds", () => {
    expect(dropDate(Date.UTC(2027, 0, 15, 17, 0))).toBe("Fri, Jan 15 · 12:00 PM ET");
    expect(dropDate(Date.UTC(2027, 6, 1, 23, 30))).toBe("Thu, Jul 1 · 7:30 PM ET");
    expect(timeLeft(((2 * 24 + 3) * 60 * 60 + 4 * 60 + 5) * 1000)).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5 });
    expect(timeLeft(-1000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
});

describe("the marketplace, closed", () => {
  const closed = { status: "closed", photo: { src: "/images/roof.webp", alt: "Three friends on a rooftop" }, nextDrop: "2027-01-15 12:00", drops };

  it("is the photo, darkened, with the heading, the message, the next drop, the sign-up and the password", () => {
    const html = render(closed);
    expect(html).toContain('<section class="t-market" data-status="closed" data-layout="screen" aria-labelledby="market-1-title">');
    expect(html).toContain('<img class="t-market-photo" src="/images/roof.webp" alt="Three friends on a rooftop" data-se-field="photo"/><span class="t-market-shade" aria-hidden="true"></span>');
    expect(html).toContain('<h2 id="market-1-title" class="t-kicker t-market-heading" data-se-field="heading">Marketplace</h2>');
    expect(html).toContain('<p class="t-market-message" data-se-field="message">We&#x27;ll be back soon.</p>');
    expect(html).toContain('<span class="t-countdown-label">Next drop</span> <time dateTime="2027-01-15T17:00:00.000Z">Fri, Jan 15 · 12:00 PM ET</time>');
    // Dashes until the page is in the browser, and the numbers left out for screen readers.
    expect(html).toContain(
      '<p class="t-countdown-clock" aria-hidden="true"><span class="t-countdown-unit"><span class="t-countdown-number">--</span><span class="t-countdown-name">Days</span></span>',
    );
    expect(html).toContain('<button type="button" class="t-countdown-pause" aria-pressed="false">Pause countdown</button>');
    expect(html).toContain('<p class="t-market-note" data-se-field="signup">Subscribe for first access to our next drop.</p>');
    expect(html).toContain('<input type="email" autoComplete="email" required="" name="email"/>');
    expect(html).toMatch(/<button type="button" class="t-market-access-toggle" aria-expanded="false" aria-controls="([^"]+)">Enter password<\/button><div id="\1" hidden="">/);
    expect(html).toContain('<input type="password" autoComplete="current-password" required="" name="password"/>');
    expect(html).not.toContain("t-drop");
  });

  it("leaves out the countdown without a time it can read, and the sign-up and password when turned off", () => {
    const html = render({ ...closed, nextDrop: "soon", signup: null, password: false });
    expect(html).not.toContain("t-countdown");
    expect(html).not.toContain("t-market-signup");
    expect(html).not.toContain("t-market-access");
    expect(render({ ...closed, nextDrop: null })).not.toContain("t-countdown");
  });

  it("can frame the photo, the words over it, or put it beside the words, filling half", () => {
    const framed = render({ ...closed, layout: "framed" });
    expect(framed).toContain(
      '<section class="t-market" data-status="closed" data-layout="framed" aria-labelledby="market-1-title"><div class="t-market-frame"><div class="t-market-picture"><img class="t-market-photo" src="/images/roof.webp" alt="Three friends on a rooftop" data-se-field="photo"/><span class="t-market-shade" aria-hidden="true"></span><div class="t-market-closed">',
    );
    const beside = render({ ...closed, layout: "beside" });
    expect(beside).toContain(
      '<section class="t-market" data-status="closed" data-layout="beside" aria-labelledby="market-1-title"><div class="t-market-picture"><img class="t-market-photo" src="/images/roof.webp" alt="Three friends on a rooftop" data-se-field="photo"/></div><div class="t-market-closed">',
    );
    // Beside, the words are on the page's colours, so no shade, and the white type is only over a photo.
    expect(beside).not.toContain("t-market-shade");
    expect(css).toMatch(/\.t-market\[data-layout="beside"\] \{\n {2}grid-template-columns: 1fr 1fr;/);
    expect(css).toMatch(/@media \(max-width: 720px\) \{\n {2}\.t-market\[data-layout="beside"\] \{\n {4}grid-template-columns: 1fr;/);
    // Without a photo the layout doesn't matter: the words alone.
    expect(render({ ...closed, layout: "beside", photo: null })).toContain(
      '<section class="t-market" data-status="closed" data-plain="" aria-labelledby="market-1-title"><div class="t-market-closed">',
    );
  });

  it("without its photo, is the words alone, plainly in the page's colours, a section rather than a whole screen", () => {
    const html = render({ ...closed, photo: null, nextDrop: null, message: "Limited runs, released with our films and events." });
    expect(html).toContain('<section class="t-market" data-status="closed" data-plain="" aria-labelledby="market-1-title">');
    expect(html).not.toContain("t-market-photo");
    expect(html).not.toContain("t-market-shade");
    expect(html).toContain('<p class="t-market-message" data-se-field="message">Limited runs, released with our films and events.</p>');
    expect(render(closed)).not.toContain("data-plain");
    // White over the darkened photo only; plain, the side's own colours and a smaller message.
    expect(css).toMatch(/\.t-market\[data-layout="screen"\],\n\.t-market\[data-layout="framed"\] \.t-market-picture \{\n {2}--accent: #fff;[^}]*color: #fff;\n\}/);
    expect(css).toContain('.t-market[data-layout="screen"] .t-field input,\n.t-market[data-layout="framed"] .t-field input {');
    expect(css).toContain(".t-market[data-plain] .t-market-message {\n  max-width: 20ch;");
  });
});

describe("the marketplace, open", () => {
  it("shows each drop with its photo, name, line and link, then its products, tagged when limited or sold out", () => {
    const html = render({ status: "open", look: "store", intro: "Limited runs.", drops });
    expect(html).toContain('<section class="t-market" data-status="open" data-look="store" aria-labelledby="market-1-title">');
    expect(html).toContain('<h2 id="market-1-title" class="t-section-title" data-se-field="heading">Marketplace</h2><p class="t-market-intro" data-se-field="intro">Limited runs.</p>');
    expect(html).toContain(
      '<article class="t-drop" aria-labelledby="market-1-drop-0" data-se-item="drops.0"><div class="t-drop-banner"><div class="t-drop-words"><h3 id="market-1-drop-0" class="t-drop-title" data-se-field="title">teenaqe lust and sins</h3><p class="t-drop-line" data-se-field="line">Released with the film</p><a class="t-drop-link" href="https://youtu.be/x"><span data-se-field="link.label">Watch the film</span>',
    );
    expect(html).toContain(
      '<li class="t-product" data-status="available" data-se-item="products.0"><div class="t-product-media"><img class="t-product-photo" src="/images/tee.webp" alt="Tee, front" data-se-field="image"/><img class="t-product-back" src="/images/tee-back.webp" alt="Tee, back" data-se-field="back"/></div><p class="t-product-name" data-se-field="name">Tee</p><p class="t-product-price" data-se-field="price">$60</p></li>',
    );
    expect(html).toContain('<span class="t-product-tag">Sold out</span>');
    expect(html).toContain('<span class="t-product-tag">Limited</span>');
    // No line, link or price: left out.
    expect(html).toContain('<h3 id="market-1-drop-1" class="t-drop-title" data-se-field="title">Richmond Hood</h3></div>');
    expect(html).not.toContain("t-market-photo");
  });

  it("lays the drops out as a store or as an artist page in lowercase", () => {
    expect(render({ status: "open", look: "artist", drops })).toContain('data-look="artist"');
    expect(css).toContain('.t-market[data-look="artist"] {\n  text-transform: lowercase;\n}');
    expect(css).toMatch(/\.t-market\[data-look="store"\] \.t-drop-banner \{\n {2}position: sticky;/);
    expect(css).toContain(".t-product:hover .t-product-back {\n  opacity: 1;\n}");
    // Over a photo, white type on black at 60%, or a shade under the drop's name.
    expect(css).toContain(".t-market-shade {\n  background: rgb(0 0 0 / 0.6);\n}");
    expect(css).toContain("background: linear-gradient(to top, rgb(0 0 0 / 0.78), rgb(0 0 0 / 0.66) 220px, rgb(0 0 0 / 0) 520px);");
  });
});
