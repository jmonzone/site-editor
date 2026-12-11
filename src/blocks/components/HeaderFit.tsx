"use client";

import { useLayoutEffect, useRef } from "react";

/** The room kept between the links and the name. */
const GAP = 24;

/** The clusters of links in the header's menu: each side's group, the switch, or one side's pages. */
const PIECES = ".t-menu-group, :scope > .t-switch, :scope > .t-menu-pages";

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Whether two boxes on the same line come closer than `gap` side to side. */
export function crowds(a: Box, b: Box, gap = GAP): boolean {
  return a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom && a.bottom > b.top;
}

/** Wider than its box by more than rounding. */
const overflows = (element: Element) => element.scrollWidth > element.clientWidth + 1;

/**
 * Whether the header's links fit as laid out: nothing pushed past the header's edge or the menu's (the links don't
 * wrap, see blocks.css), and no cluster of links on or near the name, as one in the middle can be.
 */
function linksFit(header: HTMLElement): boolean {
  const nav = header.querySelector<HTMLElement>(":scope > .t-header-nav");
  if (!nav) return true;
  const menu = nav.querySelector(".t-menu");
  if (overflows(header) || overflows(nav) || (menu && overflows(menu))) return false;
  const brand = header.querySelector(":scope > .t-header-brand")?.getBoundingClientRect();
  if (!brand?.width) return true;
  for (const piece of nav.querySelectorAll(PIECES)) {
    const box = piece.getBoundingClientRect();
    if (box.width && crowds(box, brand)) return false;
  }
  return true;
}

/**
 * Shows the header's links while they fit beside its name, and its Menu button once they don't (data-fit, see
 * blocks.css), at whatever width that is for this name, layout and links. Until the script runs, a narrow screen
 * gets the Menu button. Checked with the links in place, before the page paints, whenever the header, its name or
 * its links change size or wording (such as a font arriving, the name shrinking at the top, or an edit).
 */
export default function HeaderFit() {
  const marker = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const header = marker.current?.closest<HTMLElement>(".t-header");
    if (!header) return;
    const check = () => {
      header.dataset.fit = "links";
      if (!linksFit(header)) header.dataset.fit = "menu";
    };
    check();
    const resized = new ResizeObserver(check);
    resized.observe(header);
    const brand = header.querySelector(":scope > .t-header-brand");
    if (brand) resized.observe(brand);
    const nav = header.querySelector(":scope > .t-header-nav");
    if (nav) for (const piece of nav.querySelectorAll(PIECES)) resized.observe(piece);
    const edited = new MutationObserver(check);
    edited.observe(header, { childList: true, subtree: true, characterData: true });
    void document.fonts.ready.then(check);
    return () => {
      resized.disconnect();
      edited.disconnect();
      delete header.dataset.fit;
    };
  }, []);

  return <span ref={marker} hidden />;
}
