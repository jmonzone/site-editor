"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  addOption,
  addPage,
  archivePages,
  developPages,
  deletePages,
  duplicateTarget,
  insertBlock,
  insertItemAfter,
  isBlockTarget,
  isItemTarget,
  labelForTarget,
  movePage,
  moveTarget,
  owningTarget,
  pageBlocks,
  pageProblem,
  optionProblem,
  matchesNamedList,
  namedLists,
  parentTarget,
  removeTarget,
  renameSwatch,
  resolvePalettePath,
  replaceStrings,
  restorePages,
  setFigmaOnly,
  setTargetValue,
  PAGE_ROOT,
  SITE_ROOT,
  targetKey,
  updatePage,
  type Edit,
  type Target,
} from "../../content.js";
import { isCanvasMessage, type BlockAction, type CanvasMessage, type CanvasMode, type ShellState } from "../../protocol.js";
import {
  findPage,
  isFigmaOnly,
  newBlock,
  normalizeContent,
  optionName,
  pageForPath,
  pageList,
  pageName,
  pageOptions,
  publicUploadsPath,
  type RawContent,
  type Seg,
  type SiteDef,
} from "../../schema.js";
import { CameraIcon, DesktopIcon, DownloadIcon, ExternalIcon, HistoryIcon, PagesIcon, PhoneIcon, RedoIcon, TabletIcon, UndoIcon, UploadIcon } from "../icons.js";
import { applyImport, buildTransfer, planImport, readTransfer, transferImages, type ImportPlan } from "../../transfer.js";
import { CaptureButton } from "./CaptureButton.js";
import { AddBlockDialog, ConflictDialog, HistoryDialog, ImportDialog, PagesDialog, RestoreDialog, type PagesActions } from "./dialogs.js";
import type { FieldHandlers } from "./Fields.js";
import { Panel } from "./Panel.js";
import { editorReducer, initialState, referencedUploads, type Upload } from "./state.js";
import { frameGeometry, useSize, useZoom, ZOOMS, type Zoom } from "./zoom.js";
import { prepareUpload } from "./uploads.js";

export interface EditorShellProps {
  site: SiteDef;
  initialContent: RawContent;
  initialSha: string | null;
  email: string;
  /** "local": publishing writes the working tree (under `next dev`). */
  storage: "github" | "local";
  apiPath: string;
  /** The site's canvas page: a path on this app, or an absolute URL when the site runs elsewhere. */
  canvasPath: string;
  /** Where the site runs when it isn't this app, for "View live site" and image previews in the panel. */
  siteUrl?: string;
  /** A link back out of the editor, e.g. to Site Editor's list of sites. */
  home?: { href: string; label: string };
  /** Offer "Copy for Figma", which needs a local headless browser (`next dev`). */
  canCapture?: boolean;
  /**
   * The mode it opens in: pass the editor URL's `?mode` (the shell keeps "preview" there) so a refresh stays in
   * preview. Edit by default.
   */
  initialMode?: CanvasMode;
}

type Device = "desktop" | "tablet" | "mobile";
/**
 * Preview sizes. `captureWidth` is the width "Copy for Figma" renders at: fixed, so captures come out the same
 * size whatever the window. The desktop preview fills the space, but its captures use Figma's Desktop frame.
 */
const DEVICES: { value: Device; label: string; width: string; captureWidth: number; Icon: () => React.JSX.Element }[] = [
  { value: "desktop", label: "Desktop", width: "100%", captureWidth: 1440, Icon: DesktopIcon },
  { value: "tablet", label: "Tablet", width: "820px", captureWidth: 820, Icon: TabletIcon },
  { value: "mobile", label: "Phone", width: "390px", captureWidth: 390, Icon: PhoneIcon },
];

type Dialog =
  | { kind: "add"; after: string | null }
  | { kind: "history" }
  | { kind: "pages" }
  | { kind: "import"; plan: ImportPlan; assets: Record<string, string> }
  | { kind: "conflict"; sha: string | null; content: RawContent }
  | { kind: "restore"; savedAt: number; draft: RawContent; uploads: Record<string, Upload> };

interface Notice {
  tone: "info" | "success" | "error";
  text: string;
  action?: { label: string; run(): void };
  link?: { label: string; href: string };
}

interface SavedDraft {
  baseSha: string | null;
  draft: unknown;
  uploads: Record<string, Upload>;
  savedAt: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** The bytes a data URL holds, to compare with a file. */
const dataUrlBytes = (dataUrl: string) => {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return Math.floor((base64.length * 3) / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
};

/** A value in the draft's site fields, by path. */
function getSiteValue(content: RawContent, path: readonly Seg[]): unknown {
  let value: unknown = content.site;
  for (const seg of path) {
    if (value === null || typeof value !== "object") return undefined;
    value = (value as Record<string | number, unknown>)[seg];
  }
  return value;
}

/** The editor page: the site in an iframe beside a panel, with undo, history and publishing. */
export function EditorShell({
  site,
  initialContent,
  initialSha,
  email,
  storage,
  apiPath,
  canvasPath,
  siteUrl,
  home,
  canCapture = false,
  initialMode = "edit",
}: EditorShellProps) {
  const [state, dispatch] = useReducer(editorReducer, undefined, () => initialState(initialContent, initialSha, pageList(site, initialContent)[0]?.key ?? "home"));
  // The draft's pages: a site with editable pages can add, rename, reorder, archive and delete them. Pages in
  // development and archived ones are here too (marked), to open, preview, copy and put on the site, but they
  // aren't on it.
  const pages = useMemo(() => pageList(site, state.draft, { withArchived: true, withDevelopment: true }), [site, state.draft]);
  const pageOf = (key: string) => pages.find((entry) => entry.key === key);
  // Each page with its options (the versions at its address), for the page and option pickers.
  const groups = useMemo(() => pageOptions(pages), [pages]);
  const openGroup = groups.find((group) => [group.head, ...group.options, ...group.archived].some((entry) => entry.key === state.page));
  /**
   * A page's address on the site: an option's is its page's, if that's on the site. A new page in development or an
   * archived one has none, so the home page's.
   */
  const sitePath = (key: string, content = stateRef.current.draft) => {
    const entry = findPage(site, content, key);
    return entry && pageForPath(site, content, entry.path) ? entry.path : "/";
  };
  /**
   * The option last opened of each page (by address), so Preview and the page picker show a page as it was last
   * looked at: links to it go to that option, e.g. to see a landing's links into another page's option.
   */
  const shown = useRef(new Map<string, string>());
  /** The page at an address: the option of it last opened, else the one on the site, else one in development. */
  const keyAt = (path: string, { withArchived = false } = {}) => {
    const { draft } = stateRef.current;
    const last = shown.current.get(path);
    if (last && draft.pages[last]?.path === path) return last;
    return pageForPath(site, draft, path, { withDevelopment: true }) ?? (withArchived ? pageList(site, draft, { withArchived: true }).find((entry) => entry.path === path)?.key : undefined);
  };
  const [mode, setMode] = useState<CanvasMode>(initialMode);
  const [device, setDevice] = useState<Device>("desktop");
  const deviceEntry = DEVICES.find((entry) => entry.value === device)!;
  const captureWidth = deviceEntry.captureWidth;
  const [zoom, setZoom] = useZoom();
  const stage = useRef<HTMLDivElement>(null);
  const stageSize = useSize(stage);
  // Where the preview sits: null fills the stage (Desktop at 100%), else the page's own screen and its scale.
  const geometry = stageSize ? frameGeometry(zoom, stageSize, captureWidth, device === "desktop") : null;
  const framed = geometry ? geometry.framed : device !== "desktop";
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [publishing, setPublishing] = useState<"idle" | "publishing" | "deploying">("idle");
  const [focus, setFocus] = useState<Target | null>(null);
  const [canvasReady, setCanvasReady] = useState(0);
  /** Set once the listener below is on: a canvas that loads first would say "ready" to nobody and stay blank. */
  const [frameSrc, setFrameSrc] = useState<string | undefined>(undefined);
  const [capturing, setCapturing] = useState(false);
  /** The pages last copied together, ticked again the next time. */
  const [capturePages, setCapturePages] = useState<string[] | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const stateRef = useRef(state);
  const mounted = useRef(true);
  const restored = useRef(false);
  const warnedStorage = useRef(false);
  const storageKey = `se-draft:${site.name}:${site.contentFile}`;
  const local = storage === "local";
  /** A path on the site, as a URL that works from the editor. */
  const onSite = useCallback((path: string) => (siteUrl && path.startsWith("/") ? new URL(path, siteUrl).href : path), [siteUrl]);

  useLayoutEffect(() => {
    stateRef.current = state;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const dirty = useMemo(
    () => state.draft !== state.published && JSON.stringify(state.draft) !== JSON.stringify(state.published),
    [state.draft, state.published],
  );

  const notify = useCallback((next: Notice | null) => setNotice(next), []);
  useEffect(() => {
    // Errors stay until dismissed. An Undo offer expires too, before later edits make it undo something else.
    if (!notice || notice.tone === "error") return;
    const timer = setTimeout(() => setNotice((current) => (current === notice ? null : current)), notice.action ? 8000 : 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // ---------------------------------------------------------------------------
  // Draft backup in the browser, so a closed tab or crash doesn't lose work
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    // Brings back a backed-up draft; returns the content the editor opens with.
    const restore = (): RawContent => {
      let saved: SavedDraft | null = null;
      try {
        saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      } catch {
        saved = null;
      }
      if (!saved?.draft) return initialContent;
      const draft = normalizeContent(site, saved.draft);
      if (JSON.stringify(draft) === JSON.stringify(initialContent)) return initialContent;
      if (saved.baseSha === initialSha) {
        dispatch({ type: "restore", draft, uploads: saved.uploads ?? {} });
        notify({ tone: "info", text: "Brought back your unpublished changes.", action: { label: "Undo", run: () => dispatch({ type: "undo" }) } });
        return draft;
      }
      setDialog({ kind: "restore", savedAt: saved.savedAt, draft, uploads: saved.uploads ?? {} });
      return initialContent;
    };
    const content = restore();
    // Reopen the page that was open before a refresh: its address (or key) is in the editor's URL.
    const wanted = new URLSearchParams(window.location.search).get("page");
    const key = wanted ? (pageForPath(site, content, wanted) ?? (content.pages[wanted] ? wanted : undefined)) : undefined;
    if (key) dispatch({ type: "page", page: key });
  }, [initialContent, initialSha, notify, site, storageKey]);

  // Keep the open page in the editor's URL (?page=/about), so a refresh comes back to it. A page in development or
  // an archived one isn't at its address (a page on the site may be), so it's kept by its key.
  const openEntry = findPage(site, state.draft, state.page);
  const openPath = openEntry && !openEntry.archived && !openEntry.development ? openEntry.path : state.page;
  const [openKey, openAddress] = [openEntry?.key, openEntry?.path];
  useEffect(() => {
    if (openKey && openAddress) shown.current.set(openAddress, openKey);
  }, [openKey, openAddress]);
  useEffect(() => {
    if (!restored.current) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("page") === openPath) return;
    url.searchParams.set("page", openPath);
    window.history.replaceState(window.history.state, "", url);
  }, [openPath]);

  // Keep preview in the editor's URL too (?mode=preview), so a refresh stays in it; edit is the default, so no mode.
  useEffect(() => {
    const url = new URL(window.location.href);
    if ((url.searchParams.get("mode") ?? "edit") === mode) return;
    if (mode === "preview") url.searchParams.set("mode", "preview");
    else url.searchParams.delete("mode");
    window.history.replaceState(window.history.state, "", url);
  }, [mode]);

  useEffect(() => {
    if (!restored.current || dialog?.kind === "restore") return;
    try {
      if (!dirty) localStorage.removeItem(storageKey);
      else {
        const saved: SavedDraft = { baseSha: state.baseSha, draft: state.draft, uploads: state.uploads, savedAt: Date.now() };
        localStorage.setItem(storageKey, JSON.stringify(saved));
      }
    } catch {
      if (warnedStorage.current) return;
      warnedStorage.current = true;
      notify({ tone: "error", text: "Your browser couldn't keep a backup of these changes. Publish soon so they aren't lost." });
    }
  }, [dirty, state.draft, state.uploads, state.baseSha, storageKey, dialog, notify]);

  // ---------------------------------------------------------------------------
  // Editing
  // ---------------------------------------------------------------------------

  const apply = useCallback((edit: Edit, reveal = true) => {
    dispatch({ type: "change", draft: edit.content, select: edit.select, reveal });
  }, []);

  const runAction = useCallback(
    (action: BlockAction, target: Target) => {
      const { draft, page } = stateRef.current;
      switch (action) {
        case "delete": {
          const label = labelForTarget(site, draft, page, target);
          apply(removeTarget(draft, page, target), false);
          notify({ tone: "info", text: `Deleted ${label}.`, action: { label: "Undo", run: () => dispatch({ type: "undo" }) } });
          return;
        }
        case "duplicate":
          return apply(duplicateTarget(draft, page, target));
        case "moveUp":
        case "moveDown":
          return apply(moveTarget(draft, page, target, action === "moveUp" ? -1 : 1));
        case "add":
          if (isBlockTarget(target)) setDialog({ kind: "add", after: target.root });
          else if (isItemTarget(target)) apply(insertItemAfter(site, draft, page, target));
      }
    },
    [apply, notify, site],
  );

  const named = useMemo(() => namedLists(site), [site]);
  // Fields edit the selection's values; the page's own settings, shown in its panel, have handlers of their own.
  const [handlers, pageHandlers] = useMemo<[FieldHandlers, FieldHandlers]>(() => {
    const make = (rootOf: () => string | null): FieldHandlers => ({
      change(path: Seg[], value: unknown) {
        const { draft, page } = stateRef.current;
        const root = rootOf();
        if (!root) return;
        const target = { root, path };
        let next = setTargetValue(draft, page, target, value);
        // Renaming a palette colour or a colour set: fields that used the old name follow it.
        const last = path.length - 1;
        if (root === SITE_ROOT && path[last] === "name" && typeof path[last - 1] === "number") {
          const list = path.slice(0, last - 1).join(".");
          if (matchesNamedList(named, list)) {
            const before = getSiteValue(draft, path);
            if (typeof before === "string" && typeof value === "string") next = renameSwatch(site, next, list, before, value);
          }
        }
        dispatch({ type: "change", draft: next, coalesceKey: targetKey(target) });
      },
      siteValue: (path: Seg[]) => getSiteValue(stateRef.current.draft, path),
      palette(path: Seg[], palette: string) {
        const { draft } = stateRef.current;
        const where = rootOf() === SITE_ROOT ? resolvePalettePath(draft.site, path, palette) : palette.split(".");
        return getSiteValue(draft, where);
      },
      select(path: Seg[]) {
        const root = rootOf();
        // The page's settings aren't something to select: they stay in the page's panel.
        if (root && root !== PAGE_ROOT) dispatch({ type: "select", target: { root, path }, reveal: true });
      },
      async upload(path: Seg[], file: File, kind: "image" | "file") {
        const root = rootOf();
        if (!root) return null;
        try {
          const upload = await prepareUpload(file, kind, publicUploadsPath(site));
          // Read the draft after the await: it may have changed while the file was processed.
          const { draft, page } = stateRef.current;
          dispatch({ type: "change", draft: setTargetValue(draft, page, { root, path }, upload.path), upload });
          return null;
        } catch (error) {
          const message = (error as Error).message;
          notify({ tone: "error", text: message });
          return message;
        }
      },
      previewUrl: (src: string) => stateRef.current.uploads[src]?.dataUrl ?? onSite(src),
    });
    return [make(() => stateRef.current.selection?.root ?? null), make(() => PAGE_ROOT)];
  }, [notify, site, onSite, named]);

  // ---------------------------------------------------------------------------
  // The canvas
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const win = frame.current?.contentWindow;
    if (!win || canvasReady === 0) return;
    const assets = Object.fromEntries(Object.values(state.uploads).map((upload) => [upload.path, upload.dataUrl]));
    const message: ShellState = {
      se: "shell",
      type: "state",
      content: Object.keys(assets).length ? replaceStrings(state.draft, assets) : state.draft,
      page: state.page,
      selection: state.selection,
      mode,
      reveal: state.reveal,
    };
    win.postMessage(message, new URL(canvasPath, window.location.href).origin);
  }, [state.draft, state.uploads, state.page, state.selection, state.reveal, mode, canvasReady, canvasPath]);

  const handleCanvas = useRef<(message: CanvasMessage) => void>(() => {});
  useLayoutEffect(() => {
    handleCanvas.current = (message) => {
      const { draft, page } = stateRef.current;
      switch (message.type) {
        case "ready":
          return setCanvasReady((count) => count + 1);
        case "select":
          return dispatch({ type: "select", target: message.target });
        case "set":
          return dispatch({ type: "change", draft: setTargetValue(draft, page, message.target, message.value) });
        case "action":
          return runAction(message.action, message.target);
        case "history":
          return dispatch({ type: message.direction });
        case "inspect":
          dispatch({ type: "select", target: owningTarget(message.target) });
          return setFocus({ ...message.target });
        case "navigate": {
          // A link in Preview opens the page at its address: the option of it last opened, else the one on the
          // site, or else one in development.
          const next = keyAt(message.path);
          if (next) dispatch({ type: "page", page: next });
          else notify({ tone: "info", text: `${message.path} isn't a page you can edit here.` });
        }
      }
    };
  });

  useEffect(() => {
    const canvasOrigin = new URL(canvasPath, window.location.href).origin;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== canvasOrigin || event.source !== frame.current?.contentWindow) return;
      if (isCanvasMessage(event.data)) handleCanvas.current(event.data);
    };
    window.addEventListener("message", onMessage);
    setFrameSrc(canvasPath);
    return () => window.removeEventListener("message", onMessage);
  }, [canvasPath]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable]") || document.querySelector("dialog[open]")) return;
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && (key === "z" || key === "y")) {
        event.preventDefault();
        dispatch({ type: key === "y" || event.shiftKey ? "redo" : "undo" });
      } else if (event.key === "Escape" && stateRef.current.selection) {
        dispatch({ type: "select", target: parentTarget(stateRef.current.selection), reveal: true });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // ---------------------------------------------------------------------------
  // Publishing
  // ---------------------------------------------------------------------------

  const waitUntilLive = useCallback(
    async (commit: string) => {
      const deadline = Date.now() + 6 * 60 * 1000;
      for (let first = true; Date.now() < deadline && mounted.current; first = false) {
        try {
          const status = await (await fetch(`${apiPath}/status`, { cache: "no-store" })).json();
          if (!status.deployedSha) {
            setPublishing("idle");
            notify({ tone: "success", text: "Published. The live site updates once it rebuilds, usually within a couple of minutes." });
            return;
          }
          if (status.deployedSha === commit) {
            setPublishing("idle");
            notify({ tone: "success", text: "Your changes are live.", link: { label: "View site", href: sitePath(stateRef.current.page) } });
            return;
          }
        } catch {
          // Keep waiting: the status check can fail while the site switches over.
        }
        if (first) notify({ tone: "info", text: "Published. Going live in about a minute…" });
        await sleep(5000);
      }
      if (!mounted.current) return;
      setPublishing("idle");
      notify({ tone: "info", text: "Published. The live site is taking longer than usual to update; check back in a few minutes." });
    },
    [apiPath, notify, site],
  );

  const publish = useCallback(
    async (baseOverride?: string | null) => {
      const { draft, uploads, baseSha } = stateRef.current;
      setPublishing("publishing");
      setNotice(null);
      try {
        const response = await fetch(`${apiPath}/publish`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: draft, baseSha: baseOverride === undefined ? baseSha : baseOverride, uploads: referencedUploads(draft, uploads) }),
        });
        const body = await response.json().catch(() => ({}));
        if (response.status === 409) {
          setPublishing("idle");
          setDialog({ kind: "conflict", sha: body.sha ?? null, content: normalizeContent(site, body.content ?? {}) });
          return;
        }
        if (response.status === 401) {
          setPublishing("idle");
          notify({ tone: "error", text: "Your session ended. Sign in again; your changes are kept.", action: { label: "Sign in", run: () => window.location.reload() } });
          return;
        }
        if (!response.ok) throw new Error(body.error ?? `Publishing failed (${response.status}).`);
        dispatch({ type: "published", sha: body.sha, content: normalizeContent(site, body.content), sent: draft });
        if (body.commit) {
          setPublishing("deploying");
          void waitUntilLive(body.commit);
        } else {
          setPublishing("idle");
          notify({ tone: "success", text: `Saved to ${site.contentFile}. Commit it to put it live.` });
        }
      } catch (error) {
        setPublishing("idle");
        notify({ tone: "error", text: (error as Error).message });
      }
    },
    [apiPath, notify, site, waitUntilLive],
  );

  async function openVersion(entry: { sha: string; date: string }) {
    const response = await fetch(`${apiPath}/version?sha=${entry.sha}`, { cache: "no-store" });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      notify({ tone: "error", text: body.error ?? "Couldn't open that version." });
      return;
    }
    dispatch({ type: "change", draft: normalizeContent(site, body.content), select: null });
    setDialog(null);
    notify({
      tone: "info",
      text: `Opened the version from ${new Date(entry.date).toLocaleString()}. Publish to put it live.`,
      action: { label: "Undo", run: () => dispatch({ type: "undo" }) },
    });
  }

  /**
   * Captures the draft at the previewed device's fixed width (1440, 820 or 390px) and copies it as SVG text, which
   * Figma turns into editable layers. The clipboard write starts right away, while the click still counts as the
   * user's, and waits on the capture; if the browser refuses it, the file downloads instead.
   */
  /** Downloads the page as a file: its blocks, this site's settings and the photos they use. */
  async function exportPage() {
    const { draft, uploads, page } = stateRef.current;
    try {
      const assets: Record<string, string> = {};
      await Promise.all(
        transferImages(site, draft, page).map(async (path) => {
          if (uploads[path]) return void (assets[path] = uploads[path]!.dataUrl);
          const response = await fetch(`${apiPath}/asset?path=${encodeURIComponent(path)}`, { cache: "no-store" });
          if (response.ok) assets[path] = await toDataUrl(await response.blob());
        }),
      );
      const file = new Blob([JSON.stringify(buildTransfer(site, draft, page, assets))], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      const label = nameOf(draft, page).replace(/\s*[:/\\]\s*/g, " - ").replace(/[*?"<>|]/g, "");
      link.download = `${label} (${site.name}).page.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      notify({ tone: "success", text: `Exported the page with ${Object.keys(assets).length} photos. Import it in another site.` });
    } catch (error) {
      notify({ tone: "error", text: `Couldn't export the page: ${(error as Error).message}` });
    }
  }

  async function chooseImport(file: File) {
    try {
      const transfer = readTransfer(JSON.parse(await file.text()));
      setDialog({ kind: "import", plan: planImport(site, transfer), assets: transfer.assets });
    } catch (error) {
      notify({ tone: "error", text: error instanceof SyntaxError ? "That file isn't a page exported from Site Editor." : (error as Error).message });
    }
  }

  /**
   * Puts an import into the draft. A photo this site already has (same path, same size) is used as it is;
   * the rest become uploads, saved into this site's uploads folder with the rest of the draft.
   */
  async function runImport(plan: ImportPlan, assets: Record<string, string>, options: { mode: "replace" | "append"; site: boolean }) {
    const { draft, page } = stateRef.current;
    let next = applyImport(draft, page, plan, options);
    const renames: Record<string, string> = {};
    const added: Upload[] = [];
    const taken = new Set(Object.keys(stateRef.current.uploads));
    await Promise.all(
      transferImages(site, next, page)
        .filter((path) => assets[path])
        .map(async (path) => {
          const dataUrl = assets[path]!;
          const here = await fetch(`${apiPath}/asset?path=${encodeURIComponent(path)}`, { cache: "no-store" }).catch(() => null);
          if (here?.ok && (await here.blob()).size === dataUrlBytes(dataUrl)) return;
          const name = (path.split("/").pop() ?? "photo").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[^a-z0-9]+/, "");
          let target = `${publicUploadsPath(site)}/${name}`;
          for (let n = 2; taken.has(target); n++) target = `${publicUploadsPath(site)}/${name.replace(/(\.[a-z0-9]+)$/, `-${n}$1`)}`;
          taken.add(target);
          renames[path] = target;
          added.push({ path: target, dataUrl });
        }),
    );
    if (Object.keys(renames).length) next = replaceStrings(next, renames);
    dispatch({ type: "change", draft: next, uploads: added, select: null });
    setDialog(null);
    notify({
      tone: "success",
      text: `Imported ${plan.blocks.length} sections${added.length ? ` and ${added.length} photos` : ""}. Save to keep them.`,
      action: { label: "Undo", run: () => dispatch({ type: "undo" }) },
    });
  }

  /**
   * Adding, renaming, reordering, moving between the site, development and the archive, and deleting pages, as draft
   * edits: Undo takes them back until the next Save.
   */
  /** A page's full name, its option's after its own, e.g. "About · Chapters". */
  const nameOf = (content: RawContent, key: string) => {
    const entry = findPage(site, content, key);
    return entry ? pageName(entry) : key;
  };
  const pageActions: Omit<PagesActions, "onOpen" | "onCopy"> = {
    onAdd(page) {
      const { draft } = stateRef.current;
      const problem = pageProblem(draft, null, page.label, page.path);
      if (problem) return problem;
      const added = addPage(draft, page);
      dispatch({ type: "change", draft: added.content, page: added.key });
      notify({
        tone: "success",
        text: `Added ${page.label.trim()}${page.development ? " in development" : ""}. Save to keep it.`,
        action: { label: "Undo", run: () => dispatch({ type: "undo" }) },
      });
      return null;
    },
    onUpdate(key, changes) {
      const { draft } = stateRef.current;
      // A page's name and address go for its options too. Its option name may be left blank (none) on the page's
      // own row, which has its name, not on an option's, which has only that.
      const page = changes.label !== undefined && changes.path !== undefined ? pageProblem(draft, key, changes.label, changes.path) : null;
      const needed = changes.option !== undefined && (changes.label === undefined || changes.option.trim() !== "");
      const problem = page ?? (needed ? optionProblem(draft, key, key, changes.option!) : null);
      if (problem) return problem;
      dispatch({ type: "change", draft: updatePage(draft, key, changes) });
      return null;
    },
    onAddOption(of, option) {
      const { draft } = stateRef.current;
      const problem = optionProblem(draft, null, of, option.option);
      if (problem) return problem;
      const added = addOption(draft, of, option);
      dispatch({ type: "change", draft: added.content, page: added.key });
      notify({
        tone: "success",
        text: `Added ${option.option.trim()}, an option of ${draft.pages[of]?.label ?? of}, in development. Save to keep it.`,
        action: { label: "Undo", run: () => dispatch({ type: "undo" }) },
      });
      return null;
    },
    onMove(key, delta) {
      dispatch({ type: "change", draft: movePage(stateRef.current.draft, key, delta) });
    },
    onDelete(keys) {
      const { draft } = stateRef.current;
      const names = keys.map((key) => nameOf(draft, key));
      dispatch({ type: "change", draft: deletePages(draft, keys) });
      notify({
        tone: "info",
        text: `Deleted ${names.length === 1 ? names[0] : `${names.length} pages`}. Save to make it final.`,
        action: { label: "Undo", run: () => dispatch({ type: "undo" }) },
      });
    },
    onArchive(keys) {
      const { draft } = stateRef.current;
      const names = keys.map((key) => nameOf(draft, key));
      const home = keys.some((key) => {
        const entry = findPage(site, draft, key);
        return entry?.path === "/" && !entry.archived && !entry.development;
      });
      dispatch({ type: "change", draft: archivePages(draft, keys) });
      notify({
        tone: "info",
        text: `Archived ${names.length === 1 ? names[0] : `${names.length} pages`}: off the site once you save, kept in Pages under Archived.${home ? " The site has no home page (/) now: give another page that address." : ""}`,
        action: { label: "Undo", run: () => dispatch({ type: "undo" }) },
      });
    },
    onDevelop(keys) {
      const { draft } = stateRef.current;
      const names = keys.map((key) => nameOf(draft, key));
      const home = keys.some((key) => {
        const entry = findPage(site, draft, key);
        return entry?.path === "/" && !entry.archived && !entry.development;
      });
      dispatch({ type: "change", draft: developPages(draft, keys) });
      notify({
        tone: "info",
        text: `Moved ${names.length === 1 ? names[0] : `${names.length} pages`} to In development: in the editor, its Preview and Copy for Figma, not on the site once you save.${home ? " The site has no home page (/) now: give another page that address." : ""}`,
        action: { label: "Undo", run: () => dispatch({ type: "undo" }) },
      });
    },
    onRestore(keys) {
      const { draft } = stateRef.current;
      const names = keys.map((key) => nameOf(draft, key));
      const { content, swapped } = restorePages(draft, keys);
      dispatch({ type: "change", draft: content });
      const out = swapped.map((entry) => `${optionName(findPage(site, draft, entry.out) ?? { label: entry.out })} moved to its options`).join("; ");
      notify({
        tone: "success",
        text: `Put ${names.length === 1 ? names[0] : `${names.length} pages`} on the site. Save to publish ${names.length === 1 ? "it" : "them"}.${out ? ` ${out}, in development.` : ""}`,
        action: { label: "Undo", run: () => dispatch({ type: "undo" }) },
      });
    },
  };

  /** Copies the open page, or `chosen` pages side by side, a frame each. */
  /**
   * Copies the open page, or `chosen` pages side by side, a frame each, titled. With `withOptions`, the page
   * (`chosen[0]`, else the open one) and its options in development: a board with the page's name over it, the one
   * on the site, a line, then the options, each titled.
   */
  async function copyForFigma(chosen?: string[], { withOptions = false } = {}) {
    const { draft, uploads, page } = stateRef.current;
    const several = chosen && chosen.length > 1 ? chosen : null;
    const group = withOptions ? pageOptions(pageList(site, draft, { withDevelopment: true, withArchived: true })).find((entry) => [entry.head, ...entry.options, ...entry.archived].some((one) => one.key === (chosen?.[0] ?? page))) : undefined;
    const width = captureWidth;
    const deviceLabel = DEVICES.find((entry) => entry.value === device)!.label;
    const assets = Object.fromEntries(Object.values(uploads).map((upload) => [upload.path, upload.dataUrl]));
    setCapturing(true);
    setNotice(null);

    const captured = fetch(`${apiPath}/capture`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: replaceStrings(draft, assets),
        page: chosen?.[0] ?? page,
        pages: group ? undefined : (several ?? undefined),
        options: group ? true : undefined,
        width,
        device: deviceLabel,
      }),
    }).then(async (response) => {
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? `Capturing failed (${response.status}).`);
      return response.blob();
    });
    const text = captured.then(async (blob) => new Blob([await blob.text()], { type: "text/plain" }));

    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
      notify({
        tone: "success",
        text: group
          ? `Copied ${group.head.label} and its ${group.options.length === 1 ? "option" : `${group.options.length} options`} as layers, side by side and titled (${deviceLabel}, ${width}px wide). Paste them into Figma.`
          : several
          ? `Copied ${several.length} pages as layers, side by side and titled (${deviceLabel}, ${width}px wide). Paste them into Figma.`
          : pageBlocks(draft, chosen?.[0] ?? page).some(isFigmaOnly)
            ? `Copied the page as layers, with its Figma-only sections below it (${deviceLabel}, ${width}px wide). Paste it into Figma.`
            : `Copied the page as layers (${deviceLabel}, ${width}px wide). Paste it into Figma.`,
      });
    } catch {
      try {
        const blob = await captured;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        // Figma names a dropped file's frame after the file, so it's named after the page and device too.
        const one = chosen?.[0] ?? page;
        const label = (group ? `${group.head.label}, options` : several ? `${several.length} pages` : nameOf(draft, one)).replace(/\s*[:/\\]\s*/g, " - ").replace(/[*?"<>|]/g, "");
        link.download = `${label} - ${deviceLabel}.svg`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
        notify({ tone: "info", text: "The browser wouldn't copy it, so it downloaded instead. Drag the file into Figma." });
      } catch (error) {
        notify({ tone: "error", text: (error as Error).message });
      }
    } finally {
      setCapturing(false);
    }
  }

  async function signOut() {
    await fetch(`${apiPath}/logout`, { method: "POST" }).catch(() => undefined);
    window.location.reload();
  }

  // ---------------------------------------------------------------------------
  // Layout
  // ---------------------------------------------------------------------------

  const status =
    publishing === "publishing"
      ? local
        ? "Saving…"
        : "Publishing…"
      : publishing === "deploying"
        ? "Going live…"
        : dirty
          ? local
            ? "Unsaved changes"
            : "Unpublished changes"
          : local
            ? "Saved"
            : "Up to date";

  return (
    <div className="se-shell">
      <header className="se-topbar">
        <div className="se-topbar-group">
          {home && (
            <a className="se-button se-button-quiet" href={home.href}>
              {home.label}
            </a>
          )}
          <span className="se-brand">{site.name}</span>
          {groups.length > 1 && (
            <select
              className="se-input se-page-select"
              aria-label="Page"
              value={openGroup?.path ?? ""}
              onChange={(event) => {
                const next = keyAt(event.target.value, { withArchived: true });
                if (next) dispatch({ type: "page", page: next });
              }}
            >
              {/* The pages on the site, then new ones in development. Archived pages are in Pages; only the open one is listed here, so the list shows it. */}
              {groups
                .filter((group) => !group.head.development && (!group.head.archived || group === openGroup))
                .map((group) => (
                  <option key={group.path} value={group.path}>
                    {group.head.label}
                    {group.head.archived ? " (archived)" : ""}
                  </option>
                ))}
              {groups.some((group) => group.head.development) && (
                <optgroup label="In development">
                  {groups
                    .filter((group) => group.head.development)
                    .map((group) => (
                      <option key={group.path} value={group.path}>
                        {group.head.label}
                      </option>
                    ))}
                </optgroup>
              )}
            </select>
          )}
          {openGroup && (openGroup.options.length > 0 || openGroup.archived.length > 0) && (
            // The open page's options: the one on the site, those in development, then archived ones.
            <select className="se-input se-page-select se-option-select" aria-label="Option" value={state.page} onChange={(event) => dispatch({ type: "page", page: event.target.value })}>
              {[openGroup.head, ...openGroup.options].map((entry) => (
                <option key={entry.key} value={entry.key}>
                  {optionName(entry)}
                  {!entry.development && !entry.archived ? " (on site)" : ""}
                </option>
              ))}
              {openGroup.archived.length > 0 && (
                <optgroup label="Archived">
                  {openGroup.archived.map((entry) => (
                    <option key={entry.key} value={entry.key}>
                      {optionName(entry)}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          )}
          {canCapture && openGroup && openGroup.options.length > 0 && (
            <button
              type="button"
              className="se-icon-button"
              disabled={capturing}
              aria-label={`Copy ${openGroup.head.label} and its options for Figma`}
              title={`Copy ${openGroup.head.label} and its ${openGroup.options.length === 1 ? "option" : `${openGroup.options.length} options`} for Figma: side by side and titled, the one on the site first, a line, then the options (${captureWidth}px wide)`}
              onClick={() => void copyForFigma([openGroup.head.key], { withOptions: true })}
            >
              <CameraIcon />
            </button>
          )}
          <button type="button" className="se-button" onClick={() => setDialog({ kind: "pages" })} title={site.editablePages ? "Open, add, rename, reorder, archive, delete and copy pages" : "Open and copy pages"}>
            <PagesIcon />
            Pages
          </button>
        </div>

        <div className="se-topbar-group">
          <div className="se-segmented" role="group" aria-label="Mode">
            {(["edit", "preview"] as const).map((value) => (
              <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>
                {value === "edit" ? "Edit" : "Preview"}
              </button>
            ))}
          </div>
          <div className="se-segmented" role="group" aria-label="Screen size">
            {DEVICES.map(({ value, label, Icon }) => (
              <button key={value} type="button" aria-pressed={device === value} aria-label={label} title={label} onClick={() => setDevice(value)}>
                <Icon />
              </button>
            ))}
          </div>
          <select
            className="se-input se-zoom-select"
            aria-label="Zoom"
            title={`Zoom. Fit shows the page ${captureWidth}px wide, as it's copied for Figma, scaled to fit.`}
            value={zoom}
            onChange={(event) => setZoom(event.target.value as Zoom)}
          >
            {ZOOMS.map(({ value, label }) => (
              <option key={value} value={value}>
                {value === "fit" && zoom === "fit" && geometry ? `Fit (${Math.round(geometry.scale * 100)}%)` : label}
              </option>
            ))}
          </select>
          {canCapture && <CaptureButton busy={capturing} width={captureWidth} onCopy={() => void copyForFigma()} />}
        </div>

        <div className="se-topbar-group">
          <button type="button" className="se-icon-button" aria-label="Undo" title="Undo (⌘Z)" disabled={state.past.length === 0} onClick={() => dispatch({ type: "undo" })}>
            <UndoIcon />
          </button>
          <button type="button" className="se-icon-button" aria-label="Redo" title="Redo (⇧⌘Z)" disabled={state.future.length === 0} onClick={() => dispatch({ type: "redo" })}>
            <RedoIcon />
          </button>
          <button type="button" className="se-icon-button" aria-label="Published versions" title="Published versions" onClick={() => setDialog({ kind: "history" })}>
            <HistoryIcon />
          </button>
          <button type="button" className="se-icon-button" aria-label="Export this page" title="Export this page, to import into another site" onClick={() => void exportPage()}>
            <DownloadIcon />
          </button>
          <button type="button" className="se-icon-button" aria-label="Import a page" title="Import a page exported from another site" onClick={() => importInput.current?.click()}>
            <UploadIcon />
          </button>
          <input
            ref={importInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void chooseImport(file);
            }}
          />
          <a className="se-icon-button" href={onSite(sitePath(state.page, state.draft))} target="_blank" rel="noreferrer" aria-label="View live site (opens in a new tab)" title="View live site">
            <ExternalIcon />
          </a>
          <span className="se-status" role="status" data-dirty={dirty || undefined}>
            {status}
          </span>
          {dirty && publishing === "idle" && (
            <button
              type="button"
              className="se-button se-button-quiet"
              onClick={() => {
                dispatch({ type: "change", draft: stateRef.current.published, select: null });
                notify({ tone: "info", text: "Discarded your changes.", action: { label: "Undo", run: () => dispatch({ type: "undo" }) } });
              }}
            >
              Discard
            </button>
          )}
          <button type="button" className="se-button se-button-primary" disabled={!dirty || publishing === "publishing"} onClick={() => publish()}>
            {local ? "Save" : "Publish"}
          </button>
          {email !== "local" && (
            <button type="button" className="se-button se-button-quiet" title={`Signed in as ${email}`} onClick={signOut}>
              Sign out
            </button>
          )}
        </div>
      </header>

      <div className="se-body" data-mode={mode}>
        <div
          ref={stage}
          className="se-stage"
          data-framed={framed || undefined}
          onClick={(event) => {
            if (event.target === event.currentTarget) dispatch({ type: "select", target: null });
          }}
        >
          {/* The box takes the preview's size on screen; the page inside keeps its own screen size, scaled. */}
          <div
            className="se-frame-box"
            style={geometry ? { width: Math.floor(geometry.width * geometry.scale), height: Math.floor(geometry.height * geometry.scale) } : { width: deviceEntry.width }}
          >
            <iframe
              ref={frame}
              className="se-frame"
              src={frameSrc}
              title={`${site.name}, as it will look`}
              // Passed on to players on the page (YouTube, Vimeo), which can't play, go full screen or play protected
              // films without them inside this frame.
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              style={
                geometry
                  ? { width: geometry.width, height: geometry.height, transform: geometry.scale === 1 ? undefined : `scale(${geometry.scale})` }
                  : undefined
              }
            />
          </div>
          {notice && (
            <div className="se-toast" data-tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"}>
              <span>{notice.text}</span>
              {notice.action && (
                <button
                  type="button"
                  className="se-button"
                  onClick={() => {
                    notice.action!.run();
                    setNotice(null);
                  }}
                >
                  {notice.action.label}
                </button>
              )}
              {notice.link && (
                <a className="se-button" href={notice.link.href} target="_blank" rel="noreferrer">
                  {notice.link.label}
                </a>
              )}
              <button type="button" className="se-icon-button" aria-label="Dismiss" onClick={() => setNotice(null)}>
                ×
              </button>
            </div>
          )}
        </div>

        {/* Hidden in preview, so the page has the room; kept mounted so it comes back as it was. */}
        <aside className="se-panel" aria-label="Editor" hidden={mode === "preview"}>
          <Panel
            site={site}
            content={state.draft}
            page={state.page}
            selection={state.selection}
            focus={focus}
            handlers={handlers}
            pageHandlers={pageHandlers}
            onSelect={(target) => dispatch({ type: "select", target, reveal: true })}
            onAction={runAction}
            onAddBlock={(after) => setDialog({ kind: "add", after })}
            onFigmaOnly={(id, on) => {
              const { draft, page } = stateRef.current;
              apply(setFigmaOnly(draft, page, id, on));
            }}
          />
        </aside>
      </div>

      {dialog?.kind === "add" && (
        <AddBlockDialog
          site={site}
          onClose={() => setDialog(null)}
          onPick={(type) => {
            const { draft, page } = stateRef.current;
            apply(insertBlock(draft, page, newBlock(site, type), dialog.after));
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === "import" && (
        <ImportDialog
          site={site}
          plan={dialog.plan}
          pageLabel={pageOf(state.page)?.label ?? state.page}
          onImport={(options) => void runImport(dialog.plan, dialog.assets, options)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "pages" && (
        <PagesDialog
          pages={pages}
          current={state.page}
          initial={capturePages ?? [state.page]}
          device={DEVICES.find((entry) => entry.value === device)!.label}
          width={captureWidth}
          onClose={() => setDialog(null)}
          actions={{
            onOpen: (key) => {
              dispatch({ type: "page", page: key });
              setDialog(null);
            },
            onCopy: canCapture
              ? (chosen) => {
                  setCapturePages(chosen);
                  setDialog(null);
                  void copyForFigma(chosen);
                }
              : undefined,
            onCopyOptions: canCapture
              ? (key) => {
                  setDialog(null);
                  void copyForFigma([key], { withOptions: true });
                }
              : undefined,
            ...(site.editablePages ? pageActions : {}),
          }}
        />
      )}
      {dialog?.kind === "history" && <HistoryDialog apiPath={apiPath} onOpen={openVersion} onClose={() => setDialog(null)} />}
      {dialog?.kind === "conflict" && (
        <ConflictDialog
          onClose={() => setDialog(null)}
          onLoadLatest={() => {
            dispatch({ type: "rebase", sha: dialog.sha, content: dialog.content, keepDraft: false });
            setDialog(null);
            notify({ tone: "info", text: "Loaded the latest version. Your changes are on the undo stack." });
          }}
          onOverwrite={() => {
            dispatch({ type: "rebase", sha: dialog.sha, content: dialog.content, keepDraft: true });
            setDialog(null);
            void publish(dialog.sha);
          }}
        />
      )}
      {dialog?.kind === "restore" && (
        <RestoreDialog
          savedAt={dialog.savedAt}
          onKeep={() => {
            dispatch({ type: "restore", draft: dialog.draft, uploads: dialog.uploads });
            setDialog(null);
          }}
          onDiscard={() => {
            localStorage.removeItem(storageKey);
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}
