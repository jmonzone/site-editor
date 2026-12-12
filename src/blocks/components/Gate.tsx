import { field, item } from "../../markers.js";
import type { Props, Side } from "../schema.js";
import { FOCUS, Photo } from "../ui.js";
import GateMenu from "./GateMenu.js";

const SIDES: Side[] = ["a", "b"];

/**
 * One full-screen photo with the two sides over it as the choice, side by side like a fashion house's For Her and
 * For Him. Pointing at a side (or tabbing to it) fades in that side's own photo; that's CSS alone, and at rest only
 * the shared photo shows, so Copy for Figma draws that. A lead-in such as "by way of" over each name, in lowercase
 * and at medium size, makes the choice a phrase under a header that already shows the full name. With `foot` it's the
 * whole landing, one screen: the social links and the footer note from Site settings in a small line along its bottom.
 * With `dropMenu` each side's pages wait in a drop menu by its name (GateMenu) instead of a list under it.
 */
export default function Gate({ data, site }: Props<"gate">) {
  const social = site.social ?? [];
  const foot = data.foot && (social.length > 0 || !!site.footerNote);
  return (
    <section
      className="t-gate"
      data-height={data.height}
      data-size={data.titleSize}
      data-lowercase={data.lowercase || undefined}
      data-foot={foot ? "" : undefined}
      aria-label="Choose a side"
    >
      <Photo image={data.image} path="image" className="t-gate-photo" style={{ objectPosition: FOCUS[data.focus] ?? FOCUS.center }} />
      {data.swap &&
        SIDES.map((side) => {
          const { image, focus } = site.sides[side];
          if (!image?.src) return null;
          return (
            // eslint-disable-next-line @next/next/no-img-element -- the side's photo, shown on hover
            <img key={side} className="t-gate-photo" data-side={side} src={image.src} alt="" aria-hidden="true" style={{ objectPosition: FOCUS[focus] ?? FOCUS.center }} />
          );
        })}
      {/* A real element, so Copy for Figma keeps the shade under the names. */}
      <span className="t-gate-scrim" aria-hidden="true" />
      <div className="t-gate-choices">
        {SIDES.map((side) => {
          const { label, tagline, href, links } = site.sides[side];
          const menu = data.showLinks && data.dropMenu && links.length > 0;
          const link = (
            <a className="t-gate-link" href={href}>
              {/* "by way of boat": the lead-in above the name, one phrase and one link. */}
              {data.lead && (
                <>
                  <span className="t-gate-lead" {...field("lead")}>
                    {data.lead}
                  </span>{" "}
                </>
              )}
              <span className="t-gate-name" {...field(`site:sides.${side}.label`)}>
                {label}
              </span>
            </a>
          );
          return (
            <div key={side} className="t-gate-choice" data-side={side}>
              {menu ? (
                <GateMenu label={label} path={`site:sides.${side}.links`} links={links}>
                  {link}
                </GateMenu>
              ) : (
                <h2 className="t-gate-title">{link}</h2>
              )}
              {data.showTaglines && tagline && (
                <p className="t-gate-tagline" {...field(`site:sides.${side}.tagline`)}>
                  {tagline}
                </p>
              )}
              {data.showLinks && !menu && links.length > 0 && (
                <ul className="t-gate-pages">
                  {links.map((page, i) => (
                    <li key={i} {...item(`site:sides.${side}.links`, i)}>
                      <a href={page.href} {...field("label")}>
                        {page.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      {foot && (
        <footer className="t-gate-foot">
          {social.length > 0 && (
            <ul className="t-gate-social" aria-label="Elsewhere">
              {social.map((entry, i) => (
                <li key={i} {...item("site:social", i)}>
                  <a href={entry.href} {...field("label")}>
                    {entry.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {site.footerNote && (
            <p className="t-gate-note" {...field("site:footerNote")}>
              {site.footerNote}
            </p>
          )}
        </footer>
      )}
    </section>
  );
}
