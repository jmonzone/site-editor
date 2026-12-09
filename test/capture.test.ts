import { describe, expect, it } from "vitest";
import { backgroundUrl, firstFontFamily, nearestWeight, placeBackground, placeImage, scaleFilter } from "../src/client/canvas/svg.js";
import { combineSvgs, frameName, nameSvg, prefixIds, screenHeight } from "../src/server/capture.js";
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
