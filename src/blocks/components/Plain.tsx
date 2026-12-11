import Link from "next/link";
import { field, item } from "../../markers.js";
import type { Props, Side } from "../schema.js";
import { Arrow, Brand, sideAttr } from "../ui.js";

const SIDES: Side[] = ["a", "b"];

/** The whole first screen in type: the name, one line, a link to each side, then the email, social links and note. */
export default function Plain({ data, site }: Props<"plain">) {
  const social = data.showSocial ? (site.social ?? []) : [];
  return (
    <section className="t-plain" {...sideAttr(data.side, data.colors)}>
      <Link className="t-plain-name" href="/">
        <Brand name={site.name} emblem={site.emblem} />
      </Link>
      <div className="t-plain-main">
        <p className="t-plain-line" {...field("line")}>
          {data.line}
        </p>
        <ul className="t-plain-links">
          {SIDES.map((side) => (
            <li key={side} data-type={side}>
              <a className="t-plain-link" href={site.sides[side].href}>
                <span {...field(`site:sides.${side}.label`)}>{site.sides[side].label}</span>
                <Arrow />
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="t-plain-foot">
        {data.contact && (
          <a className="t-plain-contact" href={data.contact.href}>
            <span {...field("contact.label")}>{data.contact.label}</span>
          </a>
        )}
        {social.length > 0 && (
          <ul className="t-plain-social" aria-label="Elsewhere">
            {social.map((entry, i) => (
              <li key={i} {...item("site:social", i)}>
                <a href={entry.href} {...field("label")}>
                  {entry.label}
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="t-plain-note" {...field("site:footerNote")}>
          {site.footerNote}
        </p>
      </div>
    </section>
  );
}
