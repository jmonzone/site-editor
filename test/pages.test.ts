import { describe, expect, it } from "vitest";
import { editorReducer, initialState } from "../src/client/shell/state.js";
import {
  addPage,
  archivePages,
  deletePages,
  developPages,
  fieldForTarget,
  getTargetValue,
  isBlockTarget,
  isSelectable,
  movePage,
  namedLists,
  PAGE_ROOT,
  pageProblem,
  renameSwatch,
  restorePages,
  setTargetValue,
  updatePage,
} from "../src/content.js";
import { block, defineSite, f, findPage, normalizeContent, normalizePath, pageForPath, pageGroup, pageKeyFor, pageList } from "../src/schema.js";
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

describe("archived pages", () => {
  const content = normalizeContent(site, {
    pages: {
      home: { label: "Home", path: "/", blocks: [note("b1", "hi")] },
      old: { label: "Old home", path: "/", archived: true, blocks: [note("b2", "was")] },
      about: { label: "About", path: "/about" },
      notes: { label: "Notes", path: "/notes", archived: "yes" },
    },
  });

  it("are off the site but kept, with their address, sections and the flag (only when it's true)", () => {
    expect(content.pages.old).toEqual({ label: "Old home", path: "/", archived: true, blocks: [{ id: "b2", type: "note", data: { text: "was" } }] });
    // Its address isn't taken from the page on the site, nor does it take one.
    expect(content.pages.home!.path).toBe("/");
    expect(content.pages.notes).not.toHaveProperty("archived");
    expect(pageList(site, content).map((page) => page.key)).toEqual(["home", "about", "notes"]);
    expect(pageForPath(site, content, "/")).toBe("home");
    expect(pageList(site, content, { withArchived: true })).toEqual([
      { key: "home", label: "Home", path: "/" },
      { key: "old", label: "Old home", path: "/", archived: true },
      { key: "about", label: "About", path: "/about" },
      { key: "notes", label: "Notes", path: "/notes" },
    ]);
    // The editor still finds it, e.g. for its name.
    expect(findPage(site, content, "old")).toEqual({ key: "old", label: "Old home", path: "/", archived: true });
  });

  it("archive and come back where they were, an address taken since getting a number", () => {
    const archived = archivePages(content, ["about"]);
    expect(archived.pages.about).toMatchObject({ archived: true, path: "/about" });
    expect(pageForPath(site, archived, "/about")).toBeUndefined();
    const back = restorePages(archived, ["about", "old"]);
    expect(Object.keys(back.content.pages)).toEqual(["home", "old", "about", "notes"]);
    expect(back.content.pages.about).toEqual({ label: "About", path: "/about", blocks: [] });
    expect(back.content.pages.old).toMatchObject({ label: "Old home", path: "/page-2" });
    expect(back.content.pages.old).not.toHaveProperty("archived");
    expect(back.moved).toEqual([{ key: "old", path: "/page-2" }]);
    // A page that isn't archived is left as it is.
    expect(restorePages(content, ["home"]).content.pages.home).toBe(content.pages.home);
  });

  it("leave at least one page on the site, archiving or deleting; archived ones can always go", () => {
    expect(archivePages(content, ["home", "about", "notes"])).toBe(content);
    expect(deletePages(content, ["home", "about", "notes"])).toBe(content);
    expect(Object.keys(deletePages(content, ["old"]).pages)).toEqual(["home", "about", "notes"]);
  });

  it("free their address for a page on the site, and may share one", () => {
    expect(pageProblem(content, null, "New home", "/")).toBe("Home is already at /.");
    const archived = archivePages(content, ["home"]);
    expect(pageProblem(archived, null, "New home", "/")).toBeNull();
    expect(pageProblem(archived, "about", "About", "/")).toBeNull();
    expect(pageProblem(content, "old", "Old home", "/about")).toBeNull();
  });

  it("reorder among their own kind: past the next page on the site, or the next archived one", () => {
    expect(Object.keys(movePage(content, "about", -1).pages)).toEqual(["about", "home", "old", "notes"]);
    expect(Object.keys(movePage(content, "home", 1).pages)).toEqual(["old", "about", "home", "notes"]);
    expect(movePage(content, "old", 1)).toBe(content);
    expect(movePage(content, "old", -1)).toBe(content);
  });

  it("aren't opened in place of a deleted page while a page on the site is left", () => {
    let state = initialState(content, null, "home");
    state = editorReducer(state, { type: "change", draft: deletePages(state.draft, ["home"]) });
    expect(state.page).toBe("about");
  });
});

describe("pages in development", () => {
  const content = normalizeContent(site, {
    pages: {
      home: { label: "Home", path: "/", blocks: [note("b1", "hi")] },
      draft: { label: "New home", path: "/", development: true, blocks: [note("b2", "soon")] },
      about: { label: "About", path: "/about" },
      lab: { label: "Lab", path: "/lab", development: true },
      both: { label: "Both", path: "/both", development: true, archived: true },
      maybe: { label: "Maybe", path: "/maybe", development: "yes" },
    },
  });

  it("are off the site but in the editor's list, with their address, sections and the flag (archived wins)", () => {
    expect(content.pages.draft).toEqual({ label: "New home", path: "/", development: true, blocks: [{ id: "b2", type: "note", data: { text: "soon" } }] });
    expect(content.pages.both).toEqual({ label: "Both", path: "/both", archived: true, blocks: [] });
    expect(content.pages.maybe).not.toHaveProperty("development");
    expect(["home", "draft", "both"].map((key) => pageGroup(content.pages[key]))).toEqual(["site", "development", "archived"]);
    expect(pageList(site, content).map((page) => page.key)).toEqual(["home", "about", "maybe"]);
    expect(pageList(site, content, { withDevelopment: true }).map((page) => page.key)).toEqual(["home", "draft", "about", "lab", "maybe"]);
    expect(pageList(site, content, { withDevelopment: true, withArchived: true })).toContainEqual({ key: "lab", label: "Lab", path: "/lab", development: true });
    expect(findPage(site, content, "draft")).toEqual({ key: "draft", label: "New home", path: "/", development: true });
  });

  it("aren't at their address on the site, but are in Preview, where a page on the site comes first", () => {
    expect(pageForPath(site, content, "/lab")).toBeUndefined();
    expect(pageForPath(site, content, "/lab", { withDevelopment: true })).toBe("lab");
    expect(pageForPath(site, content, "/", { withDevelopment: true })).toBe("home");
    expect(pageForPath(site, content, "/both", { withDevelopment: true })).toBeUndefined();
  });

  it("move from the site or the archive, and go on the site, an address taken getting a number", () => {
    const moved = developPages(content, ["about", "both"]);
    expect(moved.pages.about).toEqual({ label: "About", path: "/about", development: true, blocks: [] });
    expect(moved.pages.both).toEqual({ label: "Both", path: "/both", development: true, blocks: [] });
    const back = restorePages(moved, ["about", "draft"]);
    expect(back.content.pages.about).toEqual({ label: "About", path: "/about", blocks: [] });
    expect(back.content.pages.draft).toMatchObject({ label: "New home", path: "/page-2" });
    expect(back.content.pages.draft).not.toHaveProperty("development");
    expect(back.moved).toEqual([{ key: "draft", path: "/page-2" }]);
    // Archiving one takes its development flag off.
    expect(archivePages(content, ["lab"]).pages.lab).toEqual({ label: "Lab", path: "/lab", archived: true, blocks: [] });
  });

  it("leave at least one page on the site; pages in development can always go", () => {
    expect(developPages(content, ["home", "about", "maybe"])).toBe(content);
    expect(archivePages(content, ["home", "about", "maybe", "lab"])).toBe(content);
    expect(deletePages(content, ["home", "about", "maybe"])).toBe(content);
    expect(Object.keys(deletePages(content, ["draft", "lab"]).pages)).toEqual(["home", "about", "both", "maybe"]);
  });

  it("can share an address with a page on the site, and are added as new pages", () => {
    expect(pageProblem(content, "lab", "Lab", "/about")).toBeNull();
    expect(pageProblem(content, null, "Another", "/about", true)).toBeNull();
    expect(pageProblem(content, null, "Another", "/about")).toBe("About is already at /about.");
    const added = addPage(content, { label: "Sketch", path: "/sketch", development: true });
    expect(added.content.pages[added.key]).toMatchObject({ label: "Sketch", path: "/sketch", development: true });
    expect(addPage(content, { label: "Live", path: "/live" }).content.pages.live).not.toHaveProperty("development");
  });

  it("reorder among themselves", () => {
    expect(Object.keys(movePage(content, "lab", -1).pages)).toEqual(["home", "lab", "draft", "about", "both", "maybe"]);
    expect(movePage(content, "draft", -1)).toBe(content);
    expect(Object.keys(movePage(content, "about", 1).pages)).toEqual(["home", "draft", "lab", "both", "maybe", "about"]);
  });

  it("aren't opened in place of a deleted page while a page on the site is left", () => {
    let state = initialState(content, null, "home");
    state = editorReducer(state, { type: "change", draft: deletePages(state.draft, ["home"]) });
    expect(state.page).toBe("about");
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
