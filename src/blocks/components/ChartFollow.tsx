"use client";

import { useEffect, useRef } from "react";
import { CHART, goldPath, VANISH_RANGE } from "./Chart.js";

const clamp = (value: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, value));

/**
 * The chart's perspective lines over a section (a film hero's, say), following the pointer: their meeting point
 * moves along the horizon under a mouse or pen, and eases back when it leaves, as on the interactive cartography
 * landing (ChartPointer, which does much more). At once for visitors who ask for less motion. Decoration only.
 */
export default function ChartFollow() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = marker.current?.closest("section");
    const chart = marker.current?.parentElement?.querySelector(".t-callouts-chart");
    const circle = chart?.querySelector<SVGGraphicsElement>(".t-chart-circle");
    const gold = chart?.querySelector(".t-chart-gold");
    if (!section || !circle || !gold) return;
    const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let vanish: number = CHART.vanish;
    let target: number = CHART.vanish;
    let frame = 0;
    let last = 0;

    const tick = (now: number) => {
      const seconds = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      vanish = Math.abs(target - vanish) < 0.5 || lessMotion.matches ? target : vanish + (target - vanish) * Math.min(1, seconds * 6);
      gold.setAttribute("d", goldPath(vanish));
      frame = vanish === target ? 0 : requestAnimationFrame(tick);
    };
    const follow = (x: number) => {
      target = x;
      if (!frame) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const matrix = circle.getScreenCTM();
      if (matrix) follow(clamp(new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()).x, VANISH_RANGE));
    };
    const onLeave = () => follow(CHART.vanish);

    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      gold.setAttribute("d", goldPath());
    };
  }, []);

  return <span ref={marker} hidden />;
}
