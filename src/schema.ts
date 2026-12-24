/**
 * Field definitions describe a site's content. The editor builds its forms and defaults from them, and the site
 * gets its TypeScript types from them, so the two can't drift apart.
 */

import { findFont } from "./fonts.js";

export interface ImageValue {
  src: string;
  alt: string;
}

interface FieldBase {
  /** Shown above the input in the editor. */
  label?: string;
  /** A hint shown under the label. */
  help?: string;
  /**
   * The field can be removed from the page entirely, which stores null. Set it with `f.optional()`, so the
   * field's type includes null and the site's component has to handle a removed part.
   */
  optional?: boolean;
}

export interface TextField extends FieldBase {
  kind: "text";
  default?: string;
  placeholder?: string;
}

export interface TextareaField extends FieldBase {
  kind: "textarea";
  default?: string;
  placeholder?: string;
}

export interface UrlField extends FieldBase {
  kind: "url";
  default?: string;
  placeholder?: string;
  /** MIME types that can be uploaded into this field, e.g. "application/pdf". Omit for a plain link. */
  accept?: string;
}

export interface SelectOption<V extends string = string> {
  value: V;
  label: string;
}

export interface SelectField<V extends string = string> extends FieldBase {
  kind: "select";
  options: readonly SelectOption<V>[];
  default?: V;
}

export interface BooleanField extends FieldBase {
  kind: "boolean";
  default?: boolean;
}

export interface ImageField extends FieldBase {
  kind: "image";
}

export interface ColorField extends FieldBase {
  kind: "color";
  /** A hex colour, "#rrggbb". */
  default?: string;
}

export interface FontField extends FieldBase {
  kind: "font";
  /** A family from the font list (FONTS), or "" with `none`. */
  default?: string;
  /** Lets the font be left unset, shown as this, e.g. "Same as headings". Unset is "". */
  none?: string;
}

/** A colour picked from a palette by name, so changing the palette changes everything that uses it. */
export interface SwatchField extends FieldBase {
  kind: "swatch";
  /**
   * Where the palette is, e.g. "palette". In the site settings it's looked for beside the swatch first, then in
   * each enclosing object out to the site fields, so a list of colour sets can each hold their own palette.
   */
  palette: string;
  /** The name of the swatch it starts as. */
  default?: string;
}

/** One entry of a list in the site settings, picked by its name (e.g. a colour set); "" picks none. */
export interface PickField extends FieldBase {
  kind: "pick";
  /** Where the list is, from the site fields, e.g. "colorSets". Its entries are objects with a `name`. */
  from: string;
  /** What picking none means, e.g. "The page's colours". */
  none?: string;
  default?: string;
}

export interface ListField<I extends Field = Field> extends FieldBase {
  kind: "list";
  item: I;
  /** The items a new site starts with. */
  default?: readonly unknown[];
  /** What one item is called, e.g. "Paper". */
  itemLabel?: string;
  /** The item field used as an item's name in the editor, e.g. "title". */
  labelField?: string;
}

export interface ObjectField<S extends Shape = Shape> extends FieldBase {
  kind: "object";
  shape: S;
}

export type Shape = { readonly [key: string]: Field };

export type Field =
  | TextField
  | TextareaField
  | UrlField
  | SelectField
  | BooleanField
  | ImageField
  | ColorField
  | FontField
  | SwatchField
  | PickField
  | ListField<any>
  | ObjectField<any>;

/** The value type a field holds: null too when the field is optional, which means it was removed. */
export type Infer<F> = F extends { optional: true } ? Present<F> | null : Present<F>;

type Present<F> = F extends { kind: "text" | "textarea" | "url" | "color" | "font" | "swatch" | "pick" }
  ? string
  : F extends SelectField<infer V>
    ? V
    : F extends BooleanField
      ? boolean
      : F extends ImageField
        ? ImageValue
        : F extends ListField<infer I>
          ? Infer<I>[]
          : F extends ObjectField<infer S>
            ? InferShape<S>
            : never;

export type InferShape<S> = { -readonly [K in keyof S]: Infer<S[K]> };

type Options<F> = Omit<F, "kind" | "optional">;
type SelectRest<V extends string> = Omit<SelectField<V>, "kind" | "options" | "optional">;

function select<const V extends string>(options: readonly SelectOption<V>[], rest?: SelectRest<V>): SelectField<V>;
function select<const V extends string>(options: readonly V[], rest?: SelectRest<V>): SelectField<V>;
function select(options: readonly (string | SelectOption)[], rest: SelectRest<string> = {}): SelectField {
  const list = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option));
  return { kind: "select", options: list, ...rest };
}

/**
 * Field builders. Every field always holds a value: text defaults to "", lists to [], images to an empty src.
 * Wrap a field in `f.optional()` to let editors remove it from the page and add it back.
 */
export const f = {
  text: (options: Options<TextField> = {}): TextField => ({ kind: "text", ...options }),
  textarea: (options: Options<TextareaField> = {}): TextareaField => ({ kind: "textarea", ...options }),
  url: (options: Options<UrlField> = {}): UrlField => ({ kind: "url", ...options }),
  boolean: (options: Options<BooleanField> = {}): BooleanField => ({ kind: "boolean", ...options }),
  image: (options: Options<ImageField> = {}): ImageField => ({ kind: "image", ...options }),
  /** A colour, with a picker and its hex code. */
  color: (options: Options<ColorField> = {}): ColorField => ({ kind: "color", ...options }),
  /** A font from the list of free fonts (FONTS); the site loads it with `themeStyle()`. */
  font: (options: Options<FontField> = {}): FontField => ({ kind: "font", ...options }),
  /** A colour chosen from the palette at `palette` by name, e.g. a theme's text colour. */
  swatch: (options: Omit<SwatchField, "kind" | "optional" | "palette"> & { palette?: string } = {}): SwatchField => ({
    kind: "swatch",
    palette: "palette",
    ...options,
  }),
  /** An entry of the list at `from` in the site settings, by name, e.g. a colour set; "" means none (`none` says what that does). */
  pick: (options: Omit<PickField, "kind" | "optional">): PickField => ({ kind: "pick", ...options }),
  /** A brand palette: named colours that `f.swatch()` fields pick from. */
  palette: (
    swatches: readonly { name: string; color: string }[] = [],
    rest: Omit<ListField, "kind" | "item" | "optional" | "default"> = {},
  ) =>
    ({
      kind: "list",
      item: { kind: "object", shape: { name: { kind: "text", label: "Name", default: "Colour" }, color: { kind: "color", label: "Colour" } } },
      label: "Palette",
      itemLabel: "Colour",
      labelField: "name",
      help: "Your brand's colours. Renaming one updates everything that uses it.",
      default: swatches,
      ...rest,
    }) as ListField<ObjectField<{ name: TextField; color: ColorField }>>,
  select,
  list<I extends Field>(item: I, rest: Omit<ListField<I>, "kind" | "item" | "optional"> = {}): ListField<I> {
    return { kind: "list", item, ...rest };
  },
  object<const S extends Shape>(shape: S, rest: Omit<ObjectField<S>, "kind" | "shape" | "optional"> = {}): ObjectField<S> {
    return { kind: "object", shape, ...rest };
  },
  /**
   * A part editors can remove from the page and add back, such as a badge or a subtitle. A removed part holds
   * null; adding it back starts from the field's default. The component should render nothing for null.
   */
  optional: <F extends Field>(field: F): F & { optional: true } => ({ ...field, optional: true }),
};

// ---------------------------------------------------------------------------
// Blocks, pages and sites
// ---------------------------------------------------------------------------

export interface BlockDef<S extends Shape = Shape> {
  /** Name shown in the editor, e.g. "Papers". */
  label: string;
  /** One line shown in the Add menu. */
  description?: string;
  fields: S;
  /** Field shown after the label in the page outline, e.g. "heading". */
  labelField?: string;
  /** Starting values for a newly added block, over the fields' defaults. */
  initial?: Partial<InferShape<S>>;
}

export const block = <const S extends Shape>(def: BlockDef<S>): BlockDef<S> => def;

export interface PageDef {
  label: string;
  /** The page's route, e.g. "/" or "/about". */
  path: string;
}

export interface SiteDef<
  SS extends Shape = Shape,
  B extends Record<string, BlockDef<any>> = Record<string, BlockDef<any>>,
  P extends Record<string, PageDef> = Record<string, PageDef>,
> {
  /** Shown in the editor and sign-in email. */
  name: string;
  /** Repo-relative path of the content file. */
  contentFile: string;
  /** Repo-relative folder under public/ that uploads are committed to. */
  uploadsDir: string;
  /** Fields shared by every page: name, contact details, menu links. */
  site: SS;
  blocks: B;
  /** The site's pages; with `editablePages`, the list a new site starts with. */
  pages: P;
  /**
   * The pages live in the content file, each with its name and address, so Site Editor can add, rename, reorder
   * and delete them. The site then finds its pages with `pageList()` and `pageForPath()`, not `pages`.
   */
  editablePages?: boolean;
  /**
   * Fields every page has, such as its colour set. They're kept on the page (`settings`), edited at the top of the
   * page's panel, and handed to the site's layout as `page`.
   */
  pageFields?: Shape;
}

export function defineSite<
  const SS extends Shape,
  const B extends Record<string, BlockDef<any>>,
  const P extends Record<string, PageDef>,
  const E extends boolean = false,
  const PF extends Shape = {},
>(
  def: Omit<SiteDef<SS, B, P>, "contentFile" | "uploadsDir" | "editablePages" | "pageFields"> & {
    contentFile?: string;
    uploadsDir?: string;
    editablePages?: E;
    pageFields?: PF;
  },
): SiteDef<SS, B, P> & { editablePages: E; pageFields: PF } {
  const uploadsDir = (def.uploadsDir ?? "public/uploads").replace(/\/+$/, "");
  if (!uploadsDir.startsWith("public/")) throw new Error(`uploadsDir must be inside public/, got "${uploadsDir}"`);
  return {
    ...def,
    contentFile: def.contentFile ?? "content.json",
    uploadsDir,
    editablePages: (def.editablePages ?? false) as E,
    pageFields: (def.pageFields ?? {}) as PF,
  };
}

/** The URL path uploads are served from, e.g. "public/uploads" → "/uploads". */
export const publicUploadsPath = (site: Pick<SiteDef, "uploadsDir">) => site.uploadsDir.replace(/^public/, "");

// ---------------------------------------------------------------------------
// Content types
// ---------------------------------------------------------------------------

export type SiteData<D extends SiteDef> = InferShape<D["site"]>;
export type BlockType<D extends SiteDef> = keyof D["blocks"] & string;
export type BlockData<D extends SiteDef, T extends BlockType<D>> = InferShape<D["blocks"][T]["fields"]>;
export type BlockOf<D extends SiteDef, T extends BlockType<D> = BlockType<D>> = {
  [K in T]: { id: string; type: K; data: BlockData<D, K>; figmaOnly?: true };
}[T];

/** A page's own settings, from the site's `pageFields`. */
export type PageSettings<D extends SiteDef> = D extends { pageFields: infer PF extends Shape } ? InferShape<PF> : Record<string, never>;

/** A page in the content of a site with `editablePages`: its name and address with its settings and blocks. */
export interface EditablePage<D extends SiteDef> {
  label: string;
  path: string;
  settings: PageSettings<D>;
  blocks: BlockOf<D>[];
}

export interface Content<D extends SiteDef> {
  site: SiteData<D>;
  pages: D extends { editablePages: true }
    ? Record<string, EditablePage<D>>
    : { [P in keyof D["pages"]]: { settings: PageSettings<D>; blocks: BlockOf<D>[] } };
}

/** Props every block component receives. */
export interface BlockProps<D extends SiteDef, T extends BlockType<D>> {
  /** The block's unique id; handy for element ids. */
  id: string;
  data: BlockData<D, T>;
  site: SiteData<D>;
}

/** Content as the editor handles it, without the site's types. */
export interface RawBlock {
  id: string;
  type: string;
  data: Record<string, unknown>;
  /**
   * Only in Figma copies: left out of the site (and the editor's preview); Copy for Figma puts it below the page,
   * with a gap, as a frame of its own. For notes that go with a page, such as a storyboard of motion it will have.
   */
  figmaOnly?: true;
}

/** Whether a block is only in Figma copies, not on the site. */
export const isFigmaOnly = (entry: { figmaOnly?: unknown }) => entry.figmaOnly === true;

export interface RawPage {
  blocks: RawBlock[];
  /** With `editablePages`: the page's name and address. */
  label?: string;
  path?: string;
  /** The page's own settings, from the site's `pageFields`. */
  settings?: Record<string, unknown>;
  /** With `editablePages`: kept in the content and the editor (Pages → Archived), but not on the site. */
  archived?: true;
  /**
   * With `editablePages`: being worked on (an option, a draft), in the editor, its Preview and Copy for Figma (Pages →
   * In development), but not on the site. Never set with `archived`.
   */
  development?: true;
  /**
   * With `editablePages`: what this version of the page is called among its options, e.g. "Chapters". Pages that
   * share an address are one page's options: the one on the site, if there is one, and those in development or
   * archived. They share the page's name (`label`) too; this tells them apart.
   */
  option?: string;
}

export interface RawContent {
  site: Record<string, unknown>;
  pages: Record<string, RawPage>;
}

// ---------------------------------------------------------------------------
// Defaults and normalizing
// ---------------------------------------------------------------------------

const HEX = /^#[0-9a-f]{6}$/i;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const UNSAFE_URL = /^\s*(javascript|vbscript|data):/i;
const BLOCK_ID = /^[A-Za-z0-9_-]{1,64}$/;

export const newId = () => `b${Math.random().toString(36).slice(2, 10)}`;

export function defaultValue(field: Field): unknown {
  switch (field.kind) {
    case "text":
    case "textarea":
    case "url":
      return field.default ?? "";
    case "select":
      return field.default ?? field.options[0]?.value ?? "";
    case "boolean":
      return field.default ?? false;
    case "image":
      return { src: "", alt: "" };
    case "color":
      return field.default ?? "#000000";
    case "font":
      return field.default ?? (field.none !== undefined ? "" : "Inter");
    case "swatch":
    case "pick":
      return field.default ?? "";
    case "list":
      return field.default ? structuredClone(field.default) : [];
    case "object":
      return Object.fromEntries(Object.entries(field.shape as Shape).map(([key, child]) => [key, defaultValue(child)]));
  }
}

/**
 * Coerces a value to its field's shape: wrong types become the default, missing keys are filled in, and links
 * that could run script are cleared. Optional fields keep null, which means the part was removed. Keys the field doesn't know are kept, so content written for a newer
 * version of the site survives an older editor.
 */
export function normalizeValue(field: Field, value: unknown): unknown {
  // A removed part. A missing key still gets the default, so a field a site adds later shows up.
  if (field.optional && value === null) return null;
  switch (field.kind) {
    case "text":
    case "textarea":
      return typeof value === "string" ? value : defaultValue(field);
    case "url":
      return typeof value === "string" ? (UNSAFE_URL.test(value) ? "" : value) : defaultValue(field);
    case "select":
      return field.options.some((option) => option.value === value) ? value : defaultValue(field);
    case "boolean":
      return typeof value === "boolean" ? value : defaultValue(field);
    case "image": {
      const image = isRecord(value) ? value : {};
      return {
        ...image,
        src: typeof image.src === "string" && !UNSAFE_URL.test(image.src) ? image.src : "",
        alt: typeof image.alt === "string" ? image.alt : "",
      };
    }
    case "color":
      return typeof value === "string" && HEX.test(value) ? value.toLowerCase() : defaultValue(field);
    case "font":
      return typeof value === "string" && (findFont(value) || (value === "" && field.none !== undefined)) ? value : defaultValue(field);
    case "swatch":
    case "pick":
      return typeof value === "string" ? value : defaultValue(field);
    case "list":
      return Array.isArray(value) ? value.map((entry) => normalizeValue(field.item as Field, entry)) : defaultValue(field);
    case "object": {
      const object = isRecord(value) ? value : {};
      const out: Record<string, unknown> = { ...object };
      for (const [key, child] of Object.entries(field.shape as Shape)) out[key] = normalizeValue(child, object[key]);
      return out;
    }
  }
}

export const siteField = (def: SiteDef): ObjectField => ({ kind: "object", shape: def.site, label: "Site settings" });

/** The fields every page has (`pageFields`), as one object field. */
export const pageField = (def: SiteDef): ObjectField => ({ kind: "object", shape: def.pageFields ?? {}, label: "Page settings" });

export const hasPageFields = (def: SiteDef) => Object.keys(def.pageFields ?? {}).length > 0;

export const blockField = (def: SiteDef, type: string): ObjectField | null => {
  const blockDef = def.blocks[type];
  return blockDef ? { kind: "object", shape: blockDef.fields, label: blockDef.label } : null;
};

export function newBlock(def: SiteDef, type: string): RawBlock {
  const field = blockField(def, type);
  if (!field) throw new Error(`Unknown block type "${type}"`);
  const initial = def.blocks[type]?.initial ?? {};
  const data = normalizeValue(field, { ...(defaultValue(field) as object), ...structuredClone(initial) });
  return { id: newId(), type, data: data as Record<string, unknown> };
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

/** A page key: starts with a letter, so object order (the page order) is kept. */
export const PAGE_KEY = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
/** Addresses Site Editor and Next use, which a page can't have. */
const RESERVED_PATHS = /^\/(edit|api|_next)(\/|$)/;

/**
 * Cleans a page address: lowercase, words joined by hyphens, one leading slash, none at the end, e.g.
 * "Landing / Split Hero" → "/landing/split-hero". Null if nothing is left or it's one Site Editor uses.
 */
export function normalizePath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const segments = value
    .toLowerCase()
    .split("/")
    .map((segment) => segment.trim().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, ""))
    .filter(Boolean);
  const path = `/${segments.join("/")}`;
  return value.trim() === "" || RESERVED_PATHS.test(path) ? null : path;
}

export interface PageEntry {
  key: string;
  label: string;
  path: string;
  /** Set (true) on an archived page: in the editor's list, not on the site. */
  archived?: true;
  /** Set (true) on a page in development: in the editor, its Preview and Copy for Figma, not on the site. */
  development?: true;
  /** The option's name, on a page that's one of its address's options, e.g. "Chapters". */
  option?: string;
}

/** A page's full name, its option's after its own: "About · Chapters", or "About". For frames, files and notices. */
export const pageName = (page: { label: string; option?: string }) => (page.option ? `${page.label} · ${page.option}` : page.label);

/** What an option is called among the page's options: its option name, or else the page's name. */
export const optionName = (page: { label: string; option?: string }) => page.option ?? page.label;

/**
 * One page with its options: the versions that share its address. `head` stands for the page: the one on the site,
 * else the first in development, else the first archived. `options` are the rest in development, `archived` the
 * rest archived, in the content's order.
 */
export interface PageOptions {
  path: string;
  head: PageEntry;
  options: PageEntry[];
  archived: PageEntry[];
}

const entryGroup = (entry: PageEntry): PageGroup => (entry.archived ? "archived" : entry.development ? "development" : "site");
const RANK: Record<PageGroup, number> = { site: 0, development: 1, archived: 2 };

/**
 * The editor's list of pages from `pageList(…, { withDevelopment: true, withArchived: true })`: one entry per
 * address, with its options, in the order of the versions that stand for them. Which list a page is in (on the
 * site, in development, archived) is its head's.
 */
export function pageOptions(entries: readonly PageEntry[]): PageOptions[] {
  const byPath = new Map<string, PageEntry[]>();
  for (const entry of entries) byPath.set(entry.path, [...(byPath.get(entry.path) ?? []), entry]);
  const groups = [...byPath.entries()].map(([path, members]) => {
    const head = members.reduce((best, entry) => (RANK[entryGroup(entry)] < RANK[entryGroup(best)] ? entry : best));
    const rest = members.filter((entry) => entry !== head);
    return { path, head, options: rest.filter((entry) => !entry.archived), archived: rest.filter((entry) => entry.archived) };
  });
  const order = new Map(entries.map((entry, index) => [entry.key, index]));
  return groups.sort((a, b) => order.get(a.head.key)! - order.get(b.head.key)!);
}

/** Whether a page in the content is archived (with `editablePages`). */
export const isArchived = (page: unknown) => isRecord(page) && page.archived === true;

/** Whether a page in the content is in development (with `editablePages`): not archived, not on the site. */
export const isInDevelopment = (page: unknown) => isRecord(page) && page.development === true && page.archived !== true;

/** Whether a page in the content is on the site: neither in development nor archived. */
export const isOnSite = (page: unknown) => !isArchived(page) && !isInDevelopment(page);

/** Which of the editor's three lists a page is in. */
export type PageGroup = "site" | "development" | "archived";
export const pageGroup = (page: unknown): PageGroup => (isArchived(page) ? "archived" : isInDevelopment(page) ? "development" : "site");

/**
 * The site's pages in order: from the content with `editablePages`, else from the schema. Pages in development and
 * archived ones aren't on the site, so they're left out unless `withDevelopment` / `withArchived` (the editor's
 * list, where they're marked `development` / `archived`).
 */
export function pageList(
  def: SiteDef,
  content: { pages: Record<string, unknown> } | null | undefined,
  { withArchived = false, withDevelopment = false } = {},
): PageEntry[] {
  if (def.editablePages && content && Object.keys(content.pages).length) {
    return Object.entries(content.pages).flatMap(([key, page]) => {
      const group = pageGroup(page);
      if ((group === "archived" && !withArchived) || (group === "development" && !withDevelopment)) return [];
      const entry = isRecord(page) ? page : {};
      return [
        {
          key,
          label: typeof entry.label === "string" ? entry.label : (def.pages[key]?.label ?? key),
          path: typeof entry.path === "string" ? entry.path : (def.pages[key]?.path ?? `/${key}`),
          ...(group === "archived" ? { archived: true as const } : group === "development" ? { development: true as const } : {}),
          ...(typeof entry.option === "string" && entry.option.trim() ? { option: entry.option } : {}),
        },
      ];
    });
  }
  return Object.entries(def.pages).map(([key, page]) => ({ key, label: page.label, path: page.path }));
}

/** One page's entry, wherever it is (on the site, in development or archived), or undefined if there's none. */
export const findPage = (def: SiteDef, content: { pages: Record<string, unknown> } | null | undefined, key: string) =>
  pageList(def, content, { withArchived: true, withDevelopment: true }).find((entry) => entry.key === key);

/**
 * The key of the page at an address on the site, e.g. "/" → "home". Archived pages and pages in development have
 * none, except with `withDevelopment` (the editor's Preview, where links between pages in development work): a page
 * on the site keeps its address over one in development there.
 */
export function pageForPath(def: SiteDef, content: { pages: Record<string, unknown> } | null | undefined, path: string, { withDevelopment = false } = {}) {
  const onSite = pageList(def, content).find((entry) => entry.path === path)?.key;
  if (onSite || !withDevelopment) return onSite;
  return pageList(def, content, { withDevelopment: true }).find((entry) => entry.development && entry.path === path)?.key;
}

/** A page key made from a name, unique among `taken`, e.g. "Home option 7" → "homeOption7". */
export function pageKeyFor(label: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const words = label.normalize("NFKD").replace(/[^A-Za-z0-9 ]+/g, " ").trim().split(/\s+/).filter(Boolean);
  let base = words.map((word, index) => (index === 0 ? word.toLowerCase() : word[0]!.toUpperCase() + word.slice(1).toLowerCase())).join("");
  if (!/^[A-Za-z]/.test(base)) base = `page${base}`;
  base = base.slice(0, 48);
  let key = base;
  for (let n = 2; used.has(key); n++) key = `${base}${n}`;
  return key;
}

/** Makes raw JSON safe for the editor and the site: every page and block has the shape its fields describe. */
export function normalizeContent(def: SiteDef, raw: unknown): RawContent {
  const root = isRecord(raw) ? raw : {};
  const pagesIn = isRecord(root.pages) ? root.pages : {};
  const pages: Record<string, RawPage> = {};
  // With editable pages the content's list is the site's, once it has one; else the schema's.
  const keys = def.editablePages && Object.keys(pagesIn).some((key) => PAGE_KEY.test(key)) ? Object.keys(pagesIn).filter((key) => PAGE_KEY.test(key)) : Object.keys(def.pages);
  const paths = new Set<string>();
  for (const key of keys) {
    const page = isRecord(pagesIn[key]) ? pagesIn[key] : {};
    const blocks = Array.isArray(page.blocks) ? page.blocks.filter(isRecord) : [];
    const seen = new Set<string>();
    pages[key] = {
      ...page,
      ...(hasPageFields(def) ? { settings: normalizeValue(pageField(def), page.settings) as Record<string, unknown> } : {}),
      blocks: blocks.map((entry) => {
        let id = typeof entry.id === "string" && BLOCK_ID.test(entry.id) ? entry.id : newId();
        while (seen.has(id)) id = newId();
        seen.add(id);
        const type = typeof entry.type === "string" ? entry.type : "unknown";
        const field = blockField(def, type);
        const data = field ? normalizeValue(field, entry.data) : isRecord(entry.data) ? entry.data : {};
        const { figmaOnly: _figmaOnly, ...rest } = entry;
        return { ...rest, id, type, data: data as Record<string, unknown>, ...(isFigmaOnly(entry) ? { figmaOnly: true as const } : {}) };
      }),
    };
    if (def.editablePages) {
      // Every page gets a name and a unique address; a clash gets a number on the end. A page in development or an
      // archived one isn't on the site, so it keeps its address without taking it from a page that is: sharing one
      // makes it one of that page's options (putting it on the site swaps it for the one there).
      const label = typeof page.label === "string" && page.label.trim() ? page.label : (def.pages[key]?.label ?? key);
      const wanted = normalizePath(page.path) ?? normalizePath(def.pages[key]?.path) ?? (def.pages[key]?.path === "/" ? "/" : `/${key.toLowerCase()}`);
      const group = pageGroup(page);
      let path = wanted;
      if (group === "site") {
        for (let n = 2; paths.has(path); n++) path = `${wanted === "/" ? "/page" : wanted}-${n}`;
        paths.add(path);
      }
      const option = typeof page.option === "string" && page.option.trim() ? page.option.trim() : null;
      const { label: _label, path: _path, archived: _archived, development: _development, option: _option, ...rest } = pages[key]!;
      pages[key] = {
        label,
        path,
        ...(option ? { option } : {}),
        ...rest,
        ...(group === "archived" ? { archived: true as const } : group === "development" ? { development: true as const } : {}),
      };
    }
  }
  return { ...root, site: normalizeValue(siteField(def), root.site) as Record<string, unknown>, pages };
}

/** Normalizes raw JSON and types it with the site's fields. Use it where the site loads its content file. */
export function parseContent<D extends SiteDef>(def: D, raw: unknown): Content<D> {
  return normalizeContent(def, raw) as unknown as Content<D>;
}

// ---------------------------------------------------------------------------
// Walking fields
// ---------------------------------------------------------------------------

export type Seg = string | number;

const IMAGE_PARTS: Record<string, Field> = { src: { kind: "url" }, alt: { kind: "text" } };

/** The field at a path inside another field, or null when the path doesn't fit the field. */
export function fieldAtPath(root: Field, path: readonly Seg[]): Field | null {
  let current: Field | undefined = root;
  for (const seg of path) {
    if (!current) return null;
    if (current.kind === "object" && typeof seg === "string") current = (current.shape as Shape)[seg];
    else if (current.kind === "list" && typeof seg === "number") current = current.item as Field;
    else if (current.kind === "image" && typeof seg === "string") current = IMAGE_PARTS[seg];
    else return null;
  }
  return current ?? null;
}

const humanize = (key: string) => {
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** A field's name in the editor: its label, else its key in words ("authorNames" → "Author names"). */
export const fieldLabel = (field: Field, key: Seg | undefined) => field.label ?? (typeof key === "string" ? humanize(key) : "Text");

const truncate = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** A list item's name: its label field or its own text, else "Paper 2". */
export function itemLabel(list: ListField, value: unknown, index: number): string {
  let named = "";
  if (typeof value === "string") named = value;
  else if (list.labelField && isRecord(value) && typeof value[list.labelField] === "string") {
    named = value[list.labelField] as string;
  }
  named = named.trim();
  return named ? truncate(named, 48) : `${list.itemLabel ?? "Item"} ${index + 1}`;
}
