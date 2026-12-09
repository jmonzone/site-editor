import {
  blockField,
  findPage,
  hasPageFields,
  isFigmaOnly,
  isRecord,
  newId,
  normalizeValue,
  pageField,
  siteField,
  type Field,
  type RawBlock,
  type RawContent,
  type Shape,
  type SiteDef,
} from "./schema.js";

/**
 * Moving a page between sites: Export page writes its blocks, the source's site settings and the photos they use
 * into one file; Import page reads it into another site whose schema has the same block types, e.g. two sites
 * built on the shared template blocks.
 */

export const TRANSFER_FORMAT = "site-editor/page";

export interface PageTransfer {
  format: typeof TRANSFER_FORMAT;
  version: 1;
  /** The site it came from. */
  from: string;
  /** The page, with its own settings (such as its colour set) when the source has page fields. */
  page: { key: string; label: string; settings?: Record<string, unknown>; blocks: RawBlock[] };
  /** The source's site settings: its theme, sides, name… */
  site: Record<string, unknown>;
  /** Photos by the path the content uses, as data URLs. */
  assets: Record<string, string>;
}

export interface ImportPlan {
  from: string;
  label: string;
  /** Block types this site doesn't have; their blocks are left out. */
  unknownTypes: string[];
  /** The blocks this site knows, with fresh ids, normalized to this site's fields. */
  blocks: RawBlock[];
  /** The source's settings this site also has, normalized. */
  site: Record<string, unknown>;
  /** The page's own settings, normalized to this site's page fields; null when either site has none. */
  settings: Record<string, unknown> | null;
}

/** Paths of the photos (image fields) in a value, e.g. "/images/a.webp". Data URLs and other sites' files are skipped. */
function collectImages(field: Field, value: unknown, out: Set<string>) {
  if (field.kind === "image") {
    if (isRecord(value) && typeof value.src === "string" && value.src.startsWith("/")) out.add(value.src);
  } else if (field.kind === "object" && isRecord(value)) {
    for (const [key, child] of Object.entries(field.shape as Shape)) collectImages(child, value[key], out);
  } else if (field.kind === "list" && Array.isArray(value)) {
    for (const entry of value) collectImages(field.item as Field, entry, out);
  }
}

/** The photos a page's blocks and the site settings use. */
export function transferImages(def: SiteDef, content: RawContent, page: string): string[] {
  const found = new Set<string>();
  for (const entry of content.pages[page]?.blocks ?? []) {
    const field = blockField(def, entry.type);
    if (field) collectImages(field, entry.data, found);
  }
  collectImages(siteField(def), content.site, found);
  return [...found];
}

export function buildTransfer(def: SiteDef, content: RawContent, page: string, assets: Record<string, string>): PageTransfer {
  return {
    format: TRANSFER_FORMAT,
    version: 1,
    from: def.name,
    page: {
      key: page,
      label: findPage(def, content, page)?.label ?? page,
      ...(content.pages[page]?.settings ? { settings: content.pages[page].settings } : {}),
      blocks: content.pages[page]?.blocks ?? [],
    },
    site: content.site,
    assets,
  };
}

/** Checks a parsed file is an exported page. Throws an Error saying what's wrong. */
export function readTransfer(raw: unknown): PageTransfer {
  if (!isRecord(raw) || raw.format !== TRANSFER_FORMAT) throw new Error("That file isn't a page exported from Site Editor.");
  if (raw.version !== 1) throw new Error("That file comes from a newer Site Editor.");
  const page = raw.page;
  if (!isRecord(page) || !Array.isArray(page.blocks)) throw new Error("That file has no page in it.");
  const blocks = page.blocks.filter((entry): entry is RawBlock => isRecord(entry) && typeof entry.type === "string");
  return {
    format: TRANSFER_FORMAT,
    version: 1,
    from: typeof raw.from === "string" ? raw.from : "another site",
    page: { key: String(page.key ?? ""), label: String(page.label ?? "Page"), ...(isRecord(page.settings) ? { settings: page.settings } : {}), blocks },
    site: isRecord(raw.site) ? raw.site : {},
    assets: isRecord(raw.assets) ? (Object.fromEntries(Object.entries(raw.assets).filter(([, value]) => typeof value === "string")) as Record<string, string>) : {},
  };
}

/** What importing a page would bring into this site. */
export function planImport(def: SiteDef, transfer: PageTransfer): ImportPlan {
  const unknownTypes = [...new Set(transfer.page.blocks.map((entry) => entry.type).filter((type) => !def.blocks[type]))];
  const blocks = transfer.page.blocks
    .filter((entry) => def.blocks[entry.type])
    .map((entry) => ({
      id: newId(),
      type: entry.type,
      data: normalizeValue(blockField(def, entry.type)!, entry.data) as RawBlock["data"],
      ...(isFigmaOnly(entry) ? { figmaOnly: true as const } : {}),
    }));
  const site = Object.fromEntries(
    Object.entries(def.site)
      .filter(([key]) => key in transfer.site)
      .map(([key, field]) => [key, normalizeValue(field, transfer.site[key])]),
  );
  const settings = hasPageFields(def) && transfer.page.settings ? (normalizeValue(pageField(def), transfer.page.settings) as Record<string, unknown>) : null;
  return { from: transfer.from, label: transfer.page.label, unknownTypes, blocks, site, settings };
}

/**
 * The draft with an import applied: the blocks replace the page's or follow them, and the settings optionally
 * replace this site's. Replacing the page brings its own settings (its colour set) too; adding to it keeps the page's.
 */
export function applyImport(content: RawContent, page: string, plan: ImportPlan, options: { mode: "replace" | "append"; site: boolean }): RawContent {
  const current = content.pages[page]?.blocks ?? [];
  const replace = options.mode === "replace";
  return {
    ...content,
    site: options.site ? { ...content.site, ...plan.site } : content.site,
    pages: {
      ...content.pages,
      [page]: {
        ...content.pages[page],
        ...(replace && plan.settings ? { settings: plan.settings } : {}),
        blocks: replace ? plan.blocks : [...current, ...plan.blocks],
      },
    },
  };
}
