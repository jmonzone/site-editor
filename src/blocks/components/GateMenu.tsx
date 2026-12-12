"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { field, item } from "../../markers.js";

interface Props {
  /** The side's name, for the button: "BOAT pages". */
  label: string;
  /** Where the side's pages are kept, for the editor: "site:sides.a.links". */
  path: string;
  links: readonly { label: string; href: string }[];
  /** The link to the side's home page, its name. */
  children: ReactNode;
}

/**
 * A side's name on the photo gate with its pages in a drop menu: the name still links to the side's home page, and
 * the arrow beside it opens the pages above it (the names sit low on the photo). With a mouse, pointing at the name
 * opens them too, and they stay while the pointer moves onto them (WCAG 1.4.13). Escape closes them, also when the
 * pointer opened them, and puts focus back on the arrow if it was in the menu; so does a click outside, or focus
 * leaving. Closed until then, so the page's first paint, the editor and Copy for Figma show just the names.
 */
export default function GateMenu({ label, path, links, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  // Opened with the arrow; pointed at with a mouse; closed with Escape or the arrow while pointed at (until it leaves).
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const open = pressed || (hovered && !dismissed);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const inside = !!box.current?.contains(document.activeElement);
      setPressed(false);
      setDismissed(true);
      if (inside) button.current?.focus();
    };
    const onDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setPressed(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const toggle = () => {
    if (open) {
      setPressed(false);
      setDismissed(true);
    } else {
      setPressed(true);
      setDismissed(false);
    }
  };

  return (
    <div
      ref={box}
      className="t-gate-menu"
      data-open={open || undefined}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse") return;
        setHovered(false);
        setDismissed(false);
      }}
      onBlur={(event) => {
        if (!box.current?.contains(event.relatedTarget as Node | null)) setPressed(false);
      }}
    >
      <h2 className="t-gate-title">
        {children}
        <button ref={button} type="button" className="t-gate-menu-button" aria-expanded={open} aria-controls={menuId} aria-label={`${label} pages`} onClick={toggle}>
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M3.5 10 8 5.5l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h2>
      <div id={menuId} className="t-gate-menu-pop" hidden={!open}>
        <ul className="t-gate-menu-list">
          {links.map((page, i) => (
            <li key={i} {...item(path, i)}>
              <a href={page.href} {...field("label")}>
                {page.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
