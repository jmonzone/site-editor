"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The newsstand's filters: All, then a button for each kicker on the cards (in the order they first appear). Pressing
 * one shows only the cards with that kicker (their data-kind), and says how many for screen readers. The cards are all
 * in the page, so the server's page, the editor and Copy for Figma show them all; it's kept up as the editor redraws them.
 */
export default function CardFilters({ kinds }: { kinds: readonly string[] }) {
  const bar = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  // Silent until a filter is first pressed.
  const spoken = useRef(false);

  useEffect(() => {
    const list = bar.current?.parentElement?.querySelector<HTMLElement>(":scope > .t-cards-list");
    if (!list) return;
    const apply = () => {
      let shown = 0;
      let all = 0;
      for (const card of list.querySelectorAll<HTMLElement>(":scope > .t-card")) {
        const on = chosen === null || card.dataset.kind === chosen;
        if (card.hidden === on) card.hidden = !on;
        all++;
        if (on) shown++;
      }
      return { shown, all };
    };
    const { shown, all } = apply();
    if (chosen !== null || spoken.current) {
      spoken.current = true;
      setSaid(chosen === null ? `Showing all ${all}` : `Showing ${shown} of ${all}: ${chosen}`);
    }
    // Cards drawn again (an edit) or retagged get the filter too.
    const watch = new MutationObserver(apply);
    watch.observe(list, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-kind"],
    });
    return () => watch.disconnect();
  }, [chosen]);

  return (
    <div ref={bar} className="t-filters" role="group" aria-label="Show">
      {[null, ...kinds].map((kind) => (
        <button key={kind ?? ""} type="button" className="t-filter" aria-pressed={chosen === kind} onClick={() => setChosen(kind)}>
          {kind ?? "All"}
        </button>
      ))}
      <span className="t-hidden-label" role="status">
        {said}
      </span>
    </div>
  );
}
