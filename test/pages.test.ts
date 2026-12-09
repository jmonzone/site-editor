import { describe, expect, it } from "vitest";
import { editorReducer, initialState } from "../src/client/shell/state.js";
import {
  addPage,
  deletePages,
  fieldForTarget,
  getTargetValue,
  isBlockTarget,
  isSelectable,
  movePage,
  namedLists,
  PAGE_ROOT,
  pageProblem,
  renameSwatch,
  setTargetValue,
  updatePage,
} from "../src/content.js";
import { block, defineSite, f, findPage, normalizeContent, normalizePath, pageForPath, pageKeyFor, pageList } from "../src/schema.js";
import { site as fixed } from "./fixtures.js";

const site = defineSite({
  name: "Pages",
  site: { name: f.text({ default: "Pages" }) },
  blocks: { note: block({ label: "Note", fields: { text: f.text() } }) },
  pages: { home: { label: "Home", path: "/" }, about: { label: "About", path: "/about" } },
  editablePages: true,
});

const note = (id: string, text: string) => ({ id, type: "note", data: { text } });

describe("editable pages", () => {
  it("start from the schema's pages, with names and addresses in the content", () => {
    const content = normalizeContent(site, {});
    expect(pageList(site, content)).toEqual([
      { key: "home", label: "Home", path: "/" },
      { key: "about", label: "About", path: "/about" },
    ]);
    expect(content.pages.about).toEqual({ label: "About", path: "/about", blocks: [] });
  });

  it("follow the content's list once it has one: its order, names and addresses, unique", () => {
    const content = normalizeContent(site, {
      pages: {
        work: { label: "Work", path: "/Our Work/", blocks: [note("b1", "x")] },
        home: { blocks: [] },
        clash: { label: "Clash", path: "/our-work" },
        "1bad": { label: "Bad key" },
      },
    });
    expect(pageList(site, content)).toEqual([
      { key: "work", label: "Work", path: "/our-work" },
      { key: "home", label: "Home", path: "/" },
      { key: "clash", label: "Clash", path: "/our-work-2" },
    ]);
    expect(pageForPath(site, content, "/our-work")).toBe("work");
    expect(findPage(site, content, "about")).toBeUndefined();
  });

  it("leave sites whose pages are in their code as they were", () => {
    const content = normalizeContent(fixed, { pages: { extra: { blocks: [] } } });
    expect(Object.keys(content.pages)).toEqual(Object.keys(fixed.pages));
    expect(pageList(fixed, content)[0]).toEqual({ key: "home", label: fixed.pages.home.label, path: fixed.pages.home.path });
  });
});

describe("page addresses and keys", () => {
  it("clean addresses and refuse Site Editor's", () => {
    expect(normalizePath("Landing / Split Hero")).toBe("/landing/split-hero");
    expect(normalizePath("/")).toBe("/");
    expect(normalizePath("")).toBeNull();
    expect(normalizePath("/edit/canvas")).toBeNull();
    expect(normalizePath("/api")).toBeNull();
    expect(normalizePath("/editorial")).toBe("/editorial");
  });

  it("make unique keys from names", () => {
    expect(pageKeyFor("Home option 7", [])).toBe("homeOption7");
    expect(pageKeyFor("About", ["about"])).toBe("about2");
    expect(pageKeyFor("2026 lookbook", [])).toBe("page2026Lookbook");
    expect(pageKeyFor("!!!", [])).toBe("page");
  });
});

describe("page edits", () => {
  const content = normalizeContent(site, { pages: { home: { label: "Home", path: "/", blocks: [note("b1", "hi")] }, about: { label: "About", path: "/about" } } });

  it("add a page, blank or as a copy with fresh block ids", () => {
    const blank = addPage(content, { label: "Contact", path: "contact" });
    expect(blank.key).toBe("contact");
    expect(blank.content.pages.contact).toEqual({ label: "Contact", path: "/contact", blocks: [] });
    const copy = addPage(content, { label: "Home copy", path: "/home-copy", from: "home" });
    expect(copy.content.pages.homeCopy!.blocks[0]!.data).toEqual({ text: "hi" });
    expect(copy.content.pages.homeCopy!.blocks[0]!.id).not.toBe("b1");
    expect(Object.keys(copy.content.pages)).toEqual(["home", "about", "homeCopy"]);
  });

  it("say what's wrong with a name or address", () => {
    expect(pageProblem(content, null, " ", "/x")).toMatch(/name/);
    expect(pageProblem(content, null, "X", "")).toMatch(/address/);
    expect(pageProblem(content, null, "X", "/About")).toBe("About is already at /about.");
    expect(pageProblem(content, "about", "About us", "/about")).toBeNull();
  });

  it("rename, reorder and delete, keeping one page", () => {
    expect(updatePage(content, "about", { label: " About us ", path: "About Us" }).pages.about).toMatchObject({ label: "About us", path: "/about-us" });
    expect(Object.keys(movePage(content, "about", -1).pages)).toEqual(["about", "home"]);
    expect(movePage(content, "about", 1)).toBe(content);
    expect(Object.keys(deletePages(content, ["home"]).pages)).toEqual(["about"]);
    expect(deletePages(content, ["home", "about"])).toBe(content);
  });

  it("open another page when the open one is deleted, and bring it back with Undo", () => {
    let state = initialState(content, null, "home");
    state = editorReducer(state, { type: "change", draft: deletePages(state.draft, ["home"]) });
    expect(state.page).toBe("about");
    state = editorReducer(state, { type: "undo" });
    expect(Object.keys(state.draft.pages)).toEqual(["home", "about"]);
    const added = addPage(state.draft, { label: "New", path: "/new" });
    state = editorReducer(state, { type: "change", draft: added.content, page: added.key });
    expect(state.page).toBe("new");
  });
});

describe("page settings", () => {
  const sets = defineSite({
    name: "Settings",
    site: { sets: f.list(f.object({ name: f.text({ default: "Set" }) }), { default: [{ name: "Day" }, { name: "Night" }] }) },
    blocks: { note: block({ label: "Note", fields: { text: f.text(), colors: f.pick({ from: "sets", none: "The page's" }) } }) },
    pages: { home: { label: "Home", path: "/" }, about: { label: "About", path: "/about" } },
    editablePages: true,
    pageFields: { colors: f.pick({ from: "sets", none: "The first set" }) },
  });

  it("are filled in on every page, keeping a page's own", () => {
    const content = normalizeContent(sets, { pages: { home: { settings: { colors: "Night" }, blocks: [] }, about: { blocks: [] } } });
    expect(content.pages.home!.settings).toEqual({ colors: "Night" });
    expect(content.pages.about!.settings).toEqual({ colors: "" });
    // A site without page fields leaves pages as they are.
    expect(normalizeContent(site, {}).pages.home).not.toHaveProperty("settings");
  });

  it("are edited as the open page's target, never selected", () => {
    const content = normalizeContent(sets, {});
    const target = { root: PAGE_ROOT, path: ["colors"] };
    const next = setTargetValue(content, "about", target, "Night");
    expect(next.pages.about!.settings).toEqual({ colors: "Night" });
    expect(next.pages.home!.settings).toEqual({ colors: "" });
    expect(getTargetValue(next, "about", target)).toBe("Night");
    expect(fieldForTarget(sets, next, "about", target)?.kind).toBe("pick");
    expect(isSelectable({ root: PAGE_ROOT, path: [] })).toBe(false);
    expect(isBlockTarget({ root: PAGE_ROOT, path: [] })).toBe(false);
    // A blank new page has none yet; setting one starts them.
    const added = addPage(next, { label: "New", path: "/new" });
    expect(added.content.pages[added.key]).not.toHaveProperty("settings");
    expect(setTargetValue(added.content, added.key, target, "Day").pages[added.key]!.settings).toEqual({ colors: "Day" });
  });

  it("go with a copied page and follow a renamed set", () => {
    const content = setTargetValue(normalizeContent(sets, {}), "about", { root: PAGE_ROOT, path: ["colors"] }, "Night");
    const copy = addPage(content, { label: "Copy", path: "/copy", from: "about" });
    expect(copy.content.pages[copy.key]!.settings).toEqual({ colors: "Night" });
    expect(namedLists(sets).has("sets")).toBe(true);
    const renamed = renameSwatch(sets, copy.content, "sets", "Night", "Evening");
    expect(renamed.pages.about!.settings).toEqual({ colors: "Evening" });
    expect(renamed.pages[copy.key]!.settings).toEqual({ colors: "Evening" });
    expect(renamed.pages.home!.settings).toEqual({ colors: "" });
  });
});
