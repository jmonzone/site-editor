import type { ReactNode } from "react";
import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, sideAttr } from "../ui.js";

/** An arrow up and out: the link opens in a new window. */
export const OutArrow = () => (
  <svg className="t-arrow t-arrow-out" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M4.5 11.5 11 5M5.5 4.5H11.5V10.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
  </svg>
);

/**
 * A side's sections as big links (Blog, Shop, Content), or as a compact list (`style`), such as a film's channels.
 * A link left empty shows, marked Link to come, without leading anywhere. The site's social links can follow the
 * block's own (`social`), from Site settings, each with the site's name beside it, as its own. Links to other sites
 * can open in a new window (`newWindow`), with an arrow up and out, and saying so to screen readers.
 */
export default function Links({ data, site }: Props<"links">) {
  const away = data.newWindow ? ({ target: "_blank", rel: "noopener noreferrer" } as const) : {};
  const line = (label: ReactNode, text: ReactNode, href: string) =>
    href ? (
      <a className="t-links-item" href={href} {...away}>
        {label}
        {text}
        {data.newWindow && <span className="t-hidden-label"> (opens in a new window)</span>}
        {data.newWindow ? <OutArrow /> : <Arrow />}
      </a>
    ) : (
      <span className="t-links-item" data-pending="">
        {label}
        {text}
        <span className="t-links-soon">Link to come</span>
      </span>
    );
  const social = data.social ? (site.social ?? []).filter((link) => link.label && link.href) : [];
  return (
    <nav className="t-links" data-style={data.style === "compact" ? "compact" : undefined} aria-label={data.heading ?? "Sections"} {...sideAttr(data.side, data.colors)}>
      <div className="t-wrap">
        {data.heading && (
          <h2 className="t-kicker" {...field("heading")}>
            {data.heading}
          </h2>
        )}
        <ul className="t-links-list">
          {data.items.map((entry, i) => (
            <li key={i} {...item("items", i)}>
              {line(
                <span className="t-links-label" {...field("label")}>
                  {entry.label}
                </span>,
                entry.text && (
                  <span className="t-links-text" {...field("text")}>
                    {entry.text}
                  </span>
                ),
                entry.href,
              )}
            </li>
          ))}
          {social.map((link, i) => (
            <li key={`social-${i}`} data-social="">
              {line(<span className="t-links-label">{link.label}</span>, <span className="t-links-text">{site.name}</span>, link.href)}
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
