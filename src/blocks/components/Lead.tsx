import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Credits, Photo, sideAttr } from "../ui.js";

/** One story given the whole width: a centred headline, subheading and credits over a large photo. */
export default function Lead({ data }: Props<"lead">) {
  return (
    <article className="t-lead" {...sideAttr(data.side, data.colors)}>
      <div className="t-lead-head">
        {data.kicker && (
          <p className="t-kicker" {...field("kicker")}>
            {data.kicker}
          </p>
        )}
        <h2 className="t-lead-title">
          <a href={data.href} {...field("title")}>
            {data.title}
          </a>
        </h2>
        {data.dek && (
          <p className="t-lead-dek" {...field("dek")}>
            {data.dek}
          </p>
        )}
        <Credits credits={data.credits} />
      </div>
      <div className="t-lead-media">
        <Photo image={data.image} path="image" className="t-lead-photo" />
      </div>
      {data.button && (
        <a className="t-button t-lead-button" href={data.href}>
          <span {...field("button")}>{data.button}</span>
        </a>
      )}
    </article>
  );
}
