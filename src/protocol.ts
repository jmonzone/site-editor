import type { Target } from "./content.js";
import type { RawContent } from "./schema.js";

/** Messages between the editor shell (/edit) and the page canvas in its iframe (/edit/canvas). */

export type CanvasMode = "edit" | "preview";
export type BlockAction = "delete" | "duplicate" | "moveUp" | "moveDown" | "add";

export interface ShellState {
  se: "shell";
  type: "state";
  content: RawContent;
  page: string;
  selection: Target | null;
  mode: CanvasMode;
  /** Scroll the selection into view; set when it was chosen outside the canvas. */
  reveal: boolean;
}

export type CanvasMessage =
  | { se: "canvas"; type: "ready" }
  | { se: "canvas"; type: "select"; target: Target | null }
  | { se: "canvas"; type: "set"; target: Target; value: unknown }
  | { se: "canvas"; type: "action"; action: BlockAction; target: Target }
  | { se: "canvas"; type: "history"; direction: "undo" | "redo" }
  | { se: "canvas"; type: "inspect"; target: Target }
  | { se: "canvas"; type: "navigate"; path: string };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type CanvasMessageBody = DistributiveOmit<CanvasMessage, "se">;

const hasSource = (data: unknown, source: string) =>
  typeof data === "object" && data !== null && (data as { se?: unknown }).se === source;

export const isShellState = (data: unknown): data is ShellState =>
  hasSource(data, "shell") && (data as { type?: unknown }).type === "state";

export const isCanvasMessage = (data: unknown): data is CanvasMessage => hasSource(data, "canvas");

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Whether an editor at `origin` may drive a canvas served from `own`: the same origin, one the site lists, or,
 * under `next dev`, any editor on this machine (Site Editor's own app runs on another localhost port).
 */
export function isEditorOrigin(origin: string, own: string, allowed: readonly string[] = [], dev = false): boolean {
  if (origin === own || allowed.includes(origin)) return true;
  if (!dev) return false;
  try {
    return LOOPBACK.has(new URL(origin).hostname);
  } catch {
    return false;
  }
}

/** Which part of a page a capture renders: the page as the site shows it, or its blocks only in Figma copies. */
export type CapturePart = "page" | "figma";

/**
 * Fired on the canvas's document, cancelable, when a link in Preview opens another page, which the editor does
 * without loading it. A block with a transition of its own between pages (such as the glitch between the sides)
 * cancels it and calls `go` inside its transition, then waits for `shown`, when the other page is on the canvas.
 */
export const CANVAS_NAVIGATE = "se:navigate";
export interface CanvasNavigate {
  from: string;
  to: string;
  go: () => void;
  shown: Promise<void>;
  /** Where the other page opens, unless the link is to a section: its top, or a listener can set it (such as where it was last left). */
  top?: number;
}

/**
 * What the canvas exposes at `/edit/canvas?capture`, for the headless browser that captures pages for Figma:
 * render a draft exactly as the live site would (or the page's Figma-only blocks), then hand back the page as SVG.
 */
export interface CaptureApi {
  render(content: RawContent, page: string, part?: CapturePart): Promise<void>;
  svg(): Promise<string>;
}

declare global {
  interface Window {
    __siteEditorCapture?: CaptureApi;
  }
}
