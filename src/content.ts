import {
  blockField,
  defaultValue,
  fieldAtPath,
  fieldLabel,
  isOnSite,
  isRecord,
  itemLabel,
  newId,
  normalizePath,
  pageField,
  pageGroup,
  pageKeyFor,
  pageOptions,
  siteField,
  type Field,
  type ListField,
  type PageEntry,
  type RawBlock,
  type PageGroup,
  type RawContent,
  type RawPage,
  type Seg,
  type Shape,
  type SiteDef,
} from "./schema.js";

/**
 * Something on a page the editor can point at: a block (`{ root: blockId, path: [] }`), a value inside it
 * (`{ root: blockId, path: ["items", 0, "title"] }`), the shared site fields (`{ root: SITE_ROOT, path }`), or the
 * open page's own settings (`{ root: PAGE_ROOT, path }`).
 */
export interface Target {
  root: string;
  path: Seg[];
}

/** Root of targets in the site-wide fields. Can't clash with a block id, which never contains "@". */
export const SITE_ROOT = "@site";

/** Root of targets in the open page's settings (`pageFields`). Never selected: they're edited in the page's panel. */
export const PAGE_ROOT = "@page";

export function parsePath(text: string): Seg[] {
  if (!text || text === ".") return [];
  return text.split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part));
}

export const formatPath = (path: readonly Seg[]) => path.join(".");

export const targetKey = (target: Target) => `${target.root}:${formatPath(target.path)}`;

export const sameTarget = (a: Target | null | undefined, b: Target | null | undefined) =>
  !!a && !!b && a.root === b.root && a.path.length === b.path.length && a.path.every((seg, i) => seg === b.path[i]);

export const isSiteTarget = (target: Target) => target.root === SITE_ROOT;
export const isPageTarget = (target: Target) => target.root === PAGE_ROOT;
export const isBlockTarget = (target: Target) => target.root !== SITE_ROOT && target.root !== PAGE_ROOT && target.path.length === 0;
export const isItemTarget = (target: Target) => typeof target.path[target.path.length - 1] === "number";

/** Targets that can be selected on the page: blocks, list items and the site fields as a whole. */
export const isSelectable = (target: Target) =>
  !isPageTarget(target) && (isBlockTarget(target) || isItemTarget(target) || (isSiteTarget(target) && target.path.length === 0));

// ---------------------------------------------------------------------------
// Immutable paths
// ---------------------------------------------------------------------------

export function getIn(value: unknown, path: readonly Seg[]): unknown {
  let current = value;
  for (const seg of path) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string | number, unknown>)[seg];
  }
  return current;
}

/** Returns a copy with the value at `path` replaced, copying only the objects along the path. */
export function setIn<T>(value: T, path: readonly Seg[], next: unknown): T {
  if (path.length === 0) return next as T;
  const [head, ...rest] = path;
  const copy = (Array.isArray(value) ? [...value] : { ...(value as object) }) as Record<string | number, unknown>;
  copy[head as string | number] = setIn((value as Record<string | number, unknown> | undefined)?.[head as string | number], rest, next);
  return copy as T;
}

const updateIn = <T>(value: T, path: readonly Seg[], update: (current: unknown) => unknown): T =>
  setIn(value, path, update(getIn(value, path)));

// ---------------------------------------------------------------------------
// Pages, for sites with editable pages. Each edit returns new content, so the draft keeps it for Undo.
// ---------------------------------------------------------------------------

/** The pages at an address: one page's options (the one on the site, those in development, archived ones). */
const optionKeys = (content: RawContent, path: string | undefined) => Object.keys(content.pages).filter((key) => content.pages[key]!.path === path);

/**
 * What's wrong with a page's name and address, or null. `key` is the page being changed, null for a new one. An
 * address another page has, on the site or not, is that page's: a new version of it is added as one of its options.
 */
export function pageProblem(content: RawContent, key: string | null, label: string, path: string): string | null {
  if (!label.trim()) return "Give the page a name.";
  const clean = normalizePath(path);
  if (!clean) return "Give the page an address, like /about. (/edit and /api are Site Editor's.)";
  const own = key === null ? [] : optionKeys(content, content.pages[key]?.path);
  const clash = Object.entries(content.pages).filter(([other, page]) => !own.includes(other) && page.path === clean);
  if (!clash.length) return null;
  const [other, page] = clash.find(([, entry]) => isOnSite(entry)) ?? clash[0]!;
  const name = page.label ?? other;
  return key === null ? `${name} is already at ${clean}. To try another version of it, add an option to it.` : `${name} is already at ${clean}.`;
}

/** What's wrong with an option's name, or null: one is needed, and the page's other options have theirs. */
export function optionProblem(content: RawContent, key: string | null, of: string, option: string): string | null {
  const name = option.trim();
  if (!name) return "Give the option a name.";
  const taken = optionKeys(content, content.pages[of]?.path).some((other) => other !== key && (content.pages[other]!.option ?? content.pages[other]!.label)?.trim() === name);
  return taken ? `${content.pages[of]?.label ?? of} already has an option called ${name}.` : null;
}

/**
 * Adds a page at the end, blank or with a copy of another page's sections, on the site or (`development`) in
 * development. Returns the content and the new key.
 */
export function addPage(content: RawContent, page: { label: string; path: string; from?: string | null; development?: boolean }): { content: RawContent; key: string } {
  const key = pageKeyFor(page.label, Object.keys(content.pages));
  const path = normalizePath(page.path) ?? `/${key.toLowerCase()}`;
  const entry = { label: page.label.trim(), path, ...copied(content, page.from), ...(page.development ? { development: true as const } : {}) };
  return { content: { ...content, pages: { ...content.pages, [key]: entry } }, key };
}

/** A page's sections with fresh ids and its settings, to start another from; none from a blank page. */
function copied(content: RawContent, from: string | null | undefined): Pick<RawPage, "blocks" | "settings"> {
  const blocks = from ? pageBlocks(content, from).map((entry) => ({ ...structuredClone(entry), id: newId() })) : [];
  // A copy keeps the page's settings too; a blank page has none until one is set, which means the defaults.
  const settings = from ? content.pages[from]?.settings : undefined;
  return { ...(settings ? { settings: structuredClone(settings) } : {}), blocks };
}

/**
 * Adds an option to the page `of`: another version of it, at its address with its name, in development, blank or
 * starting from `from`'s sections. It goes after the page's other options. Returns the content and the new key.
 */
export function addOption(content: RawContent, of: string, option: { option: string; from?: string | null }): { content: RawContent; key: string } {
  const page = content.pages[of];
  if (!page) return { content, key: of };
  const label = page.label ?? of;
  const key = pageKeyFor(`${label} ${option.option}`, Object.keys(content.pages));
  const entry: RawPage = { label, path: page.path ?? `/${of.toLowerCase()}`, option: option.option.trim(), ...copied(content, option.from), development: true };
  const keys = Object.keys(content.pages);
  const last = Math.max(...optionKeys(content, page.path).map((other) => keys.indexOf(other)));
  keys.splice(last + 1, 0, key);
  const pages = { ...content.pages, [key]: entry };
  return { content: { ...content, pages: Object.fromEntries(keys.map((entry) => [entry, pages[entry]!])) }, key };
}

/**
 * Renames a page and/or moves it to another address, with its options (they share both), and/or (`option`) renames
 * this one among them: an empty name takes it off.
 */
export function updatePage(content: RawContent, key: string, changes: { label?: string; path?: string; option?: string }): RawContent {
  const page = content.pages[key];
  if (!page) return content;
  const group = new Set(optionKeys(content, page.path));
  const label = changes.label?.trim();
  const path = changes.path === undefined ? undefined : (normalizePath(changes.path) ?? page.path);
  const pages = Object.fromEntries(
    Object.entries(content.pages).map(([other, entry]) => {
      if (!group.has(other)) return [other, entry];
      const next = { ...entry, ...(label !== undefined ? { label } : {}), ...(path !== undefined ? { path } : {}) };
      if (other === key && changes.option !== undefined) {
        const { option: _option, ...rest } = next;
        return [other, changes.option.trim() ? { ...rest, option: changes.option.trim() } : rest];
      }
      return [other, next];
    }),
  );
  return { ...content, pages };
}

/**
 * Moves a page, with its options, up (-1) or down (1) among the pages in its list (on the site, in development or
 * archived): past the next one, with its options. A page's options are kept together after it.
 */
export function movePage(content: RawContent, key: string, delta: number): RawContent {
  const groups = pageOptions(pageEntries(content));
  const from = groups.findIndex((group) => [group.head, ...group.options, ...group.archived].some((entry) => entry.key === key));
  if (from < 0) return content;
  const list = (index: number) => pageGroup(content.pages[groups[index]!.head.key]);
  const step = Math.sign(delta);
  let to = from;
  for (let left = Math.abs(delta); left > 0; left--) {
    let next = to + step;
    while (next >= 0 && next < groups.length && list(next) !== list(from)) next += step;
    if (next < 0 || next >= groups.length) break;
    to = next;
  }
  if (to === from) return content;
  groups.splice(to, 0, groups.splice(from, 1)[0]!);
  // Each page's versions together, in the order they were in.
  const keys = Object.keys(content.pages);
  const order = groups.flatMap((group) => keys.filter((other) => content.pages[other]!.path === group.path));
  return { ...content, pages: Object.fromEntries(order.map((entry) => [entry, content.pages[entry]!])) };
}

/** The content's pages as the editor lists them (for `pageOptions`): their names, addresses and lists. */
function pageEntries(content: RawContent): PageEntry[] {
  return Object.entries(content.pages).map(([key, page]) => {
    const group = pageGroup(page);
    return {
      key,
      label: page.label ?? key,
      path: page.path ?? `/${key.toLowerCase()}`,
      ...(group === "archived" ? { archived: true as const } : group === "development" ? { development: true as const } : {}),
      ...(page.option ? { option: page.option } : {}),
    };
  });
}

/** Whether the pages would leave the site without one: a site needs at least one page on it. */
export const leavesNone = (content: RawContent, keys: readonly string[]) => {
  const going = new Set(keys);
  return !Object.entries(content.pages).some(([key, page]) => !going.has(key) && isOnSite(page));
};

/** Deletes pages, keeping at least one on the site. */
export function deletePages(content: RawContent, keys: readonly string[]): RawContent {
  if (leavesNone(content, keys)) return content;
  const gone = new Set(keys);
  return { ...content, pages: Object.fromEntries(Object.entries(content.pages).filter(([key]) => !gone.has(key))) };
}

/** Takes a page's place markers off: on the site, unless `to` puts it in development or archives it. */
function placed(page: RawPage, to: PageGroup): RawPage {
  const { archived: _archived, development: _development, ...rest } = page;
  return to === "archived" ? { ...rest, archived: true } : to === "development" ? { ...rest, development: true } : rest;
}

/**
 * Archives pages, on the site or in development: they stay in the content, with their sections, name and address,
 * and in the editor (Pages → Archived), but they're off the site. At least one page stays on the site.
 */
export function archivePages(content: RawContent, keys: readonly string[]): RawContent {
  if (leavesNone(content, keys)) return content;
  const going = new Set(keys);
  return { ...content, pages: Object.fromEntries(Object.entries(content.pages).map(([key, page]) => [key, going.has(key) ? placed(page, "archived") : page])) };
}

/**
 * Puts pages, on the site or archived, in development: they stay in the content and the editor (Pages → In
 * development), where they open, preview and copy for Figma, but they're off the site. At least one page stays on
 * the site. Their addresses stay as they are: a page in development can share one with a page on the site.
 */
export function developPages(content: RawContent, keys: readonly string[]): RawContent {
  if (leavesNone(content, keys)) return content;
  const going = new Set(keys);
  return { ...content, pages: Object.fromEntries(Object.entries(content.pages).map(([key, page]) => [key, going.has(key) ? placed(page, "development") : page])) };
}

/**
 * Puts pages in development or archived on the site. One that's an option of a page on the site takes its place
 * there (`swapped`, to tell the person): it gets the page's name and place in the list, and the one that was on the
 * site moves to the page's options in development, so it can go back. Of several options of one page, the last wins.
 */
export function restorePages(content: RawContent, keys: readonly string[]): { content: RawContent; swapped: { key: string; out: string }[] } {
  let pages = content.pages;
  const swapped: { key: string; out: string }[] = [];
  for (const key of keys) {
    const page = pages[key];
    if (!page || isOnSite(page)) continue;
    const out = Object.keys(pages).find((other) => other !== key && isOnSite(pages[other]) && pages[other]!.path === page.path);
    if (!out) {
      pages = { ...pages, [key]: placed(page, "site") };
      continue;
    }
    const order = Object.keys(pages);
    const [at, was] = [order.indexOf(out), order.indexOf(key)];
    [order[at], order[was]] = [key, out];
    const next = { ...pages, [key]: { ...placed(page, "site"), label: pages[out]!.label ?? page.label }, [out]: placed(pages[out]!, "development") };
    pages = Object.fromEntries(order.map((entry) => [entry, next[entry]!]));
    swapped.push({ key, out });
  }
  return { content: pages === content.pages ? content : { ...content, pages }, swapped: swapped.filter((entry, index) => !swapped.slice(index + 1).some((later) => later.out === entry.key)) };
}

// ---------------------------------------------------------------------------
// Resolving targets
// ---------------------------------------------------------------------------

export const pageBlocks = (content: RawContent, page: string): RawBlock[] => content.pages[page]?.blocks ?? [];

export function findBlock(content: RawContent, page: string, id: string) {
  const index = pageBlocks(content, page).findIndex((entry) => entry.id === id);
  return index < 0 ? null : { block: pageBlocks(content, page)[index]!, index };
}

/**
 * The target's path from the content root, or null when its block isn't on the page. Paths in a block start at
 * its data, so a block target points at the block's data.
 */
export function absolutePath(content: RawContent, page: string, target: Target): Seg[] | null {
  if (isSiteTarget(target)) return ["site", ...target.path];
  if (isPageTarget(target)) return content.pages[page] ? ["pages", page, "settings", ...target.path] : null;
  const found = findBlock(content, page, target.root);
  return found ? ["pages", page, "blocks", found.index, "data", ...target.path] : null;
}

export function getTargetValue(content: RawContent, page: string, target: Target): unknown {
  const path = absolutePath(content, page, target);
  return path ? getIn(content, path) : undefined;
}

export function targetExists(content: RawContent, page: string, target: Target): boolean {
  return getTargetValue(content, page, target) !== undefined;
}

export function setTargetValue(content: RawContent, page: string, target: Target, value: unknown): RawContent {
  const path = absolutePath(content, page, target);
  return path ? setIn(content, path, value) : content;
}

/** The selectable target that contains this one: an item's parent item or block, or null for a block. */
export function parentTarget(target: Target): Target | null {
  if (target.path.length === 0) return null;
  const path = [...target.path];
  if (typeof path[path.length - 1] === "number") path.pop();
  while (path.length && typeof path[path.length - 1] === "string") path.pop();
  return { root: target.root, path };
}

/** The selectable target that owns this one, which is the target itself when it's selectable. */
export const owningTarget = (target: Target): Target => (isSelectable(target) ? target : parentTarget(target)!);

/** Selectable targets from the outermost down to the target itself. */
export function targetChain(target: Target): Target[] {
  const chain: Target[] = [];
  for (let current: Target | null = owningTarget(target); current; current = parentTarget(current)) {
    chain.unshift(current);
  }
  return chain;
}

function rootField(def: SiteDef, content: RawContent, page: string, target: Target): Field | null {
  if (isSiteTarget(target)) return siteField(def);
  if (isPageTarget(target)) return pageField(def);
  const found = findBlock(content, page, target.root);
  return found ? blockField(def, found.block.type) : null;
}

export function fieldForTarget(def: SiteDef, content: RawContent, page: string, target: Target): Field | null {
  const root = rootField(def, content, page, target);
  return root ? fieldAtPath(root, target.path) : null;
}

/** A block's label plus its label field, e.g. "Papers · Publications". */
export function blockSummary(def: SiteDef, entry: RawBlock): { label: string; detail: string } {
  const blockDef = def.blocks[entry.type];
  if (!blockDef) return { label: `Unknown block "${entry.type}"`, detail: "" };
  const detail = blockDef.labelField ? entry.data[blockDef.labelField] : undefined;
  return { label: blockDef.label, detail: typeof detail === "string" ? detail : "" };
}

/** A short name for a target: "Papers", "Paper 2", "Site settings". */
export function labelForTarget(def: SiteDef, content: RawContent, page: string, target: Target): string {
  if (isSiteTarget(target) && target.path.length === 0) return "Site settings";
  if (isPageTarget(target) && target.path.length === 0) return "Page settings";
  if (isBlockTarget(target)) {
    const found = findBlock(content, page, target.root);
    return found ? blockSummary(def, found.block).label : "Block";
  }
  if (isItemTarget(target)) {
    const list = fieldForTarget(def, content, page, { root: target.root, path: target.path.slice(0, -1) });
    const index = target.path[target.path.length - 1] as number;
    if (list?.kind === "list") return itemLabel(list, getTargetValue(content, page, target), index);
    return `Item ${index + 1}`;
  }
  const field = fieldForTarget(def, content, page, target);
  return field ? fieldLabel(field, target.path[target.path.length - 1]) : String(target.path[target.path.length - 1] ?? "");
}

// ---------------------------------------------------------------------------
// Removable parts (optional fields)
// ---------------------------------------------------------------------------

/** An optional field of a block, list item or the site fields: something editors can remove and add back. */
export interface Part {
  target: Target;
  field: Field;
  label: string;
  /** Removed (null), or a text that's empty, which the site usually doesn't show either. */
  missing: boolean;
}

const TEXT_KINDS = new Set(["text", "textarea", "url"]);

/** Whether an optional field is off the page: removed, or text left empty. */
export const partMissing = (field: Field, value: unknown) => value === null || (value === "" && TEXT_KINDS.has(field.kind));

/**
 * The removable parts of a selectable target, in field order. Looks inside objects but not inside lists, whose
 * items have parts of their own, nor inside a removed part.
 */
export function partsOf(def: SiteDef, content: RawContent, page: string, owner: Target): Part[] {
  const parts: Part[] = [];
  const walk = (field: Field, value: unknown, path: Seg[]) => {
    if (field.kind !== "object") return;
    for (const [key, child] of Object.entries(field.shape as Shape)) {
      const childValue = isRecord(value) ? value[key] : undefined;
      const childPath = [...path, key];
      if (child.optional) {
        parts.push({ target: { root: owner.root, path: childPath }, field: child, label: fieldLabel(child, key), missing: partMissing(child, childValue) });
      }
      if (childValue !== null) walk(child, childValue, childPath);
    }
  };
  const field = fieldForTarget(def, content, page, owner);
  if (field) walk(field, getTargetValue(content, page, owner), owner.path);
  return parts;
}

/** The removable part a value belongs to: the closest optional field on its path, without leaving its owner. */
export function partAt(def: SiteDef, content: RawContent, page: string, target: Target): Target | null {
  const owner = owningTarget(target);
  for (let length = target.path.length; length > owner.path.length; length--) {
    const candidate = { root: target.root, path: target.path.slice(0, length) };
    if (fieldForTarget(def, content, page, candidate)?.optional) return candidate;
  }
  return null;
}

/** Takes a removable part off the page. */
export const removePart = (content: RawContent, page: string, part: Target): RawContent => setTargetValue(content, page, part, null);

/** Puts a removed part back with its field's default. A part that's there (even if empty) is left as it is. */
export function restorePart(def: SiteDef, content: RawContent, page: string, part: Target): RawContent {
  const field = fieldForTarget(def, content, page, part);
  if (!field?.optional || getTargetValue(content, page, part) !== null) return content;
  return setTargetValue(content, page, part, defaultValue(field));
}

// ---------------------------------------------------------------------------
// Structural edits
// ---------------------------------------------------------------------------

/** New content, and what to select afterwards. */
export interface Edit {
  content: RawContent;
  select: Target | null;
}

const blocksPath = (page: string): Seg[] => ["pages", page, "blocks"];

/** The list path and index of an item target. */
function itemSlot(content: RawContent, page: string, target: Target) {
  if (!isItemTarget(target)) return null;
  const path = absolutePath(content, page, target);
  if (!path) return null;
  const list = getIn(content, path.slice(0, -1));
  return Array.isArray(list) ? { listPath: path.slice(0, -1), index: path[path.length - 1] as number, list } : null;
}

export function removeTarget(content: RawContent, page: string, target: Target): Edit {
  if (isBlockTarget(target)) {
    const next = updateIn(content, blocksPath(page), (blocks) =>
      (blocks as RawBlock[]).filter((entry) => entry.id !== target.root),
    );
    return { content: next, select: null };
  }
  const slot = itemSlot(content, page, target);
  if (!slot) return { content, select: null };
  const next = setIn(content, slot.listPath, slot.list.filter((_, i) => i !== slot.index));
  return { content: next, select: null };
}

const withIndex = (target: Target, index: number): Target => ({
  root: target.root,
  path: [...target.path.slice(0, -1), index],
});

export function duplicateTarget(content: RawContent, page: string, target: Target): Edit {
  if (isBlockTarget(target)) {
    const found = findBlock(content, page, target.root);
    if (!found) return { content, select: null };
    const copy: RawBlock = { ...structuredClone(found.block), id: newId() };
    return insertBlock(content, page, copy, found.block.id);
  }
  const slot = itemSlot(content, page, target);
  if (!slot) return { content, select: null };
  const list = [...slot.list];
  list.splice(slot.index + 1, 0, structuredClone(slot.list[slot.index]));
  return { content: setIn(content, slot.listPath, list), select: withIndex(target, slot.index + 1) };
}

export function canMoveTarget(content: RawContent, page: string, target: Target, delta: -1 | 1): boolean {
  if (isBlockTarget(target)) {
    const found = findBlock(content, page, target.root);
    const to = (found?.index ?? -1) + delta;
    return !!found && to >= 0 && to < pageBlocks(content, page).length;
  }
  const slot = itemSlot(content, page, target);
  return !!slot && slot.index + delta >= 0 && slot.index + delta < slot.list.length;
}

const swap = <T>(list: readonly T[], a: number, b: number): T[] => {
  const copy = [...list];
  [copy[a], copy[b]] = [copy[b]!, copy[a]!];
  return copy;
};

export function moveTarget(content: RawContent, page: string, target: Target, delta: -1 | 1): Edit {
  if (!canMoveTarget(content, page, target, delta)) return { content, select: target };
  if (isBlockTarget(target)) {
    const { index } = findBlock(content, page, target.root)!;
    const next = setIn(content, blocksPath(page), swap(pageBlocks(content, page), index, index + delta));
    return { content: next, select: target };
  }
  const slot = itemSlot(content, page, target)!;
  const next = setIn(content, slot.listPath, swap(slot.list, slot.index, slot.index + delta));
  return { content: next, select: withIndex(target, slot.index + delta) };
}

/** Inserts a block after another block, or at the end of the page when `afterId` is null or missing. */
/** Puts a block only in Figma copies (below the page there, not on the site), or back on the page. */
export function setFigmaOnly(content: RawContent, page: string, id: string, on: boolean): Edit {
  const found = findBlock(content, page, id);
  if (!found) return { content, select: null };
  const { figmaOnly: _figmaOnly, ...rest } = found.block;
  const next: RawBlock = on ? { ...rest, figmaOnly: true } : rest;
  const blocks = pageBlocks(content, page).map((entry) => (entry.id === id ? next : entry));
  return { content: { ...content, pages: { ...content.pages, [page]: { ...content.pages[page]!, blocks } } }, select: { root: id, path: [] } };
}

export function insertBlock(content: RawContent, page: string, entry: RawBlock, afterId: string | null): Edit {
  const blocks = [...pageBlocks(content, page)];
  const after = afterId ? blocks.findIndex((existing) => existing.id === afterId) : -1;
  blocks.splice(after < 0 ? blocks.length : after + 1, 0, entry);
  return { content: setIn(content, blocksPath(page), blocks), select: { root: entry.id, path: [] } };
}

/** Inserts a fresh item into a list at `index` (the end when omitted). `list` targets the list itself. */
export function insertItem(def: SiteDef, content: RawContent, page: string, list: Target, index?: number): Edit {
  const field = fieldForTarget(def, content, page, list);
  const path = absolutePath(content, page, list);
  const current = path ? getIn(content, path) : undefined;
  if (field?.kind !== "list" || !path || !Array.isArray(current)) return { content, select: null };
  const at = Math.max(0, Math.min(index ?? current.length, current.length));
  const next = [...current];
  next.splice(at, 0, defaultValue((field as ListField).item as Field));
  return { content: setIn(content, path, next), select: { root: list.root, path: [...list.path, at] } };
}

/** Inserts a fresh item right after an item target. */
export const insertItemAfter = (def: SiteDef, content: RawContent, page: string, target: Target): Edit =>
  insertItem(def, content, page, { root: target.root, path: target.path.slice(0, -1) }, (target.path[target.path.length - 1] as number) + 1);

/** Replaces every string equal to a key of `assets` with its value, e.g. pending upload paths with data URLs. */
export function replaceStrings<T>(value: T, assets: Record<string, string>): T {
  if (typeof value === "string") return (assets[value] ?? value) as T;
  if (Array.isArray(value)) return value.map((entry) => replaceStrings(entry, assets)) as T;
  if (isRecord(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, replaceStrings(entry, assets)])) as T;
  }
  return value;
}

/** Where swatch fields' palettes are (e.g. "palette"), across the site fields and every block. */
export function palettePaths(def: SiteDef): Set<string> {
  return namedLists(def, "swatch");
}

/** The lists whose entries other fields pick by name: swatch palettes ("palette") and pick lists ("colorSets"). */
export function namedLists(def: SiteDef, only?: "swatch" | "pick"): Set<string> {
  const found = new Set<string>();
  const walk = (field: Field) => {
    if (field.kind === "swatch" && only !== "pick") found.add(field.palette);
    else if (field.kind === "pick" && only !== "swatch") found.add(field.from);
    else if (field.kind === "object") for (const child of Object.values(field.shape as Shape)) walk(child);
    else if (field.kind === "list") walk(field.item as Field);
  };
  walk(siteField(def));
  walk(pageField(def));
  for (const type of Object.keys(def.blocks)) walk(blockField(def, type)!);
  return found;
}

/**
 * The palette a swatch at `path` in the site settings picks from: `palette` beside it, else in each enclosing
 * object out to the site fields. So each entry of a list of colour sets can hold its own palette.
 */
export function resolvePalettePath(site: unknown, path: readonly Seg[], palette: string): Seg[] {
  const relative = palette.split(".");
  for (let end = path.length - 1; end > 0; end--) {
    const candidate = [...path.slice(0, end), ...relative];
    if (Array.isArray(getIn(site, candidate))) return candidate;
  }
  return relative;
}

/** Whether a list at `path` (e.g. "colorSets.1.palette") is one of the named lists (e.g. "palette"). */
export function matchesNamedList(lists: Set<string>, path: string): boolean {
  for (const key of lists) if (path === key || path.endsWith(`.${key}`)) return true;
  return false;
}

/**
 * After an entry of a named list is renamed (a palette colour, a colour set), points every field that used its old
 * name at the new one, so a renamed colour keeps its place as, say, the accent. `list` is the list's full path in
 * the site settings, e.g. "palette" or "colorSets.1.palette".
 */
export function renameSwatch(def: SiteDef, content: RawContent, list: string, from: string, to: string): RawContent {
  if (from === to) return content;
  const walk = (field: Field, value: unknown, path: Seg[] | null): unknown => {
    if (field.kind === "swatch") {
      if (value !== from) return value;
      // In the site settings a palette is found from where the swatch is; a block's swatch names a site path.
      const palette = path ? resolvePalettePath(content.site, path, field.palette).join(".") : field.palette;
      return palette === list ? to : value;
    }
    if (field.kind === "pick") return field.from === list && value === from ? to : value;
    if (field.kind === "object" && isRecord(value)) {
      let out: Record<string, unknown> | null = null;
      for (const [key, child] of Object.entries(field.shape as Shape)) {
        const next = walk(child, value[key], path && [...path, key]);
        if (next !== value[key]) (out ??= { ...value })[key] = next;
      }
      return out ?? value;
    }
    if (field.kind === "list" && Array.isArray(value)) {
      const next = value.map((entry, index) => walk(field.item as Field, entry, path && [...path, index]));
      return next.some((entry, index) => entry !== value[index]) ? next : value;
    }
    return value;
  };
  const site = walk(siteField(def), content.site, []) as RawContent["site"];
  const pages = Object.fromEntries(
    Object.entries(content.pages).map(([key, page]) => [
      key,
      { ...page, ...(page.settings ? { settings: walk(pageField(def), page.settings, null) as Record<string, unknown> } : {}), blocks: page.blocks.map((entry) => {
        const field = blockField(def, entry.type);
        return field ? { ...entry, data: walk(field, entry.data, null) as typeof entry.data } : entry;
      }) },
    ]),
  );
  return { ...content, site, pages };
}

/** The same as renameSwatch: renames work for every list fields pick from by name. */
export const renameReferences = renameSwatch;
