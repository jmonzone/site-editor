"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The animated chart's button to pause and play its turning globe (WCAG 2.2.2: it moves for more than five seconds),
 * as `data-paused` on its section (the cartography landing's, or a statement hero's) for blocks.css. Hidden from
 * visitors who ask for less motion, who see it still.
 */
export default function ChartPause() {
  const [paused, setPaused] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const section = button.current?.closest("section");
    section?.toggleAttribute("data-paused", paused);
    return () => section?.removeAttribute("data-paused");
  }, [paused]);

  return (
    <button ref={button} type="button" className="t-chart-pause" onClick={() => setPaused((was) => !was)}>
      {paused ? "Play motion" : "Pause motion"}
    </button>
  );
}
