"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

/** The photo `step` along from photo `at` of `count`, round from the last to the first and back. */
export const stepPhoto = (at: number, step: number, count: number) => (((at + step) % count) + count) % count;

/**
 * A gallery's photos, one at a time over the page (Gallery `enlarge`): the photo pressed, whole and as large as
 * fits, with Previous and Next (or the arrow keys) round them all, how far through them it is, and Close (or
 * Escape, or a click beside the photo). A modal dialog, so the keyboard stays in it and goes back to the photo
 * pressed when it closes. Not while editing, where a click on a photo picks it.
 */
export default function GalleryViewer({ images, label }: { images: { src: string; alt: string }[]; label: string }) {
  const marker = useRef<HTMLSpanElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState<number | null>(null);

  useEffect(() => {
    const section = marker.current?.closest("section");
    if (!section) return;
    const onClick = (event: MouseEvent) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>(".t-gallery-open") : null;
      if (!button || !section.contains(button) || document.documentElement.dataset.seMode === "edit") return;
      setAt(Number(button.dataset.photo) || 0);
      dialog.current?.showModal();
    };
    section.addEventListener("click", onClick);
    return () => section.removeEventListener("click", onClick);
  }, []);

  const go = (step: number) => setAt((now) => stepPhoto(now ?? 0, step, images.length));
  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "ArrowLeft") go(-1);
    else if (event.key === "ArrowRight") go(1);
    else return;
    event.preventDefault();
  };
  const photo = at === null ? null : images[at];

  return (
    <>
      <span ref={marker} hidden />
      <dialog
        ref={dialog}
        className="t-gallery-dialog"
        aria-label={label}
        onClose={() => setAt(null)}
        onKeyDown={onKeyDown}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <form method="dialog" className="t-gallery-bar">
          <button type="submit" className="t-gallery-button" autoFocus>
            Close
          </button>
        </form>
        <figure className="t-gallery-large">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element -- content images come from the editor, at any size
            <img src={photo.src} alt={photo.alt} />
          )}
        </figure>
        {images.length > 1 && (
          <div className="t-gallery-bar">
            <button type="button" className="t-gallery-button" onClick={() => go(-1)}>
              <span aria-hidden="true">←</span> Previous
            </button>
            <span className="t-gallery-count" aria-live="polite">
              {at === null ? "" : `${at + 1} of ${images.length}`}
            </span>
            <button type="button" className="t-gallery-button" onClick={() => go(1)}>
              Next <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
