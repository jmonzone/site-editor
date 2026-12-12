import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Photo, sideAttr } from "../ui.js";
import { ChartLines, ChartMarks } from "./Chart.js";
import ChartPause from "./ChartPause.js";
import ChartPointer from "./ChartPointer.js";
import FitName from "./FitName.js";

/** The corners, in reading order: the first side's two links, then the second side's. */
const CORNERS = [
  ["topLeft", "top-left"],
  ["bottomLeft", "bottom-left"],
  ["topRight", "top-right"],
  ["bottomRight", "bottom-right"],
] as const;

/**
 * A landing as one screen of type (`callouts`): the name across the screen, a line over it in spaced italics ("By
 * way of"), and a link at each corner with a thin line pointing from it to the name, the first side's on the left
 * and the second's on the right; a small link in the top corner. The name is sized to fill the width (FitName). On a
 * phone the lines go, and the links sit under the name in two columns, a side each.
 *
 * The chart look puts a photo under it all, a few faint drafting lines over the photo (Chart.tsx) and small marks in
 * the corners. Animated, the lines draw themselves in and the globe turns, with a button to pause it (ChartPause);
 * interactive, a plotting cursor follows the pointer, dragging turns the globe, and pointing at a link turns the globe
 * to its place (ChartPointer).
 */
export default function Callouts({ data, site }: Props<"callouts">) {
  const chart = data.look === "chart";
  const motion = chart && data.motion;
  const interactive = chart && data.interactive;
  return (
    <section className="t-callouts" data-look={chart ? "chart" : undefined} data-motion={motion ? "" : undefined} data-interactive={interactive ? "" : undefined} {...sideAttr(data.side, data.colors)}>
      {chart && (
        <div className="t-callouts-plate">
          {data.photo?.src && <Photo image={data.photo} path="photo" className="t-callouts-photo" />}
          <ChartLines motion={motion} turning={motion || interactive} places={interactive} />
          {interactive && <ChartPointer turning={motion} />}
        </div>
      )}
      {chart && <ChartMarks />}
      {data.corner && (
        <a className="t-callouts-corner" href={data.corner.href}>
          <span {...field("corner.label")}>{data.corner.label}</span>
        </a>
      )}
      <div className="t-callouts-map">
        <div className="t-callouts-name-box">
          {data.lead && (
            <p className="t-callouts-lead" {...field("lead")}>
              {data.lead}
            </p>
          )}
          <h1 className="t-callouts-name">
            <span {...field("site:name")}>{site.name}</span>
          </h1>
          <ul className="t-callouts-links">
            {CORNERS.map(([key, at]) => {
              const link = data[key];
              if (!link) return null;
              // The line is drawn corner to corner across the callout's box: from the link to the name.
              const down = at === "top-left" || at === "bottom-right";
              return (
                <li key={key} className="t-callout" data-at={at}>
                  <a className="t-callout-label" href={link.href}>
                    <span {...field(`${key}.label`)}>{link.label}</span>
                  </a>
                  <svg className="t-callout-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                    <line x1="0" y1={down ? 0 : 100} x2="100" y2={down ? 100 : 0} vectorEffect="non-scaling-stroke" />
                  </svg>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {motion && <ChartPause />}
      <FitName />
    </section>
  );
}
