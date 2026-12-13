import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Video from "../src/blocks/components/Video.js";
import { command, heroPosterUrl, loopUrl, playUrl, saysPlaying } from "../src/blocks/components/VideoHero.js";
import { templateBlocks, templateSite } from "../src/blocks/schema.js";
import { defineSite, normalizeContent } from "../src/schema.js";

const schema = defineSite({
  name: "Films",
  site: { ...templateSite({ name: "Films", palette: [], colors: {} as never, fonts: { headings: "Inter", text: "Inter", labels: "Inter" } }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
});

const render = (data: Record<string, unknown>) => {
  const content = normalizeContent(schema, { pages: { home: { blocks: [{ id: "video-1", type: "video", data }] } } });
  const block = content.pages.home!.blocks[0]!;
  return { data: block.data, html: renderToStaticMarkup(createElement(Video as never, { id: "video-1", data: block.data, site: content.site })) };
};

const film = {
  heading: "Latest film",
  title: "STEADY + BOAT+BRIDGE “teenaqe lust and sins”",
  url: "https://www.youtube.com/watch?v=I2K7TVRL6Zw",
  caption: "“teenaqe lust and sins”, with STEADY",
  more: { label: "Watch on YouTube", href: "https://www.youtube.com/channel/x" },
};
const youtube = { provider: "youtube", id: "I2K7TVRL6Zw" } as const;
const vimeo = { provider: "vimeo", id: "261678396" } as const;

describe("a film as a hero", () => {
  it("is a player as before unless it's asked to be a hero", () => {
    const { data, html } = render(film);
    expect(data).toMatchObject({ hero: false, zoom: "1", pause: true });
    expect(html).toContain('<section class="t-video"');
    expect(html).not.toContain("t-video-hero");
  });

  it("fills the first screen: a decorative poster, darkened, then the heading, the caption large, Play and the link", () => {
    const poster = { src: "/images/still.webp", alt: "A wheel by the water" };
    const { html } = render({ ...film, hero: true, poster, zoom: "1.5" });
    expect(html).toContain('<section class="t-video-hero" aria-labelledby="video-1-heading" style="--hero-zoom:1.5">');
    expect(html).toContain('<img class="t-video-hero-poster" src="/images/still.webp" alt="" aria-hidden="true" draggable="false" data-se-field="poster"/>');
    // The film behind only starts in the browser.
    expect(html).not.toContain("t-video-hero-loop");
    expect(html).toContain('</div><span class="t-video-hero-shade" aria-hidden="true"></span><div class="t-video-hero-body">');
    expect(html).toContain('<h2 id="video-1-heading" class="t-kicker" data-se-field="heading">Latest film</h2>');
    expect(html).toContain('<p class="t-video-hero-title" data-se-field="caption">“teenaqe lust and sins”, with STEADY</p>');
    // Its name starts with what it says (WCAG 2.5.3).
    expect(html).toContain('<button type="button" class="t-button t-button-solid" aria-label="Play film: STEADY + BOAT+BRIDGE “teenaqe lust and sins”">');
    expect(html).toContain('<a class="t-button" href="https://www.youtube.com/channel/x"><span data-se-field="more.label">Watch on YouTube</span>');
    // Play opens a dialog; its player only once it's pressed. No pause button until the film behind is playing.
    expect(html).toMatch(/<dialog class="t-video-hero-dialog" aria-label="STEADY \+ BOAT\+BRIDGE “teenaqe lust and sins”"><form method="dialog"><button type="submit" class="t-video-hero-close">Close<\/button><\/form><\/dialog><\/section>$/);
    expect(html).not.toContain("t-video-hero-pause");
  });

  it("uses the film's own still without a poster, and the title without a caption", () => {
    const { html } = render({ ...film, caption: null, hero: true });
    expect(html).toContain(`<img class="t-video-hero-poster" src="https://i.ytimg.com/vi/I2K7TVRL6Zw/maxresdefault.jpg" alt="" aria-hidden="true" draggable="false"/>`);
    expect(html).toContain('<p class="t-video-hero-title" data-se-field="title">STEADY + BOAT+BRIDGE “teenaqe lust and sins”</p>');
    expect(heroPosterUrl(vimeo)).toBeNull();
  });

  it("plays the film behind muted, looping and without controls; Play with sound", () => {
    expect(loopUrl(youtube)).toBe(
      "https://www.youtube-nocookie.com/embed/I2K7TVRL6Zw?autoplay=1&mute=1&loop=1&playlist=I2K7TVRL6Zw&controls=0&disablekb=1&fs=0&iv_load_policy=3&playsinline=1&rel=0&enablejsapi=1",
    );
    expect(loopUrl(vimeo)).toBe("https://player.vimeo.com/video/261678396?background=1&autoplay=1&loop=1&muted=1&dnt=1");
    expect(playUrl(youtube)).toBe("https://www.youtube-nocookie.com/embed/I2K7TVRL6Zw?rel=0&autoplay=1");
    expect(playUrl(youtube)).not.toContain("mute");
  });

  it("shows the film behind only once the player says it's playing", () => {
    expect(saysPlaying("youtube", JSON.stringify({ event: "onStateChange", info: 1 }))).toBe(true);
    expect(saysPlaying("youtube", JSON.stringify({ event: "infoDelivery", info: { playerState: 1 } }))).toBe(true);
    // Unstarted, buffering, cued: not yet.
    for (const state of [-1, 3, 5]) expect(saysPlaying("youtube", JSON.stringify({ event: "onStateChange", info: state }))).toBe(false);
    expect(saysPlaying("youtube", JSON.stringify({ event: "infoDelivery", info: { currentTime: 3 } }))).toBe(false);
    expect(saysPlaying("youtube", "not json")).toBe(false);
    expect(saysPlaying("youtube", null)).toBe(false);
    expect(saysPlaying("vimeo", { event: "play" })).toBe(true);
    expect(saysPlaying("vimeo", JSON.stringify({ event: "ready" }))).toBe(false);
  });

  it("has a button to stop the film behind unless it's turned off", () => {
    const hero = readFileSync(new URL("../src/blocks/components/VideoHero.tsx", import.meta.url), "utf8");
    expect(hero).toContain("{pause && (shown || (chart && moving)) && (");
    const video = readFileSync(new URL("../src/blocks/components/Video.tsx", import.meta.url), "utf8");
    expect(video).toContain("pause={data.pause}");
  });

  it("pauses and plays the film behind from the page", () => {
    expect(JSON.parse(command("youtube", false))).toEqual({ event: "command", func: "pauseVideo", args: [] });
    expect(JSON.parse(command("youtube", true))).toEqual({ event: "command", func: "playVideo", args: [] });
    expect(JSON.parse(command("vimeo", false))).toEqual({ method: "pause" });
  });

  it("covers the screen as a 16:9 frame, zoomed, darkened, and is the first screen at the top of the page", () => {
    const css = readFileSync(new URL("../src/blocks/blocks.css", import.meta.url), "utf8");
    expect(css).toContain("  width: calc(max(100cqw, 100cqh * 16 / 9) * var(--hero-zoom, 1));\n  height: calc(max(100cqh, 100cqw * 9 / 16) * var(--hero-zoom, 1));");
    expect(css).toContain(".t-video-hero-shade {\n  --photo-shade: 0.6;\n  background: rgb(0 0 0 / var(--photo-shade));");
    expect(css).toContain(".t-video-hero[data-shown] .t-video-hero-loop {\n  opacity: 1;\n}");
    expect(css).toContain(".t-site > main > .t-video-hero:first-child {\n  min-height: calc(100svh - var(--header-height, 0px) - var(--float-room, 0px));\n}");
    expect(css).toContain(
      ".t-site:has(> .t-header[data-overlay]):not(:has(> .t-header-space)) > main > .t-video-hero:first-child {\n  min-height: calc(100svh - var(--float-room, 0px));\n  padding-top: calc(var(--header-height, 73px) + var(--hero-pad));\n}",
    );
    // The title in the display type, like a statement.
    expect(css).toMatch(/\.t-statement-text,\n\.t-video-hero-title,\n[^{]*\{\n {2}font-family: var\(--font-display\);/);
  });
});
