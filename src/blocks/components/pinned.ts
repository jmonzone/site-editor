/**
 * Scrolled through to the sections and held still (Callouts `scroll` "sections", ChartPointer): the sections (and
 * footers) after the callouts each fill the screen, fixed over the chart (blocks.css, `data-pinned`), and scrolling
 * only plays the drawing. In turn, for each: a screen of the chart alone, where the globe turns to its place (and,
 * beside the globe, moves over to make room for it); it's drawn in (a sweeping line on the stage uncovers it and its
 * parts are written in one after another, as the cartography's lines are drawn); held; a list too long for the screen
 * pages through, a few of its items at a time, in the same place; and drawn out again, the last of them (a footer)
 * staying. The callouts section is as long as all that takes (--length, in screens), so the page has something to
 * scroll.
 */

import { leaderDrawn, partDrawn, plotted } from "./Chart.js";

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (t: number) => t * t * (3 - 2 * t);
const hundredths = (n: number) => String(Math.round(n * 100) / 100);

/** How long each step lasts, in screens of scrolling. */
export const STEPS = { intro: 0.3, gap: 1, in: 1, hold: 0.5, swap: 1, out: 0.8 } as const;

/** The lists whose cards a visitor shows and hides (a newsstand's, with its filters and pages): laid out again as they do. */
const SHOWN_LISTS = '.t-cards[data-layout="newsstand"] > .t-cards-list';

/** Where a section's steps start, in screens scrolled: its screen of chart, drawing in, each page's hold, each swap to the next page, and drawing out. */
export interface Times {
  gap: number;
  in: number;
  holds: number[];
  swaps: number[];
  out: number;
  end: number;
}

/**
 * Each section's steps, one after another after a moment of the name alone, by how many pages it has; the last
 * stays, not drawn out. With how long it all is.
 */
export function sectionTimes(sections: readonly { pages: number; last: boolean }[]) {
  let at: number = STEPS.intro;
  const times = sections.map(({ pages, last }): Times => {
    const gap = at;
    at += STEPS.gap;
    const drawIn = at;
    at += STEPS.in;
    const holds = [at];
    const swaps: number[] = [];
    at += STEPS.hold;
    for (let page = 1; page < pages; page++) {
      swaps.push(at);
      at += STEPS.swap;
      holds.push(at);
      at += STEPS.hold;
    }
    const out = last ? Infinity : at;
    if (!last) at += STEPS.out;
    return { gap, in: drawIn, holds, swaps, out, end: at };
  });
  return { times, length: at };
}

/** A section `at` screens scrolled: how far it's drawn (in, or out), the page showing, and how far it's swapped to the next (0 when not). */
export function shownAt(at: number, times: Times) {
  if (at < times.in) return { drawn: 0, page: 0, swap: 0 };
  if (at >= times.out) return { drawn: clamp01(1 - (at - times.out) / STEPS.out), page: times.swaps.length, swap: 0 };
  let [page, swap] = [0, 0];
  times.swaps.forEach((start, index) => {
    if (at < start) return;
    const t = (at - start) / STEPS.swap;
    [page, swap] = t < 1 ? [index, t] : [index + 1, 0];
  });
  return { drawn: clamp01((at - times.in) / STEPS.in), page, swap };
}

/**
 * How far through the stops (as scrollTurn takes it) `at` screens scrolled: the kth stop's section's screen of chart
 * turns the globe from the stop before to it, over its middle 70%. `stops` gives each section's stop (from 1), if any.
 */
export function throughAt(at: number, times: readonly Times[], stops: readonly (number | null)[]): number {
  let through = 0;
  times.forEach((time, index) => {
    const stop = stops[index];
    if (stop && at >= time.gap) through = stop - 1 + clamp01(((at - time.gap) / STEPS.gap - 0.15) / 0.7);
  });
  return through;
}

/**
 * Beside the globe, which way the globe has moved `at` screens scrolled (−1 left, 1 right, 0 in the middle): over each
 * section's screen of chart, from where the section before had it to where this one has it (`sides`).
 */
export function sideAt(at: number, times: readonly Times[], sides: readonly number[]): number {
  let side = 0;
  times.forEach((time, index) => {
    if (at < time.gap) return;
    const before = index > 0 ? sides[index - 1]! : 0;
    side = before + (sides[index]! - before) * smooth(clamp01((at - time.gap) / STEPS.gap));
  });
  return side;
}

/**
 * How much of each of a section's parts is written in (partDrawn), as it's `shown` (shownAt): `pageOf` gives each
 * part's page (−1 for one on no page, its heading say). Drawn in and out, the parts on no page and the page showing,
 * one after another; swapping, the page showing written out (the last first), then the next written in.
 */
export function partsShown(shown: { drawn: number; page: number; swap: number }, pageOf: readonly number[]): number[] {
  const { drawn, page, swap } = shown;
  const indexes = (on: (part: number) => boolean) => pageOf.flatMap((part, index) => (on(part) ? [index] : []));
  if (swap > 0) {
    const [leaving, coming] = [indexes((part) => part === page), indexes((part) => part === page + 1)];
    return pageOf.map((part, index) => {
      if (part < 0) return 1;
      if (part === page) return swap < 0.5 ? partDrawn(1 - (swap / 0.5) * 0.7, leaving.indexOf(index), leaving.length) : 0;
      if (part === page + 1) return swap < 0.5 ? 0 : partDrawn(0.3 + ((swap - 0.5) / 0.5) * 0.7, coming.indexOf(index), coming.length);
      return 0;
    });
  }
  const showing = indexes((part) => part < 0 || part === page);
  return pageOf.map((part, index) => (part < 0 || part === page ? partDrawn(drawn, showing.indexOf(index), showing.length) : 0));
}

/**
 * How many of a list's items show at a time: as many whole rows (each its items' count, and how far down the list its
 * bottom reaches) as fit in `room`, at least one.
 */
export function pageSize(rows: readonly { count: number; bottom: number }[], room: number): number {
  let size = 0;
  for (const [index, row] of rows.entries()) {
    if (index > 0 && row.bottom > room) break;
    size += row.count;
  }
  return size;
}

/** What of a section is written in one after another as it's drawn: the outermost of its headings, paragraphs, items and so on. */
const PARTS = ":is(h1, h2, h3, h4, h5, h6, p, li, figure, blockquote, form, dl, table, .t-button, .t-filters, .t-pages):not(.t-hidden-label)";
function partsOf(element: HTMLElement) {
  return [...element.querySelectorAll<HTMLElement>(PARTS)].filter((part) => {
    const outer = part.parentElement?.closest(PARTS);
    return !outer || !element.contains(outer);
  });
}

/** A section's list with the most items (those hidden aside: a newsstand's filtered out, or on its other pages), which pages through if they don't all fit. */
function listOf(element: HTMLElement) {
  let best: { list: HTMLElement; items: HTMLElement[] } | null = null;
  for (const list of element.querySelectorAll<HTMLElement>("ol, ul")) {
    const items = [...list.children].filter((child): child is HTMLElement => child instanceof HTMLLIElement && !child.hidden);
    if (items.length > 1 && items.length > (best?.items.length ?? 0)) best = { list, items };
  }
  return best;
}

/** Room for a section on the screen, inside the chart's frame. */
const ROOM_MARGIN = 48;
/** Beside the globe, on screens at least this wide; narrower, every section fills the screen. */
export const BESIDE_WIDTH = 900;

/** The section (or footer) an element on the page is in, by the element's id: looked up afresh, as blocks re-render. */
export const sectionOf = (id: string) => document.getElementById(id)?.closest<HTMLElement>("section, footer") ?? null;

/** The sections and footers on the page after the callouts `section`, each a block's own (not one inside another), that show. */
export function sectionsAfter(section: HTMLElement): HTMLElement[] {
  const site = section.closest(".t-site") ?? document.body;
  return [...site.querySelectorAll<HTMLElement>("section, footer")].filter(
    (element) => !element.parentElement?.closest("section, footer") && section.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING && element.getClientRects().length > 0,
  );
}

/** Sets a style property only if it's changed. */
function set(element: HTMLElement, name: string, value: string) {
  if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
}

interface Pinned {
  element: HTMLElement;
  parts: HTMLElement[];
  pageOf: number[];
  paged: { list: HTMLElement; items: HTMLElement[]; size: number } | null;
  times: Times;
  stop: number | null;
  side: number;
}

/**
 * Holds the sections after the callouts `section` still and plays them by scrolling, as above: `stops` are the
 * callouts' stops in the page's order (each its link's #id and place), `sweep` the stage's sweeping line. Not for
 * visitors who ask for less motion, while editing or for a Figma copy, when the sections lie down the page as any
 * would (and `measure` gives null). `measure` (each frame, before anything's drawn) and `draw` play it.
 */
export function pinSections({
  section,
  sweep,
  stops,
  lessMotion,
}: {
  section: HTMLElement;
  sweep: HTMLElement | null;
  stops: readonly { target: string; place: { at: string } }[];
  lessMotion: MediaQueryList;
}) {
  let pinned: Pinned[] = [];
  let length = 0;
  let laidOut = ""; // the screen and settings the sections were laid out for
  let at = -1; // screens scrolled, as last drawn
  let through = 0;
  let side = 0;
  // Laid out again once the fonts and photos are in, which can change how much fits, and as a newsstand's cards are
  // shown and hidden.
  const again = () => (laidOut = "");
  void document.fonts?.ready.then(again);
  window.addEventListener("load", again);
  const filtered = new MutationObserver(again);

  /** Everything as it was: the sections down the page. */
  const release = () => {
    filtered.disconnect();
    for (const { element, parts, paged } of pinned) {
      for (const name of ["data-drawing", "data-faint", "data-beside"]) element.removeAttribute(name);
      element.style.removeProperty("--clip");
      for (const part of parts) {
        part.removeAttribute("data-part");
        part.style.removeProperty("--part");
      }
      if (paged) {
        for (const name of ["height", "box-sizing"]) paged.list.style.removeProperty(name);
        for (const item of paged.items) item.style.removeProperty("translate");
      }
    }
    pinned = [];
    section.removeAttribute("data-pinned");
    section.style.removeProperty("--length");
    for (const name of ["--sweep-y", "--sweep-left", "--sweep-width", "--sweep-across", "--sweep-shown"]) sweep?.style.removeProperty(name);
    [at, through, side] = [-1, 0, 0];
  };

  /**
   * Holds each section still, on its half beside the globe if it has a side, measures how many of its list's items fit
   * and stacks each page's on the first's places, and works out when each step comes.
   */
  const layOut = () => {
    release();
    const mode = document.documentElement.dataset.seMode;
    if (lessMotion.matches || mode === "edit" || mode === "capture") return;
    const elements = sectionsAfter(section);
    if (!elements.length) return;
    section.setAttribute("data-pinned", "");
    const beside = section.dataset.sections === "beside" && window.innerWidth >= BESIDE_WIDTH;
    const stopOf = elements.map((element) => {
      const index = stops.findIndex(({ target }) => sectionOf(target) === element);
      return index >= 0 ? index + 1 : null;
    });
    // A section on the left half moves the globe right, and one on the right moves it left.
    const sides = stopOf.map((stop) => (beside && stop ? (stops[stop - 1]!.place.at.endsWith("left") ? 1 : -1) : 0));
    elements.forEach((element, index) => {
      if (sides[index]) element.setAttribute("data-beside", sides[index]! > 0 ? "left" : "right");
      element.setAttribute("data-drawing", "");
    });
    const room = window.innerHeight - ROOM_MARGIN;
    const laid = elements.map((element) => {
      for (const list of element.querySelectorAll(SHOWN_LISTS)) filtered.observe(list, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
      const found = listOf(element);
      let paged: Pinned["paged"] = null;
      // Its words' whole height (held, the section itself is at most the screen's).
      if (found && element.scrollHeight > room) {
        const top = found.list.getBoundingClientRect().top;
        const boxes = found.items.map((item) => item.getBoundingClientRect());
        const rows: { count: number; bottom: number; top: number }[] = [];
        for (const box of boxes) {
          const row = rows.at(-1);
          if (row && Math.abs(box.top - row.top) < 2) {
            row.count += 1;
            row.bottom = Math.max(row.bottom, box.bottom - top);
          } else rows.push({ count: 1, bottom: box.bottom - top, top: box.top });
        }
        const size = Math.max(1, pageSize(rows, room - (element.scrollHeight - found.list.offsetHeight)));
        if (size < found.items.length) {
          paged = { ...found, size };
          found.items.forEach((item, index) => {
            const [slot, own] = [boxes[index % size]!, boxes[index]!];
            if (index >= size) item.style.translate = `${Math.round(slot.left - own.left)}px ${Math.round(slot.top - own.top)}px`;
          });
          const bottom = Math.max(...boxes.slice(0, size).map((box) => box.bottom - top));
          found.list.style.boxSizing = "border-box";
          found.list.style.height = `${Math.ceil(bottom + (parseFloat(getComputedStyle(found.list).paddingBottom) || 0))}px`;
        }
      }
      const parts = partsOf(element);
      for (const part of parts) part.setAttribute("data-part", "");
      const pageOf = parts.map((part) => {
        const index = paged ? paged.items.indexOf(part) : -1;
        return index < 0 ? -1 : Math.floor(index / paged!.size);
      });
      return { element, parts, pageOf, paged, pages: paged ? Math.ceil(paged.items.length / paged.size) : 1 };
    });
    const timed = sectionTimes(laid.map(({ pages }, index) => ({ pages, last: index === laid.length - 1 })));
    length = timed.length;
    section.style.setProperty("--length", String(Math.round((length + 1) * 1000) / 1000));
    pinned = laid.map((entry, index) => ({ ...entry, times: timed.times[index]!, stop: stopOf[index]!, side: sides[index]! }));
  };

  /** Screens scrolled, by how far the callouts section has scrolled past the top over all it can. */
  const scrolledTo = () => {
    const travel = section.offsetHeight - window.innerHeight;
    return travel > 0 ? clamp01(-section.getBoundingClientRect().top / travel) * length : 0;
  };

  /**
   * Lays the sections out again if the screen or the settings changed, and, if anything's moved, how each section's
   * shown and where it is on screen, the globe's stop and side with them. Null if nothing's to be drawn.
   */
  const measure = () => {
    const key = `${window.innerWidth} ${window.innerHeight} ${lessMotion.matches} ${document.documentElement.dataset.seMode}`;
    if (key !== laidOut) {
      laidOut = key;
      layOut();
    }
    if (!pinned.length) return null;
    const now = scrolledTo();
    if (now === at) return null;
    at = now;
    through = throughAt(
      now,
      pinned.map(({ times }) => times),
      pinned.map(({ stop }) => stop),
    );
    side = sideAt(
      now,
      pinned.map(({ times }) => times),
      pinned.map(({ side }) => side),
    );
    return pinned.map((entry) => ({ entry, shown: shownAt(now, entry.times), box: entry.element.getBoundingClientRect() }));
  };

  /**
   * Each section as far as it's drawn: covered from the bottom up to the sweeping line while it's drawn in or out
   * (--clip), its parts written in as far as they are, out of the pointer's way while it's mostly undrawn; and the
   * sweeping line across the section being drawn.
   */
  const draw = (measured: ReturnType<typeof measure>) => {
    if (!measured) return;
    let line: { y: number; left: number; width: number; across: number; shown: number } | null = null;
    for (const { entry, shown, box } of measured) {
      const drawing = shown.swap === 0 && shown.drawn < 1;
      const { across, down, line: lineShown } = plotted(shown.drawn);
      set(entry.element, "--clip", `${Math.round(shown.drawn <= 0 ? box.height : drawing ? box.height * (1 - down) : 0)}px`);
      entry.element.toggleAttribute("data-faint", shown.drawn < 0.5);
      const values = partsShown(shown, entry.pageOf);
      entry.parts.forEach((part, index) => set(part, "--part", hundredths(values[index]!)));
      if (!line && drawing && shown.drawn > 0 && across > 0 && lineShown > 0) line = { y: box.top + down * box.height, left: box.left, width: box.width, across, shown: lineShown };
    }
    if (!sweep) return;
    set(sweep, "--sweep-y", `${Math.round(line?.y ?? 0)}px`);
    set(sweep, "--sweep-left", `${Math.round(line?.left ?? 0)}px`);
    set(sweep, "--sweep-width", `${Math.round(line?.width ?? 0)}px`);
    set(sweep, "--sweep-across", String(Math.round((line?.across ?? 0) * 1000) / 1000));
    set(sweep, "--sweep-shown", hundredths(line?.shown ?? 0));
  };

  /** How far the line from a section's heading to its place is drawn (leaderDrawn): all of it when they aren't held. */
  const reach = (element: HTMLElement | null) => {
    const entry = pinned.find((pin) => pin.element === element);
    return entry && at >= 0 ? leaderDrawn(shownAt(at, entry.times).drawn) : 1;
  };

  /** Scrolls to where a section's `page` is held in full: at once, or smoothly. */
  const goTo = (entry: Pinned, page: number, behavior: ScrollBehavior) => {
    const travel = section.offsetHeight - window.innerHeight;
    const hold = (entry.times.holds[page] ?? entry.times.holds[0]!) + STEPS.hold / 2;
    window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top + (hold / length) * travel, behavior });
  };
  /** The section held, and the page, with `node` in it. */
  const holding = (node: Node) => {
    const entry = pinned.find(({ element }) => element.contains(node));
    if (!entry) return null;
    const item = entry.paged ? entry.paged.items.findIndex((part) => part.contains(node)) : -1;
    return { entry, page: item < 0 ? shownAt(Math.max(at, 0), entry.times).page : Math.floor(item / entry.paged!.size) };
  };

  /** Reached with the keyboard, a section (and its page) not showing in full is scrolled to at once, so what has the focus is seen. */
  const onFocus = (event: FocusEvent) => {
    const held = event.target instanceof Node ? holding(event.target) : null;
    if (!held) return;
    const shown = shownAt(Math.max(at, 0), held.entry.times);
    if (shown.drawn < 1 || shown.swap > 0 || shown.page !== held.page) goTo(held.entry, held.page, "instant");
  };

  /**
   * A link to a section on this page that's held scrolls to it, smoothly (at once for less motion), before the site's
   * own links to sections and the editor's Preview take it (they leave a click already handled be).
   */
  const onClick = (event: MouseEvent) => {
    if (!pinned.length || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!anchor || (anchor.target && anchor.target !== "_self")) return;
    const href = anchor.getAttribute("href") ?? "";
    const url = new URL(anchor.href);
    const id = href.startsWith("#") ? href.slice(1) : url.origin === window.location.origin && url.pathname === window.location.pathname ? url.hash.slice(1) : "";
    const target = id ? document.getElementById(decodeURIComponent(id)) : null;
    const held = target ? holding(target) : null;
    if (!held) return;
    event.preventDefault();
    goTo(held.entry, held.page, lessMotion.matches ? "instant" : "smooth");
  };

  return {
    measure,
    draw,
    reach,
    onFocus,
    onClick,
    /** Everything as it was, for good. */
    release: () => {
      window.removeEventListener("load", again);
      filtered.disconnect();
      release();
    },
    /** Whether the sections are held still now. */
    holding: () => pinned.length > 0,
    /** How far through the stops (as scrollTurn takes it). */
    through: () => through,
    /** Which way the globe has moved beside the sections (−1 to 1). */
    side: () => side,
  };
}
