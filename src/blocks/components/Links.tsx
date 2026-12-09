import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, sideAttr } from "../ui.js";

/** A side's sections as big links: Blog, Shop, Content. */
export default function Links({ data }: Props<"links">) {
  return (
    <nav className="t-links" aria-label={data.heading ?? "Sections"} {...sideAttr(data.side, data.colors)}>
      <div className="t-wrap">
        {data.heading && (
          <h2 className="t-kicker" {...field("heading")}>
            {data.heading}
          </h2>
        )}
        <ul className="t-links-list">
          {data.items.map((entry, i) => (
            <li key={i} {...item("items", i)}>
              <a className="t-links-item" href={entry.href}>
                <span className="t-links-label" {...field("label")}>
                  {entry.label}
                </span>
                {entry.text && (
                  <span className="t-links-text" {...field("text")}>
                    {entry.text}
                  </span>
                )}
                <Arrow />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
