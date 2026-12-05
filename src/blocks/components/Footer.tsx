import Link from "next/link";
import { field, item } from "../../markers.js";
import type { Props, Side } from "../schema.js";
import FitText from "../FitText.js";
import { Brand, sideAttr } from "../ui.js";

export default function Footer({ data, site }: Props<"footer">) {
  return (
    <footer className="t-footer" {...sideAttr(data.side)}>
      <div className="t-footer-inner">
        <Link className="t-footer-brand" href="/">
          <Brand name={site.name} emblem={site.emblem} />
        </Link>
        {(["a", "b"] as Side[]).map((side) => {
          const { label, tagline, href, links } = site.sides[side];
          return (
            <nav key={side} className="t-footer-col" data-type={side} aria-label={label}>
              <a className="t-footer-head" href={href} {...field(`site:sides.${side}.label`)}>
                {label}
              </a>
              {tagline && (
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
        })}
        {(site.social ?? []).length > 0 && (
          <ul className="t-footer-social" aria-label="Elsewhere">
            {(site.social ?? []).map((entry, i) => (
              <li key={i} {...item("site:social", i)}>
                <a href={entry.href} {...field("label")}>
                  {entry.label}
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="t-footer-note" {...field("site:footerNote")}>
          {site.footerNote}
        </p>
      </div>
      {data.wordmark && <FitText text={site.name} className="t-footer-wordmark" decorative />}
    </footer>
  );
}
