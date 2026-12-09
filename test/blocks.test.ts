import { describe, expect, it } from "vitest";
import { sideRuns } from "../src/blocks/components/SideMosaic.js";

const story = (side: "a" | "b" | "both", title: string) => ({ side, title, image: { src: "", alt: "" }, kicker: null, text: null, href: null });

describe("sideRuns", () => {
  it("splits stories into columns, each run ended by a story across both halves", () => {
    const items = [story("a", "A1"), story("b", "B1"), story("both", "S1"), story("a", "A2"), story("b", "B2"), story("both", "S2"), story("a", "A3"), story("b", "B3")];
    const runs = sideRuns(items).map((run) => ({
      a: run.a.map((placed) => placed.story.title),
      b: run.b.map((placed) => placed.story.title),
      across: run.across?.story.title ?? null,
    }));
    expect(runs).toEqual([
      { a: ["A1"], b: ["B1"], across: "S1" },
      { a: ["A2"], b: ["B2"], across: "S2" },
      { a: ["A3"], b: ["B3"], across: null },
    ]);
    expect(sideRuns(items)[1]!.b[0]!.index).toBe(4);
  });

  it("keeps one run for plain columns, and an empty one for no stories", () => {
    expect(sideRuns([story("b", "B1"), story("a", "A1")]).map((run) => [run.a.length, run.b.length, run.across])).toEqual([[1, 1, null]]);
    expect(sideRuns([])).toEqual([{ a: [], b: [], across: null }]);
  });
});
