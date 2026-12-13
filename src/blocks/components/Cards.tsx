import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";
import Newsstand from "./Newsstand.js";

/** The numbered index's column names, by the cards' kind: the title's, then the details'. */
const COLUMNS: Record<string, [string, string]> = {
  story: ["Title", "With"],
  product: ["Product", "Price"],
  project: ["Project", "Client"],
  person: ["Name", "Role"],
};

/** "007": a card's number in the numbered index. */
export const indexNumber = (n: number) => String(n).padStart(3, "0");

/** The kickers on the cards, each once, in the order they first appear: the newsstand's filters. */
export const kickersOf = (items: readonly { kicker?: string | null }[]) => [...new Set(items.map((card) => card.kicker?.trim()).filter((kicker): kicker is string => !!kicker))];

/**
 * A grid or scrolling row of cards: stories, products, projects or people. As a list (an archive), each card is one
 * line of text, its date, title and kind, and its photo isn't loaded. As big names, the titles are a list set large
 * with the first card's photo beside them (made to follow the name a visitor points at, later). As a numbered index,
 * each card is one monospace line, [ 001 ] TITLE [ K ] DETAILS (K the kicker's first letter), the line pointed at or
 * tabbed to a solid bar in the accent colour with the card's photo beside it, or its whole card as in the newsstand
 * (`preview: "card"`; its text is read with the line, as the card is only shown). As a newsstand, the grid with a filter
 * for each kicker above it and, `rows` rows of cards a page, a menu of pages under it (Newsstand): the first page shows
 * to begin with, the rest hidden.
 */
export default function Cards({ id, data }: Props<"cards">) {
  const headingId = `${id}-heading`;
  const names = data.layout === "names";
  const numbered = data.layout === "numbered";
  const newsstand = data.layout === "newsstand";
  const cardPreview = numbered && data.preview === "card";
  const photos = data.layout !== "list" && !names;
  const featured = names ? data.items[0] : undefined;
  const kinds = newsstand ? kickersOf(data.items) : [];
  const perPage = newsstand && data.rows !== "all" ? Number(data.rows) * Number(data.columns) : 0;
  const paged = perPage > 0 && data.items.length > perPage;
  const [titleColumn, detailsColumn] = COLUMNS[data.style] ?? COLUMNS.story!;
  const list = numbered ? null : (
    <ul className="t-cards-list">
      {data.items.map((card, i) => (
        <li key={i} className="t-card" data-kind={newsstand ? (card.kicker?.trim() ?? "") : undefined} hidden={paged && i >= perPage ? true : undefined} {...item("items", i)}>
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
  );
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
      {numbered && (
        <>
          {/* The column names; each line reads in order without them. */}
          <div className="t-index-head" aria-hidden="true">
            <span>[ {indexNumber(data.items.length)} ]</span>
            <span>{titleColumn}</span>
            <span>[ K ]</span>
            <span>{detailsColumn}</span>
          </div>
          <ol className="t-index">
            {data.items.map((card, i) => (
              // A card hangs down from a line in the list's first half and rises from one in its second, to stay in the list.
              <li key={i} className="t-index-row" data-half={cardPreview ? (i < data.items.length / 2 ? "top" : "bottom") : undefined} {...item("items", i)}>
                <span className="t-index-no" aria-hidden="true">
                  [ {indexNumber(i + 1)} ]
                </span>
                <span className="t-index-title">
                  {card.href ? (
                    <a className="t-stretch" href={card.href} {...field("title")}>
                      {card.title}
                    </a>
                  ) : (
                    <span {...field("title")}>{card.title}</span>
                  )}
                </span>
                <span className="t-index-kind">
                  <span aria-hidden="true">[ {card.kicker?.trim()[0] ?? "–"} ]</span>
                  {card.kicker && (
                    <span className="t-hidden-label" {...field("kicker")}>
                      {card.kicker}
                    </span>
                  )}
                </span>
                <span className="t-index-meta" {...(card.meta ? field("meta") : {})}>
                  {card.meta}
                </span>
                {cardPreview ? (
                  <>
                    {card.text && (
                      <span className="t-hidden-label" {...field("text")}>
                        {card.text}
                      </span>
                    )}
                    <span className="t-index-card" aria-hidden="true">
                      <span className="t-card-media">
                        <Photo image={card.image} path="image" className="t-card-photo" />
                      </span>
                      <span className="t-index-card-body">
                        {card.kicker && <span className="t-kicker">{card.kicker}</span>}
                        <span className="t-card-title">{card.title}</span>
                        {card.text && <span className="t-card-text">{card.text}</span>}
                      </span>
                    </span>
                  </>
                ) : (
                  <Photo image={card.image} path="image" className="t-index-photo" />
                )}
              </li>
            ))}
          </ol>
        </>
      )}
      {!numbered &&
        (newsstand && (kinds.length > 1 || paged) ? (
          <Newsstand kinds={kinds} cards={data.items.map((card) => card.kicker?.trim() ?? "")} size={paged ? perPage : 0}>
            {list}
          </Newsstand>
        ) : (
          list
        ))}
    </section>
  );
}
