import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, sideAttr } from "../ui.js";

export default function Cta({ data }: Props<"cta">) {
  return (
    <section className="t-cta" {...sideAttr(data.side)}>
      <div className="t-wrap">
        <h2 className="t-cta-title" {...field("heading")}>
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
