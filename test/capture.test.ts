import { describe, expect, it } from "vitest";
import { backgroundUrl, cornerRadii, firstFontFamily, innerCorners, nearestWeight, placeBackground, placeImage, plainUrls, replaceModernColors, roundedRectPath, scaleFilter, splitAlpha, withoutVariables } from "../src/client/canvas/svg.js";
import { boardSvg, combineSvgs, fitTitle, frameName, nameSvg, prefixIds, screenHeight, textWidth } from "../src/server/capture.js";
import { readEnv, type EditorEnv } from "../src/server/env.js";
import { createEditorRoutes } from "../src/server/routes.js";
import { raw, site } from "./fixtures.js";

const post = (env: EditorEnv, body: unknown) =>
  createEditorRoutes(site, { env: () => env }).POST(
    new Request("http://localhost:3000/api/edit/capture", { method: "POST", body: JSON.stringify(body) }),
  );

describe("capture route", () => {
  const local = () => readEnv({ NODE_ENV: "development" } as NodeJS.ProcessEnv);
  const valid = { content: raw, page: "home", width: 1280 };

  it("only runs under next dev", async () => {
    const env: EditorEnv = { ...local(), local: false, github: { token: "t", owner: "o", repo: "r", branch: "main" } };
    expect((await post(env, valid)).status).toBe(403);
  });

  it("validates the request", async () => {
    for (const body of [
      { ...valid, page: "nope" },
      { ...valid, width: 12 },
      { ...valid, width: 1280.5 },
      { ...valid, content: "x" },
      { ...valid, pages: [] },
      { ...valid, pages: ["home", "nope"] },
      { ...valid, pages: ["home", 3] },
      { ...valid, pages: Array.from({ length: 25 }, () => "home") },
      { ...valid, page: "nope", options: true },
      { ...valid, page: 3, options: true },
    ]) {
      expect((await post(local(), body)).status).toBe(400);
    }
  });
});

describe("firstFontFamily", () => {
  it("keeps the first family of a CSS stack, unquoted", () => {
    expect(firstFontFamily('Inter, "Inter Fallback"')).toBe("Inter");
    expect(firstFontFamily('"Source Serif 4", "Source Serif 4 Fallback"')).toBe("Source Serif 4");
    expect(firstFontFamily("Georgia")).toBe("Georgia");
  });
});

describe("placeImage", () => {
  // A nearly square photo in a 4:5 frame, like a portrait in a hero.
  const photo = { width: 2000, height: 2000 };
  const frame = { width: 200, height: 250 };

  it("covers the frame, cropping the sides around the object-position", () => {
    expect(placeImage("cover", "50% 50%", photo, frame)).toEqual({ x: -25, y: 0, width: 250, height: 250 });
    expect(placeImage("cover", "0% 50%", photo, frame)).toEqual({ x: 0, y: 0, width: 250, height: 250 });
    expect(placeImage("cover", "100% 50%", photo, frame)).toEqual({ x: -50, y: 0, width: 250, height: 250 });
    expect(placeImage("cover", "-10px 0px", photo, frame)).toEqual({ x: -10, y: 0, width: 250, height: 250 });
  });

  it("fits the whole image for contain and scale-down", () => {
    expect(placeImage("contain", "50% 50%", photo, frame)).toEqual({ x: 0, y: 25, width: 200, height: 200 });
    expect(placeImage("scale-down", "50% 50%", { width: 100, height: 100 }, frame)).toEqual({ x: 50, y: 75, width: 100, height: 100 });
  });

  it("stretches for fill and keeps natural size for none", () => {
    expect(placeImage("fill", "50% 50%", photo, frame)).toEqual({ x: 0, y: 0, width: 200, height: 250 });
    expect(placeImage("none", "50% 50%", { width: 100, height: 100 }, frame)).toEqual({ x: 50, y: 75, width: 100, height: 100 });
  });
});

describe("placeBackground", () => {
  const box = { width: 1440, height: 1024 };
  const photo = { width: 1280, height: 720 };

  it("covers and centres", () => {
    const tile = placeBackground("cover", "50%", "50%", photo, box);
    expect(tile.height).toBeCloseTo(1024);
    expect(tile.width).toBeCloseTo(1820.44, 1);
    expect(tile.x).toBeCloseTo(-190.22, 1);
    expect(tile.y).toBeCloseTo(0);
  });

  it("contains, and keeps the ratio when one side is auto", () => {
    expect(placeBackground("contain", "0%", "0%", photo, box)).toEqual({ x: 0, y: 0, width: 1440, height: 810 });
    expect(placeBackground("50%", "0px", "10px", photo, box)).toEqual({ x: 0, y: 10, width: 720, height: 405 });
    expect(placeBackground("auto 100px", "100%", "0%", photo, box)).toMatchObject({ height: 100, x: 1440 - (100 * 1280) / 720 });
  });

  it("uses the natural size for auto", () => {
    expect(placeBackground("auto", "0%", "0%", { width: 20, height: 10 }, box)).toEqual({ x: 0, y: 0, width: 20, height: 10 });
  });
});

describe("backgroundUrl", () => {
  it("reads a single image layer only", () => {
    expect(backgroundUrl('url("https://x.test/a.jpg")')).toBe("https://x.test/a.jpg");
    expect(backgroundUrl("url(/a.webp)")).toBe("/a.webp");
    expect(backgroundUrl("none")).toBeNull();
    expect(backgroundUrl('linear-gradient(red, blue), url("/a.jpg")')).toBeNull();
    expect(backgroundUrl('url("/a.jpg"), url("/b.jpg")')).toBeNull();
  });
});

describe("replaceModernColors", () => {
  it("replaces each colour function newer than rgb() in a computed value", () => {
    const value = "linear-gradient(rgb(255, 255, 255), oklab(0.999994 0.0000455678 0.0000200868 / 0.95) 50%, rgba(0, 0, 0, 0) 100%)";
    expect(replaceModernColors(value, (color) => `[${color}]`)).toBe(
      "linear-gradient(rgb(255, 255, 255), [oklab(0.999994 0.0000455678 0.0000200868 / 0.95)] 50%, rgba(0, 0, 0, 0) 100%)",
    );
    expect(replaceModernColors("oklch(0.7 0.1 30) lab(50 20 20) color(srgb 1 0 0) hwb(0 0% 0%)", () => "x")).toBe("x x x x");
    expect(replaceModernColors("rgb(1, 2, 3) #fff transparent", () => "x")).toBe("rgb(1, 2, 3) #fff transparent");
  });
});

describe("splitAlpha", () => {
  it("separates a colour function's alpha", () => {
    expect(splitAlpha("oklab(1 0 0 / 0.95)")).toEqual(["oklab(1 0 0)", 0.95]);
    expect(splitAlpha("oklch(0.7 0.1 30 / 40%)")).toEqual(["oklch(0.7 0.1 30)", 0.4]);
    expect(splitAlpha("color(srgb 1 0 0 / 0.3)")).toEqual(["color(srgb 1 0 0)", 0.3]);
    expect(splitAlpha("oklch(0.7 0.1 30)")).toEqual(["oklch(0.7 0.1 30)", 1]);
    expect(splitAlpha("oklab(1 0 0 / none)")).toEqual(["oklab(1 0 0)", 0]);
  });
});

describe("plainUrls", () => {
  it("unquotes references to ids", () => {
    expect(plainUrls('url("#svg3-hero-shapes-_r_0_")')).toBe("url(#svg3-hero-shapes-_r_0_)");
    expect(plainUrls("url('#a') url(#b)")).toBe("url(#a) url(#b)");
    expect(plainUrls('url("https://x.test/a.png")')).toBe('url("https://x.test/a.png")');
  });
});

describe("withoutVariables", () => {
  it("drops the declarations a copied SVG can't resolve", () => {
    expect(withoutVariables("fill: var(--theme-primary);")).toBe("");
    expect(withoutVariables("fill: var(--a); opacity: 0.2")).toBe("opacity: 0.2");
    expect(withoutVariables('mask: url("#m"); stroke: var(--b, red)')).toBe('mask: url("#m")');
  });
});

describe("scaleFilter", () => {
  it("scales lengths only", () => {
    expect(scaleFilter("blur(7px) brightness(0.5) drop-shadow(0px -2px 4.5px rgb(0, 0, 0))", 2)).toBe(
      "blur(14px) brightness(0.5) drop-shadow(0px -4px 9px rgb(0, 0, 0))",
    );
  });
});

describe("screenHeight", () => {
  it("matches Figma's frames", () => {
    expect([screenHeight(1440), screenHeight(820), screenHeight(390)]).toEqual([1024, 1180, 844]);
  });
});

describe("nameSvg", () => {
  it("names the root after the page, escaped, replacing any id it had", () => {
    expect(nameSvg('<svg xmlns="http://www.w3.org/2000/svg" width="1440"><g id="a1"/></svg>', "Landing: Split gate")).toBe(
      '<svg id="Landing: Split gate" xmlns="http://www.w3.org/2000/svg" width="1440"><g id="a1"/></svg>',
    );
    expect(nameSvg('<svg id="old" width="1"></svg>', 'Q&A "live"')).toBe('<svg id="Q&amp;A &quot;live&quot;" width="1"></svg>');
  });
});

describe("nearestWeight", () => {
  it("keeps weights a font has and snaps the rest like CSS matching", () => {
    const baskerville: [number, number][] = [[400, 400], [700, 700]];
    expect(nearestWeight(baskerville, 700)).toBe(700);
    expect(nearestWeight(baskerville, 800)).toBe(700);
    expect(nearestWeight(baskerville, 500)).toBe(400);
    expect(nearestWeight(baskerville, 550)).toBe(700);
    expect(nearestWeight([[100, 900]], 650)).toBe(650);
  });
});

describe("cornerRadii", () => {
  it("reads lengths, pairs and percentages, with square corners as zero", () => {
    expect(cornerRadii(["16px", "16px", "0px", "8px 4px"], 200, 100)).toEqual([
      { x: 16, y: 16 },
      { x: 16, y: 16 },
      { x: 0, y: 0 },
      { x: 8, y: 4 },
    ]);
    expect(cornerRadii(["50%", "50%", "50%", "50%"], 40, 40)![0]).toEqual({ x: 20, y: 20 });
    expect(cornerRadii(["0px", "12px 0px", "0px", "0px"], 100, 100)).toBeNull();
  });

  it("shrinks radii that would overlap together, like the browser", () => {
    // rounded-full on a 100 × 40 pill: 9999px each way, scaled to half the height
    expect(cornerRadii(["9999px", "9999px", "9999px", "9999px"], 100, 40)![0]).toEqual({ x: 20, y: 20 });
  });
});

describe("innerCorners", () => {
  it("shrinks each radius by the border beside it, squaring corners the border swallows", () => {
    const corners = [{ x: 16, y: 16 }, { x: 16, y: 16 }, { x: 4, y: 4 }, { x: 0, y: 0 }] as Parameters<typeof innerCorners>[0];
    expect(innerCorners(corners, [6, 6, 6, 2])).toEqual([
      { x: 14, y: 10 },
      { x: 10, y: 10 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ]);
  });
});

describe("roundedRectPath", () => {
  it("draws only the corners that are round", () => {
    const corners = [{ x: 16, y: 16 }, { x: 16, y: 16 }, { x: 0, y: 0 }, { x: 0, y: 0 }] as Parameters<typeof roundedRectPath>[4];
    expect(roundedRectPath(10, 20, 100, 50, corners)).toBe("M26 20 H94 A16 16 0 0 1 110 36 V70 H10 V36 A16 16 0 0 1 26 20 Z");
  });
});

describe("frameName", () => {
  it("adds the device after the page, ignoring anything that isn't a short name", () => {
    expect(frameName("Landing: Split gate", "Desktop")).toBe("Landing: Split gate · Desktop");
    expect(frameName("Home", "  Phone\n")).toBe("Home · Phone");
    expect(frameName("Home")).toBe("Home");
    expect(frameName("Home", 42)).toBe("Home");
  });
});

describe("prefixIds", () => {
  it("prefixes only the ids something points at, with their references", () => {
    const svg = '<svg><clipPath id="c1"><rect/></clipPath><g id="Header" clip-path="url(#c1)"/><use href="#c1"/><g style="mask: url(&quot;#c1&quot;)"/></svg>';
    expect(prefixIds(svg, "p2-")).toBe(
      '<svg><clipPath id="p2-c1"><rect/></clipPath><g id="Header" clip-path="url(#p2-c1)"/><use href="#p2-c1"/><g style="mask: url(&quot;#p2-c1&quot;)"/></svg>',
    );
    expect(prefixIds('<svg><g id="a"/></svg>', "p1-")).toBe('<svg><g id="a"/></svg>');
  });
});

describe("boardSvg", () => {
  const page = (height: number, width = 1440) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><clipPath id="c1"/><g clip-path="url(#c1)"/></svg>`;
  const titles = (board: string) => [...board.matchAll(/<text id="[^"]*, title(?: \d+)?" x="(\d+)" y="\d+" [^>]*font-size="(\d+)"[^>]*>([^<]*)<\/text>/g)].map((match) => [Number(match[1]), Number(match[2]), match[3]]);

  it("titles the board and each frame, and draws a line between groups, with no ground", () => {
    const board = boardSvg(
      [
        { frames: [{ svg: page(3000), name: "About · Photo story · Desktop", title: "Photo story" }] },
        {
          frames: [
            { svg: page(4000), name: "About · Chapters · Desktop", title: "Chapters" },
            { svg: page(2000), name: "About · Q & A · Desktop", title: "Q & A" },
          ],
        },
      ],
      { name: "About, 2 options · Desktop", title: "About", subtitle: "/about · Desktop, 1440px wide" },
    );
    const size = /<svg [^>]*id="About, 2 options · Desktop" width="(\d+)" height="(\d+)" viewBox="0 0 \1 \2">/.exec(board);
    expect(size).not.toBeNull();
    // Padding 240 each side, frames 1440 wide, 240 between options, 720 between groups.
    expect(Number(size![1])).toBe(240 + 1440 + 720 + 1440 + 240 + 1440 + 240);
    expect(board).not.toContain("Background");
    expect(board).toMatch(/<text id="Title" x="240" y="\d+" font-family="Inter, Helvetica, Arial, sans-serif" font-size="400" font-weight="700" fill="#fafafa">About<\/text>/);
    expect(board).toContain(">/about · Desktop, 1440px wide</text>");
    // The line halfway between the groups.
    expect(board).toMatch(/<rect id="Divider" x="2034" y="\d+" width="12" height="\d+" fill="#52525b"\/>/);
    expect(titles(board)).toEqual([
      [240, 200, "Photo story"],
      [2400, 200, "Chapters"],
      [4080, 200, "Q &amp; A"],
    ]);
    // Frames at one height, each named, with ids of its own.
    const tops = [...board.matchAll(/<svg id="About · [^"]+" [^>]*x="(\d+)" y="(\d+)"/g)].map((match) => [Number(match[1]), Number(match[2])]);
    expect(tops.map(([x]) => x)).toEqual([240, 2400, 4080]);
    expect(new Set(tops.map(([, y]) => y)).size).toBe(1);
    expect(board).toContain('<clipPath id="p3-c1"/>');
  });

  it("keeps each title on one line within its frame's width, smaller where it must be, on one baseline", () => {
    const board = boardSvg(
      [
        {
          frames: [
            { svg: page(800), name: "A", title: "Home 15, newsstand, side-by-side marketplace, cartography (from Home 12)" },
            { svg: page(800), name: "B", title: "Photo  pairs, cards" },
            { svg: page(800), name: "C", title: "Chapters" },
          ],
        },
      ],
      { name: "3 pages" },
    );
    const set = titles(board);
    expect(set.map(([x]) => x)).toEqual([240, 1920, 3600]);
    for (const [, size, line] of set) expect(textWidth(String(line), Number(size))).toBeLessThanOrEqual(1440);
    expect(set[1]![2]).toBe("Photo pairs, cards");
    expect(Number(set[0]![1])).toBeLessThan(Number(set[1]![1]));
    expect(set[2]![1]).toBe(200);
    const baselines = [...board.matchAll(/<text id="[^"]*, title" x="\d+" y="(\d+)"/g)].map((match) => Number(match[1]));
    expect(Math.max(...baselines) - Math.min(...baselines)).toBeLessThanOrEqual(1);
    expect(board).not.toContain("Divider");
    expect(board).not.toContain('id="Title"');
  });

  it("sizes its type to the frames, so phone frames look the same zoomed out", () => {
    const board = boardSvg([{ frames: [{ svg: page(800, 390), name: "A", title: "A" }] }], { name: "1 page" });
    expect(board).toContain('<text id="A, title" x="65" y="');
    expect(board).toContain('font-size="54"');
  });

  it("fits a title to a width on one line", () => {
    expect(fitTitle("Chapters", 200, 1440)).toEqual({ line: "Chapters", size: 200 });
    const fitted = fitTitle("Photo pairs,\ncards", 200, 1440);
    expect(fitted.line).toBe("Photo pairs, cards");
    expect(fitted.size).toBeLessThan(200);
    expect(textWidth(fitted.line, fitted.size)).toBeLessThanOrEqual(1440);
  });
});

describe("combineSvgs", () => {
  it("puts pages side by side in one SVG, a named frame each, without sharing clip paths", () => {
    const page = (height: number) =>
      `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="${height}" viewBox="0 0 1440 ${height}"><clipPath id="c1"/><g clip-path="url(#c1)"/></svg>`;
    const combined = combineSvgs(
      [
        { svg: page(3000), name: "Option 1 · Desktop" },
        { svg: page(4000), name: "Option 2 · Desktop" },
      ],
      { name: "2 pages · Desktop", gap: 200 },
    );
    expect(combined.startsWith('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" id="2 pages · Desktop" width="3080" height="4000" viewBox="0 0 3080 4000">')).toBe(true);
    expect(combined).toContain('<svg id="Option 1 · Desktop" xmlns="http://www.w3.org/2000/svg" width="1440" height="3000" viewBox="0 0 1440 3000" x="0" y="0"><clipPath id="p1-c1"/><g clip-path="url(#p1-c1)"/></svg>');
    expect(combined).toContain('<svg id="Option 2 · Desktop" xmlns="http://www.w3.org/2000/svg" width="1440" height="4000" viewBox="0 0 1440 4000" x="1640" y="0"><clipPath id="p2-c1"/>');
  });

  it("falls back to the viewBox for a page's size", () => {
    const combined = combineSvgs([{ svg: '<svg viewBox="0 0 390 800"/>', name: "A" }, { svg: '<svg viewBox="0 0 390 900"/>', name: "B" }], { name: "2 pages" });
    expect(combined).toContain('width="980" height="900"');
    expect(combined).toContain('<svg id="B" viewBox="0 0 390 900" x="590" y="0"/>');
  });
});
