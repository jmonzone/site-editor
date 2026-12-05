import { field } from "../../markers.js";
import { embedUrl, parseVideo, posterUrl } from "../media.js";
import type { Props } from "../schema.js";
import { sideAttr } from "../ui.js";

/** A YouTube or Vimeo player in a 16:9 frame; with no link, an empty wireframe frame. */
export default function Video({ data }: Props<"video">) {
  const video = parseVideo(data.url);
  const poster = video ? posterUrl(video) : null;
  return (
    <figure className="t-video" data-width={data.width} {...sideAttr(data.side)}>
      <div className="t-video-frame">
        {video ? (
          <>
            {poster && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="t-video-poster" src={poster} alt="" loading="lazy" />
            )}
            <iframe
              src={embedUrl(video)}
              title={data.title}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </>
        ) : (
          <div className="t-video-empty" role="img" aria-label={`${data.title}: no video yet`}>
            <svg preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true">
              <path d="M0 0L100 100M100 0L0 100" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
        )}
      </div>
      {data.caption && <figcaption {...field("caption")}>{data.caption}</figcaption>}
    </figure>
  );
}
