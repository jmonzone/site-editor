"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Arrow } from "../ui.js";

/**
 * The newsstand's controls round its grid (`children`). Above it, its filters: All, then a button for each kicker on
 * the cards (`kinds`, in the order they first appear); pressing one shows only the cards with that kicker (their
 * data-kind). Under it, with `size` cards a page, a menu of pages when they don't all fit on one: Previous, the pages'
 * numbers and Next; a filter pages through just the cards it shows, from its first page. `cards` are the cards'
 * kickers, in order. Each says what it's done for screen readers. The server's page shows the first page of all the
 * cards (Cards hides the rest), as do the editor and Copy for Figma; the cards are kept up as the editor redraws them.
 */
export default function Newsstand({ kinds, cards, size, children }: { kinds: readonly string[]; cards: readonly string[]; size: number; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLElement>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [said, setSaid] = useState("");
  const [pageSaid, setPageSaid] = useState("");

  const matching = cards.filter((kind) => chosen === null || kind === chosen).length;
  const pages = size > 0 ? Math.max(1, Math.ceil(matching / size)) : 1;
  const showing = Math.min(page, pages - 1);

  useEffect(() => {
    const list = (bar.current ?? menu.current)?.parentElement?.querySelector<HTMLElement>(":scope > .t-cards-list");
    if (!list) return;
    const apply = () => {
      let shown = 0;
      for (const card of list.querySelectorAll<HTMLElement>(":scope > .t-card")) {
        const on = chosen === null || card.dataset.kind === chosen;
        const here = on && (size <= 0 || Math.floor(shown / size) === showing);
        if (card.hidden === here) card.hidden = !here;
        if (on) shown++;
      }
    };
    apply();
    // Cards drawn again (an edit), retagged or shown again by the editor get the filter and the page too.
    const watch = new MutationObserver(apply);
    watch.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-kind", "hidden"] });
    return () => watch.disconnect();
  }, [chosen, showing, size]);

  const choose = (kind: string | null) => {
    setChosen(kind);
    setPage(0);
    const shown = cards.filter((card) => kind === null || card === kind).length;
    setSaid(kind === null ? `Showing all ${cards.length}` : `Showing ${shown} of ${cards.length}: ${kind}`);
  };

  /** To page `to`, said; with the grid's top gone up off the screen, back up to it, so the page's first cards show. */
  const turn = (to: number) => {
    if (to < 0 || to >= pages || to === showing) return;
    setPage(to);
    setPageSaid(`Page ${to + 1} of ${pages}`);
    const top = bar.current ?? menu.current?.parentElement?.querySelector(":scope > .t-cards-list");
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };

  return (
    <>
      {kinds.length > 1 && (
        <div ref={bar} className="t-filters" role="group" aria-label="Show">
          {[null, ...kinds].map((kind) => (
            <button key={kind ?? ""} type="button" className="t-filter" aria-pressed={chosen === kind} onClick={() => choose(kind)}>
              {kind ?? "All"}
            </button>
          ))}
          <span className="t-hidden-label" role="status">
            {said}
          </span>
        </div>
      )}
      {children}
      {pages > 1 && (
        <nav ref={menu} className="t-pages" aria-label="Pages">
          <button type="button" className="t-page t-page-step" aria-disabled={showing === 0} onClick={() => turn(showing - 1)}>
            <Arrow />
            <span>Previous</span>
          </button>
          {Array.from({ length: pages }, (_, index) => (
            <button key={index} type="button" className="t-page" aria-label={`Page ${index + 1}`} aria-current={index === showing ? "page" : undefined} onClick={() => turn(index)}>
              {index + 1}
            </button>
          ))}
          <button type="button" className="t-page t-page-step" aria-disabled={showing === pages - 1} onClick={() => turn(showing + 1)}>
            <span>Next</span>
            <Arrow />
          </button>
          <span className="t-hidden-label" role="status">
            {pageSaid}
          </span>
        </nav>
      )}
    </>
  );
}
