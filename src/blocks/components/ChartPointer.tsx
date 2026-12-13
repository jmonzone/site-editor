"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CANVAS_NAVIGATE, type CanvasNavigate } from "../../protocol.js";
import { cardShown, CHART, goldPath, meridianShape, onGlobe, parallelsPath, PLACES, plotReadout, scrollTilt, scrollTurn, TURNING, turnToFace, VANISH_RANGE } from "./Chart.js";
import { ease, travel, type JourneyKind } from "./journey.js";
import { isPagePath } from "./PageGlitch.js";
import { chartSections, headingOf, headingStart, leaderPath, RING, RING_ACTIVE, wordsBox } from "./charted.js";
import { cornerOf, linkOf, opener, sectionId, styled } from "./calloutLinks.js";
import { pinSections, sectionOf as sectionById } from "./pinned.js";

/** Degrees the globe turns each second on its own: half a turn in 30 seconds. */
const SPEED = 6;
/** Degrees the globe turns for a drag across the whole screen. */
const DRAG_TURN = 180;
/** How far a press moves before it's a drag rather than a click, in pixels. */
const THRESHOLD = 4;
/** Where a drag can't start: the links, the button, the words and the cards, which keep their own clicks and selection. */
const OWN_CLICKS = "a, button, h1, p, .t-callout-card";
/** Scrolled through, how far past the top (in stops) before the scrolling turns the globe rather than its own turning. */
const SCROLLED = 0.02;

const clamp = (value: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, value));

const round = (n: number) => Math.round(n * 10) / 10;
/** How long the globe takes to turn a degree to a clicked link's place before its journey (journey.ts), at most. */
const TURN_MS_PER_DEGREE = 3;
const TURN_MS = 300;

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
 *
 * With a `journey`, clicking a link to another page turns the globe to the link's place (if it isn't facing it
 * already) and plays that journey from it into the page (journey.ts), in place of the site's own page change: on the
 * site, and in the editor's Preview (CANVAS_NAVIGATE). Not for visitors who ask for less motion, nor a link opened in
 * a new tab or window.
 *
 * Scrolled through (`scroll`, Callouts), the scrolling turns the globe instead, from where it was to each link's place
 * in turn (scrollTurn), faces and marks that place, and shows one link at a time: as it nears a link's stop, that
 * link, its line, its place and its card (cardShown, as --shown, and data-near once any of it shows), while the name
 * fades back (--away on the section). A corner link (to its card, on the page) scrolls to its card's stop and moves
 * the keyboard's focus to the card; tabbing into a card that isn't showing scrolls to it too. Still, for visitors who
 * ask for less motion: link to link, and scrolled to at once.
 *
 * Scrolled through to the sections instead (`scroll` "sections"), the chart stays behind the whole page and each
 * link's stop is its section on the page (by the link's #id). The sections are held still, each filling the screen
 * (or, beside the globe, its half), and scrolling only plays them (pinSections, pinned.ts): for each, a screen of the
 * chart alone while the globe turns to its place and tips, north kept up, to bring it to the same spot every time
 * (SPOT; and moves aside for it, --globe-shift), then it's drawn in, a list too long for the screen pages through,
 * and it's drawn out. The links themselves don't show: the globe marks a
 * section's place, and once its heading's written a line draws out from the heading to the place, drawn back in as
 * the section's drawn out. The sections have no backgrounds of their own (blocks.css). For visitors who ask for less
 * motion, while editing and in a Figma copy, the sections lie down the page over the chart, the globe turning to
 * each as it comes up the screen, their lines there while their headings are on screen.
 */
export default function ChartPointer({ turning, journey = "", scroll = "" }: { turning: boolean; journey?: JourneyKind | ""; scroll?: "" | "cards" | "sections" }) {
  const router = useRouter();
  const marker = useRef<HTMLSpanElement>(null);
  const leaders = useRef<SVGSVGElement>(null);
  const [plot, setPlot] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const section = marker.current?.closest<HTMLElement>(".t-callouts");
    const chart = section?.querySelector(".t-callouts-chart");
    const circle = chart?.querySelector<SVGGraphicsElement>(".t-chart-circle");
    const gold = chart?.querySelector(".t-chart-gold");
    const meridians = [...(chart?.querySelectorAll(".t-chart-meridian") ?? [])];
    const parallels = chart?.querySelector(".t-chart-parallels");
    if (!section || !chart || !circle || !gold) return;
    const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const places = PLACES.flatMap((place) => {
      const group = chart.querySelector(`.t-chart-place[data-at="${place.at}"]`);
      const line = leaders.current?.querySelector(`path[data-at="${place.at}"]`) ?? null;
      return group ? [{ ...place, group, dots: [...group.querySelectorAll("circle")], name: group.querySelector("text"), line }] : [];
    });

    let angle = 0; // turned from where the meridians rest
    let tilt = 0; // tipped back, scrolled through to the sections
    let vanish: number = CHART.vanish;
    let target: number = CHART.vanish;
    let drag: { id: number; x: number; angle: number; moved: boolean } | null = null;
    let swallowClick = false;
    let last = performance.now();
    let frame = 0;
    let drawn = { angle, tilt, vanish };
    // The link pointed at, and the one reached with the keyboard: the globe faces the first, else the second.
    let hovered: string | null = null;
    let focused: string | null = null;
    // The link clicked, while its journey plays: the globe faces it whatever's pointed at, turning there in `turn`.
    let bound: string | null = null;
    let turn: { from: number; by: number; start: number; ms: number; done: () => void } | null = null;
    let alive = true;
    let facing: (typeof places)[number] | null = null;
    let positions = places.map(({ lat, lon }) => onGlobe(lat, lon, angle));

    // Scrolled through: a stop for each card, in order, or for each link to a section on the page, in the page's order,
    // at its link's place. With it, its place and its line there, and with a card its corner link (and the line to the
    // name inside it); to the sections, the link doesn't show.
    const stopAt = (at: string | null, card: HTMLElement | null, target: string) => {
      const place = places.find((entry) => entry.at === at);
      if (!place) return [];
      const parts = [card ? section.querySelector(`.t-callout[data-at="${at}"]`) : null, place.group, place.line].filter(styled);
      return [{ card, target, place, parts, shown: -1 }];
    };
    const stops =
      scroll === "cards"
        ? [...section.querySelectorAll<HTMLElement>(".t-callout-card")].flatMap((card) => stopAt(card.dataset.at ?? null, card, ""))
        : scroll === "sections"
          ? [...section.querySelectorAll<HTMLAnchorElement>(".t-callout-label")]
              .flatMap((link) => {
                const target = sectionId(link, section);
                return target ? stopAt(cornerOf(link), null, target) : [];
              })
              .sort((a, b) => (sectionById(a.target)!.compareDocumentPosition(sectionById(b.target)!) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
          : [];
    const lons = stops.map(({ place }) => place.lon);
    const lats = stops.map(({ place }) => place.lat);
    let through = 0; // how far through the stops it's scrolled: 0 at the top, k at the kth card
    let from = angle; // where the globe was as the scrolling took over
    let scrolled: string | null = null; // the place of the stop scrolled to
    let away = -1;
    // Scrolled through to the sections: held still and played by scrolling, with the stage's sweeping line; beside the
    // globe, how far the globe's moved aside, in the picture's units.
    const pinned = scroll === "sections" ? pinSections({ section, sweep: section.querySelector<HTMLElement>(".t-callouts-sweep"), stops, lessMotion }) : null;
    let globeShift = 0;
    // In a Figma copy, each section after it over its own copy of the chart, turned to its place (charted.ts).
    const charted = scroll === "sections" && document.documentElement.dataset.seMode === "capture" ? chartSections({ section, stops }) : null;

    const drawTurn = () => {
      meridians.forEach((meridian, index) => {
        const { rx, turned } = meridianShape((TURNING[index] ?? 0) + angle, tilt);
        meridian.setAttribute("rx", String(rx));
        if (turned) meridian.setAttribute("transform", `rotate(${turned} ${CHART.cx} ${CHART.cy})`);
        else meridian.removeAttribute("transform");
      });
      if (tilt !== drawn.tilt) parallels?.setAttribute("d", parallelsPath(tilt));
      positions = places.map(({ lat, lon }) => onGlobe(lat, lon, angle, tilt));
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
     * line to the name started); scrolled through to the sections, by its section's heading's words, on screen, at
     * their nearest to its place. None on a phone, where the links sit under the name without lines.
     */
    const lineStarts = () => {
      const shown = leaders.current && leaders.current.getBoundingClientRect().width > 0;
      // To the sections, by the lines' own picture, which (unlike the globe) doesn't move aside.
      const matrix = shown ? (scroll === "sections" ? leaders.current!.getScreenCTM() : circle.getScreenCTM())?.inverse() : null;
      return places.map(({ at }, index) => {
        if (!matrix) return null;
        if (scroll === "sections") {
          const stop = stops.find(({ place }) => place.at === at);
          const heading = stop ? headingOf(stop.target) : null;
          const box = heading ? wordsBox(heading) : null;
          if (!box?.width || box.bottom < 0 || box.top > window.innerHeight) return null;
          const place = { x: positions[index]!.x + globeShift, y: positions[index]!.y };
          return headingStart(new DOMPoint(box.left, box.top).matrixTransform(matrix), new DOMPoint(box.right, box.bottom).matrixTransform(matrix), place);
        }
        const box = section.querySelector(`.t-callout[data-at="${at}"]`)?.getBoundingClientRect();
        if (!box?.width) return null;
        return new DOMPoint(at.endsWith("left") ? box.left : box.right, at.startsWith("top") ? box.top : box.bottom).matrixTransform(matrix);
      });
    };

    /**
     * Scrolled through to the sections, how far each place's line is drawn from its section's heading, as far as the
     * section's drawn; all of it when the sections aren't held (for less motion, say).
     */
    const lineReaches = () =>
      places.map(({ at }) => {
        const stop = pinned ? stops.find(({ place }) => place.at === at) : undefined;
        return stop ? pinned!.reach(sectionById(stop.target)) : 1;
      });

    /**
     * Each callout's line, from its link (or its section's heading) to the edge of its place's ring, as far as it
     * reaches; once drawn, the lines to the name give way.
     */
    const drawLines = (starts: ({ x: number; y: number } | null)[], reaches: number[]) => {
      let drawing = false;
      places.forEach((place, index) => {
        const end = { ...positions[index]!, x: positions[index]!.x + globeShift };
        const d = leaderPath(starts[index] ?? null, end, place === facing ? RING_ACTIVE : RING, reaches[index] ?? 1);
        drawing ||= d !== "";
        if (!place.line) return;
        if (place.line.getAttribute("d") !== d) place.line.setAttribute("d", d);
        place.line.toggleAttribute("data-back", !end.front);
        place.line.toggleAttribute("data-active", place === facing);
      });
      section.toggleAttribute("data-leading", drawing && places.every((place) => place.line));
    };

    /**
     * Marks and names the place of the link pointed at (or reached), and turns the globe to it from the next frame.
     * Scrolled to, its place is marked but not named: its card names it.
     */
    const face = () => {
      const corner = bound ?? scrolled ?? hovered ?? focused;
      facing = places.find((place) => place.at === corner) ?? null;
      for (const place of places) {
        const active = place === facing;
        place.group.toggleAttribute("data-active", active);
        const link = section.querySelector(`.t-callout[data-at="${place.at}"] .t-callout-label`);
        if (place.name) place.name.textContent = active && corner !== scrolled ? (link?.textContent?.trim() ?? "") : "";
      }
    };

    /**
     * How far through the stops the page is scrolled. To the cards: the section's scrolled past the top over all it can
     * scroll. To the sections: as they're played, held still (pinned.ts); else the kth stop is reached as its section
     * comes up the bottom half of the screen.
     */
    const measureThrough = () => {
      if (!stops.length) return 0;
      const view = window.innerHeight;
      if (pinned?.holding()) return pinned.through();
      if (scroll === "sections") {
        let reached = 0;
        for (const [index, stop] of stops.entries()) {
          const top = sectionById(stop.target)?.getBoundingClientRect().top;
          if (top === undefined) break;
          if (top <= view / 2) {
            reached = index + 1;
            continue;
          }
          if (top < view) reached = index + (view - top) / (view / 2);
          break;
        }
        return reached;
      }
      const box = section.getBoundingClientRect();
      const travel = box.height - view;
      return travel > 0 ? clamp(-box.top / travel, [0, 1]) * stops.length : 0;
    };

    /** Each card as much as it shows, the name faded back as far as it's scrolled in, and the place scrolled to. */
    const drawStops = () => {
      const still = lessMotion.matches;
      stops.forEach((stop, index) => {
        const shown = cardShown(through, index + 1, still);
        if (shown === stop.shown) return;
        stop.shown = shown;
        const value = String(round(shown * 100) / 100);
        stop.card?.style.setProperty("--shown", value);
        stop.card?.toggleAttribute("data-shown", shown > 0.5);
        for (const part of stop.parts) {
          part.style.setProperty("--shown", value);
          part.toggleAttribute("data-near", shown > 0);
        }
      });
      const fade = still ? (through >= 0.5 ? 1 : 0) : Math.min(1, through);
      if (fade !== away) {
        away = fade;
        section.style.setProperty("--away", String(round(fade * 100) / 100));
      }
      const near = Math.round(through);
      const corner = near >= 1 && near <= stops.length ? stops[near - 1]!.place.at : null;
      if (corner !== scrolled) {
        scrolled = corner;
        face();
      }
    };

    /** Scrolls to the stop where the card `index` shows in full: smoothly, or at once for less motion. */
    const goToStop = (index: number) => {
      const box = section.getBoundingClientRect();
      const travel = box.height - window.innerHeight;
      if (travel <= 0 || !stops.length) return;
      window.scrollTo({ top: window.scrollY + box.top + (travel * (index + 1)) / stops.length, behavior: lessMotion.matches ? "instant" : "smooth" });
    };

    const tick = (now: number) => {
      const seconds = Math.min((now - last) / 1000, 0.1);
      last = now;
      // Measured before anything's drawn this frame, so measuring doesn't make the browser lay the page out again.
      const held = pinned?.measure() ?? null;
      const scale = pinned?.holding() ? (leaders.current?.getScreenCTM()?.a ?? 0) : 0;
      const shift = scale > 0 ? Math.round(((pinned!.side() * window.innerWidth) / 4 / scale) * 10) / 10 : 0;
      const shifted = shift !== globeShift;
      globeShift = shift;
      const starts = lineStarts();
      const reaches = lineReaches();
      through = measureThrough();
      const scrolledIn = through > SCROLLED;
      if (turn) {
        const t = turn.ms > 0 ? Math.min(1, (now - turn.start) / turn.ms) : 1;
        angle = turn.from + turn.by * ease(t);
        if (t === 1) {
          turn.done();
          turn = null;
        }
      } else if (scrolledIn && !bound) {
        angle = scrollTurn(through, from, lons, lessMotion.matches);
      } else if (facing && !drag?.moved) {
        const left = turnToFace(facing.lon, angle);
        angle += lessMotion.matches || Math.abs(left) < 0.05 ? left : left * Math.min(1, seconds * 4);
      } else if (turning && !drag && !lessMotion.matches && !section.hasAttribute("data-paused")) angle += SPEED * seconds;
      angle = ((angle % 360) + 360) % 360;
      // To the sections, the globe tips too, north kept up, so each section's place comes to the same spot.
      tilt = scroll === "sections" && scrolledIn ? scrollTilt(through, lats, lessMotion.matches) : 0;
      if (!scrolledIn) from = angle;
      if (stops.length) drawStops();
      pinned?.draw(held);
      if (shifted) section.style.setProperty("--globe-shift", `${shift}px`);
      vanish = Math.abs(target - vanish) < 0.5 || lessMotion.matches ? target : vanish + (target - vanish) * Math.min(1, seconds * 6);
      // Only what changed is drawn again.
      if (angle !== drawn.angle || tilt !== drawn.tilt) drawTurn();
      if (vanish !== drawn.vanish) gold.setAttribute("d", goldPath(vanish));
      drawLines(starts, reaches);
      drawn = { angle, tilt, vanish };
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
      // A card reached while it isn't showing: scrolled to, so what has the focus can be seen.
      const card = event.target instanceof Element ? event.target.closest(".t-callout-card") : null;
      const index = stops.findIndex((stop) => stop.card === card);
      if (index >= 0 && stops[index]!.shown < 0.5) goToStop(index);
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

    /** Turns the globe to a link's place, then plays the journey from it into the page the link opens. */
    const embark = async (corner: string, target: string, change: () => Promise<void>) => {
      if (!journey) return;
      const index = places.findIndex((place) => place.at === corner);
      if (index < 0) return void change();
      bound = corner;
      face();
      const by = turnToFace(places[index]!.lon, angle);
      await new Promise<void>((done) => (turn = { from: angle, by, start: performance.now(), ms: Math.min(TURN_MS, Math.abs(by) * TURN_MS_PER_DEGREE), done }));
      if (!alive) return;
      const { x, y } = positions[index]!;
      const matrix = circle.getScreenCTM();
      const from = matrix ? new DOMPoint(x, y).matrixTransform(matrix) : new DOMPoint(window.innerWidth / 2, window.innerHeight / 2);
      try {
        await travel({ kind: journey, from: { x: from.x, y: from.y }, side: corner.endsWith("left") ? "left" : "right", section, change, target });
      } finally {
        // Still here if the page didn't open.
        if (alive) {
          bound = null;
          face();
        }
      }
    };
    const editor = () => document.documentElement.dataset.seMode;
    // Scrolled through, a corner link goes to its card on this page: scrolled to its stop, with the keyboard's focus
    // on the card. Before the editor's Preview, and the site's own links to sections, take it (they leave a click
    // already handled be); while editing, a click picks the link.
    const onStopClick = (event: MouseEvent) => {
      if (scroll !== "cards" || !stops.length || editor() === "edit" || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest(".t-callout-label") : null;
      if (!anchor || !section.contains(anchor)) return;
      const index = stops.findIndex(({ card }) => card && anchor.getAttribute("href") === `#${card.id}`);
      if (index < 0) return;
      event.preventDefault();
      goToStop(index);
      stops[index]!.card?.focus({ preventScroll: true });
    };
    // In the editor's Preview, the link clicked, for the canvas's page change that follows it (onNavigate).
    let clicked: { corner: string; url: URL } | null = null;
    // Before the link's own handler and the site's page change (PageGlitch), which leave a click already handled be.
    const onLinkClick = (event: MouseEvent) => {
      const link = linkOf(event.target);
      if (!journey || !link || !section.contains(link) || swallowClick || lessMotion.matches) return;
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = link.closest<HTMLAnchorElement>("a[href]");
      const corner = cornerOf(link);
      if (!anchor || !corner || (anchor.target && anchor.target !== "_self")) return;
      if (bound) {
        event.preventDefault(); // one journey at a time
        return;
      }
      const url = new URL(anchor.href);
      if (url.origin !== window.location.origin || !isPagePath(url.pathname)) return;
      if (editor()) {
        // The canvas opens the other page itself, by its own click handler next.
        if (editor() !== "preview") return;
        clicked = { corner, url };
        window.setTimeout(() => (clicked = null));
        return;
      }
      if (url.pathname === window.location.pathname) return;
      event.preventDefault();
      void embark(corner, url.hash ? decodeURIComponent(url.hash.slice(1)) : "", opener(router, url));
    };
    // The canvas's page change for the link clicked: the journey plays it, and the site's page change sits it out.
    const onNavigate = (event: Event) => {
      const detail = (event as CustomEvent<CanvasNavigate>).detail;
      const link = clicked;
      clicked = null;
      if (!link || detail.to !== link.url.pathname || detail.from === detail.to || bound) return;
      event.preventDefault();
      event.stopPropagation();
      void embark(link.corner, link.url.hash ? decodeURIComponent(link.url.hash.slice(1)) : "", () => {
        detail.go();
        return detail.shown;
      });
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
    window.addEventListener("click", onStopClick, true);
    if (pinned) window.addEventListener("click", pinned.onClick, true);
    window.addEventListener("click", onLinkClick, true);
    if (pinned) window.addEventListener("focusin", pinned.onFocus);
    window.addEventListener(CANVAS_NAVIGATE, onNavigate, true);
    return () => {
      alive = false;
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
      window.removeEventListener("click", onStopClick, true);
      window.removeEventListener("click", onLinkClick, true);
      if (pinned) {
        window.removeEventListener("click", pinned.onClick, true);
        window.removeEventListener("focusin", pinned.onFocus);
        pinned.release();
      }
      charted?.();
      section.style.removeProperty("--globe-shift");
      window.removeEventListener(CANVAS_NAVIGATE, onNavigate, true);
      turn?.done();
      turn = null;
      section.removeAttribute("data-dragging");
      section.removeAttribute("data-leading");
      hovered = focused = bound = scrolled = null;
      face();
      for (const { card, parts } of stops) {
        for (const part of card ? [card, ...parts] : parts) part.style.removeProperty("--shown");
        card?.removeAttribute("data-shown");
        for (const part of parts) part.removeAttribute("data-near");
      }
      section.style.removeProperty("--away");
      angle = tilt = 0;
      drawTurn();
      for (const { line } of places) line?.setAttribute("d", "");
      gold.setAttribute("d", goldPath());
    };
  }, [turning, journey, scroll, router]);

  // With a journey, the pages the links open, ready when one's clicked so the journey doesn't wait on them (the editor
  // has them already).
  useEffect(() => {
    const section = marker.current?.closest(".t-callouts");
    if (!journey || !section || document.documentElement.dataset.seMode) return;
    for (const anchor of section.querySelectorAll<HTMLAnchorElement>(".t-callout-label[href]")) {
      const url = new URL(anchor.href);
      if (url.origin === window.location.origin && url.pathname !== window.location.pathname && isPagePath(url.pathname)) router.prefetch(url.pathname);
    }
  }, [journey, router]);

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
