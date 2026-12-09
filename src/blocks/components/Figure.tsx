import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Photo, sideAttr } from "../ui.js";

export default function Figure({ data }: Props<"figure">) {
  return (
    <figure className="t-figure" data-width={data.width} {...sideAttr(data.side, data.colors)}>
      {data.href ? (
        <a className="t-figure-link" href={data.href}>
          <Photo image={data.image} path="image" className="t-figure-photo" />
        </a>
      ) : (
        <Photo image={data.image} path="image" className="t-figure-photo" />
      )}
      {data.caption && <figcaption {...field("caption")}>{data.caption}</figcaption>}
    </figure>
  );
}
