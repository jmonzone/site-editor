import { field } from "../../markers.js";
import { embedUrl, parseVideo, posterUrl } from "../media.js";
import type { Props } from "../schema.js";
import { Arrow, sideAttr } from "../ui.js";
import VideoHero from "./VideoHero.js";

/**
 * A YouTube or Vimeo player in a 16:9 frame; with no link, an empty wireframe frame. With a heading (and a link
 * beside it, such as the channel), it's a section of its own. As a hero, it fills the first screen (see VideoHero).
 */
export default function Video({ id, data }: Props<"video">) {
  const video = parseVideo(data.url);
  const poster = video ? posterUrl(video) : null;
  const more = data.more?.label && data.more.href ? data.more : null;
  const headed = !!(data.heading || more);
  const headingId = `${id}-heading`;

  if (data.hero && video) {
    return (
      <VideoHero
        id={id}
        video={video}
        title={data.title}
        heading={data.heading}
        caption={data.caption}
        more={more}
        poster={data.poster}
        zoom={data.zoom}
        pause={data.pause}
        chart={data.chart}
        side={data.side}
        colors={data.colors}
      />
    );
  }

  const player = (
    <div className="t-video-frame">
      {video ? (
        <>
          {poster && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="t-video-poster" src={poster} alt="" loading="lazy" />
          )}
          {/* YouTube shows a black "configuration error" player when it can't tell which site embeds it. */}
          <iframe
            src={embedUrl(video)}
            title={data.title}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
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
  );
  const caption = data.caption && <figcaption {...field("caption")}>{data.caption}</figcaption>;

  if (!headed) {
    return (
      <figure className="t-video" data-width={data.width} {...sideAttr(data.side, data.colors)}>
        {player}
        {caption}
      </figure>
    );
  }

  return (
    <section
      className="t-video"
      data-width={data.width}
      data-headed=""
      aria-labelledby={data.heading ? headingId : undefined}
      aria-label={data.heading ? undefined : data.title}
      {...sideAttr(data.side, data.colors)}
    >
      <div className="t-section-head">
        {data.heading && (
          <h2 id={headingId} className="t-section-title" {...field("heading")}>
            {data.heading}
          </h2>
        )}
        {more && (
          <a className="t-more" href={more.href}>
            <span {...field("more.label")}>{more.label}</span>
            <Arrow />
          </a>
        )}
      </div>
      <figure className="t-video-figure">
        {player}
        {caption}
      </figure>
    </section>
  );
}
