"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * A little under the full width. Figma sets a pasted name in its own copy of the font, which can come out a few
 * percent wider (about 4% for Libre Baskerville), from where the browser's started: this keeps the copy clear of the
 * frame's edge even then.
 */
const SLACK = 0.92;

/** The size that makes text `width` wide at `size` just fill `room` (type scales in proportion). */
export function fitSize(size: number, width: number, room: number): number | null {
  if (!(size > 0 && width > 0 && room > 0)) return null;
  return ((size * room) / width) * SLACK;
}

/**
 * Sizes the name-with-callouts block's name to fill the width of its section (as `--fit-size`; blocks.css also keeps
 * it within a share of the screen's height), whatever the headings font. The width is the room inside the box the
 * name is laid out in (the section, or its stage when it's scrolled through), not the name's own box, which could
 * shrink with the name and take it down with it. Until the script runs, the CSS guesses
 * from the screen's width. Measured before the page paints, and again when the section changes width, the name
 * changes size (a font swapped in) or wording (an edit), or a font finishes loading: the theme's font usually
 * arrives after the first measure, and is wider than the one it replaces (as in Copy for Figma, which waits for it).
 */
export default function FitName() {
  const marker = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const section = marker.current?.closest<HTMLElement>(".t-callouts");
    const map = section?.querySelector<HTMLElement>(".t-callouts-map");
    const frame = map?.parentElement;
    const name = section?.querySelector<HTMLElement>(".t-callouts-name");
    if (!section || !map || !frame || !name) return;
    const room = () => {
      const style = getComputedStyle(frame);
      return frame.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    };
    const fit = () => {
      const size = fitSize(parseFloat(getComputedStyle(name).fontSize), name.getBoundingClientRect().width, room());
      if (size !== null) section.style.setProperty("--fit-size", `${size.toFixed(2)}px`);
    };
    fit();
    // Fitting the name resizes it once more, to the same size again, which then measures the same: it settles.
    const resized = new ResizeObserver(fit);
    resized.observe(frame);
    resized.observe(name);
    const edited = new MutationObserver(fit);
    edited.observe(name, { childList: true, subtree: true, characterData: true });
    document.fonts.addEventListener("loadingdone", fit);
    void document.fonts.ready.then(fit);
    return () => {
      resized.disconnect();
      edited.disconnect();
      document.fonts.removeEventListener("loadingdone", fit);
      section.style.removeProperty("--fit-size");
    };
  }, []);

  return <span ref={marker} hidden />;
}
