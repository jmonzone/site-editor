"use client";

import { Fragment, useEffect, useRef } from "react";
import {
  blockSummary,
  canMoveTarget,
  fieldForTarget,
  findBlock,
  formatPath,
  getTargetValue,
  isBlockTarget,
  isItemTarget,
  labelForTarget,
  pageBlocks,
  SITE_ROOT,
  targetChain,
  targetKey,
  type Target,
} from "../../content.js";
import type { BlockAction } from "../../protocol.js";
import { findPage, hasPageFields, isFigmaOnly, normalizeValue, pageField, pageList, pageName, type ListField, type PageEntry, type RawContent, type SiteDef } from "../../schema.js";
import { BackIcon, CopyIcon, DownIcon, PlusIcon, SettingsIcon, TrashIcon, UpIcon } from "../icons.js";
import { controlIn, FieldControl, type FieldHandlers } from "./Fields.js";

interface PanelProps {
  site: SiteDef;
  content: RawContent;
  page: string;
  selection: Target | null;
  /** A field to focus in the inspector, chosen on the page. */
  focus: Target | null;
  handlers: FieldHandlers;
  /** For the open page's own settings, shown at the top of its outline. */
  pageHandlers: FieldHandlers;
  onSelect(target: Target | null): void;
  onAction(action: BlockAction, target: Target): void;
  onAddBlock(after: string | null): void;
  /** Puts a block only in Figma copies (below the page there, not on the site), or back on the page. */
  onFigmaOnly(id: string, on: boolean): void;
}


export function Panel(props: PanelProps) {
  return props.selection ? <Inspector {...props} selection={props.selection} /> : <PageOutline {...props} />;
}

/** Where the open page is, when it isn't on the site: an option of a page that is, a new page, or archived. */
function PlaceNote({ site, content, entry }: { site: SiteDef; content: RawContent; entry: PageEntry }) {
  if (!entry.archived && !entry.development) return null;
  const onSite = pageList(site, content).find((other) => other.path === entry.path);
  const text = onSite
    ? `${entry.archived ? "Archived option" : "An option in development"} of ${onSite.label}: not on the site, only here, in Preview and in Figma copies. Put it on the site in its place from Pages.`
    : entry.archived
      ? "Archived: not on the site. Put it back from Pages."
      : "In development: not on the site, only here, in Preview and in Figma copies. Put it on the site from Pages.";
  return <p className="se-help se-archived-note">{text}</p>;
}

function PageOutline({ site, content, page, pageHandlers, onSelect, onAction, onAddBlock }: PanelProps) {
  const blocks = pageBlocks(content, page);
  const entry = findPage(site, content, page);
  const settings = pageField(site);
  return (
    <div className="se-panel-scroll">
      <section className="se-panel-section">
        <h2 className="se-panel-title">{entry ? pageName(entry) : "Page"}</h2>
        {entry && <PlaceNote site={site} content={content} entry={entry} />}
        {hasPageFields(site) && (
          <div className="se-page-settings">
            <FieldControl field={settings} value={normalizeValue(settings, content.pages[page]?.settings)} path={[]} handlers={pageHandlers} bare />
          </div>
        )}
        <p className="se-help">Sections on this page, top to bottom.</p>
        <ol className="se-outline">
          {blocks.map((entry, index) => {
            const { label, detail } = blockSummary(site, entry);
            const target = { root: entry.id, path: [] };
            return (
              <li key={entry.id} className="se-outline-row">
                <button type="button" className="se-outline-open" onClick={() => onSelect(target)}>
                  <span className="se-outline-label">
                    {label}
                    {isFigmaOnly(entry) && <span className="se-outline-tag">Only in Figma</span>}
                  </span>
                  {detail && <span className="se-outline-detail">{detail}</span>}
                </button>
                <span className="se-list-actions">
                  <button type="button" className="se-icon-button" title="Move up" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => onAction("moveUp", target)}>
                    <UpIcon />
                  </button>
                  <button type="button" className="se-icon-button" title="Move down" aria-label={`Move ${label} down`} disabled={index === blocks.length - 1} onClick={() => onAction("moveDown", target)}>
                    <DownIcon />
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
        {blocks.length === 0 && <p className="se-help">This page has no sections yet.</p>}
        <button type="button" className="se-button se-add" onClick={() => onAddBlock(null)}>
          <PlusIcon />
          Add a section
        </button>
      </section>
      <section className="se-panel-section">
        <button type="button" className="se-outline-open se-settings-link" onClick={() => onSelect({ root: SITE_ROOT, path: [] })}>
          <SettingsIcon />
          <span>
            <span className="se-outline-label">Site settings</span>
            <span className="se-outline-detail">Shared across pages: name, contact details, menu</span>
          </span>
        </button>
      </section>
      <section className="se-panel-section se-tips">
        <h3 className="se-label">Tips</h3>
        <ul>
          <li>Click anything on the page to select it. Click selected text again to type.</li>
          <li>Esc selects the surrounding section. ⌘Z / Ctrl+Z undoes.</li>
          <li>Nothing goes live until you press Publish.</li>
        </ul>
      </section>
    </div>
  );
}

function Inspector({ site, content, page, selection, focus, handlers, onSelect, onAction, onFigmaOnly }: PanelProps & { selection: Target }) {
  const body = useRef<HTMLDivElement>(null);
  const field = fieldForTarget(site, content, page, selection);
  const value = getTargetValue(content, page, selection);
  const chain = targetChain(selection);
  const movable = isBlockTarget(selection) || isItemTarget(selection);
  const title = labelForTarget(site, content, page, selection);

  const itemName = isItemTarget(selection)
    ? ((fieldForTarget(site, content, page, { root: selection.root, path: selection.path.slice(0, -1) }) as ListField | null)?.itemLabel ?? "item").toLowerCase()
    : "section";

  // Focus the input for a field picked on the page.
  const focusKey = focus ? targetKey(focus) : null;
  useEffect(() => {
    if (!focus || focus.root !== selection.root) return;
    const relative = formatPath(focus.path.slice(selection.path.length));
    const marked = body.current?.querySelector<HTMLElement>(`[data-se-path="${CSS.escape(relative)}"]`);
    const control = controlIn(marked);
    marked?.scrollIntoView({ block: "center" });
    control?.focus({ preventScroll: true });
  }, [focusKey]);

  // Paths inside the inspector are relative to the selection.
  const relative: FieldHandlers = {
    ...handlers,
    change: (path, next) => handlers.change([...selection.path, ...path], next),
    select: (path) => handlers.select([...selection.path, ...path]),
    upload: (path, file, kind) => handlers.upload([...selection.path, ...path], file, kind),
    palette: (path, palette) => handlers.palette([...selection.path, ...path], palette),
  };

  return (
    <div className="se-panel-scroll">
      <div className="se-inspector-head">
        <button type="button" className="se-back" onClick={() => onSelect(null)}>
          <BackIcon />
          Page
        </button>
        {chain.length > 1 && (
          <nav className="se-crumbs" aria-label="Selected element">
            {chain.slice(0, -1).map((target, index) => (
              <Fragment key={targetKey(target)}>
                {index > 0 && <span className="se-crumb-sep" aria-hidden="true">›</span>}
                <button type="button" className="se-crumb" onClick={() => onSelect(target)}>
                  {labelForTarget(site, content, page, target)}
                </button>
              </Fragment>
            ))}
          </nav>
        )}
        <h2 className="se-panel-title">{title}</h2>
        {movable && (
          <div className="se-inspector-actions">
            <button type="button" className="se-icon-button" title="Move up" aria-label="Move up" disabled={!canMoveTarget(content, page, selection, -1)} onClick={() => onAction("moveUp", selection)}>
              <UpIcon />
            </button>
            <button type="button" className="se-icon-button" title="Move down" aria-label="Move down" disabled={!canMoveTarget(content, page, selection, 1)} onClick={() => onAction("moveDown", selection)}>
              <DownIcon />
            </button>
            <button type="button" className="se-button" onClick={() => onAction("duplicate", selection)}>
              <CopyIcon />
              Duplicate
            </button>
            <button type="button" className="se-button" onClick={() => onAction("add", selection)}>
              <PlusIcon />
              Add {itemName}
            </button>
            <button type="button" className="se-button se-danger" onClick={() => onAction("delete", selection)}>
              <TrashIcon />
              Delete
            </button>
          </div>
        )}
        {isBlockTarget(selection) && (
          <div className="se-field se-check se-figma-toggle">
            <input
              id="se-figma-only"
              type="checkbox"
              checked={isFigmaOnly(findBlock(content, page, selection.root)?.block ?? {})}
              aria-describedby="se-figma-only-help"
              onChange={(event) => onFigmaOnly(selection.root, event.target.checked)}
            />
            <label htmlFor="se-figma-only">Only in Figma copies</label>
            <p id="se-figma-only-help" className="se-help">
              Not on the site. Copy for Figma puts it below the page, with a gap: for notes such as a storyboard.
            </p>
          </div>
        )}
      </div>
      <div ref={body} className="se-panel-section">
        {field ? (
          <FieldControl field={field} value={value} path={[]} handlers={relative} bare={field.kind === "object"} />
        ) : (
          <p className="se-help">This block type isn&rsquo;t known to the editor, so it can only be moved or deleted.</p>
        )}
      </div>
    </div>
  );
}
