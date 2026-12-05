import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { Photo, sideAttr } from "../ui.js";

/** Photos tiled edge to edge with thin gutters, each story's headline set on its photo. */
export default function Mosaic({ data }: Props<"mosaic">) {
  return (
    <section className="t-mosaic" data-pattern={data.pattern} data-align={data.align} aria-label="Stories" {...sideAttr(data.side)}>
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
              <h2 className="t-mosaic-title">
                {story.href ? (
                  <a className="t-stretch" href={story.href} {...field("title")}>
                    {story.title}
                  </a>
                ) : (
                  <span {...field("title")}>{story.title}</span>
                )}
              </h2>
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
