import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";

/**
 * A grid or scrolling row of cards: stories, products, projects or people. As a list (an archive), each card is one
 * line of text, its date, title and kind, and its photo isn't loaded. As big names, the titles are a list set large
 * with the first card's photo beside them (made to follow the name a visitor points at, later).
 */
export default function Cards({ id, data }: Props<"cards">) {
  const headingId = `${id}-heading`;
  const names = data.layout === "names";
  const photos = data.layout !== "list" && !names;
  const featured = names ? data.items[0] : undefined;
  return (
    <section
      className="t-cards"
      data-style={data.style}
      data-layout={data.layout}
      data-columns={data.columns}
      data-ratio={data.ratio}
      data-overlay={data.overlay || undefined}
      aria-labelledby={data.heading ? headingId : undefined}
      {...sideAttr(data.side, data.colors)}
    >
      {(data.heading || data.more) && (
        <div className="t-section-head">
          {data.heading && (
            <h2 id={headingId} className="t-section-title" {...field("heading")}>
              {data.heading}
            </h2>
          )}
          {data.more && (
            <a className="t-more" href={data.more.href}>
              <span {...field("more.label")}>{data.more.label}</span>
              <Arrow />
            </a>
          )}
        </div>
      )}
      {featured && (
        <div className="t-card-media t-names-photo">
          <Photo image={featured.image} path="items.0.image" className="t-card-photo" />
        </div>
      )}
      <ul className="t-cards-list">
        {data.items.map((card, i) => (
          <li key={i} className="t-card" {...item("items", i)}>
            {photos && (
              <div className="t-card-media">
                <Photo image={card.image} path="image" className="t-card-photo" />
              </div>
            )}
            <div className="t-card-body">
              {card.kicker && (
                <p className="t-kicker" {...field("kicker")}>
                  {card.kicker}
                </p>
              )}
              <h3 className="t-card-title">
                {card.href ? (
                  <a className="t-stretch" href={card.href} {...field("title")}>
                    {card.title}
                  </a>
                ) : (
                  <span {...field("title")}>{card.title}</span>
                )}
              </h3>
              {card.text && (
                <p className="t-card-text" {...field("text")}>
                  {card.text}
                </p>
              )}
              {card.meta && (
                <p className="t-meta" {...field("meta")}>
                  {card.meta}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
