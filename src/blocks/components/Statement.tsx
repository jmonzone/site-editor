import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, sideAttr } from "../ui.js";
import { ChartLines, ChartMarks } from "./Chart.js";
import ChartFollow from "./ChartFollow.js";
import ChartPause from "./ChartPause.js";

/**
 * A sentence or two about who you are, in large type, under its eyebrow (the section's heading, or the page's with
 * `pageHeading`, as on a page-not-found page) and over a button.
 * Over a background photo (`background`), darkened, the words are white. As a hero (`hero`) it fills the first
 * screen, the words centred in it and a little smaller, under a header laid over it. With `chart`, the cartography
 * landing's chart is drawn behind the words (as over a film hero): drawn in as the page opens, then the globe turning,
 * with a button to pause it (ChartPause), and the perspective lines following the pointer (ChartFollow).
 */
export default function Statement({ id, data }: Props<"statement">) {
  const backdrop = data.background?.src ? data.background : null;
  const headingId = `${id}-heading`;
  const Eyebrow = data.pageHeading ? "h1" : "h2";
  return (
    <section
      className="t-statement"
      data-backdrop={backdrop ? "" : undefined}
      data-hero={data.hero ? "" : undefined}
      data-chart={data.chart ? "" : undefined}
      aria-labelledby={data.eyebrow ? headingId : undefined}
      {...sideAttr(data.side, data.colors)}
    >
      {backdrop && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a content photo, at any size; decorative */}
          <img className="t-statement-backdrop" src={backdrop.src} alt="" aria-hidden="true" draggable={false} {...field("background")} />
          <span className="t-statement-shade" aria-hidden="true" />
        </>
      )}
      {data.chart && (
        <div className="t-hero-chart">
          <ChartLines motion />
          <ChartMarks />
          <ChartFollow />
        </div>
      )}
      <div className="t-wrap">
        {data.eyebrow && (
          <Eyebrow id={headingId} className="t-kicker" {...field("eyebrow")}>
            {data.eyebrow}
          </Eyebrow>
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
      {data.chart && <ChartPause />}
    </section>
  );
}
