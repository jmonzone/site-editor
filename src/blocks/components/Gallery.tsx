import { item } from "../../markers.js";
import type { Props } from "../schema.js";
import { Photo, sideAttr } from "../ui.js";

/** Photos in a grid or a scrolling row. */
export default function Gallery({ data }: Props<"gallery">) {
  return (
    <section className="t-gallery" data-layout={data.layout} data-columns={data.columns} data-ratio={data.ratio} aria-label="Photos" {...sideAttr(data.side, data.colors)}>
      <ul className="t-gallery-list">
        {data.images.map((image, i) => (
          <li key={i} className="t-gallery-item" {...item("images", i)}>
            <Photo image={image} path="." className="t-gallery-photo" />
          </li>
        ))}
      </ul>
    </section>
  );
}
