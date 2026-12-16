"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { normalizePath, type PageEntry, type SiteDef } from "../../schema.js";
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
  /** These return what's wrong, or null once done. Absent when the site's pages are set in its code. */
  onAdd?(page: { label: string; path: string; from: string | null; development?: boolean }): string | null;
  onUpdate?(key: string, changes: { label: string; path: string }): string | null;
  onMove?(key: string, delta: number): void;
  onDelete?(keys: string[]): void;
  /** Takes pages off the site, keeping them (Pages → Archived). */
  onArchive?(keys: string[]): void;
  /** Takes pages off the site to work on (Pages → In development): they open, preview and copy for Figma. */
  onDevelop?(keys: string[]): void;
  /** Puts pages in development or archived on the site. */
  onRestore?(keys: string[]): void;
}

/** "BOAT: Home 6 (/boat/home-6)": a page's name and address, as the copy buttons put them. */
const nameLine = (page: PageEntry) => `${page.label} (${page.path})`;

/** "/landing/split-hero" from "Landing: Split hero", for a new page's address until it's typed. */
const pathFromLabel = (label: string) => normalizePath(label.replace(/:/g, "/")) ?? "";

/**
 * Every page of the site, in three lists: on the site, in development (being worked on: in the editor, its Preview
 * and Copy for Figma, not on the site) and archived (off the site, kept with their sections, folded away). Open one,
 * tick several to copy for Figma, move between the lists or delete, add a page (blank or from another page's
 * sections), rename one or give it another address, and reorder them within their list. Edits go into the draft,
 * so Undo brings a deleted page back until the next Save.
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
  const live = pages.filter((page) => !page.archived && !page.development);
  const developing = pages.filter((page) => page.development);
  const shelved = pages.filter((page) => page.archived);
  // Pages on the site and in development can be ticked, to copy for Figma or move; archived ones are on their own.
  const keys = [...live, ...developing].map((page) => page.key);
  const liveKeys = new Set(live.map((page) => page.key));
  const developingKeys = new Set(developing.map((page) => page.key));
  const [chosen, setChosen] = useState(() => new Set(initial.filter((key) => keys.includes(key))));
  const [showDeveloping, setShowDeveloping] = useState(true);
  const [showArchived, setShowArchived] = useState(() => shelved.some((page) => page.key === current));
  const [editing, setEditing] = useState<{ key: string; label: string; path: string; problem: string | null } | null>(null);
  const [adding, setAdding] = useState<{ label: string; path: string; typedPath: boolean; from: string; development: boolean; problem: string | null } | null>(null);
  const [deleting, setDeleting] = useState<string[] | null>(null);
  const [copiedNames, setCopiedNames] = useState<number | null>(null);
  // The page whose name was just copied from its row, and whether the browser let it be.
  const [copiedOne, setCopiedOne] = useState<{ key: string; ok: boolean } | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const editable = !!(actions.onAdd && actions.onUpdate && actions.onMove && actions.onDelete);
  const archivable = editable && !!(actions.onArchive && actions.onRestore);
  const developable = editable && !!(actions.onDevelop && actions.onRestore);
  const ticked = keys.filter((key) => chosen.has(key));
  const tickedLive = ticked.filter((key) => liveKeys.has(key));
  const tickedDeveloping = ticked.filter((key) => developingKeys.has(key));
  const labelOf = (key: string) => pages.find((page) => page.key === key)?.label ?? key;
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
  const save = () => {
    if (!editing || !actions.onUpdate) return;
    const problem = actions.onUpdate(editing.key, { label: editing.label, path: editing.path });
    if (problem) setEditing({ ...editing, problem });
    else setEditing(null);
  };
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
    const text = pages
      .filter((page) => chosen.has(page.key))
      .map(nameLine)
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
        <button type="button" className="se-icon-button" aria-label={`Copy the name of ${page.label}`} title={done ? "Copied" : "Copy name and address"} onClick={() => void copyName(page)}>
          {done ? <CheckIcon /> : <CopyIcon />}
        </button>
      </>
    );
  };
  // A site needs a page on it: taking off (archiving, deleting or moving to development) every page on the site
  // isn't possible. Pages in development and archived ones can always go.
  const leavesSite = (going: readonly string[]) => {
    const off = new Set(going);
    return live.every((page) => off.has(page.key));
  };
  const canTakeOff = (going: readonly string[]) => going.length > 0 && !leavesSite(going);

  /** A page on the site or in development: a tick box, its name to open it, and what can be done to it. */
  const row = (page: PageEntry, index: number, list: readonly PageEntry[]) => (
    <li key={page.key} className="se-pages-row" aria-current={page.key === current ? "page" : undefined}>
      {editing?.key === page.key ? (
        <form
          className="se-pages-form se-pages-form-inline"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <label className="se-field">
            <span className="se-label">Name</span>
            <input className="se-input" autoFocus value={editing.label} onChange={(event) => setEditing({ ...editing, label: event.target.value, problem: null })} />
          </label>
          <label className="se-field">
            <span className="se-label">Address</span>
            <input className="se-input" value={editing.path} onChange={(event) => setEditing({ ...editing, path: event.target.value, problem: null })} />
          </label>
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
      ) : (
        <>
          <input
            type="checkbox"
            aria-label={`Select ${page.label}`}
            title="Shift-click to tick or untick every page from the last one you clicked"
            checked={chosen.has(page.key)}
            // Shift-clicking would also select the text between the rows.
            onMouseDown={(event) => {
              if (event.shiftKey) event.preventDefault();
            }}
            onChange={(event) => toggle(page.key, event.target.checked, (event.nativeEvent as MouseEvent).shiftKey === true)}
          />
          <button type="button" className="se-pages-open" onClick={() => actions.onOpen(page.key)} title={`Open ${page.label}`}>
            <span className="se-pages-label">{page.label}</span>
            <span className="se-pages-path">{page.path}</span>
          </button>
          <span className="se-list-actions">
            {copyButton(page)}
            {editable && (
              <>
                {page.development && developable && (
                  <button type="button" className="se-button se-button-quiet" aria-label={`Put ${page.label} on the site`} title="On the site once you save" onClick={() => putOnSite([page.key])}>
                    Put on site
                  </button>
                )}
                <button type="button" className="se-button se-button-quiet" onClick={() => setEditing({ key: page.key, label: page.label, path: page.path, problem: null })}>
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
                {!page.development && developable && (
                  <button
                    type="button"
                    className="se-icon-button"
                    aria-label={`Move ${page.label} to In development`}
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
                    aria-label={`Archive ${page.label}`}
                    title="Archive: off the site, kept here"
                    disabled={!canTakeOff([page.key])}
                    onClick={() => archive([page.key])}
                  >
                    <ArchiveIcon />
                  </button>
                )}
                <button
                  type="button"
                  className="se-icon-button se-danger"
                  aria-label={`Delete ${page.label}`}
                  title="Delete"
                  disabled={!canTakeOff([page.key])}
                  onClick={() => setDeleting([page.key])}
                >
                  <TrashIcon />
                </button>
              </>
            )}
          </span>
        </>
      )}
    </li>
  );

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
              disabled={tickedDeveloping.length === 0}
              onClick={() => putOnSite(tickedDeveloping)}
              title="The ticked pages in development, on the site once you save"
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
                  A copy of {page.label}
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

      {(developing.length > 0 || shelved.length > 0) && (
        <h3 className="se-pages-heading">
          On the site <span className="se-pages-count">{live.length}</span>
        </h3>
      )}
      <ul className="se-pages-list">{live.map((page, index) => row(page, index, live))}</ul>

      {developing.length > 0 && (
        <details className="se-pages-group" open={showDeveloping} onToggle={(event) => setShowDeveloping(event.currentTarget.open)}>
          <summary>
            In development <span className="se-pages-count">{developing.length}</span>
          </summary>
          <p className="se-help">Not on the site: in the editor, its Preview and Copy for Figma only. Put one on the site when it&rsquo;s ready.</p>
          <ul className="se-pages-list">{developing.map((page, index) => row(page, index, developing))}</ul>
        </details>
      )}

      {shelved.length > 0 && (
        <details className="se-pages-group se-pages-archived" open={showArchived} onToggle={(event) => setShowArchived(event.currentTarget.open)}>
          <summary>
            Archived <span className="se-pages-count">{shelved.length}</span>
          </summary>
          <p className="se-help">Not on the site. Kept with their sections, to open, put back or delete.</p>
          <ul className="se-pages-list">
            {shelved.map((page) => (
              <li key={page.key} className="se-pages-row" aria-current={page.key === current ? "page" : undefined}>
                <button type="button" className="se-pages-open" onClick={() => actions.onOpen(page.key)} title={`Open ${page.label}`}>
                  <span className="se-pages-label">{page.label}</span>
                  <span className="se-pages-path">{page.path}</span>
                </button>
                <span className="se-list-actions">
                  {copyButton(page)}
                  {developable && (
                    <button
                      type="button"
                      className="se-button se-button-quiet"
                      aria-label={`Move ${page.label} to In development`}
                      title="Off the archive, to work on"
                      onClick={() => develop([page.key])}
                    >
                      To development
                    </button>
                  )}
                  {archivable && (
                    <>
                      <button
                        type="button"
                        className="se-button se-button-quiet"
                        aria-label={`Put ${page.label} on the site`}
                        title="Back on the site once you save"
                        onClick={() => putOnSite([page.key])}
                      >
                        Put on site
                      </button>
                      <button type="button" className="se-icon-button se-danger" aria-label={`Delete ${page.label}`} title="Delete" onClick={() => setDeleting([page.key])}>
                        <TrashIcon />
                      </button>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Modal>
  );
}
