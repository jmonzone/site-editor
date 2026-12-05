import { field, item } from "../../markers.js";
import type { Props, Side } from "../schema.js";

/**
 * The emblem as the way in: its upper half opens one side and its lower half the other, each labelled beside
 * it. The labels are the real links; the halves of the mark are a mouse shortcut to the same pages.
 */
export default function Emblem({ data, site }: Props<"emblem">) {
  const upper: Side = data.upper === "a" ? "a" : "b";
  const lower: Side = upper === "a" ? "b" : "a";
  const label = (side: Side, zone: "upper" | "lower") => {
    const { label: name, tagline, href, links } = site.sides[side];
    return (
      <div className="t-door-label" data-zone={zone} data-type={side}>
        <span className="t-door-rule" aria-hidden="true" />
        <h2 className="t-door-title">
          <a href={href} {...field(`site:sides.${side}.label`)}>
            {name}
          </a>
        </h2>
        {tagline && (
          <p className="t-door-tagline" {...field(`site:sides.${side}.tagline`)}>
            {tagline}
          </p>
        )}
        <ul className="t-door-pages">
          {links.map((page, i) => (
            <li key={i} {...item(`site:sides.${side}.links`, i)}>
              <a href={page.href} {...field("label")}>
                {page.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    );
  };
  return (
    <section className="t-door" aria-label={data.prompt ?? "Choose a side"}>
      {data.prompt && (
        <p className="t-door-prompt" {...field("prompt")}>
          {data.prompt}
        </p>
      )}
      <div className="t-door-stage">
        {label(upper, "upper")}
        <div className="t-door-mark">
          {site.emblem?.src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={site.emblem.src} alt="" {...field("site:emblem")} />
          ) : (
            <span className="t-door-placeholder" aria-hidden="true" />
          )}
          <a className="t-door-zone" data-zone="upper" href={site.sides[upper].href} tabIndex={-1} aria-hidden="true" />
          <a className="t-door-zone" data-zone="lower" href={site.sides[lower].href} tabIndex={-1} aria-hidden="true" />
        </div>
        {label(lower, "lower")}
      </div>
    </section>
  );
}
