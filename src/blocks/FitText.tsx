"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * One line of text sized to fill its box's width in whatever font the theme sets, measured once the font has
 * loaded (and again when the box resizes or more fonts arrive). The box needs a definite width.
 */
export default function FitText({
  text,
  className,
  as: Tag = "p",
  decorative = false,
  max,
  textProps,
}: {
  text: string;
  className?: string;
  as?: "p" | "h2";
  /** Hidden from screen readers, e.g. a footer's giant repeat of the site name. */
  decorative?: boolean;
  /** The largest font size, in px. */
  max?: number;
  /** Props for the element holding the text, e.g. an editor field marker. */
  textProps?: Record<string, string>;
}) {
  const box = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = box.current;
    const line = element?.firstElementChild as HTMLElement | null;
    if (!element || !line) return;
    const fit = () => {
      const style = getComputedStyle(element);
      const available = element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      element.style.fontSize = "100px";
      const natural = line.getBoundingClientRect().width;
      if (natural > 0 && available > 0) element.style.fontSize = `${Math.min(max ?? Infinity, Math.floor((100 * available) / natural))}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    document.fonts.addEventListener("loadingdone", fit);
    void document.fonts.ready.then(fit);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", fit);
    };
  }, [text, max]);

  return (
    <Tag ref={box as RefObject<HTMLHeadingElement & HTMLParagraphElement>} className={className} aria-hidden={decorative || undefined}>
      <span {...textProps}>{text}</span>
    </Tag>
  );
}
