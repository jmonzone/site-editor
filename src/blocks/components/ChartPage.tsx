"use client";

import { useEffect, useRef, useState } from "react";
import { longitudeAt } from "./journey.js";

/**
 * The page read as a chart, as the plotting cursor reads it: latitude from 90°N at the top of the page to 90°S at
 * its bottom (`y` down a page `height` tall), as a whole number of degrees.
 */
export const latitudeAt = (y: number, height: number) => Math.round(90 - (Math.min(Math.max(y, 0), height) / Math.max(height, 1)) * 180);

/** A latitude as the chart writes it: "36°N", "0°", "12°S". */
export const latitudeLabel = (latitude: number) => (latitude === 0 ? "0°" : `${Math.abs(latitude)}°${latitude < 0 ? "S" : "N"}`);

/** Where a point is on the page as a chart: its latitude down the page and its longitude across the screen, e.g. "36°N · 74°W". */
export const pageReadout = (pageY: number, pageHeight: number, x: number, width: number) => `${latitudeLabel(latitudeAt(pageY, pageHeight))} · ${longitudeAt(x, width)}`;

/** The graduation along a section's top edge `width` wide, in degrees of longitude across it: every 10°, longer every 30°. */
export const parallelTicks = (width: number) =>
  Array.from({ length: 35 }, (_, i) => (i + 1) * 10)
    .map((degrees) => `M${Math.round((degrees / 360) * width * 10) / 10} 0V${degrees % 30 === 0 ? 8 : 4}`)
    .join("");

interface Parallel {
  key: string;
  top: number;
  left: number;
  width: number;
  color: string;
  label: string;
}

/**
 * The page's sections, in order: those in its main part, not inside another (the editor's canvas wraps each in its
 * own elements), then its footer.
 */
function sectionsOf(site: Element) {
  const main = site.querySelector("main") ?? site;
  const sections = [...main.querySelectorAll("section")].filter((section) => !section.parentElement?.closest("section"));
  const footer = site.querySelector("footer.t-footer");
  return footer && !sections.includes(footer as HTMLElement) ? [...sections, footer] : sections;
}

/**
 * The cartography landing's chart carried on over a page (the page's Chart lines setting). A plotting cursor follows
 * a mouse or pen anywhere on the page, as on the interactive landing: faint lines across and down the screen through
 * it, and where it is on the page read as a chart (pageReadout), in white that turns dark over light colours. And
 * along the top of each section after the first (and the footer) a parallel: a fine line graduated in degrees of
 * longitude, labelled with its latitude, which draws itself in as it comes into view (at once while editing, in
 * Figma copies and for visitors who ask for less motion). All decoration, hidden from screen readers.
 */
export default function ChartPage() {
  const layer = useRef<HTMLDivElement>(null);
  const [parallels, setParallels] = useState<Parallel[]>([]);
  const [plot, setPlot] = useState<{ x: number; y: number; readout: string } | null>(null);

  // The parallels, measured again whenever the page changes size (its pictures loading, say).
  useEffect(() => {
    const own = layer.current;
    const site = own?.closest(".t-site");
    if (!own || !site) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = own.getBoundingClientRect();
      const height = document.documentElement.scrollHeight;
      const next = sectionsOf(site)
        .slice(1)
        .flatMap((section, index) => {
          const edge = section.getBoundingClientRect();
          if (!edge.width || !edge.height) return [];
          return [
            {
              key: `${index}`,
              top: Math.round(edge.top - box.top),
              left: Math.round(edge.left - box.left),
              width: Math.round(edge.width),
              color: getComputedStyle(section).color,
              label: latitudeLabel(latitudeAt(edge.top + window.scrollY, height)),
            },
          ];
        });
      setParallels((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    };
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    const sizes = new ResizeObserver(soon);
    sizes.observe(site);
    window.addEventListener("resize", soon);
    void document.fonts?.ready.then(soon);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      window.removeEventListener("resize", soon);
    };
  }, []);

  // Each parallel draws itself in as it comes into view, once.
  useEffect(() => {
    const own = layer.current;
    if (!own) return;
    const lines = [...own.querySelectorAll<HTMLElement>(".t-page-parallel:not([data-drawn])")];
    const mode = document.documentElement.dataset.seMode;
    if (mode === "edit" || mode === "capture" || window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
      for (const line of lines) line.setAttribute("data-drawn", "");
      return;
    }
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-drawn", "");
          seen.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    for (const line of lines) seen.observe(line);
    return () => seen.disconnect();
  }, [parallels]);

  // The plotting cursor, under a mouse or pen.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const root = document.documentElement;
      setPlot({ x: event.clientX, y: event.clientY, readout: pageReadout(event.clientY + window.scrollY, root.scrollHeight, event.clientX, root.clientWidth) });
    };
    const onLeave = () => setPlot(null);
    window.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
    };
  }, []);

  // The readout on the side of the cursor away from the nearer edge.
  const left = plot ? plot.x > window.innerWidth / 2 : false;
  const below = plot ? plot.y < 48 : false;
  return (
    <>
      <div ref={layer} className="t-page-chart" aria-hidden="true">
        {parallels.map(({ key, top, left: x, width, color, label }) => (
          <div key={key} className="t-page-parallel" style={{ top, left: x, width, color }}>
            <svg width={width} height="8" viewBox={`0 0 ${width} 8`} focusable="false">
              <path className="t-page-parallel-line" d={`M0 0.5H${width}`} pathLength={1} />
              <path className="t-page-parallel-ticks" d={parallelTicks(width)} />
            </svg>
            <span className="t-page-parallel-label">{label}</span>
          </div>
        ))}
      </div>
      {plot && (
        <svg className="t-page-plot" aria-hidden="true" focusable="false">
          <path className="t-plot-cross" d={`M0 ${plot.y}H10000M${plot.x} 0V10000`} />
          <circle className="t-plot-dot" cx={plot.x} cy={plot.y} r="4" />
          <text className="t-plot-readout" x={plot.x + (left ? -12 : 12)} y={plot.y + (below ? 24 : -12)} textAnchor={left ? "end" : "start"}>
            {plot.readout}
          </text>
        </svg>
      )}
    </>
  );
}
