"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { field, item } from "../../markers.js";

type Side = "a" | "b";

interface SideInfo {
  label: string;
  href: string;
  links: readonly { label: string; href: string }[];
}

interface Props {
  sides: Record<Side, SideInfo>;
  /** A short line over each side's name, e.g. "by way of". */
  lead: string;
  /** The site's name, for the name's button: "BOAT+BRIDGE menu". */
  name: string;
  /** The name as drawn (the emblem and the name). */
  brand: ReactNode;
  /** What opens the menu: an arrow beside the name (which links home), or the name itself. */
  from: "arrow" | "name";
}

const SIDES: Side[] = ["a", "b"];

const chevron = (
  <svg className="t-header-drop-chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * The header's menu as a drop-down: a card under the name with both sides' pages in two columns, each under the
 * side's name ("by way of" small over it) linking to that side's home page. From an arrow beside the name (menu
 * "drop"), the name staying a link to the home page; or from the name itself (menu "dropName"), a small arrow after
 * it, for a landing that is the home page. Pressing opens it (no hover). Following a link, Escape, a click outside or
 * focus leaving closes it, Escape putting focus back on what opened it.
 */
export default function HeaderDrop({ sides, lead, name, brand, from }: Props) {
  const box = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const inside = !!box.current?.contains(document.activeElement);
      setOpen(false);
      if (inside) button.current?.focus();
    };
    const onDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <nav
      ref={box}
      className="t-header-drop-menu"
      aria-label="Main"
      data-from={from}
      data-open={open || undefined}
      onBlur={(event) => {
        if (!box.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      {from === "name" ? (
        // The name keeps its class, so it takes its tone over a photo and the glitch emblem still finds its emblem.
        <button ref={button} type="button" className="t-header-brand t-header-drop-trigger" aria-expanded={open} aria-controls={id} aria-label={`${name} menu`} onClick={() => setOpen((now) => !now)}>
          {brand}
          {chevron}
        </button>
      ) : (
        <>
          <Link className="t-header-brand" href="/">
            {brand}
          </Link>
          <button ref={button} type="button" className="t-header-drop-button" aria-expanded={open} aria-controls={id} aria-label="Menu" onClick={() => setOpen((now) => !now)}>
            {chevron}
          </button>
        </>
      )}
      {/* Closed once a link is followed: one to a section of this page only scrolls. */}
      <div id={id} className="t-header-drop" hidden={!open} onClick={() => setOpen(false)}>
        {SIDES.map((side) => (
          <div key={side} className="t-header-drop-side" data-type={side}>
            <a className="t-header-drop-head" href={sides[side].href}>
              {lead && (
                <>
                  <span className="t-header-drop-lead" {...field("floatLead")}>
                    {lead}
                  </span>{" "}
                </>
              )}
              <span className="t-header-drop-name" {...field(`site:sides.${side}.label`)}>
                {sides[side].label}
              </span>
            </a>
            <ul className="t-header-drop-pages">
              {sides[side].links.map((page, i) => (
                <li key={i} {...item(`site:sides.${side}.links`, i)}>
                  <a href={page.href} {...field("label")}>
                    {page.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
