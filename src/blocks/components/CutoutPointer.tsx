"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { CANVAS_NAVIGATE, type CanvasNavigate } from "../../protocol.js";
import { cornerOf, linkOf, opener, sectionId, styled } from "./calloutLinks.js";
import { cardShown } from "./Chart.js";
import { headingOf, headingStart, wordsBox } from "./charted.js";
import { GLYPHS, glyphPath, type GlyphName } from "./glyphs.js";
import { travel, type JourneyKind } from "./journey.js";
import { isPagePath } from "./PageGlitch.js";
import { pinSections, sectionOf as sectionById } from "./pinned.js";
import { cutoutSections } from "./cutouts.js";
import { BOIL_MS, bowAt, loosePath, PIN_RING } from "./tv.js";

/** How long a clicked link's photo takes to come forward before its journey (journey.ts). */
const POP_MS = 240;
/** How far a press moves before it's a drag rather than a click, in pixels. */
const THRESHOLD = 4;
/** The pointer's trail: a glyph every so many pixels it moves, and at most so many at once. */
const TRAIL_EVERY = 46;
const TRAIL_MOST = 24;
const TRAIL: readonly GlyphName[] = ["sparkle", "dot", "plus", "speck", "star", "ring"];
/** Scrolled through the cards, where a photo comes forward to: this share of the stage's width from its middle, on its link's side. */
const FORWARD = 0.17;

const SVG = "http://www.w3.org/2000/svg";

/**
 * The looks with cut-outs (Callouts' TV and web page looks, `look`), always: each callout's line runs from its link to
 * the pin on its photo's cut-out (in the screen's margins). On a TV it's loose and hand-drawn, redrawn with a slightly
 * different bow a few times a second while it moves (`motion`, until paused, and not for visitors who ask for less
 * motion); on a web page it's straight, and stops at the photo's edge.
 *
 * Interactive (`interactive`): pointing at a link, or tabbing to it, brings its photo forward (it straightens and
 * grows, the others dim); on a TV, a mouse or pen leaves a trail of glyphs; the cut-outs can be dragged about (not
 * while editing). With a `journey`, clicking a link brings its photo forward, then plays the journey from its pin into
 * the page the link opens (the tape's, or a web page's loading), as ChartPointer does from the globe.
 *
 * Scrolled through (`scroll`), as the chart is: to the cards, scrolling brings each link's photo forward in turn to
 * the middle, grown, with its card beside it, its link and line showing with it; to the sections, the sections are
 * held still over the screen and played by scrolling (pinSections, pinned.ts), each section's photo coming forward as
 * it's reached and a line drawn from its heading to the pin on it. Decoration: nothing here is needed to use the page.
 */
export default function CutoutPointer({
  look,
  motion,
  interactive,
  journey = "",
  scroll = "",
}: {
  look: "tv" | "web";
  motion: boolean;
  interactive: boolean;
  journey?: JourneyKind | "";
  scroll?: "" | "cards" | "sections";
}) {
  const router = useRouter();
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = marker.current?.closest<HTMLElement>(".t-callouts");
    const lines = section?.querySelector<SVGSVGElement>(".t-cutout-lines");
    const deck = section?.querySelector<HTMLElement>(".t-cutouts");
    if (!section || !lines || !deck) return;
    const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const editor = () => document.documentElement.dataset.seMode;
    const trail = section.querySelector<HTMLElement>(".t-tv-trail");

    // Each link's spot: its cut-out (its photo, or its pin alone), the pin on it, and its line.
    const spots = [...deck.querySelectorAll<HTMLElement>(".t-cutout")].flatMap((cutout, index) => {
      const at = cutout.dataset.at ?? "";
      const pin = cutout.querySelector(".t-cutout-pin");
      const line = lines.querySelector<SVGPathElement>(`path[data-at="${at}"]`);
      const callout = section.querySelector<HTMLElement>(`.t-callout[data-at="${at}"]`);
      if (!pin || !line) return [];
      return [{ at, seed: index + 1, cutout, pin, line, callout, label: callout?.querySelector<HTMLElement>(".t-callout-label") ?? null, focus: -1, d: "" }];
    });
    type Spot = (typeof spots)[number];

    // Scrolled through: a stop for each card, in order, or for each link to a section on the page, in the page's
    // order, at its link's spot; with it, its line, and with a card its corner link.
    const stopAt = (at: string | null, card: HTMLElement | null, target: string) => {
      const spot = spots.find((entry) => entry.at === at);
      if (!spot) return [];
      const parts = ([card ? spot.callout : null, spot.line] as (Element | null)[]).filter(styled);
      return [{ card, target, spot, place: { at: spot.at }, parts, shown: -1 }];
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
    const pinned = scroll === "sections" ? pinSections({ section, sweep: section.querySelector<HTMLElement>(".t-callouts-sweep"), stops, lessMotion }) : null;
    // Copy for Figma: each section over its own copy of the stage, as when it's held (cutouts.ts).
    const copied = scroll === "sections" && editor() === "capture" ? cutoutSections({ section, stops, look }) : null;

    let through = 0; // how far through the stops it's scrolled: 0 at the top, k at the kth
    let away = -1;
    let scrolled: string | null = null; // the spot of the stop scrolled to
    // The link pointed at, the one reached with the keyboard, and the one clicked while its journey plays.
    let hovered: string | null = null;
    let focused: string | null = null;
    let bound: string | null = null;
    let facing: Spot | null = null;
    let alive = true;
    let frame = 0;
    let laidOut = "";
    let drag: { spot: Spot; id: number; x: number; y: number; from: { x: number; y: number }; moved: boolean } | null = null;
    const dragged = new Map<Spot, { x: number; y: number }>();
    let travelled = 0;
    let lastPoint: { x: number; y: number } | null = null;

    /** Marks the spot of the link pointed at (or reached, or clicked, or scrolled to): its photo forward, the others dimmed. */
    const face = () => {
      const corner = bound ?? scrolled ?? hovered ?? focused;
      facing = spots.find((spot) => spot.at === corner) ?? null;
      for (const spot of spots) {
        spot.cutout.toggleAttribute("data-active", spot === facing);
        spot.line.toggleAttribute("data-active", spot === facing);
      }
      section.toggleAttribute("data-facing", facing !== null);
    };

    /**
     * Where each cut-out comes forward to (--to-x, --to-y, from where it rests, in pixels): scrolled through the cards,
     * the middle, a little to its link's side (on a phone, the top of the middle); otherwise where it is.
     */
    const layOut = () => {
      const key = `${deck.clientWidth} ${deck.clientHeight}`;
      if (key === laidOut) return;
      laidOut = key;
      lines.setAttribute("viewBox", `0 0 ${deck.clientWidth} ${deck.clientHeight}`);
      for (const spot of spots) {
        let [x, y] = [0, 0];
        if (scroll === "cards") {
          const phone = deck.clientWidth <= 700;
          const toX = deck.clientWidth * (phone ? 0.5 : 0.5 + (spot.at.endsWith("left") ? -FORWARD : FORWARD));
          const toY = deck.clientHeight * (phone ? 0.34 : 0.5);
          x = toX - (spot.cutout.offsetLeft + spot.cutout.offsetWidth / 2);
          y = toY - (spot.cutout.offsetTop + spot.cutout.offsetHeight / 2);
        }
        spot.cutout.style.setProperty("--to-x", `${Math.round(x)}px`);
        spot.cutout.style.setProperty("--to-y", `${Math.round(y)}px`);
      }
    };

    /** How far through the stops the page is scrolled, as ChartPointer measures it. */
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
      return travel > 0 ? Math.min(1, Math.max(0, -box.top / travel)) * stops.length : 0;
    };

    /** Each card and its link and line as much as they show, the name faded back as far as it's scrolled in, and the spot scrolled to. */
    const drawStops = () => {
      const still = lessMotion.matches;
      stops.forEach((stop, index) => {
        const shown = cardShown(through, index + 1, still);
        if (shown === stop.shown) return;
        stop.shown = shown;
        const value = String(Math.round(shown * 100) / 100);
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
        section.style.setProperty("--away", String(Math.round(fade * 100) / 100));
      }
      const near = Math.round(through);
      const corner = near >= 1 && near <= stops.length ? stops[near - 1]!.spot.at : null;
      if (corner !== scrolled) {
        scrolled = corner;
        face();
      }
    };

    /** How far forward each photo is: scrolled through, as its stop shows; otherwise all the way while it's pointed at. */
    const drawFocus = () => {
      for (const spot of spots) {
        const stop = stops.find((entry) => entry.spot === spot);
        const focus = scroll && stop && !bound ? Math.max(stop.shown, 0) : spot === facing ? 1 : 0;
        if (focus === spot.focus) continue;
        spot.focus = focus;
        spot.cutout.style.setProperty("--focus", String(focus));
      }
    };

    /**
     * Each line, from its link (or, to the sections, its section's heading, while that's on screen) to its pin, as far
     * as it reaches, bowed as this redraw has it.
     */
    const drawLines = (now: number) => {
      const box = lines.getBoundingClientRect();
      if (!box.width) return;
      const loose = look === "tv";
      const moving = loose && motion && !lessMotion.matches && !section.hasAttribute("data-paused");
      const step = moving ? Math.floor(now / BOIL_MS) : 0;
      for (const spot of spots) {
        const pin = spot.pin.getBoundingClientRect();
        const end = { x: pin.left + pin.width / 2 - box.left, y: pin.top + pin.height / 2 - box.top };
        let from: DOMRect | null = null;
        let reach = 1;
        if (scroll === "sections") {
          const stop = stops.find((entry) => entry.spot === spot);
          const heading = stop ? headingOf(stop.target) : null;
          const words = heading ? wordsBox(heading) : null;
          if (words?.width && words.bottom >= 0 && words.top <= window.innerHeight) from = words;
          if (stop && pinned) reach = pinned.reach(sectionById(stop.target));
        } else if (spot.label?.getClientRects().length) {
          from = spot.label.getBoundingClientRect();
        }
        const start = from?.width ? headingStart({ x: from.left - box.left, y: from.top - box.top }, { x: from.right - box.left, y: from.bottom - box.top }, end) : null;
        const d = loosePath(start, end, loose ? bowAt(spot.seed, step) : 0, PIN_RING[look], reach);
        if (d !== spot.d) {
          spot.d = d;
          spot.line.setAttribute("d", d);
        }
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
      layOut();
      const held = pinned?.measure() ?? null;
      through = measureThrough();
      if (stops.length) drawStops();
      pinned?.draw(held);
      drawFocus();
      drawLines(now);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    /** A glyph left behind by the pointer, rising and fading (blocks.css), then gone. */
    const sparkle = (x: number, y: number) => {
      if (!trail || trail.childElementCount >= TRAIL_MOST) return;
      const name = TRAIL[Math.floor(Math.random() * TRAIL.length)]!;
      const glyph = document.createElementNS(SVG, "svg");
      glyph.setAttribute("class", "t-tv-spark");
      glyph.setAttribute("viewBox", `0 0 ${GLYPHS[name][0]!.length} ${GLYPHS[name].length}`);
      glyph.setAttribute("aria-hidden", "true");
      glyph.style.setProperty("--px", String(GLYPHS[name][0]!.length));
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("d", glyphPath(name));
      glyph.append(path);
      glyph.style.left = `${Math.round(x)}px`;
      glyph.style.top = `${Math.round(y)}px`;
      glyph.addEventListener("animationend", () => glyph.remove());
      trail.append(glyph);
    };

    const onMove = (event: PointerEvent) => {
      if (drag && event.pointerId === drag.id) {
        const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
        if (!drag.moved && Math.hypot(dx, dy) > THRESHOLD) {
          drag.moved = true;
          drag.spot.cutout.setPointerCapture(event.pointerId);
          section.setAttribute("data-dragging", "");
        }
        if (drag.moved) {
          const to = { x: drag.from.x + dx, y: drag.from.y + dy };
          dragged.set(drag.spot, to);
          drag.spot.cutout.style.setProperty("--drag-x", `${Math.round(to.x)}px`);
          drag.spot.cutout.style.setProperty("--drag-y", `${Math.round(to.y)}px`);
        }
        return;
      }
      if (event.pointerType === "touch" || lessMotion.matches || !trail) return;
      const box = trail.getBoundingClientRect();
      const point = { x: event.clientX - box.left, y: event.clientY - box.top };
      if (lastPoint) travelled += Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y);
      lastPoint = point;
      if (travelled >= TRAIL_EVERY) {
        travelled = 0;
        sparkle(point.x, point.y);
      }
    };
    const onLeave = () => {
      lastPoint = null;
      travelled = 0;
    };
    const onDown = (event: PointerEvent) => {
      const cutout = event.target instanceof Element ? event.target.closest(".t-cutout") : null;
      const spot = spots.find((entry) => entry.cutout === cutout);
      if (!spot || event.button !== 0 || event.pointerType === "touch" || editor() === "edit") return;
      drag = { spot, id: event.pointerId, x: event.clientX, y: event.clientY, from: dragged.get(spot) ?? { x: 0, y: 0 }, moved: false };
    };
    const onUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (drag.moved && drag.spot.cutout.hasPointerCapture(event.pointerId)) drag.spot.cutout.releasePointerCapture(event.pointerId);
      section.removeAttribute("data-dragging");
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
    // Only focus from the keyboard: a link clicked keeps focus, but shouldn't keep its photo forward.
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

    /** Brings a link's photo forward, then plays the journey from its pin into the page the link opens. */
    const embark = async (corner: string, target: string, change: () => Promise<void>) => {
      if (!journey) return;
      const spot = spots.find((entry) => entry.at === corner);
      if (!spot) return void change();
      bound = corner;
      face();
      await new Promise((done) => window.setTimeout(done, POP_MS));
      if (!alive) return;
      const pin = spot.pin.getBoundingClientRect();
      try {
        await travel({ kind: journey, from: { x: pin.left + pin.width / 2, y: pin.top + pin.height / 2 }, side: corner.endsWith("left") ? "left" : "right", section, change, target });
      } finally {
        if (alive) {
          bound = null;
          face();
        }
      }
    };
    // Scrolled through the cards, a corner link goes to its card on this page, as ChartPointer has it.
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
    // Before the link's own handler and the site's page change, which leave a click already handled be.
    const onLinkClick = (event: MouseEvent) => {
      const link = linkOf(event.target);
      if (!journey || !link || !section.contains(link) || lessMotion.matches) return;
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
        if (editor() !== "preview") return;
        clicked = { corner, url };
        window.setTimeout(() => (clicked = null));
        return;
      }
      if (url.pathname === window.location.pathname) return;
      event.preventDefault();
      void embark(corner, url.hash ? decodeURIComponent(url.hash.slice(1)) : "", opener(router, url));
    };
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

    if (interactive) {
      section.addEventListener("pointermove", onMove);
      section.addEventListener("pointerleave", onLeave);
      section.addEventListener("pointerdown", onDown);
      section.addEventListener("pointerup", onUp);
      section.addEventListener("pointercancel", onUp);
      section.addEventListener("pointerover", onOver);
      section.addEventListener("pointerout", onOut);
      section.addEventListener("focusin", onFocusIn);
      section.addEventListener("focusout", onFocusOut);
      window.addEventListener("click", onStopClick, true);
      if (pinned) window.addEventListener("click", pinned.onClick, true);
      window.addEventListener("click", onLinkClick, true);
      if (pinned) window.addEventListener("focusin", pinned.onFocus);
      window.addEventListener(CANVAS_NAVIGATE, onNavigate, true);
    }
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      section.removeEventListener("pointerdown", onDown);
      section.removeEventListener("pointerup", onUp);
      section.removeEventListener("pointercancel", onUp);
      section.removeEventListener("pointerover", onOver);
      section.removeEventListener("pointerout", onOut);
      section.removeEventListener("focusin", onFocusIn);
      section.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("click", onStopClick, true);
      window.removeEventListener("click", onLinkClick, true);
      window.removeEventListener(CANVAS_NAVIGATE, onNavigate, true);
      copied?.();
      if (pinned) {
        window.removeEventListener("click", pinned.onClick, true);
        window.removeEventListener("focusin", pinned.onFocus);
        pinned.release();
      }
      hovered = focused = bound = scrolled = null;
      face();
      section.removeAttribute("data-dragging");
      section.style.removeProperty("--away");
      for (const { card, parts } of stops) {
        for (const part of card ? [card, ...parts] : parts) part.style.removeProperty("--shown");
        card?.removeAttribute("data-shown");
        for (const part of parts) part.removeAttribute("data-near");
      }
      for (const spot of spots) {
        for (const name of ["--focus", "--to-x", "--to-y", "--drag-x", "--drag-y"]) spot.cutout.style.removeProperty(name);
        spot.line.setAttribute("d", "");
      }
      trail?.replaceChildren();
    };
  }, [look, motion, interactive, journey, scroll, router]);

  return <span ref={marker} hidden />;
}
