import { describe, expect, it } from "vitest";
import { editorReducer, initialState } from "../src/client/shell/state.js";
import {
  addOption,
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
  optionProblem,
  PAGE_ROOT,
  pageProblem,
  renameSwatch,
  restorePages,
  setTargetValue,
  updatePage,
} from "../src/content.js";
import { block, defineSite, f, findPage, normalizeContent, normalizePath, optionName, pageForPath, pageGroup, pageKeyFor, pageList, pageName, pageOptions } from "../src/schema.js";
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
    expect(pageProblem(content, null, "X", "/About")).toBe("About is already at /about. To try another version of it, add an option to it.");
    expect(pageProblem(content, "home", "Home", "/About")).toBe("About is already at /about.");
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

  it("archive and come back where they were; one at a page's address takes its place, which goes to development", () => {
    const archived = archivePages(content, ["about"]);
    expect(archived.pages.about).toMatchObject({ archived: true, path: "/about" });
    expect(pageForPath(site, archived, "/about")).toBeUndefined();
    const back = restorePages(archived, ["about", "old"]);
    expect(Object.keys(back.content.pages)).toEqual(["old", "home", "about", "notes"]);
    expect(back.content.pages.about).toEqual({ label: "About", path: "/about", blocks: [] });
    expect(back.content.pages.old).toMatchObject({ label: "Home", path: "/" });
    expect(back.content.pages.old).not.toHaveProperty("archived");
    expect(back.content.pages.home).toMatchObject({ label: "Home", path: "/", development: true });
    expect(back.swapped).toEqual([{ key: "old", out: "home" }]);
    expect(pageForPath(site, back.content, "/")).toBe("old");
    // A page that isn't archived is left as it is.
    expect(restorePages(content, ["home"]).content).toBe(content);
  });

  it("leave at least one page on the site, archiving or deleting; archived ones can always go", () => {
    expect(archivePages(content, ["home", "about", "notes"])).toBe(content);
    expect(deletePages(content, ["home", "about", "notes"])).toBe(content);
    expect(Object.keys(deletePages(content, ["old"]).pages)).toEqual(["home", "about", "notes"]);
  });

  it("keep their address, which a page at another can't move to", () => {
    expect(pageProblem(content, null, "New home", "/")).toBe("Home is already at /. To try another version of it, add an option to it.");
    const archived = archivePages(content, ["home"]);
    expect(pageProblem(archived, "about", "About", "/")).toBe("Home is already at /.");
    expect(pageProblem(content, "old", "Old home", "/about")).toBe("About is already at /about.");
    expect(pageProblem(content, "old", "Old home", "/old")).toBeNull();
  });

  it("reorder among their own kind, a page's options going with it", () => {
    expect(Object.keys(movePage(content, "about", -1).pages)).toEqual(["about", "home", "old", "notes"]);
    expect(Object.keys(movePage(content, "home", 1).pages)).toEqual(["about", "home", "old", "notes"]);
    // "old" is an option of the home page, so it moves with it.
    expect(Object.keys(movePage(content, "old", 1).pages)).toEqual(["about", "home", "old", "notes"]);
    expect(movePage(content, "notes", 1)).toBe(content);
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

  it("move from the site or the archive, and go on the site, one at a page's address in its place", () => {
    const moved = developPages(content, ["about", "both"]);
    expect(moved.pages.about).toEqual({ label: "About", path: "/about", development: true, blocks: [] });
    expect(moved.pages.both).toEqual({ label: "Both", path: "/both", development: true, blocks: [] });
    const back = restorePages(moved, ["about", "draft"]);
    expect(back.content.pages.about).toEqual({ label: "About", path: "/about", blocks: [] });
    // The page's name goes with its place on the site.
    expect(back.content.pages.draft).toEqual({ label: "Home", path: "/", blocks: [{ id: "b2", type: "note", data: { text: "soon" } }] });
    expect(back.content.pages.home).toMatchObject({ label: "Home", path: "/", development: true });
    expect(back.swapped).toEqual([{ key: "draft", out: "home" }]);
    // Archiving one takes its development flag off.
    expect(archivePages(content, ["lab"]).pages.lab).toEqual({ label: "Lab", path: "/lab", archived: true, blocks: [] });
  });

  it("leave at least one page on the site; pages in development can always go", () => {
    expect(developPages(content, ["home", "about", "maybe"])).toBe(content);
    expect(archivePages(content, ["home", "about", "maybe", "lab"])).toBe(content);
    expect(deletePages(content, ["home", "about", "maybe"])).toBe(content);
    expect(Object.keys(deletePages(content, ["draft", "lab"]).pages)).toEqual(["home", "about", "both", "maybe"]);
  });

  it("at a page's address are its options; new pages are added at new ones", () => {
    expect(pageProblem(content, "lab", "Lab", "/about")).toBe("About is already at /about.");
    expect(pageProblem(content, "draft", "Home", "/")).toBeNull();
    expect(pageProblem(content, null, "Another", "/about")).toBe("About is already at /about. To try another version of it, add an option to it.");
    const added = addPage(content, { label: "Sketch", path: "/sketch", development: true });
    expect(added.content.pages[added.key]).toMatchObject({ label: "Sketch", path: "/sketch", development: true });
    expect(addPage(content, { label: "Live", path: "/live" }).content.pages.live).not.toHaveProperty("development");
  });

  it("reorder among themselves, a page's options going with it", () => {
    // "draft" is the home page's option, so "lab" is the only new page in development.
    expect(movePage(content, "lab", -1)).toBe(content);
    expect(Object.keys(movePage(content, "home", 1).pages)).toEqual(["about", "home", "draft", "lab", "both", "maybe"]);
    expect(Object.keys(movePage(content, "about", 1).pages)).toEqual(["home", "draft", "lab", "both", "maybe", "about"]);
  });

  it("aren't opened in place of a deleted page while a page on the site is left", () => {
    let state = initialState(content, null, "home");
    state = editorReducer(state, { type: "change", draft: deletePages(state.draft, ["home"]) });
    expect(state.page).toBe("about");
  });
});

describe("page options", () => {
  const content = normalizeContent(site, {
    pages: {
      home: { label: "Home", path: "/", blocks: [note("b1", "hi")] },
      about: { label: "About", path: "/about", option: " Photo story ", blocks: [note("b2", "story")] },
      chapters: { label: "About", path: "/about", option: "Chapters", development: true },
      lab: { label: "Lab", path: "/lab", development: true },
      timeline: { label: "About", path: "/about", option: "Timeline", archived: true },
      labTwo: { label: "Lab", path: "/lab", option: "Two", development: true },
      blank: { label: "Blank", path: "/blank", option: "  " },
    },
  });
  const all = pageList(site, content, { withDevelopment: true, withArchived: true });

  it("keep their names, trimmed (a blank one is none), and are listed with them", () => {
    expect(content.pages.about!.option).toBe("Photo story");
    expect(content.pages.blank).not.toHaveProperty("option");
    expect(findPage(site, content, "chapters")).toEqual({ key: "chapters", label: "About", path: "/about", development: true, option: "Chapters" });
    expect(pageName(findPage(site, content, "chapters")!)).toBe("About · Chapters");
    expect(pageName(findPage(site, content, "home")!)).toBe("Home");
    expect(optionName(findPage(site, content, "lab")!)).toBe("Lab");
    // The site has only the one on it.
    expect(pageList(site, content).map((page) => page.key)).toEqual(["home", "about", "blank"]);
    expect(pageForPath(site, content, "/about", { withDevelopment: true })).toBe("about");
  });

  it("are grouped by address under the version that stands for the page", () => {
    const groups = pageOptions(all);
    expect(groups.map((group) => [group.path, group.head.key, group.options.map((page) => page.key), group.archived.map((page) => page.key)])).toEqual([
      ["/", "home", [], []],
      ["/about", "about", ["chapters"], ["timeline"]],
      ["/lab", "lab", ["labTwo"], []],
      ["/blank", "blank", [], []],
    ]);
  });

  it("are added after the page's others, at its address with its name, in development", () => {
    const added = addOption(content, "about", { option: " Cards ", from: "about" });
    expect(added.key).toBe("aboutCards");
    expect(Object.keys(added.content.pages)).toEqual(["home", "about", "chapters", "lab", "timeline", "aboutCards", "labTwo", "blank"]);
    expect(added.content.pages.aboutCards).toMatchObject({ label: "About", path: "/about", option: "Cards", development: true, blocks: [{ type: "note", data: { text: "story" } }] });
    expect(added.content.pages.aboutCards!.blocks[0]!.id).not.toBe("b2");
    expect(addOption(content, "about", { option: "Blank" }).content.pages.aboutBlank!.blocks).toEqual([]);
  });

  it("need a name of their own among the page's", () => {
    expect(optionProblem(content, null, "about", " ")).toBe("Give the option a name.");
    expect(optionProblem(content, null, "about", "Chapters")).toBe("About already has an option called Chapters.");
    expect(optionProblem(content, null, "chapters", "Photo story")).toBe("About already has an option called Photo story.");
    expect(optionProblem(content, "chapters", "chapters", "Chapters")).toBeNull();
    expect(optionProblem(content, null, "home", "Chapters")).toBeNull();
  });

  it("are renamed and moved with their page, and renamed on their own", () => {
    const moved = updatePage(content, "about", { label: "About me", path: "/about-me" });
    expect(["about", "chapters", "timeline"].map((key) => [moved.pages[key]!.label, moved.pages[key]!.path, moved.pages[key]!.option])).toEqual([
      ["About me", "/about-me", "Photo story"],
      ["About me", "/about-me", "Chapters"],
      ["About me", "/about-me", "Timeline"],
    ]);
    expect(moved.pages.lab).toBe(content.pages.lab);
    const renamed = updatePage(content, "chapters", { option: " Story chapters " });
    expect(renamed.pages.chapters!.option).toBe("Story chapters");
    expect(renamed.pages.about).toEqual(content.pages.about);
    expect(updatePage(content, "about", { option: "" }).pages.about).not.toHaveProperty("option");
  });

  it("go on the site in the page's place, which becomes one of its options, each keeping its name", () => {
    const { content: swapped, swapped: told } = restorePages(content, ["chapters"]);
    expect(told).toEqual([{ key: "chapters", out: "about" }]);
    expect(Object.keys(swapped.pages)).toEqual(["home", "chapters", "about", "lab", "timeline", "labTwo", "blank"]);
    expect(swapped.pages.chapters).toEqual({ label: "About", path: "/about", option: "Chapters", blocks: [] });
    expect(swapped.pages.about).toMatchObject({ option: "Photo story", development: true });
    expect(pageForPath(site, swapped, "/about")).toBe("chapters");
    // And back.
    expect(pageForPath(site, restorePages(swapped, ["about"]).content, "/about")).toBe("about");
    // A new page's option goes on the site with nothing to swap.
    const lab = restorePages(content, ["labTwo"]);
    expect(lab.swapped).toEqual([]);
    expect(pageForPath(site, lab.content, "/lab")).toBe("labTwo");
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
