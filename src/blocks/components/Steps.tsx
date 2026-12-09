import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { sideAttr } from "../ui.js";

export default function Steps({ data }: Props<"steps">) {
  return (
    <section className="t-steps" {...sideAttr(data.side, data.colors)}>
      <div className="t-wrap">
        <div className="t-section-head">
          <h2 className="t-section-title" {...field("heading")}>
            {data.heading}
          </h2>
        </div>
        {data.intro && (
          <p className="t-steps-intro" {...field("intro")}>
            {data.intro}
          </p>
        )}
        <ol className="t-steps-list">
          {data.items.map((step, i) => (
            <li key={i} className="t-step" {...item("items", i)}>
              <span className="t-step-number" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="t-step-title" {...field("title")}>
                {step.title}
              </h3>
              <p className="t-step-text" {...field("text")}>
                {step.text}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
