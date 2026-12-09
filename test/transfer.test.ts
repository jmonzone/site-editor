import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { editorReducer, initialState } from "../src/client/shell/state.js";
import { block, defineSite, f, normalizeContent } from "../src/schema.js";
import { readEnv } from "../src/server/env.js";
import { createEditorRoutes } from "../src/server/routes.js";
import { applyImport, buildTransfer, planImport, readTransfer, transferImages } from "../src/transfer.js";

const source = defineSite({
  name: "Templates",
  site: { name: f.text({ default: "Studio" }), logo: f.image(), palette: f.palette([{ name: "Ink", color: "#111111" }]) },
  blocks: {
    hero: block({ label: "Hero", fields: { title: f.text(), photo: f.image() } }),
    gallery: block({ label: "Gallery", fields: { images: f.list(f.image()) } }),
    mosaic: block({ label: "Mosaic", fields: { title: f.text() } }),
  },
  pages: { home: { label: "Landing: Home", path: "/" } },
});

const destination = defineSite({
  name: "Second site",
  site: { name: f.text({ default: "Second" }), logo: f.image(), palette: f.palette([]), own: f.text({ default: "kept" }) },
  blocks: {
    hero: block({ label: "Hero", fields: { title: f.text(), photo: f.image(), subtitle: f.text({ default: "new field" }) } }),
    gallery: block({ label: "Gallery", fields: { images: f.list(f.image()) } }),
  },
  pages: { home: { label: "Home", path: "/" } },
});

const sourceContent = normalizeContent(source, {
  site: { name: "STUDIO TWO", logo: { src: "/images/logo.webp", alt: "" } },
  pages: {
    home: {
      blocks: [
        { id: "a1", type: "hero", data: { title: "Hi", photo: { src: "/images/a.webp", alt: "A" } } },
        { id: "a2", type: "gallery", data: { images: [{ src: "/images/b.webp", alt: "" }, { src: "data:image/png;base64,QQ==", alt: "" }] } },
        { id: "a3", type: "mosaic", data: { title: "Not here" } },
      ],
    },
  },
});

describe("export and import", () => {
  it("finds the photos a page and the site settings use", () => {
    expect(transferImages(source, sourceContent, "home").sort()).toEqual(["/images/a.webp", "/images/b.webp", "/images/logo.webp"]);
  });

  it("round-trips through a file and plans the import against the other site", () => {
    const file = JSON.parse(JSON.stringify(buildTransfer(source, sourceContent, "home", { "/images/a.webp": "data:image/webp;base64,QQ==" })));
    const transfer = readTransfer(file);
    expect(transfer.page.label).toBe("Landing: Home");
    const plan = planImport(destination, transfer);
    expect(plan.unknownTypes).toEqual(["mosaic"]);
    expect(plan.blocks.map((entry) => entry.type)).toEqual(["hero", "gallery"]);
    expect(plan.blocks[0]!.id).not.toBe("a1");
    expect(plan.blocks[0]!.data).toMatchObject({ title: "Hi", subtitle: "new field" });
    expect(Object.keys(plan.site).sort()).toEqual(["logo", "name", "palette"]);
  });

  it("replaces or appends the page's blocks, and only brings settings when asked", () => {
    const plan = planImport(destination, readTransfer(buildTransfer(source, sourceContent, "home", {})));
    const start = normalizeContent(destination, { pages: { home: { blocks: [{ id: "x", type: "hero", data: { title: "Old" } }] } } });
    const replaced = applyImport(start, "home", plan, { mode: "replace", site: false });
    expect(replaced.pages.home!.blocks.map((entry) => entry.type)).toEqual(["hero", "gallery"]);
    expect(replaced.site.name).toBe("Second");
    const appended = applyImport(start, "home", plan, { mode: "append", site: true });
    expect(appended.pages.home!.blocks).toHaveLength(3);
    expect(appended.site).toMatchObject({ name: "STUDIO TWO", own: "kept" });
  });

  it("brings the page's own settings when it replaces the page, if both sites have page fields", () => {
    const withSets = (name: string) =>
      defineSite({
        name,
        site: { name: f.text() },
        blocks: { hero: block({ label: "Hero", fields: { title: f.text() } }) },
        pages: { home: { label: "Home", path: "/" } },
        pageFields: { colors: f.text() },
      });
    const from = withSets("From");
    const to = withSets("To");
    const exported = normalizeContent(from, { pages: { home: { settings: { colors: "Night" }, blocks: [] } } });
    const plan = planImport(to, readTransfer(JSON.parse(JSON.stringify(buildTransfer(from, exported, "home", {})))));
    expect(plan.settings).toEqual({ colors: "Night" });
    const start = normalizeContent(to, {});
    expect(applyImport(start, "home", plan, { mode: "replace", site: false }).pages.home!.settings).toEqual({ colors: "Night" });
    expect(applyImport(start, "home", plan, { mode: "append", site: false }).pages.home!.settings).toEqual({ colors: "" });
    // A site without page fields takes none.
    expect(planImport(destination, readTransfer(buildTransfer(from, exported, "home", {}))).settings).toBeNull();
  });

  it("refuses files that aren't exported pages", () => {
    expect(() => readTransfer({ hello: 1 })).toThrow(/isn't a page/);
    expect(() => readTransfer({ format: "site-editor/page", version: 2 })).toThrow(/newer/);
  });

  it("keeps several imported photos as uploads in one step", () => {
    const state = initialState(sourceContent, null, "home");
    const next = editorReducer(state, {
      type: "change",
      draft: { ...sourceContent },
      uploads: [{ path: "/uploads/a.webp", dataUrl: "data:,a" }, { path: "/uploads/b.webp", dataUrl: "data:,b" }],
    });
    expect(Object.keys(next.uploads)).toEqual(["/uploads/a.webp", "/uploads/b.webp"]);
    expect(next.past).toHaveLength(1);
  });
});

describe("asset route", () => {
  const root = mkdtempSync(path.join(tmpdir(), "se-assets-"));
  mkdirSync(path.join(root, "public", "images"), { recursive: true });
  writeFileSync(path.join(root, "public", "images", "a.webp"), "webp-bytes");
  const routes = createEditorRoutes(source, { env: () => readEnv({ NODE_ENV: "development" } as NodeJS.ProcessEnv), root });
  const get = (asset: string) => routes.GET(new Request(`http://localhost:8010/api/edit/asset?path=${encodeURIComponent(asset)}`));

  it("serves the site's public photos and nothing else", async () => {
    const found = await get("/images/a.webp");
    expect(found.status).toBe(200);
    expect(found.headers.get("content-type")).toBe("image/webp");
    expect(await found.text()).toBe("webp-bytes");
    expect((await get("/images/missing.webp")).status).toBe(404);
    expect((await get("/../package.json")).status).toBe(400);
    expect((await get("/images/a.txt")).status).toBe(400);
  });
});
