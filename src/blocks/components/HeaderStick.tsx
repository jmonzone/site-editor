"use client";

import { useEffect, useRef } from "react";
import { BLOCK_ATTR } from "../../markers.js";

/** The page's first section, after the header: the first in <main>, or in the editor's canvas (where the blocks run
 * on, each in a box-less wrapper) the block after the header's. */
function firstSection(header: HTMLElement): Element | null {
  const main = header.closest(".t-site")?.querySelector("main");
  if (main) return main.firstElementChild;
  return header.closest(`[${BLOCK_ATTR}]`)?.nextElementSibling?.firstElementChild ?? null;
}

/**
 * For a header that stays at the top: marks it data-stuck once the page has scrolled, so one over a photo takes its
 * own background and colours and a big name shrinks (see blocks.css), and data-past once the page's first section
 * has gone up behind it, for a menu that waits until then. Both marks come off again back at the top. A big name not
 * over a photo floats with a space after it holding its place: kept to the header's height at the top, when it's
 * neither shrunk nor in the middle of growing back.
 */
export default function HeaderStick() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const header = marker.current?.closest<HTMLElement>(".t-header");
    if (!header) return;
    const hold = () => {
      const next = header.nextElementSibling;
      const space = next instanceof HTMLElement && next.matches(".t-header-space") ? next : null;
      if (!space || header.hasAttribute("data-stuck")) return;
      if (header.getAnimations({ subtree: true }).some((animation) => animation.playState === "running")) return;
      space.style.setProperty("--header-space", `${header.offsetHeight}px`);
    };
    const mark = (name: string, on: boolean) => {
      if (on !== header.hasAttribute(name)) header.toggleAttribute(name, on);
    };
    const update = () => {
      mark("data-stuck", window.scrollY > 0);
      const section = firstSection(header);
      mark("data-past", !!section && section.getBoundingClientRect().bottom <= header.getBoundingClientRect().bottom);
      hold();
    };
    update();
    // A change of wording in the editor or the fonts arriving changes its height.
    const resized = new ResizeObserver(hold);
    resized.observe(header);
    header.addEventListener("transitionend", hold);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      resized.disconnect();
      header.removeEventListener("transitionend", hold);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      header.removeAttribute("data-stuck");
      header.removeAttribute("data-past");
    };
  }, []);

  return <span ref={marker} hidden />;
}
