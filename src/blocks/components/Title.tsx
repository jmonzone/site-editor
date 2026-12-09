import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Credits, sideAttr } from "../ui.js";

/** The page's heading: an article's headline and byline, or a case study's title and client. */
export default function Title({ data }: Props<"title">) {
  return (
    <section className="t-title" data-align={data.align} {...sideAttr(data.side, data.colors)}>
      <div className="t-wrap">
        {data.kicker && (
          <p className="t-kicker" {...field("kicker")}>
            {data.kicker}
          </p>
        )}
        <h1 className="t-title-text" {...field("title")}>
          {data.title}
        </h1>
        {data.dek && (
          <p className="t-title-dek" {...field("dek")}>
            {data.dek}
          </p>
        )}
        {data.meta && (
          <p className="t-meta" {...field("meta")}>
            {data.meta}
          </p>
        )}
        <Credits credits={data.credits} />
      </div>
    </section>
  );
}
