"use client";

import { useEffect, useRef, useState } from "react";
import { CHART, goldPath, meridianWidth, onGlobe, PLACES, plotReadout, TURNING, turnToFace, VANISH_RANGE } from "./Chart.js";

/** Degrees the globe turns each second on its own: half a turn in 30 seconds. */
const SPEED = 6;
/** Degrees the globe turns for a drag across the whole screen. */
const DRAG_TURN = 180;
/** How far a press moves before it's a drag rather than a click, in pixels. */
const THRESHOLD = 4;
/** Where a drag can't start: the links, the button and the words, which keep their own clicks and selection. */
const OWN_CLICKS = "a, button, h1, p";

const clamp = (value: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, value));

/** A callout's link, from an event's target (or the element it came from or went to). */
const linkOf = (node: EventTarget | null) => (node instanceof Element ? node.closest(".t-callout-label") : null);
/** Which corner a callout's link is in, as its place on the globe is known by. */
const cornerOf = (link: Element | null) => link?.closest(".t-callout")?.getAttribute("data-at") ?? null;

const round = (n: number) => Math.round(n * 10) / 10;
/** A place's ring's radius, wider while its link is pointed at (as blocks.css draws it): a line stops at its edge. */
const RING = 9;
const RING_ACTIVE = 15;

/**
 * The chart look, interactive. With a mouse or pen over the screen, a plotting cursor follows the pointer: faint
 * lines across and down through it, a dashed line to it from the globe's middle, and its bearing and distance from
 * there. The perspective lines' meeting point follows the pointer along the horizon, easing back when it leaves.
 * Dragging anywhere but the links and words turns the globe (a finger too; vertical swipes still scroll). Each link
 * has a place on the globe: pointing at a link, or tabbing to it, turns the globe until that place faces the viewer,
 * marks it and names it; the turning carries on from there after. Each callout's line runs from its link to its
 * place, following it round (dashed while it's round the back), in place of the line to the name.
 *
 * It turns the globe itself, also on its own when the chart is animated (`turning`): half a turn in 30 seconds,
 * stopped by the pause button (`data-paused` on the section) and for visitors who ask for less motion, who can still
 * drag it round. All decoration: nothing here is needed to use the page.
 */
export default function ChartPointer({ turning }: { turning: boolean }) {
  const marker = useRef<HTMLSpanElement>(null);
  const leaders = useRef<SVGSVGElement>(null);
  const [plot, setPlot] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const section = marker.current?.closest<HTMLElement>(".t-callouts");
    const chart = section?.querySelector(".t-callouts-chart");
    const circle = chart?.querySelector<SVGGraphicsElement>(".t-chart-circle");
    const gold = chart?.querySelector(".t-chart-gold");
    const meridians = [...(chart?.querySelectorAll(".t-chart-meridian") ?? [])];
    if (!section || !chart || !circle || !gold) return;
    const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const places = PLACES.flatMap((place) => {
      const group = chart.querySelector(`.t-chart-place[data-at="${place.at}"]`);
      const line = leaders.current?.querySelector(`path[data-at="${place.at}"]`) ?? null;
      return group ? [{ ...place, group, dots: [...group.querySelectorAll("circle")], name: group.querySelector("text"), line }] : [];
    });

    let angle = 0; // turned from where the meridians rest
    let vanish: number = CHART.vanish;
    let target: number = CHART.vanish;
    let drag: { id: number; x: number; angle: number; moved: boolean } | null = null;
    let swallowClick = false;
    let last = performance.now();
    let frame = 0;
    let drawn = { angle, vanish };
    // The link pointed at, and the one reached with the keyboard: the globe faces the first, else the second.
    let hovered: string | null = null;
    let focused: string | null = null;
    let facing: (typeof places)[number] | null = null;
    let positions = places.map(({ lat, lon }) => onGlobe(lat, lon, angle));

    const drawTurn = () => {
      meridians.forEach((meridian, index) => meridian.setAttribute("rx", String(meridianWidth((TURNING[index] ?? 0) + angle))));
      positions = places.map(({ lat, lon }) => onGlobe(lat, lon, angle));
      places.forEach(({ group, dots, name }, index) => {
        const { x, y, front } = positions[index]!;
        for (const dot of dots) {
          dot.setAttribute("cx", String(x));
          dot.setAttribute("cy", String(y));
        }
        name?.setAttribute("x", String(x + 18));
        name?.setAttribute("y", String(y));
        group.toggleAttribute("data-back", !front);
      });
    };

    /**
     * Where each callout's line starts, in the picture's units: the outer corner of its box, by its link (where the
     * line to the name started). None on a phone, where the links sit under the name without lines.
     */
    const lineStarts = () => {
      const matrix = leaders.current && leaders.current.getBoundingClientRect().width > 0 ? circle.getScreenCTM()?.inverse() : null;
      return places.map(({ at }) => {
        const box = matrix ? section.querySelector(`.t-callout[data-at="${at}"]`)?.getBoundingClientRect() : null;
        if (!matrix || !box?.width) return null;
        return new DOMPoint(at.endsWith("left") ? box.left : box.right, at.startsWith("top") ? box.top : box.bottom).matrixTransform(matrix);
      });
    };

    /** Each callout's line, from its link to the edge of its place's ring; once drawn, the lines to the name give way. */
    const drawLines = (starts: (DOMPoint | null)[]) => {
      let drawing = false;
      places.forEach((place, index) => {
        const [start, end] = [starts[index], positions[index]!];
        const ring = place === facing ? RING_ACTIVE : RING;
        const [dx, dy] = start ? [end.x - start.x, end.y - start.y] : [0, 0];
        const length = Math.hypot(dx, dy);
        const d = start && length > ring ? `M${round(start.x)} ${round(start.y)}L${round(end.x - (dx / length) * ring)} ${round(end.y - (dy / length) * ring)}` : "";
        drawing ||= d !== "";
        if (!place.line) return;
        if (place.line.getAttribute("d") !== d) place.line.setAttribute("d", d);
        place.line.toggleAttribute("data-back", !end.front);
        place.line.toggleAttribute("data-active", place === facing);
      });
      section.toggleAttribute("data-leading", drawing && places.every((place) => place.line));
    };

    /** Marks and names the place of the link pointed at (or reached), and turns the globe to it from the next frame. */
    const face = () => {
      const corner = hovered ?? focused;
      facing = places.find((place) => place.at === corner) ?? null;
      for (const place of places) {
        const active = place === facing;
        place.group.toggleAttribute("data-active", active);
        const link = section.querySelector(`.t-callout[data-at="${place.at}"] .t-callout-label`);
        if (place.name) place.name.textContent = active ? (link?.textContent?.trim() ?? "") : "";
      }
    };

    const tick = (now: number) => {
      const seconds = Math.min((now - last) / 1000, 0.1);
      last = now;
      // Measured before anything's drawn this frame, so measuring doesn't make the browser lay the page out again.
      const starts = lineStarts();
      if (facing && !drag?.moved) {
        const left = turnToFace(facing.lon, angle);
        angle += lessMotion.matches || Math.abs(left) < 0.05 ? left : left * Math.min(1, seconds * 4);
      } else if (turning && !drag && !lessMotion.matches && !section.hasAttribute("data-paused")) angle += SPEED * seconds;
      angle = ((angle % 360) + 360) % 360;
      vanish = Math.abs(target - vanish) < 0.5 || lessMotion.matches ? target : vanish + (target - vanish) * Math.min(1, seconds * 6);
      // Only what changed is drawn again.
      if (angle !== drawn.angle) drawTurn();
      if (vanish !== drawn.vanish) gold.setAttribute("d", goldPath(vanish));
      drawLines(starts);
      drawn = { angle, vanish };
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    /** The pointer in the picture's units (the circle has its transform, being inside the picture). */
    const toChart = (event: PointerEvent) => {
      const matrix = circle.getScreenCTM();
      return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null;
    };

    const onMove = (event: PointerEvent) => {
      if (drag && event.pointerId === drag.id) {
        const moved = event.clientX - drag.x;
        if (!drag.moved && Math.abs(moved) > THRESHOLD) {
          drag.moved = true;
          section.setPointerCapture(event.pointerId);
          section.setAttribute("data-dragging", "");
        }
        if (drag.moved) angle = drag.angle + (moved / section.clientWidth) * DRAG_TURN;
      }
      if (event.pointerType === "touch") return;
      const point = toChart(event);
      if (!point) return;
      target = clamp(point.x, VANISH_RANGE);
      setPlot({ x: point.x, y: point.y });
    };
    const onLeave = (event: PointerEvent) => {
      if (drag?.moved) return; // still dragging, outside
      if (event.pointerType !== "touch") setPlot(null);
      target = CHART.vanish;
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 || (event.target as Element).closest(OWN_CLICKS)) return;
      drag = { id: event.pointerId, x: event.clientX, angle, moved: false };
    };
    const onUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (drag.moved) {
        swallowClick = event.type === "pointerup";
        if (section.hasPointerCapture(event.pointerId)) section.releasePointerCapture(event.pointerId);
        section.removeAttribute("data-dragging");
      }
      drag = null;
    };
    const onOver = (event: PointerEvent) => {
      const link = linkOf(event.target);
      if (!link || link === linkOf(event.relatedTarget)) return;
      hovered = cornerOf(link);
      face();
    };
    const onOut = (event: PointerEvent) => {
      const link = linkOf(event.target);
      if (!link || link === linkOf(event.relatedTarget) || hovered !== cornerOf(link)) return;
      hovered = null;
      face();
    };
    // Only focus from the keyboard: a link clicked keeps focus, but shouldn't keep the globe turned to it.
    const onFocusIn = (event: FocusEvent) => {
      const link = linkOf(event.target);
      focused = link?.matches(":focus-visible") ? cornerOf(link) : null;
      face();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && section.contains(event.relatedTarget)) return;
      focused = null;
      face();
    };
    // A drag ends in a click where it's let go; it was a drag, so the click goes nowhere (in the editor, it would open a field).
    const onClick = (event: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.stopPropagation();
      event.preventDefault();
    };

    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
    section.addEventListener("pointerdown", onDown);
    section.addEventListener("pointerup", onUp);
    section.addEventListener("pointercancel", onUp);
    section.addEventListener("click", onClick, true);
    section.addEventListener("pointerover", onOver);
    section.addEventListener("pointerout", onOut);
    section.addEventListener("focusin", onFocusIn);
    section.addEventListener("focusout", onFocusOut);
    return () => {
      cancelAnimationFrame(frame);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      section.removeEventListener("pointerdown", onDown);
      section.removeEventListener("pointerup", onUp);
      section.removeEventListener("pointercancel", onUp);
      section.removeEventListener("click", onClick, true);
      section.removeEventListener("pointerover", onOver);
      section.removeEventListener("pointerout", onOut);
      section.removeEventListener("focusin", onFocusIn);
      section.removeEventListener("focusout", onFocusOut);
      section.removeAttribute("data-dragging");
      section.removeAttribute("data-leading");
      hovered = focused = null;
      face();
      angle = 0;
      drawTurn();
      for (const { line } of places) line?.setAttribute("d", "");
      gold.setAttribute("d", goldPath());
    };
  }, [turning]);

  const { width, height, cx, cy } = CHART;
  // The readout on the side of the cursor away from the nearer edge.
  const left = plot ? plot.x > cx : false;
  const below = plot ? plot.y < 60 : false;
  return (
    <>
      <span ref={marker} hidden />
      <svg ref={leaders} className="t-callouts-leaders" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        {PLACES.map(({ at }) => (
          <path key={at} data-at={at} d="" />
        ))}
      </svg>
      {plot && (
        <svg className="t-callouts-plot" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <path className="t-plot-cross" d={`M0 ${plot.y}H${width}M${plot.x} 0V${height}`} />
          <path className="t-plot-bearing" d={`M${cx} ${cy}L${plot.x} ${plot.y}`} />
          <circle className="t-plot-dot" cx={plot.x} cy={plot.y} r="4" />
          <text className="t-plot-readout" x={plot.x + (left ? -12 : 12)} y={plot.y + (below ? 24 : -12)} textAnchor={left ? "end" : "start"}>
            {plotReadout(plot.x, plot.y)}
          </text>
        </svg>
      )}
    </>
  );
}
