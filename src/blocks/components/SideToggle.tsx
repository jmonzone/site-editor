"use client";

import { usePathname, useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";

export type ToggleAt = "a" | "b" | "neither";

export interface ToggleSide {
  label: string;
  href: string;
  /** The editor's marker for the label, so it can be edited in place. */
  marker: Record<string, string>;
}

/** How long the knob takes to slide, before the page goes, and how long the wipe takes. Match the CSS. */
const SLIDE_MS = 280;
const WIPE_MS = 750;

/** Ends the switch's view transition once the other side's page is on screen. */
let arrived: (() => void) | null = null;

/** The radius of a circle centred on (x, y) that covers a width × height viewport. */
export function coverRadius(x: number, y: number, width: number, height: number) {
  return Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
}

/**
 * A sliding switch between the two sides, for the header. Flipping it slides the knob, then the other side's page
 * wipes in from the knob in its own colours (a view transition), or simply loads where that isn't supported or
 * motion is reduced. The names are ordinary links, so it works from the keyboard and without JavaScript.
 */
export default function SideToggle({ at, sides }: { at: ToggleAt; sides: { a: ToggleSide; b: ToggleSide } }) {
  const router = useRouter();
  const pathname = usePathname();
  const knob = useRef<HTMLSpanElement>(null);
  /** Where the knob is sliding to, and from which page: it only counts there. */
  const [going, setGoing] = useState<{ to: "a" | "b"; from: string | null } | null>(null);

  useLayoutEffect(() => {
    arrived?.();
    arrived = null;
  }, [pathname]);

  const wipe = (href: string) => {
    if (typeof document.startViewTransition !== "function") {
      router.push(href);
      return;
    }
    const box = knob.current?.getBoundingClientRect();
    const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
    const y = box ? box.top + box.height / 2 : 0;
    const root = document.documentElement;
    root.dataset.sideSwitch = "";
    const transition = document.startViewTransition(
      () =>
        new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 2500);
          arrived = () => {
            window.clearTimeout(timer);
            resolve();
          };
          router.push(href);
        }),
    );
    transition.ready
      .then(() => {
        const radius = coverRadius(x, y, window.innerWidth, window.innerHeight);
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: WIPE_MS, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {});
    transition.finished.finally(() => delete root.dataset.sideSwitch).catch(() => {});
  };

  const go = (to: "a" | "b") => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(event.currentTarget.href);
    if (to === at || url.origin !== window.location.origin) return;
    event.preventDefault();
    const href = `${url.pathname}${url.search}${url.hash}`;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.push(href);
      return;
    }
    setGoing({ to, from: pathname });
    window.setTimeout(() => wipe(href), SLIDE_MS);
  };

  const shown = going && going.from === pathname ? going.to : at;
  const other = at === "b" ? "a" : "b";
  const name = (side: "a" | "b") => (
    <a className="t-side-toggle-name" href={sides[side].href} aria-current={at === side ? "true" : undefined} onClick={go(side)} {...sides[side].marker}>
      {sides[side].label}
    </a>
  );

  return (
    <div className="t-side-toggle" role="group" aria-label="Sides" data-at={shown}>
      {name("a")}
      {/* The track repeats a name's link for the mouse, so it's hidden from screen readers and the keyboard. */}
      {at === "neither" ? (
        <span className="t-side-toggle-track" aria-hidden="true">
          <span ref={knob} className="t-side-toggle-knob" />
        </span>
      ) : (
        <a className="t-side-toggle-track" href={sides[other].href} aria-hidden="true" tabIndex={-1} onClick={go(other)}>
          <span ref={knob} className="t-side-toggle-knob" />
        </a>
      )}
      {name("b")}
    </div>
  );
}
