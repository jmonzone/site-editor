import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { sideAttr } from "../ui.js";

/** Labelled values: a case study's client, year and services, or big numbers. */
export default function Facts({ data }: Props<"facts">) {
  return (
    <section className="t-facts" data-style={data.style} {...sideAttr(data.side, data.colors)}>
      <div className="t-wrap">
        {data.heading && (
          <h2 className="t-section-title" {...field("heading")}>
            {data.heading}
          </h2>
        )}
        <dl className="t-facts-list">
          {data.items.map((fact, i) => (
            <div key={i} className="t-fact" {...item("items", i)}>
              <dt {...field("label")}>{fact.label}</dt>
              <dd {...field("value")}>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
