"use client";

import { CameraIcon } from "../icons.js";

/** "Copy for Figma": copies the open page as editable layers, at the previewed device's fixed width. (Several pages: the Pages window.) */
export function CaptureButton({ busy, width, onCopy }: { busy: boolean; width: number; onCopy(): void }) {
  return (
    <button type="button" className="se-button" disabled={busy} onClick={onCopy} title={`Copies the page as editable layers, ${width}px wide`}>
      <CameraIcon />
      {busy ? "Capturing…" : "Copy for Figma"}
    </button>
  );
}
