/**
 * What the name-with-callouts block's interactive looks share (ChartPointer, the chart's; CutoutPointer, the TV's): its
 * links, the sections on the page they go to, and opening the next page for a journey (journey.ts).
 */

import type { useRouter } from "next/navigation";

/** A callout's link, or its card's Open link, from an event's target (or the element it came from or went to). */
export const linkOf = (node: EventTarget | null) => (node instanceof Element ? node.closest(".t-callout-label, .t-callout-open") : null);
/**
 * The id of the section on this page a callout's link goes to (by its #id: the canvas's own address isn't the page's,
 * so a bare #id is surest), or "" if it goes elsewhere or there's no such section outside the callouts.
 */
export function sectionId(link: HTMLAnchorElement, callouts: Element) {
  const href = link.getAttribute("href") ?? "";
  let id = href.startsWith("#") ? href.slice(1) : "";
  if (!id && href) {
    const url = new URL(link.href);
    if (url.origin === window.location.origin && url.pathname === window.location.pathname) id = url.hash.slice(1);
  }
  const target = id ? document.getElementById(decodeURIComponent(id)) : null;
  return target && !callouts.contains(target) ? decodeURIComponent(id) : "";
}

/** An element whose style can be set (the callouts' parts are HTML and SVG). */
export const styled = (part: Element | null): part is Element & ElementCSSInlineStyle => part !== null && "style" in part;
/** Which corner a callout's link is in (or its card is for), as its place on the globe is known by. */
export const cornerOf = (link: Element | null) => link?.closest(".t-callout, .t-callout-card")?.getAttribute("data-at") ?? null;

/** The longest the next page is waited for. */
const PATIENCE = 3000;

/**
 * Opens the next page on the site, for a journey: resolves once it's on screen, at the section the link goes to (at
 * once, not smoothly) or else at its top. Checked by timer rather than by frame, as frames may wait on the journey's
 * view transition.
 */
export function opener(router: ReturnType<typeof useRouter>, url: URL) {
  return () =>
    new Promise<void>((resolve) => {
      router.push(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
      const start = performance.now();
      const check = () => {
        if (window.location.pathname !== url.pathname && performance.now() - start < PATIENCE) {
          window.setTimeout(check, 16);
          return;
        }
        const target = url.hash ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : null;
        if (target) target.scrollIntoView({ behavior: "instant", block: "start" });
        else window.scrollTo({ top: 0, behavior: "instant" });
        resolve();
      };
      check();
    });
}
