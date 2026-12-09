import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";

/** Photos tiled edge to edge with thin gutters, each story's headline set on its photo, under an optional heading. */
export default function Mosaic({ id, data }: Props<"mosaic">) {
  const headingId = `${id}-heading`;
  return (
    <section
      className="t-mosaic"
      data-pattern={data.pattern}
      data-align={data.align}
      aria-labelledby={data.heading ? headingId : undefined}
      aria-label={data.heading ? undefined : "Stories"}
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
      <ul className="t-mosaic-list">
        {data.items.map((story, i) => (
          <li key={i} className="t-mosaic-item" {...item("items", i)}>
            <Photo image={story.image} path="image" className="t-mosaic-photo" />
            <div className="t-mosaic-text">
              {story.kicker && (
                <p className="t-mosaic-kicker" {...field("kicker")}>
                  {story.kicker}
                </p>
              )}
              {data.heading ? (
                <h3 className="t-mosaic-title">
                  <Title story={story} />
                </h3>
              ) : (
                <h2 className="t-mosaic-title">
                  <Title story={story} />
                </h2>
              )}
              {story.text && (
                <p className="t-mosaic-dek" {...field("text")}>
                  {story.text}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Title({ story }: { story: Props<"mosaic">["data"]["items"][number] }) {
  return story.href ? (
    <a className="t-stretch" href={story.href} {...field("title")}>
      {story.title}
    </a>
  ) : (
    <span {...field("title")}>{story.title}</span>
  );
}
