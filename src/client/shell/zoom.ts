import { useCallback, useEffect, useState, useSyncExternalStore, type RefObject } from "react";

/**
 * Zooming the preview. Fit shows the page at the width it's copied for Figma at (1440, 820 or 390px), scaled down
 * to fit the space; the levels zoom out as the browser does, so the page's own screen grows and a full-screen
 * section still fills what shows.
 */
export type Zoom = "fit" | "1" | "0.75" | "0.5" | "0.25";

export const ZOOMS: { value: Zoom; label: string }[] = [
  { value: "fit", label: "Fit" },
  { value: "1", label: "100%" },
  { value: "0.75", label: "75%" },
  { value: "0.5", label: "50%" },
  { value: "0.25", label: "25%" },
];

/** Space round a preview that sits as a frame in the stage. */
export const FRAME_GAP = 16;

export interface FrameGeometry {
  /** The page's own screen, in its CSS pixels: what `100vw` and `100vh` mean in it. */
  width: number;
  height: number;
  scale: number;
  /** A frame with space round it, rather than filling the stage. */
  framed: boolean;
}

/**
 * Where the preview goes in a stage of `stage` size, for a device whose page is `pageWidth` wide. A `fluid` device
 * (Desktop) takes the stage's width unless fitted; null means it fills the stage at 100%, as it always has.
 */
export function frameGeometry(
  zoom: Zoom,
  stage: { width: number; height: number },
  pageWidth: number,
  fluid: boolean,
): FrameGeometry | null {
  if (fluid && zoom === "1") return null;
  if (fluid && zoom !== "fit") {
    const scale = Number(zoom);
    return { width: stage.width / scale, height: stage.height / scale, scale, framed: false };
  }
  const roomWidth = Math.max(1, stage.width - 2 * FRAME_GAP);
  const roomHeight = Math.max(1, stage.height - 2 * FRAME_GAP);
  const scale = zoom === "fit" ? Math.min(1, roomWidth / pageWidth) : Number(zoom);
  return { width: pageWidth, height: roomHeight / scale, scale, framed: true };
}

// The zoom stays as it was left, in every site, across visits (or for the visit, where storage is off).
const KEY = "site-editor:zoom";
const EVENT = "site-editor:zoom";
let chosen: Zoom | null = null;

const isZoom = (value: unknown): value is Zoom => ZOOMS.some((zoom) => zoom.value === value);

function readZoom(): Zoom {
  try {
    const stored = window.localStorage.getItem(KEY);
    if (isZoom(stored)) return stored;
  } catch {
    // Storage is off: this visit's choice.
  }
  return chosen ?? "1";
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export function useZoom(): [Zoom, (zoom: Zoom) => void] {
  const zoom = useSyncExternalStore(subscribe, readZoom, () => "1" as Zoom);
  const setZoom = useCallback((next: Zoom) => {
    chosen = next;
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      // Kept for this visit only.
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [zoom, setZoom];
}

/** An element's content size, kept up to date; null until it's first measured. */
export function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
