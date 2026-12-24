"use client";

import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { normalizePath, optionName, pageName, pageOptions, type PageEntry, type PageOptions, type SiteDef } from "../../schema.js";
import type { ImportPlan } from "../../transfer.js";
import { ArchiveIcon, CameraIcon, CheckIcon, CloseIcon, CopyIcon, DevelopIcon, DownIcon, PlusIcon, TrashIcon, UpIcon } from "../icons.js";

/** A native modal dialog: it traps focus, closes on Escape and restores focus on close. */
export function Modal({ title, onClose, children, actions, wide }: { title: string; onClose(): void; children: ReactNode; actions?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Unique, since one popup can open over another (a confirm over the Pages window).
  const titleId = useId();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    const onCancel = (event: Event) => {
      event.preventDefault();
      close.current();
    };
    dialog.addEventListener("cancel", onCancel);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.close();
    };
  }, []);

  return (
    <dialog ref={ref} className={`se-dialog${wide ? " se-dialog-wide" : ""}`} aria-labelledby={titleId}>
      <div className="se-dialog-head">
        <h2 id={titleId} className="se-panel-title">
          {title}
        </h2>
        <button type="button" className="se-icon-button" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      <div className="se-dialog-body">{children}</div>
      {actions && <div className="se-dialog-actions">{actions}</div>}
    </dialog>
  );
}

export function AddBlockDialog({ site, onPick, onClose }: { site: SiteDef; onPick(type: string): void; onClose(): void }) {
  return (
    <Modal title="Add a section" onClose={onClose}>
      <ul className="se-choices">
        {Object.entries(site.blocks).map(([type, def]) => (
          <li key={type}>
            <button type="button" className="se-choice" onClick={() => onPick(type)}>
              <span className="se-outline-label">{def.label}</span>
              {def.description && <span className="se-outline-detail">{def.description}</span>}
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

interface HistoryEntry {
  sha: string;
  message: string;
  date: string;
  author: string;
}

const formatDate = (date: string | number) =>
  new Date(date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function HistoryDialog({ apiPath, onOpen, onClose }: { apiPath: string; onOpen(entry: HistoryEntry): Promise<void>; onClose(): void }) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${apiPath}/history`, { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Couldn't load the history.");
        if (!cancelled) setEntries(body.entries);
      })
      .catch((reason: Error) => !cancelled && setError(reason.message));
    return () => {
      cancelled = true;
    };
  }, [apiPath]);

  return (
    <Modal title="Published versions" onClose={onClose}>
      <p className="se-help">Open an earlier version to look it over. It only goes live if you publish it.</p>
      {error && (
        <p className="se-error" role="alert">
          {error}
        </p>
      )}
      {!entries && !error && <p className="se-help">Loading…</p>}
      {entries?.length === 0 && <p className="se-help">No versions yet.</p>}
      <ol className="se-history">
        {entries?.map((entry, index) => (
          <li key={entry.sha} className="se-history-row">
            <span>
              <span className="se-outline-label">
                {formatDate(entry.date)}
                {index === 0 && <span className="se-badge">Current</span>}
              </span>
              <span className="se-outline-detail">
                {entry.message} · {entry.author}
              </span>
            </span>
            <button
              type="button"
              className="se-button"
              disabled={opening !== null}
              onClick={async () => {
                setOpening(entry.sha);
                await onOpen(entry);
                setOpening(null);
              }}
            >
              {opening === entry.sha ? "Opening…" : "Open"}
            </button>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

export function ConflictDialog({ onLoadLatest, onOverwrite, onClose }: { onLoadLatest(): void; onOverwrite(): void; onClose(): void }) {
  return (
    <Modal
      title="The site changed while you were editing"
      onClose={onClose}
      actions={
        <>
          <button type="button" className="se-button se-danger" onClick={onOverwrite}>
            Publish mine anyway
          </button>
          <button type="button" className="se-button se-button-primary" onClick={onLoadLatest}>
            Load the latest version
          </button>
        </>
      }
    >
      <p>Someone published changes to this site after you opened the editor, so publishing now would undo theirs.</p>
      <p>
        <strong>Load the latest version</strong> to start from their changes. Yours stay on the undo stack (⌘Z /
        Ctrl+Z) so you can look at them again. <strong>Publish mine anyway</strong> replaces their changes with yours.
      </p>
    </Modal>
  );
}

export function RestoreDialog({ savedAt, onKeep, onDiscard }: { savedAt: number; onKeep(): void; onDiscard(): void }) {
  return (
    <Modal
      title="Unpublished changes found"
      onClose={onKeep}
      actions={
        <>
          <button type="button" className="se-button se-danger" onClick={onDiscard}>
            Discard them
          </button>
          <button type="button" className="se-button se-button-primary" onClick={onKeep}>
            Keep my changes
          </button>
        </>
      }
    >
      <p>You have changes from {formatDate(savedAt)} that weren&rsquo;t published, but the site has been updated since.</p>
      <p>If you keep them and publish, they&rsquo;ll replace those updates.</p>
    </Modal>
  );
}

/** Confirms an import: where the blocks go, and whether the source's site settings come too. */
export function ImportDialog({ site, plan, pageLabel, onImport, onClose }: { site: SiteDef; plan: ImportPlan; pageLabel: string; onImport(options: { mode: "replace" | "append"; site: boolean }): void; onClose(): void }) {
  const [mode, setMode] = useState<"replace" | "append">("replace");
  const [withSite, setWithSite] = useState(false);
  const settings = Object.keys(plan.site).map((key) => site.site[key]?.label ?? key);
  return (
    <Modal
      title={`Import \u201c${plan.label}\u201d`}
      onClose={onClose}
      actions={
        <>
          <button type="button" className="se-button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="se-button se-button-primary" disabled={plan.blocks.length === 0} onClick={() => onImport({ mode, site: withSite })}>
            Import {plan.blocks.length} {plan.blocks.length === 1 ? "section" : "sections"}
          </button>
        </>
      }
    >
      <p>
        From {plan.from}, into {pageLabel}. Its photos are added to this site when you save.
      </p>
      {plan.unknownTypes.length > 0 && (
        <p className="se-help" role="alert">
          This site has no {plan.unknownTypes.join(", ")} {plan.unknownTypes.length === 1 ? "section" : "sections"}, so {plan.unknownTypes.length === 1 ? "it's" : "they're"} left out.
        </p>
      )}
      <fieldset className="se-fieldset">
        <legend className="se-label">The page&rsquo;s sections</legend>
        <label className="se-check">
          <input type="radio" name="se-import-mode" checked={mode === "replace"} onChange={() => setMode("replace")} /> Replace this page&rsquo;s sections
        </label>
        <label className="se-check">
          <input type="radio" name="se-import-mode" checked={mode === "append"} onChange={() => setMode("append")} /> Add them after this page&rsquo;s sections
        </label>
      </fieldset>
      {settings.length > 0 && (
        <label className="se-check">
          <input type="checkbox" checked={withSite} onChange={(event) => setWithSite(event.target.checked)} /> Also replace this site&rsquo;s settings with {plan.from}&rsquo;s: {settings.join(", ")}
        </label>
      )}
    </Modal>
  );
}



export interface PagesActions {
  onOpen(key: string): void;
  /** Copies the pages for Figma, side by side; absent where capturing can't run. */
  onCopy?(keys: string[]): void;
  /** Copies a page and its options for Figma: side by side and titled, the one on the site, a line, the options. */
  onCopyOptions?(key: string): void;
  /** These return what's wrong, or null once done. Absent when the site's pages are set in its code. */
  onAdd?(page: { label: string; path: string; from: string | null; development?: boolean }): string | null;
  /** Renames a page and/or moves it to another address, with its options; or (`option`) renames one of them. */
  onUpdate?(key: string, changes: { label?: string; path?: string; option?: string }): string | null;
  /** Adds another version of a page, at its address in development: one of its options. */
  onAddOption?(of: string, option: { option: string; from: string | null }): string | null;
  onMove?(key: string, delta: number): void;
  onDelete?(keys: string[]): void;
  /** Takes pages off the site, keeping them (Pages → Archived). */
  onArchive?(keys: string[]): void;
  /** Takes pages off the site to work on (Pages → In development): they open, preview and copy for Figma. */
  onDevelop?(keys: string[]): void;
  /** Puts pages in development or archived on the site: an option of a page there takes its place. */
  onRestore?(keys: string[]): void;
}

/** "About · Chapters (/about)": a page's name, its option's and its address, as the copy buttons put them. */
const nameLine = (page: PageEntry) => `${pageName(page)} (${page.path})`;

/** "/landing/split-hero" from "Landing: Split hero", for a new page's address until it's typed. */
const pathFromLabel = (label: string) => normalizePath(label.replace(/:/g, "/")) ?? "";

/** Whether a page is on the site: neither in development nor archived. */
const isLive = (page: PageEntry) => !page.development && !page.archived;

/**
 * Every page of the site, each with its options: other versions of it at its address, in development (in the
 * editor, its Preview and Copy for Figma, not on the site) or archived (folded away). Pages are in three lists: on
 * the site, new ones in development and archived ones. Open one, tick several to copy for Figma, move between the
 * lists or delete, add a page (blank or from another's sections) or an option of one, put an option on the site in
 * place of the one there (which becomes an option), rename a page or an option, give a page another address, and
 * reorder pages within their list. Edits go into the draft, so Undo brings a deleted page back until the next Save.
 */
export function PagesDialog({
  pages,
  current,
  initial,
  device,
  width,
  actions,
  onClose,
}: {
  /** Every page, those in development and archived ones too (marked `development` or `archived`). */
  pages: readonly PageEntry[];
  current: string;
  /** The pages ticked to start with, e.g. the ones last copied. */
  initial: readonly string[];
  device: string;
  width: number;
  actions: PagesActions;
  onClose(): void;
}) {
  const groups = pageOptions(pages);
  const live = groups.filter((group) => isLive(group.head));
  const developing = groups.filter((group) => group.head.development);
  const shelved = groups.filter((group) => group.head.archived);
  const options = groups.reduce((count, group) => count + group.options.length, 0);
  // Pages on the site and in development can be ticked, in the order they're listed, to copy for Figma or move;
  // archived ones are on their own.
  const keys = [...live, ...developing].flatMap((group) => [group.head, ...group.options].map((page) => page.key));
  // The pages on the site, one an address: what visitors see, without the options tried beside them.
  const liveKeys = live.map((group) => group.head.key);
  const entryOf = (key: string) => pages.find((page) => page.key === key);
  const [chosen, setChosen] = useState(() => new Set(initial.filter((key) => keys.includes(key))));
  const [showDeveloping, setShowDeveloping] = useState(true);
  const [showArchived, setShowArchived] = useState(() => shelved.some((group) => [group.head, ...group.archived].some((page) => page.key === current)));
  // The pages whose archived options are unfolded: the open page's, if it's one of them.
  const [openArchived, setOpenArchived] = useState(() => new Set(groups.filter((group) => group.archived.some((page) => page.key === current)).map((group) => group.path)));
  const [editing, setEditing] = useState<{ key: string; kind: "page" | "option"; label: string; path: string; option: string; problem: string | null } | null>(null);
  const [adding, setAdding] = useState<{ label: string; path: string; typedPath: boolean; from: string; development: boolean; problem: string | null } | null>(null);
  const [addingOption, setAddingOption] = useState<{ of: string; option: string; from: string; problem: string | null } | null>(null);
  const [deleting, setDeleting] = useState<string[] | null>(null);
  const [copiedNames, setCopiedNames] = useState<number | null>(null);
  // The page whose name was just copied from its row, and whether the browser let it be.
  const [copiedOne, setCopiedOne] = useState<{ key: string; ok: boolean } | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const editable = !!(actions.onAdd && actions.onUpdate && actions.onMove && actions.onDelete);
  const archivable = editable && !!(actions.onArchive && actions.onRestore);
  const developable = editable && !!(actions.onDevelop && actions.onRestore);
  const optionable = developable && !!actions.onAddOption;
  const ticked = keys.filter((key) => chosen.has(key));
  const onlyLive = ticked.length === liveKeys.length && liveKeys.every((key) => chosen.has(key));
  const tickedLive = ticked.filter((key) => isLive(entryOf(key)!));
  const tickedDeveloping = ticked.filter((key) => entryOf(key)!.development);
  // Only one version of a page can be on the site: putting two of its options on at once isn't offered.
  const twoOfOne = new Set(tickedDeveloping.map((key) => entryOf(key)!.path)).size < tickedDeveloping.length;
  const labelOf = (key: string) => {
    const page = entryOf(key);
    return page ? pageName(page) : key;
  };
  // The page last ticked or unticked: shift-click sets every page from it to the one clicked the same way. Before
  // any click it's the page already ticked: the open one if it is, else the first ticked, else the open one.
  const anchor = useRef<string | null>(initial.includes(current) ? current : (initial[0] ?? current));
  const toggle = (key: string, on: boolean, range: boolean) => {
    const from = anchor.current ? keys.indexOf(anchor.current) : -1;
    const to = keys.indexOf(key);
    const span = range && from >= 0 && to >= 0 ? keys.slice(Math.min(from, to), Math.max(from, to) + 1) : [key];
    anchor.current = key;
    setChosen((now) => {
      const next = new Set(now);
      for (const entry of span) {
        if (on) next.add(entry);
        else next.delete(entry);
      }
      return next;
    });
  };

  const add = () => {
    if (!adding || !actions.onAdd) return;
    const problem = actions.onAdd({ label: adding.label, path: adding.path, from: adding.from || null, development: adding.development });
    if (problem) setAdding({ ...adding, problem });
    else setAdding(null);
  };
  const addOption = () => {
    if (!addingOption || !actions.onAddOption) return;
    const problem = actions.onAddOption(addingOption.of, { option: addingOption.option, from: addingOption.from || null });
    if (problem) setAddingOption({ ...addingOption, problem });
    else setAddingOption(null);
  };
  const save = () => {
    if (!editing || !actions.onUpdate) return;
    const several = groupOf(editing.key)!.options.length + groupOf(editing.key)!.archived.length > 0;
    const changes =
      editing.kind === "option" ? { option: editing.option } : { label: editing.label, path: editing.path, ...(several || entryOf(editing.key)?.option ? { option: editing.option } : {}) };
    const problem = actions.onUpdate(editing.key, changes);
    if (problem) setEditing({ ...editing, problem });
    else setEditing(null);
  };
  const groupOf = (key: string) => groups.find((group) => [group.head, ...group.options, ...group.archived].some((page) => page.key === key));
  const untick = (going: readonly string[]) => setChosen((now) => new Set([...now].filter((key) => !going.includes(key))));
  const confirmDelete = () => {
    if (!deleting || !actions.onDelete) return;
    actions.onDelete(deleting);
    untick(deleting);
    setDeleting(null);
  };
  const archive = (going: string[]) => {
    if (!actions.onArchive) return;
    actions.onArchive(going);
    untick(going);
  };
  // Moved pages stay ticked, as they can still be copied for Figma, and moved again.
  const develop = (going: string[]) => actions.onDevelop?.(going);
  const putOnSite = (going: string[]) => actions.onRestore?.(going);
  /** Copies the ticked pages' names and addresses, one a line, to paste into a prompt or a note. */
  const copyNames = async () => {
    const text = keys
      .filter((key) => chosen.has(key))
      .map((key) => nameLine(entryOf(key)!))
      .join("\n");
    setCopiedOne(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNames(ticked.length);
      setTimeout(() => setCopiedNames(null), 2000);
    } catch {
      setCopiedNames(-1);
    }
  };
  /** Copies one page's name and address, the same way, from the button on its row. */
  const copyName = async (page: PageEntry) => {
    clearTimeout(copiedTimer.current);
    setCopiedNames(null);
    let ok = true;
    try {
      await navigator.clipboard.writeText(nameLine(page));
    } catch {
      ok = false;
    }
    setCopiedOne({ key: page.key, ok });
    copiedTimer.current = setTimeout(() => setCopiedOne(null), 2000);
  };
  useEffect(() => () => clearTimeout(copiedTimer.current), []);
  /** A row's copy button: a tick once copied, and a word if the browser wouldn't. */
  const copyButton = (page: PageEntry) => {
    const done = copiedOne?.key === page.key ? copiedOne.ok : null;
    return (
      <>
        {done === false && <span className="se-pages-copy-problem">Couldn&rsquo;t copy</span>}
        <button type="button" className="se-icon-button" aria-label={`Copy the name of ${pageName(page)}`} title={done ? "Copied" : "Copy name and address"} onClick={() => void copyName(page)}>
          {done ? <CheckIcon /> : <CopyIcon />}
        </button>
      </>
    );
  };
  // A site needs a page on it: taking off (archiving, deleting or moving to development) every page on the site
  // isn't possible. Pages in development and archived ones can always go.
  const leavesSite = (going: readonly string[]) => {
    const off = new Set(going);
    return live.every((group) => off.has(group.head.key));
  };
  const canTakeOff = (going: readonly string[]) => going.length > 0 && !leavesSite(going);
  // Pages whose versions are being deleted but not all of them: the others stay.
  const staying = deleting
    ? groups.filter((group) => deleting.includes(group.head.key) && [...group.options, ...group.archived].some((page) => !deleting.includes(page.key)))
    : [];

  /** A tick box for a page on the site or in development. */
  const tick = (page: PageEntry) => (
    <input
      type="checkbox"
      aria-label={`Select ${pageName(page)}`}
      title="Shift-click to tick or untick every page from the last one you clicked"
      checked={chosen.has(page.key)}
      // Shift-clicking would also select the text between the rows.
      onMouseDown={(event) => {
        if (event.shiftKey) event.preventDefault();
      }}
      onChange={(event) => toggle(page.key, event.target.checked, (event.nativeEvent as MouseEvent).shiftKey === true)}
    />
  );

  /** The form a page or an option is renamed in, in place of its row. */
  const renameForm = (page: PageEntry) => {
    if (!editing || editing.key !== page.key) return null;
    const group = groupOf(page.key)!;
    const several = group.options.length + group.archived.length > 0 || !!page.option;
    return (
      <form
        className="se-pages-form se-pages-form-inline"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        {editing.kind === "page" && (
          <>
            <label className="se-field">
              <span className="se-label">Name</span>
              <input className="se-input" autoFocus value={editing.label} onChange={(event) => setEditing({ ...editing, label: event.target.value, problem: null })} />
            </label>
            <label className="se-field">
              <span className="se-label">Address</span>
              <input className="se-input" value={editing.path} onChange={(event) => setEditing({ ...editing, path: event.target.value, problem: null })} />
            </label>
            {several && <p className="se-help se-pages-form-note">The page&rsquo;s options share its name and address, so they change with it.</p>}
          </>
        )}
        {(editing.kind === "option" || several) && (
          <label className="se-field">
            <span className="se-label">{editing.kind === "page" ? "This version’s option name" : "Option name"}</span>
            <input
              className="se-input"
              autoFocus={editing.kind === "option"}
              value={editing.option}
              placeholder={editing.kind === "page" ? "Optional" : undefined}
              onChange={(event) => setEditing({ ...editing, option: event.target.value, problem: null })}
            />
          </label>
        )}
        {editing.problem && (
          <p className="se-help se-problem" role="alert">
            {editing.problem}
          </p>
        )}
        <span className="se-pages-toolbar-actions">
          <button type="button" className="se-button" onClick={() => setEditing(null)}>
            Cancel
          </button>
          <button type="submit" className="se-button se-button-primary">
            Save
          </button>
        </span>
      </form>
    );
  };

  const deleteButton = (page: PageEntry, label = pageName(page)) => (
    <button
      type="button"
      className="se-icon-button se-danger"
      aria-label={`Delete ${label}`}
      title="Delete"
      disabled={isLive(page) && !canTakeOff([page.key])}
      onClick={() => setDeleting([page.key])}
    >
      <TrashIcon />
    </button>
  );

  /** "Put on site" for a version off it: in place of the page's one on the site, if it has one. */
  const putOnSiteButton = (page: PageEntry, group: PageOptions) => {
    const there = isLive(group.head) ? group.head : null;
    return (
      <button
        type="button"
        className="se-button se-button-quiet"
        aria-label={`Put ${pageName(page)} on the site`}
        title={there ? `On the site in place of ${optionName(there)} once you save; ${optionName(there)} becomes one of its options` : "On the site once you save"}
        onClick={() => putOnSite([page.key])}
      >
        Put on site
      </button>
    );
  };

  /** One of a page's options in development: its name, to open it, and what can be done to it. */
  const optionRow = (page: PageEntry, group: PageOptions) => (
    <li key={page.key}>
      {editing?.key === page.key ? (
        renameForm(page)
      ) : (
        <div className="se-pages-row se-pages-option-row" aria-current={page.key === current ? "page" : undefined}>
          {tick(page)}
          <button type="button" className="se-pages-open" onClick={() => actions.onOpen(page.key)} title={`Open ${pageName(page)}`}>
            <span className="se-pages-label">{optionName(page)}</span>
          </button>
          <span className="se-list-actions">
            {copyButton(page)}
            {editable && (
              <>
                {developable && putOnSiteButton(page, group)}
                <button type="button" className="se-button se-button-quiet" onClick={() => setEditing({ key: page.key, kind: "option", label: page.label, path: page.path, option: page.option ?? "", problem: null })}>
                  Rename
                </button>
                {archivable && (
                  <button type="button" className="se-icon-button" aria-label={`Archive ${pageName(page)}`} title="Archive: kept with the page's archived options" onClick={() => archive([page.key])}>
                    <ArchiveIcon />
                  </button>
                )}
                {deleteButton(page)}
              </>
            )}
          </span>
        </div>
      )}
    </li>
  );

  /** An archived page or option: its name, to open it, and what can be done to it. */
  const archivedRow = (page: PageEntry, group: PageOptions, asOption: boolean) => (
    <li key={page.key}>
      {editing?.key === page.key ? (
        renameForm(page)
      ) : (
        <div className={`se-pages-row${asOption ? " se-pages-option-row" : ""}`} aria-current={page.key === current ? "page" : undefined}>
          <button type="button" className="se-pages-open" onClick={() => actions.onOpen(page.key)} title={`Open ${pageName(page)}`}>
            <span className="se-pages-label">{asOption ? optionName(page) : pageName(page)}</span>
            {!asOption && <span className="se-pages-path">{page.path}</span>}
          </button>
          <span className="se-list-actions">
            {copyButton(page)}
            {developable && (
              <button
                type="button"
                className="se-button se-button-quiet"
                aria-label={`Move ${pageName(page)} to In development`}
                title={asOption ? "Off the archive, with the page's options in development" : "Off the archive, to work on"}
                onClick={() => develop([page.key])}
              >
                To development
              </button>
            )}
            {archivable && putOnSiteButton(page, group)}
            {editable && asOption && (
              <button type="button" className="se-button se-button-quiet" onClick={() => setEditing({ key: page.key, kind: "option", label: page.label, path: page.path, option: page.option ?? "", problem: null })}>
                Rename
              </button>
            )}
            {archivable && deleteButton(page)}
          </span>
        </div>
      )}
    </li>
  );

  /** Adding an option to a page: its name and which version it starts from. */
  const addOptionForm = (group: PageOptions) =>
    addingOption?.of === group.head.key && (
      <form
        className="se-pages-form se-pages-form-option"
        onSubmit={(event) => {
          event.preventDefault();
          addOption();
        }}
      >
        <label className="se-field">
          <span className="se-label">Option name</span>
          <input
            className="se-input"
            autoFocus
            value={addingOption.option}
            placeholder="e.g. Chapters"
            onChange={(event) => setAddingOption({ ...addingOption, option: event.target.value, problem: null })}
          />
        </label>
        <label className="se-field">
          <span className="se-label">Start from</span>
          <select className="se-input" value={addingOption.from} onChange={(event) => setAddingOption({ ...addingOption, from: event.target.value })}>
            {[group.head, ...group.options, ...group.archived].map((page) => (
              <option key={page.key} value={page.key}>
                A copy of {optionName(page)}
                {isLive(page) ? " (on the site)" : page.archived ? " (archived)" : ""}
              </option>
            ))}
            <option value="">A blank page</option>
          </select>
        </label>
        <p className="se-help se-pages-form-note">
          Another version of {group.head.label}, at {group.path}: in development, so only in the editor, its Preview and Figma copies until you put it on the site in place of the one
          there.
        </p>
        {addingOption.problem && (
          <p className="se-help se-problem" role="alert">
            {addingOption.problem}
          </p>
        )}
        <span className="se-pages-toolbar-actions">
          <button type="button" className="se-button" onClick={() => setAddingOption(null)}>
            Cancel
          </button>
          <button type="submit" className="se-button se-button-primary">
            Add option
          </button>
        </span>
      </form>
    );

  /** A page's archived options, folded away under it. */
  const archivedOptions = (group: PageOptions) =>
    group.archived.length > 0 && (
      <details
        className="se-pages-options-archived se-pages-archived"
        open={openArchived.has(group.path)}
        onToggle={(event) => {
          const open = event.currentTarget.open;
          setOpenArchived((now) => {
            const next = new Set(now);
            if (open) next.add(group.path);
            else next.delete(group.path);
            return next;
          });
        }}
      >
        <summary>
          Archived options <span className="se-pages-count">{group.archived.length}</span>
        </summary>
        <ul className="se-pages-options">{group.archived.map((page) => archivedRow(page, group, true))}</ul>
      </details>
    );

  /** A page on the site or a new one in development: a tick box, its name to open it, what can be done to it, and its options. */
  const pageRow = (group: PageOptions, index: number, list: readonly PageOptions[]) => {
    const page = group.head;
    return (
      <li key={group.path} className="se-pages-page">
        {editing?.key === page.key ? (
          renameForm(page)
        ) : (
          <div className="se-pages-row" aria-current={page.key === current ? "page" : undefined}>
            {tick(page)}
            <button type="button" className="se-pages-open" onClick={() => actions.onOpen(page.key)} title={`Open ${pageName(page)}`}>
              <span className="se-pages-label">
                {page.label}
                {page.option && <span className="se-pages-option-name"> · {page.option}</span>}
              </span>
              <span className="se-pages-path">
                {page.path}
                {group.options.length > 0 ? ` · ${group.options.length} ${group.options.length === 1 ? "option" : "options"}` : ""}
              </span>
            </button>
            <span className="se-list-actions">
              {copyButton(page)}
              {actions.onCopyOptions && group.options.length > 0 && (
                <button
                  type="button"
                  className="se-icon-button"
                  aria-label={`Copy ${page.label} and its options for Figma`}
                  title={`Copy for Figma with its ${group.options.length === 1 ? "option" : `${group.options.length} options`}: side by side and titled, the one on the site first, a line, then the options (${device}, ${width}px wide)`}
                  onClick={() => actions.onCopyOptions!(page.key)}
                >
                  <CameraIcon />
                </button>
              )}
              {editable && (
                <>
                  {page.development && developable && putOnSiteButton(page, group)}
                  {optionable && (
                    <button
                      type="button"
                      className="se-button se-button-quiet"
                      title="Another version of this page to try, at its address, in development"
                      disabled={!!addingOption}
                      onClick={() => setAddingOption({ of: page.key, option: "", from: page.key, problem: null })}
                    >
                      Add option
                    </button>
                  )}
                  <button
                    type="button"
                    className="se-button se-button-quiet"
                    onClick={() => setEditing({ key: page.key, kind: "page", label: page.label, path: page.path, option: page.option ?? "", problem: null })}
                  >
                    Rename
                  </button>
                  <button type="button" className="se-icon-button" aria-label={`Move ${page.label} up`} title="Move up" disabled={index === 0} onClick={() => actions.onMove!(page.key, -1)}>
                    <UpIcon />
                  </button>
                  <button
                    type="button"
                    className="se-icon-button"
                    aria-label={`Move ${page.label} down`}
                    title="Move down"
                    disabled={index === list.length - 1}
                    onClick={() => actions.onMove!(page.key, 1)}
                  >
                    <DownIcon />
                  </button>
                  {isLive(page) && developable && (
                    <button
                      type="button"
                      className="se-icon-button"
                      aria-label={`Move ${pageName(page)} to In development`}
                      title="To In development: off the site, still in the editor, Preview and Figma copies"
                      disabled={!canTakeOff([page.key])}
                      onClick={() => develop([page.key])}
                    >
                      <DevelopIcon />
                    </button>
                  )}
                  {archivable && (
                    <button
                      type="button"
                      className="se-icon-button"
                      aria-label={`Archive ${pageName(page)}`}
                      title="Archive: off the site, kept here"
                      disabled={isLive(page) && !canTakeOff([page.key])}
                      onClick={() => archive([page.key])}
                    >
                      <ArchiveIcon />
                    </button>
                  )}
                  {deleteButton(page)}
                </>
              )}
            </span>
          </div>
        )}
        {addOptionForm(group)}
        {group.options.length > 0 && <ul className="se-pages-options">{group.options.map((option) => optionRow(option, group))}</ul>}
        {archivedOptions(group)}
      </li>
    );
  };

  return (
    <Modal
      title="Pages"
      wide
      onClose={onClose}
      actions={
        <button type="button" className="se-button" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="se-pages-toolbar">
        <span className="se-pages-select">
          <label className="se-check">
            <input
              type="checkbox"
              checked={keys.length > 0 && ticked.length === keys.length}
              ref={(input) => {
                if (input) input.indeterminate = ticked.length > 0 && ticked.length < keys.length;
              }}
              onChange={(event) => setChosen(event.target.checked ? new Set(keys) : new Set())}
            />{" "}
            {ticked.length ? `${ticked.length} selected` : "Select all"}
          </label>
          <button
            type="button"
            className="se-button se-button-quiet"
            aria-pressed={liveKeys.length > 0 && onlyLive}
            disabled={liveKeys.length === 0}
            onClick={() => {
              anchor.current = liveKeys[0] ?? anchor.current;
              setChosen(new Set(liveKeys));
            }}
            title={`Tick the ${liveKeys.length === 1 ? "page" : `${liveKeys.length} pages`} on the site, one an address, and nothing else: no options, nothing in development`}
          >
            Select live pages
          </button>
        </span>
        <span className="se-pages-toolbar-actions">
          <button type="button" className="se-button" disabled={ticked.length === 0} onClick={() => void copyNames()} title="Names and addresses, one a line, e.g. to mention in a prompt">
            <CopyIcon />
            {copiedNames === null ? "Copy names" : copiedNames < 0 ? "Couldn't copy" : `Copied ${copiedNames}`}
          </button>
          <span className="se-visually-hidden" role="status">
            {copiedOne
              ? copiedOne.ok
                ? `Copied the name of ${labelOf(copiedOne.key)}`
                : `Couldn't copy the name of ${labelOf(copiedOne.key)}`
              : copiedNames !== null && copiedNames >= 0
                ? `Copied ${copiedNames} ${copiedNames === 1 ? "name" : "names"}`
                : ""}
          </span>
          {actions.onCopy && (
            <button type="button" className="se-button" disabled={ticked.length === 0} onClick={() => actions.onCopy!(ticked)} title={`Side by side, a frame each, ${device} (${width}px wide)`}>
              <CameraIcon />
              Copy for Figma
            </button>
          )}
          {developable && (
            <button
              type="button"
              className="se-button"
              disabled={tickedDeveloping.length === 0 || twoOfOne}
              onClick={() => putOnSite(tickedDeveloping)}
              title={
                twoOfOne
                  ? "Two of the ticked pages are options of one page, which has one version on the site"
                  : "The ticked pages in development, on the site once you save: an option in place of its page's one there"
              }
            >
              Put on site
            </button>
          )}
          {developable && (
            <button
              type="button"
              className="se-button"
              disabled={!canTakeOff(tickedLive)}
              onClick={() => develop(tickedLive)}
              title="The ticked pages on the site, off it and under In development: still in the editor, Preview and Figma copies"
            >
              <DevelopIcon />
              To development
            </button>
          )}
          {archivable && (
            <button type="button" className="se-button" disabled={!canTakeOff(ticked)} onClick={() => archive(ticked)} title="Off the site, kept here under Archived to put back">
              <ArchiveIcon />
              Archive
            </button>
          )}
          {editable && (
            <button type="button" className="se-button se-danger" disabled={!canTakeOff(ticked)} onClick={() => setDeleting(ticked)}>
              <TrashIcon />
              Delete
            </button>
          )}
          {editable && (
            <button
              type="button"
              className="se-button se-button-primary"
              disabled={!!adding}
              onClick={() => setAdding({ label: "", path: "", typedPath: false, from: "", development: developable, problem: null })}
            >
              <PlusIcon />
              Add page
            </button>
          )}
        </span>
      </div>

      {deleting && (
        // A popup of its own, over this one, so it's seen however far the list is scrolled.
        <Modal
          title={deleting.length === 1 ? `Delete “${labelOf(deleting[0]!)}”?` : `Delete ${deleting.length} pages?`}
          onClose={() => setDeleting(null)}
          actions={
            <>
              <button type="button" className="se-button" autoFocus onClick={() => setDeleting(null)}>
                Cancel
              </button>
              <button type="button" className="se-button se-button-primary se-danger-fill" onClick={confirmDelete}>
                Delete
              </button>
            </>
          }
        >
          {deleting.length > 1 && (
            <ul className="se-pages-doomed">
              {deleting.map((key) => (
                <li key={key}>{labelOf(key)}</li>
              ))}
            </ul>
          )}
          {staying.length > 0 && (
            <p>
              {staying.map((group) => group.head.label).join(", ")}: the other {staying.length === 1 ? "options stay" : "pages' options stay"}, in Pages.
            </p>
          )}
          <p>Undo brings {deleting.length === 1 ? "it" : "them"} back until you save.</p>
        </Modal>
      )}

      {adding && (
        <form
          className="se-pages-form"
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <label className="se-field">
            <span className="se-label">Name</span>
            <input
              className="se-input"
              autoFocus
              value={adding.label}
              onChange={(event) => setAdding({ ...adding, label: event.target.value, path: adding.typedPath ? adding.path : pathFromLabel(event.target.value), problem: null })}
            />
          </label>
          <label className="se-field">
            <span className="se-label">Address</span>
            <input className="se-input" value={adding.path} placeholder="/about" onChange={(event) => setAdding({ ...adding, path: event.target.value, typedPath: true, problem: null })} />
          </label>
          <label className="se-field">
            <span className="se-label">Start from</span>
            <select className="se-input" value={adding.from} onChange={(event) => setAdding({ ...adding, from: event.target.value })}>
              <option value="">A blank page</option>
              {pages.map((page) => (
                <option key={page.key} value={page.key}>
                  A copy of {pageName(page)}
                  {page.archived ? " (archived)" : page.development ? " (in development)" : ""}
                </option>
              ))}
            </select>
          </label>
          {developable && (
            <label className="se-field">
              <span className="se-label">Put it</span>
              <select
                className="se-input"
                value={adding.development ? "development" : "site"}
                onChange={(event) => setAdding({ ...adding, development: event.target.value === "development", problem: null })}
              >
                <option value="development">In development</option>
                <option value="site">On the site</option>
              </select>
            </label>
          )}
          {optionable && <p className="se-help se-pages-form-note">A page at a new address. To try another version of a page, use Add option on its row.</p>}
          {adding.problem && (
            <p className="se-help se-problem" role="alert">
              {adding.problem}
            </p>
          )}
          <span className="se-pages-toolbar-actions">
            <button type="button" className="se-button" onClick={() => setAdding(null)}>
              Cancel
            </button>
            <button type="submit" className="se-button se-button-primary">
              Add page
            </button>
          </span>
        </form>
      )}

      {!editable && <p className="se-help">This site&rsquo;s pages are set in its code, so here they can be opened and copied, not changed.</p>}

      {(developing.length > 0 || shelved.length > 0 || options > 0) && (
        <h3 className="se-pages-heading">
          On the site <span className="se-pages-count">{live.length}</span>
        </h3>
      )}
      {options > 0 && <p className="se-help">A page&rsquo;s options are other versions of it, at its address: in development until one is put on the site in its place.</p>}
      <ul className="se-pages-list">{live.map((group, index) => pageRow(group, index, live))}</ul>

      {developing.length > 0 && (
        <details className="se-pages-group" open={showDeveloping} onToggle={(event) => setShowDeveloping(event.currentTarget.open)}>
          <summary>
            New pages in development <span className="se-pages-count">{developing.length}</span>
          </summary>
          <p className="se-help">At addresses the site doesn&rsquo;t have yet. Not on the site: in the editor, its Preview and Copy for Figma only. Put one on the site when it&rsquo;s ready.</p>
          <ul className="se-pages-list">{developing.map((group, index) => pageRow(group, index, developing))}</ul>
        </details>
      )}

      {shelved.length > 0 && (
        <details className="se-pages-group se-pages-archived" open={showArchived} onToggle={(event) => setShowArchived(event.currentTarget.open)}>
          <summary>
            Archived pages <span className="se-pages-count">{shelved.length}</span>
          </summary>
          <p className="se-help">Not on the site. Kept with their sections, to open, put back or delete. A page&rsquo;s archived options are under it.</p>
          <ul className="se-pages-list">
            {shelved.map((group) => (
              <Fragment key={group.path}>
                {archivedRow(group.head, group, false)}
                {group.archived.length > 0 && (
                  <li className="se-pages-page">
                    <ul className="se-pages-options">{group.archived.map((page) => archivedRow(page, group, true))}</ul>
                  </li>
                )}
              </Fragment>
            ))}
          </ul>
        </details>
      )}
    </Modal>
  );
}
