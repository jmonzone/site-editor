import type { ImageValue } from "../schema.js";
import { field, item } from "../markers.js";

/** A section's own side and colour set, as data attributes; none when it follows the page. */
export const sideAttr = (side: string | null | undefined, colors?: string | null) => ({
  ...(side === "a" || side === "b" ? { "data-side": side } : {}),
  ...(colors ? { "data-colors": colors } : {}),
});

/** A photo, or nothing when it has no file. Clicking it in the editor opens its field. */
export function Photo({ image, path, className, style }: { image: ImageValue | null | undefined; path: string; className?: string; style?: React.CSSProperties }) {
  if (!image?.src) return <span className={`t-photo-empty ${className ?? ""}`} aria-hidden="true" />;
  // eslint-disable-next-line @next/next/no-img-element -- content images come from the editor, at any size
  return <img className={className} src={image.src} alt={image.alt} style={style} {...field(path)} />;
}

/** Which part of a cropped photo stays in view, from a "Photo focus" setting. */
export const FOCUS: Record<string, string> = { top: "50% 0%", upper: "50% 25%", center: "50% 50%", lower: "50% 75%", bottom: "50% 100%" };

/** The site's emblem, or its name in type when there's no emblem. */
export function Brand({ name, emblem, className }: { name: string; emblem: ImageValue | null; className?: string }) {
  return (
    <span className={`t-brand ${className ?? ""}`}>
      {emblem?.src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="t-brand-emblem" src={emblem.src} alt="" {...field("site:emblem")} />
      )}
      <span className="t-brand-name" {...field("site:name")}>
        {name}
      </span>
    </span>
  );
}

export const Arrow = () => (
  <svg className="t-arrow" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
  </svg>
);

/** "Text Name · Photos Name": who made a story. Each credit can be selected and edited in place. */
export function Credits({ credits, className }: { credits: { role: string; name: string }[]; className?: string }) {
  if (credits.length === 0) return null;
  return (
    <dl className={`t-credits ${className ?? ""}`}>
      {credits.map((credit, i) => (
        <div key={i} className="t-credit" {...item("credits", i)}>
          <dt {...field("role")}>{credit.role}</dt>
          <dd {...field("name")}>{credit.name}</dd>
        </div>
      ))}
    </dl>
  );
}
