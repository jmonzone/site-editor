import Link from "next/link";
import { field, item } from "../../markers.js";
import type { Props, Side } from "../schema.js";
import FitText from "../FitText.js";
import { Brand, sideAttr } from "../ui.js";

/**
 * The site's footer: the name, each side's name (with a lead-in over it, such as "by way of", and its tagline) and
 * pages, social links and a note. As one band in the dark colour, or as a
 * half per side in that side's colours (like the split hero), with the name, social links and note in a bar under
 * the halves or inside them.
 */
export default function Footer({ data, site }: Props<"footer">) {
  const brand = (
    <Link className="t-footer-brand" href="/">
      <Brand name={site.name} emblem={site.emblem} />
    </Link>
  );
  const column = (side: Side) => {
    const { label, tagline, href, links } = site.sides[side];
    return (
      <nav key={side} className="t-footer-col" data-type={side} aria-label={label}>
        {data.lead ? (
          <a className="t-footer-head" href={href}>
            <span className="t-footer-lead" {...field("lead")}>
              {data.lead}
            </span>{" "}
            <span {...field(`site:sides.${side}.label`)}>{label}</span>
          </a>
        ) : (
          <a className="t-footer-head" href={href} {...field(`site:sides.${side}.label`)}>
            {label}
          </a>
        )}
        {data.showTaglines && tagline && (
          <p className="t-footer-tagline" {...field(`site:sides.${side}.tagline`)}>
            {tagline}
          </p>
        )}
        <ul>
          {links.map((page, i) => (
            <li key={i} {...item(`site:sides.${side}.links`, i)}>
              <a href={page.href} {...field("label")}>
                {page.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    );
  };
  const social = (site.social ?? []).length > 0 && (
    <ul className="t-footer-social" aria-label="Elsewhere">
      {(site.social ?? []).map((entry, i) => (
        <li key={i} {...item("site:social", i)}>
          <a href={entry.href} {...field("label")}>
            {entry.label}
          </a>
        </li>
      ))}
    </ul>
  );
  const note = (
    <p className="t-footer-note" {...field("site:footerNote")}>
      {site.footerNote}
    </p>
  );
  const wordmark = data.wordmark && <FitText text={site.name} className="t-footer-wordmark" decorative />;

  if (data.layout === "halves" || data.layout === "halves-bar") {
    const bar = data.layout === "halves-bar";
    return (
      <footer className="t-footer" data-layout={data.layout} {...sideAttr(data.side, data.colors)}>
        <div className="t-footer-halves">
          <div className="t-footer-half" data-side="a">
            {!bar && brand}
            {column("a")}
          </div>
          <div className="t-footer-half" data-side="b">
            {column("b")}
            {!bar && social}
            {!bar && note}
          </div>
        </div>
        {bar && (
          <div className="t-footer-bar">
            {brand}
            {social}
            {note}
          </div>
        )}
        {wordmark}
      </footer>
    );
  }

  return (
    <footer className="t-footer" {...sideAttr(data.side, data.colors)}>
      <div className="t-footer-inner">
        {brand}
        {(["a", "b"] as Side[]).map(column)}
        {social}
        {note}
      </div>
      {wordmark}
    </footer>
  );
}
