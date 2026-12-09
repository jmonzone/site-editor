import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, sideAttr } from "../ui.js";

export default function Statement({ data }: Props<"statement">) {
  return (
    <section className="t-statement" {...sideAttr(data.side, data.colors)}>
      <div className="t-wrap">
        {data.eyebrow && (
          <p className="t-kicker" {...field("eyebrow")}>
            {data.eyebrow}
          </p>
        )}
        <p className="t-statement-text" {...field("text")}>
          {data.text}
        </p>
        {data.button && (
          <a className="t-button" href={data.button.href}>
            <span {...field("button.label")}>{data.button.label}</span>
            <Arrow />
          </a>
        )}
      </div>
    </section>
  );
}
