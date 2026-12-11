"use client";

import { useEffect } from "react";
import { scrollToSection, sectionTarget } from "../../scroll.js";

/**
 * A link to a section of the page it's on (the header's links to a side's sections, say, or `#contact`) scrolls
 * there smoothly, landing under a header that stays at the top, rather than jumping; one to the page itself scrolls
 * up to its top. The address shows the section, as after a jump, so Back returns. A link to another page is left to
 * the page change (see PageGlitch). The editor's canvas does the same in Preview itself; with reduced motion the page
 * jumps.
 */
export default function SectionLinks() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (document.documentElement.dataset.seMode) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || (anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href);
      const id = sectionTarget(url, new URL(window.location.href));
      if (id === null || !scrollToSection(id, anchor)) return;
      // Before the link's own handler (a Next link leaves a click that's been handled be).
      event.preventDefault();
      const address = `${url.pathname}${url.search}${id ? url.hash : ""}`;
      if (address !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.pushState(null, "", address);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
