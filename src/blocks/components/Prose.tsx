import { field, textItem } from "../../markers.js";
import type { Props } from "../schema.js";
import { sideAttr } from "../ui.js";

export default function Prose({ data }: Props<"prose">) {
  return (
    <section className="t-prose" data-dropcap={data.dropCap || undefined} {...sideAttr(data.side, data.colors)}>
      <div className="t-column">
        {data.heading && <h2 {...field("heading")}>{data.heading}</h2>}
        {data.paragraphs.map((paragraph, i) => (
          <p key={i} {...textItem("paragraphs", i)}>
            {paragraph}
          </p>
        ))}
      </div>
    </section>
  );
}
