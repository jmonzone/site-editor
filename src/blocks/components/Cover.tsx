import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";

/** One featured story, with the photo full-bleed behind the text or beside it. */
export default function Cover({ data }: Props<"cover">) {
  return (
    <section className="t-cover" data-layout={data.layout} {...sideAttr(data.side, data.colors)}>
      <div className="t-cover-media">
        <Photo image={data.image} path="image" className="t-cover-photo" />
      </div>
      <div className="t-cover-body">
        {data.kicker && (
          <p className="t-kicker" {...field("kicker")}>
            {data.kicker}
          </p>
        )}
        <h2 className="t-cover-title">
          <a className="t-stretch" href={data.href} {...field("title")}>
            {data.title}
          </a>
        </h2>
        {data.dek && (
          <p className="t-cover-dek" {...field("dek")}>
            {data.dek}
          </p>
        )}
        {data.meta && (
          <p className="t-meta" {...field("meta")}>
            {data.meta}
          </p>
        )}
        {data.cta && (
          <span className="t-button" aria-hidden="true">
            <span {...field("cta")}>{data.cta}</span>
            <Arrow />
          </span>
        )}
      </div>
    </section>
  );
}
