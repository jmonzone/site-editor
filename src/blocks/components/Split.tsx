import { field, item } from "../../markers.js";
import type { Props, Side } from "../schema.js";
import { FOCUS, Photo } from "../ui.js";

/** The two sides side by side, each a door to its home page. A half widens on hover. */
export default function Split({ data, site }: Props<"split">) {
  const emblem = data.showEmblem ? site.emblem : null;
  return (
    <section className="t-split" data-height={data.height} data-same-titles={data.sameTitleSize || undefined} aria-label={data.prompt ?? "Choose a side"}>
      {(["a", "b"] as Side[]).map((side) => {
        const { label, tagline, href, image, links, focus } = site.sides[side];
        return (
          <div key={side} className="t-split-half" data-side={side}>
            <Photo image={image} path={`site:sides.${side}.image`} className="t-split-photo" style={{ objectPosition: FOCUS[focus] ?? FOCUS.center }} />
            <div className="t-split-body">
              <h2 className="t-split-title">
                <a className="t-split-link" href={href} {...field(`site:sides.${side}.label`)}>
                  {label}
                </a>
              </h2>
              {tagline && (
                <p className="t-split-tagline" {...field(`site:sides.${side}.tagline`)}>
                  {tagline}
                </p>
              )}
              {data.showLinks && links.length > 0 && (
                <ul className="t-split-pages">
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
          </div>
        );
      })}
      {(emblem?.src || data.prompt) && (
        <div className="t-split-center">
          {emblem?.src && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="t-split-emblem" src={emblem.src} alt="" {...field("site:emblem")} />
          )}
          {data.prompt && (
            <p className="t-split-prompt" {...field("prompt")}>
              {data.prompt}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
