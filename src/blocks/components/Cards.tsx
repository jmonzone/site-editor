import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";

/** A grid or scrolling row of cards: stories, products, projects or people. */
export default function Cards({ id, data }: Props<"cards">) {
  const headingId = `${id}-heading`;
  return (
    <section
      className="t-cards"
      data-style={data.style}
      data-layout={data.layout}
      data-columns={data.columns}
      data-ratio={data.ratio}
      data-overlay={data.overlay || undefined}
      aria-labelledby={data.heading ? headingId : undefined}
      {...sideAttr(data.side)}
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
      <ul className="t-cards-list">
        {data.items.map((card, i) => (
          <li key={i} className="t-card" {...item("items", i)}>
            <div className="t-card-media">
              <Photo image={card.image} path="image" className="t-card-photo" />
            </div>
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
