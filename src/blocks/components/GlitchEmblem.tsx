"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, sideAttr } from "../ui.js";
import EmblemDock from "./EmblemDock.js";

/** Copies behind the face, a pixel apart, that make its edge; and the strips that jump sideways in a glitch. */
const EDGE = 10;
const SLICES = 3;

/** Tilt toward the cursor at the edges of the block, in degrees, and degrees of spin per pixel dragged. */
const TILT_X = 18;
const TILT_Y = 24;
const SPIN_PER_PX = 0.6;

/** A glitch: how strong (scales the offsets) and how long. */
interface Burst {
  level: number;
  ms: number;
}
const HOVER: Burst = { level: 0.8, ms: 220 };
const CLICK: Burst = { level: 2, ms: 650 };
/** A glitch's look changes this often: short bursts of small strips, never a full-screen flash. */
const FRAME_MS = 70;
/**
 * How long without the pointer moving before the emblem settles back to rest: a cursor left lying on it, or a drag
 * whose release never arrived (such as one let go outside the window).
 */
export const REST_MS = 1500;
/** Closer to level than this, in degrees, and it's at rest. */
const STILL = 0.01;

/** An angle in (-180, 180], so a spin eases back the short way. */
export const nearestTurn = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/** The tilt and spin, in degrees, as they ease toward rest: what's left is level once it's too small to see. */
export function easeToRest(tilt: { x: number; y: number }, spin: number) {
  const level = (degrees: number) => (Math.abs(degrees) < STILL ? 0 : degrees);
  const next = { tilt: { x: level(tilt.x), y: level(tilt.y) }, spin: level(spin) };
  return { ...next, still: next.tilt.x === 0 && next.tilt.y === 0 && next.spin === 0 };
}

/**
 * The site's emblem (or a mark of the block's own) in 3D: a face with an extruded edge that tilts toward the
 * cursor, spins when dragged and eases back, and glitches (red and cyan ghosts, strips jumping sideways,
 * scanlines) when clicked or tapped, when the cursor comes onto it and when it moves fast: only ever in answer to
 * someone. Left alone it always settles back to rest, the plain emblem with nothing left over: once the pointer stops
 * moving for a moment, leaves, lets go (even outside the window), or the page is left or scrolled away. That's also what Copy for Figma draws;
 * with reduced motion it stays at rest. With a background photo, it's over that photo, darkened, and always white.
 * With words (an eyebrow, a statement, a button), it's a hero: the words below it or beside it, in the same section.
 * It can become the header's emblem, glitching in there once it's scrolled away (see EmblemDock).
 */
export default function GlitchEmblem({ data, site }: Props<"glitch">) {
  const block = useRef<HTMLElement>(null);
  const object = useRef<HTMLDivElement>(null);
  const own = data.image?.src ? data.image : null;
  const image = own ?? (site.emblem?.src ? site.emblem : null);
  const backdrop = data.background?.src ? data.background : null;
  const button = data.button?.label && data.button.href ? data.button : null;
  const words = !!(data.eyebrow || data.text || button);
  // The site's emblem only: it's the one the header shows.
  const dock = !!data.dock && !own && !!image;

  useEffect(() => {
    const area = block.current;
    const body = object.current;
    if (!area || !body) return;
    // Captures for Figma and reduced motion get the emblem at rest.
    if ("__siteEditorCapture" in window || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const slices = Array.from(body.querySelectorAll<HTMLElement>(".t-glitch-slice"));
    let tilt = { x: 0, y: 0 };
    let aim = { x: 0, y: 0 };
    let spin = 0;
    let drag: { id: number; from: number; spin: number; moved: boolean } | null = null;
    let last = { x: 0, y: 0, t: 0 };
    let lastActive = performance.now();
    let glitch = { until: 0, level: 0, nextFrame: 0 };
    let jolt = { x: 0, skew: 0 };
    let frame = 0;

    const burst = ({ level, ms }: Burst) => {
      const now = performance.now();
      if (now < glitch.until && level <= glitch.level) return;
      glitch = { until: now + ms, level, nextFrame: now };
    };

    const shuffle = (level: number) => {
      body.style.setProperty("--ghost-x", `${(3 + Math.random() * 5) * level}px`);
      for (const slice of slices) {
        const top = Math.random() * 88;
        const height = 4 + Math.random() * 12;
        const shift = (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 16) * level;
        slice.style.clipPath = `inset(${top}% 0 ${Math.max(0, 100 - top - height)}% 0)`;
        slice.style.transform = `translate3d(${shift}px, 0, 1px)`;
      }
      jolt = { x: (Math.random() - 0.5) * 6 * level, skew: (Math.random() - 0.5) * 4 * level };
    };

    // Ends a drag, so the spin eases back.
    const release = () => {
      if (!drag) return;
      if (body.hasPointerCapture(drag.id)) body.releasePointerCapture(drag.id);
      spin = nearestTurn(spin);
      drag = null;
    };
    // Not being moved: level again, easing there.
    const settle = () => {
      aim = { x: 0, y: 0 };
      last = { x: 0, y: 0, t: 0 };
      release();
    };
    // The glitch over: its strips and ghosts back in place, nothing shifted left behind.
    const unshuffle = () => {
      body.style.removeProperty("--ghost-x");
      for (const slice of slices) {
        slice.style.clipPath = "";
        slice.style.transform = "";
      }
      jolt = { x: 0, skew: 0 };
    };

    // Out of sight: straight back to the plain emblem.
    const reset = () => {
      settle();
      tilt = { x: 0, y: 0 };
      spin = 0;
      glitch = { until: 0, level: 0, nextFrame: 0 };
      delete body.dataset.glitch;
      unshuffle();
      body.style.transform = "";
    };

    const tick = (now: number) => {
      if (now - lastActive > REST_MS) settle();
      tilt = { x: tilt.x + (aim.x - tilt.x) * 0.12, y: tilt.y + (aim.y - tilt.y) * 0.12 };
      if (!drag) spin += (0 - spin) * 0.08;
      if (now < glitch.until) {
        if (now >= glitch.nextFrame) {
          shuffle(glitch.level);
          glitch.nextFrame = now + FRAME_MS;
        }
        body.dataset.glitch = "";
      } else if ("glitch" in body.dataset) {
        delete body.dataset.glitch;
        unshuffle();
      }
      const rest = easeToRest(tilt, spin);
      if (!drag && aim.x === 0 && aim.y === 0 && jolt.x === 0 && jolt.skew === 0 && rest.still) {
        // At rest: no transform left over, so the face is drawn plain and sharp.
        tilt = rest.tilt;
        spin = rest.spin;
        body.style.transform = "";
      } else {
        body.style.transform = `translateX(${jolt.x}px) rotateX(${tilt.x}deg) rotateY(${tilt.y + spin}deg) skewX(${jolt.skew}deg)`;
      }
      frame = requestAnimationFrame(tick);
    };

    // Runs only while the block is on screen, and comes back at rest.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) frame = requestAnimationFrame(tick);
      else reset();
    });
    seen.observe(area);

    const onMove = (event: PointerEvent) => {
      lastActive = performance.now();
      // Let go where the emblem couldn't hear it, such as outside the window.
      if (drag && event.pointerId === drag.id && event.buttons === 0) release();
      if (drag && event.pointerId === drag.id) {
        const dx = event.clientX - drag.from;
        if (Math.abs(dx) > 4) drag.moved = true;
        spin = drag.spin + dx * SPIN_PER_PX;
        return;
      }
      if (event.pointerType !== "mouse") return;
      const box = area.getBoundingClientRect();
      const face = body.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, (event.clientX - (face.left + face.width / 2)) / (box.width / 2)));
      const ny = Math.max(-1, Math.min(1, (event.clientY - (face.top + face.height / 2)) / (box.height / 2)));
      aim = { x: -ny * TILT_X, y: nx * TILT_Y };
      const speed = Math.hypot(event.clientX - last.x, event.clientY - last.y) / Math.max(1, event.timeStamp - last.t);
      if (last.t && speed > 1.6) burst(HOVER);
      last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
    };
    const onLeave = () => {
      aim = { x: 0, y: 0 };
      last = { x: 0, y: 0, t: 0 };
    };
    const onEnter = () => burst(HOVER);
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      drag = { id: event.pointerId, from: event.clientX, spin, moved: false };
      body.setPointerCapture(event.pointerId);
    };
    const onUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (!drag.moved) burst(CLICK);
      release();
      lastActive = performance.now();
    };
    const onCancel = () => release();
    const onLost = (event: PointerEvent) => {
      if (drag && event.pointerId === drag.id) release();
    };
    const onHidden = () => {
      if (document.hidden) reset();
    };

    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerleave", onLeave);
    body.addEventListener("pointerenter", onEnter);
    body.addEventListener("pointerdown", onDown);
    body.addEventListener("pointerup", onUp);
    body.addEventListener("pointercancel", onCancel);
    body.addEventListener("lostpointercapture", onLost);
    window.addEventListener("blur", settle);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerleave", onLeave);
      body.removeEventListener("pointerenter", onEnter);
      body.removeEventListener("pointerdown", onDown);
      body.removeEventListener("pointerup", onUp);
      body.removeEventListener("pointercancel", onCancel);
      body.removeEventListener("lostpointercapture", onLost);
      window.removeEventListener("blur", settle);
      document.removeEventListener("visibilitychange", onHidden);
      delete body.dataset.glitch;
      body.style.transform = "";
    };
  }, [image?.src]);

  if (!image) return null;
  const copy = { src: image.src, alt: "", "aria-hidden": true, draggable: false } as const;
  return (
    <section ref={block} className="t-glitch" data-size={data.size} data-backdrop={backdrop ? "" : undefined} data-text={words ? data.layout : undefined} data-dock={dock ? "" : undefined} {...sideAttr(data.side, data.colors)}>
      {backdrop && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a content photo, at any size; decorative */}
          <img className="t-glitch-backdrop" src={backdrop.src} alt="" aria-hidden="true" draggable={false} {...field("background")} />
          <span className="t-glitch-shade" aria-hidden="true" />
        </>
      )}
      <div className="t-glitch-stage">
        <div ref={object} className="t-glitch-object" style={{ "--glitch-mask": `url(${JSON.stringify(image.src)})` } as CSSProperties}>
          {Array.from({ length: EDGE }, (_, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- copies of the emblem, at any size
            <img key={`edge${i}`} className="t-glitch-edge" style={{ "--depth": EDGE - i } as CSSProperties} {...copy} />
          ))}
          <span className="t-glitch-ghost" data-tint="red" aria-hidden="true" />
          <span className="t-glitch-ghost" data-tint="cyan" aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element -- the emblem, at any size */}
          <img className="t-glitch-face" src={image.src} alt={image.alt} draggable={false} {...field(own ? "image" : "site:emblem")} />
          {Array.from({ length: SLICES }, (_, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- strips of the emblem
            <img key={`slice${i}`} className="t-glitch-slice" {...copy} />
          ))}
          <span className="t-glitch-scan" aria-hidden="true" />
        </div>
      </div>
      {words && (
        <div className="t-glitch-text">
          {data.eyebrow && (
            <p className="t-kicker" {...field("eyebrow")}>
              {data.eyebrow}
            </p>
          )}
          {data.text && (
            <p className="t-statement-text" {...field("text")}>
              {data.text}
            </p>
          )}
          {button && (
            <a className="t-button" href={button.href}>
              <span {...field("button.label")}>{button.label}</span>
              <Arrow />
            </a>
          )}
        </div>
      )}
      {dock && <EmblemDock />}
    </section>
  );
}
