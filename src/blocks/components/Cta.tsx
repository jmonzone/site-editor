import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, sideAttr } from "../ui.js";

/** A heading, a line and one button. Its heading's id (`<block id>-heading`) lets a menu link to it. */
export default function Cta({ id, data }: Props<"cta">) {
  const headingId = `${id}-heading`;
  return (
    <section className="t-cta" aria-labelledby={headingId} {...sideAttr(data.side, data.colors)}>
      <div className="t-wrap">
        <h2 id={headingId} className="t-cta-title" {...field("heading")}>
          {data.heading}
        </h2>
        {data.text && (
          <p className="t-cta-text" {...field("text")}>
            {data.text}
          </p>
        )}
        <a className="t-button t-button-solid" href={data.button.href}>
          <span {...field("button.label")}>{data.button.label}</span>
          <Arrow />
        </a>
      </div>
    </section>
  );
}
