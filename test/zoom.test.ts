import { describe, expect, it } from "vitest";
import { FRAME_GAP, frameGeometry } from "../src/client/shell/zoom.js";

const stage = { width: 1000, height: 700 };
const room = { width: stage.width - 2 * FRAME_GAP, height: stage.height - 2 * FRAME_GAP };

describe("frameGeometry", () => {
  it("leaves Desktop at 100% filling the stage", () => {
    expect(frameGeometry("1", stage, 1440, true)).toBeNull();
  });

  it("zooms Desktop out as the browser does: a wider, taller page, scaled to fill the stage", () => {
    expect(frameGeometry("0.5", stage, 1440, true)).toEqual({ width: 2000, height: 1400, scale: 0.5, framed: false });
  });

  it("fits Desktop's Figma width into the stage, filling its height", () => {
    const fit = frameGeometry("fit", stage, 1440, true)!;
    expect(fit.width).toBe(1440);
    expect(fit.scale).toBeCloseTo(room.width / 1440);
    expect(fit.width * fit.scale).toBeCloseTo(room.width);
    expect(fit.height * fit.scale).toBeCloseTo(room.height);
    expect(fit.framed).toBe(true);
  });

  it("never fits larger than 100%", () => {
    expect(frameGeometry("fit", { width: 1800, height: 900 }, 1440, true)).toMatchObject({ width: 1440, scale: 1 });
    expect(frameGeometry("fit", stage, 390, false)).toMatchObject({ width: 390, scale: 1, height: room.height });
  });

  it("keeps Tablet and Phone at their width, scaled, with the page's screen filling the stage's height", () => {
    expect(frameGeometry("1", stage, 820, false)).toEqual({ width: 820, height: room.height, scale: 1, framed: true });
    const half = frameGeometry("0.5", stage, 820, false)!;
    expect(half).toMatchObject({ width: 820, scale: 0.5, framed: true });
    expect(half.height * half.scale).toBeCloseTo(room.height);
    expect(frameGeometry("fit", { width: 600, height: 700 }, 820, false)!.scale).toBeCloseTo((600 - 2 * FRAME_GAP) / 820);
  });
});
