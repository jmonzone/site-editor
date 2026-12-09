import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { sideAttr } from "../ui.js";

export default function Quote({ data }: Props<"quote">) {
  return (
    <figure className="t-quote" {...sideAttr(data.side, data.colors)}>
      <blockquote>
        <p {...field("text")}>{data.text}</p>
      </blockquote>
      {data.cite && (
        <figcaption>
          <span {...field("cite")}>{data.cite}</span>
        </figcaption>
      )}
    </figure>
  );
}
