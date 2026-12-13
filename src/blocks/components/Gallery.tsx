import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { Photo, sideAttr } from "../ui.js";
import GalleryViewer from "./GalleryViewer.js";

/**
 * Photos in a grid or a scrolling row, under a heading if it has one. With `enlarge`, each photo is a button that
 * shows it whole over the page (GalleryViewer), for going through them all.
 */
export default function Gallery({ id, data }: Props<"gallery">) {
  const headingId = `${id}-heading`;
  const shown = data.images.filter((image) => image?.src);
  const enlarge = data.enlarge && shown.length > 0;
  let count = 0;
  return (
    <section
      className="t-gallery"
      data-layout={data.layout}
      data-columns={data.columns}
      data-ratio={data.ratio}
      aria-labelledby={data.heading ? headingId : undefined}
      aria-label={data.heading ? undefined : "Photos"}
      {...sideAttr(data.side, data.colors)}
    >
      {data.heading && (
        <div className="t-wrap">
          <div className="t-section-head">
            <h2 id={headingId} className="t-section-title" {...field("heading")}>
              {data.heading}
            </h2>
          </div>
        </div>
      )}
      <ul className="t-gallery-list">
        {data.images.map((image, i) => (
          <li key={i} className="t-gallery-item" {...item("images", i)}>
            {enlarge && image?.src ? (
              <button type="button" className="t-gallery-open" data-photo={count++} aria-haspopup="dialog">
                <span className="t-hidden-label">Open larger: </span>
                <Photo image={image} path="." className="t-gallery-photo" />
              </button>
            ) : (
              <Photo image={image} path="." className="t-gallery-photo" />
            )}
          </li>
        ))}
      </ul>
      {enlarge && <GalleryViewer images={shown.map((image) => ({ src: image!.src, alt: image!.alt ?? "" }))} label={data.heading || "Photos"} />}
    </section>
  );
}
