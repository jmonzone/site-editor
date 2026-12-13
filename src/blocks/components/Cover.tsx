import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";
import { ChartLines, ChartMarks } from "./Chart.js";
import ChartFollow from "./ChartFollow.js";
import ChartPause from "./ChartPause.js";

/**
 * One featured story, with the photo full-bleed behind the text or beside it. Behind the text, the cartography
 * landing's chart can be drawn over the photo (`chart`), as over a film hero: drawn in as the page opens, then the
 * globe turning, with a button to pause it, and the perspective lines following the pointer.
 */
export default function Cover({ data }: Props<"cover">) {
  const chart = data.chart && data.layout === "overlay";
  return (
    <section className="t-cover" data-layout={data.layout} data-chart={chart ? "" : undefined} {...sideAttr(data.side, data.colors)}>
      <div className="t-cover-media">
        <Photo image={data.image} path="image" className="t-cover-photo" />
      </div>
      {chart && (
        <div className="t-hero-chart">
          <ChartLines motion />
          <ChartMarks />
          <ChartFollow />
        </div>
      )}
      <div className="t-cover-body">
        {data.kicker && (
          <p className="t-kicker" {...field("kicker")}>
            {data.kicker}
          </p>
        )}
        <h2 className="t-cover-title">
          <a className="t-stretch" href={data.href} {...field("title")}>
            {data.title}
          </a>
        </h2>
        {data.dek && (
          <p className="t-cover-dek" {...field("dek")}>
            {data.dek}
          </p>
        )}
        {data.meta && (
          <p className="t-meta" {...field("meta")}>
            {data.meta}
          </p>
        )}
        {data.cta && (
          <span className="t-button" aria-hidden="true">
            <span {...field("cta")}>{data.cta}</span>
            <Arrow />
          </span>
        )}
      </div>
      {chart && <ChartPause />}
    </section>
  );
}
