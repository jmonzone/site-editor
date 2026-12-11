import { afterEach, describe, expect, it, vi } from "vitest";
import { scrollToSection, sectionTarget } from "../src/scroll.js";

const here = new URL("https://boatandbridge.example/boat");

describe("a link to a section of the page it's on", () => {
  it("goes to the section by its id, or to the top for the page itself", () => {
    expect(sectionTarget(new URL("/boat#video-107-heading", here), here)).toBe("video-107-heading");
    expect(sectionTarget(new URL("#films", here), here)).toBe("films");
    expect(sectionTarget(new URL("/boat", here), here)).toBe("");
    expect(sectionTarget(new URL("/boat#", here), here)).toBe("");
    // Its id as written, even if encoded or not quite right.
    expect(sectionTarget(new URL("/boat#latest%20film", here), here)).toBe("latest film");
    expect(sectionTarget(new URL("/boat#100%", here), here)).toBe("100%");
  });

  it("leaves a link that leaves the page to the page change", () => {
    expect(sectionTarget(new URL("/bridge#cta-239-heading", here), here)).toBeNull();
    expect(sectionTarget(new URL("https://www.youtube.com/boat#x", here), here)).toBeNull();
    expect(sectionTarget(new URL("/boat?view=all#films", here), here)).toBeNull();
  });
});

describe("scrolling to a section", () => {
  class Details {
    open = true;
  }
  const page = (reduce: boolean, ids: Record<string, ReturnType<typeof heading>> = {}) => {
    const scrollTo = vi.fn();
    vi.stubGlobal("HTMLDetailsElement", Details);
    vi.stubGlobal("window", { matchMedia: () => ({ matches: reduce }), scrollTo });
    vi.stubGlobal("document", { getElementById: (id: string) => ids[id] ?? null });
    return { scrollTo };
  };
  const heading = () => {
    const attributes = new Map<string, string>();
    return {
      tabIndex: -1,
      attributes,
      hasAttribute: (name: string) => attributes.has(name),
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      focus: vi.fn(),
      scrollIntoView: vi.fn(),
    };
  };

  afterEach(() => vi.unstubAllGlobals());

  it("scrolls there smoothly, focusing it without a second jump, and closes the menu the link was in", () => {
    const films = heading();
    page(false, { films });
    const menu = new Details();
    const link = { closest: (selector: string) => (selector === "details[open]" ? menu : null) };
    expect(scrollToSection("films", link as never)).toBe(true);
    expect(films.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    expect(films.focus).toHaveBeenCalledWith({ preventScroll: true });
    // Focusable by the script, still out of the tab order.
    expect(films.attributes.get("tabindex")).toBe("-1");
    expect(menu.open).toBe(false);
  });

  it("jumps with reduced motion, and scrolls up to the top for the page itself", () => {
    const films = heading();
    const { scrollTo } = page(true, { films });
    scrollToSection("films");
    expect(films.scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
    scrollToSection("");
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
  });

  it("does nothing for a section the page doesn't have", () => {
    const { scrollTo } = page(false);
    expect(scrollToSection("nowhere")).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
