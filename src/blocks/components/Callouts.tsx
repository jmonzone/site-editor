import type { CSSProperties } from "react";
import { field } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";
import { ChartLines, ChartMarks } from "./Chart.js";
import ChartPause from "./ChartPause.js";
import ChartPointer from "./ChartPointer.js";
import FitName from "./FitName.js";
import { Glyph, GLYPH_ROW, type GlyphName } from "./glyphs.js";
import { TV_FONTS } from "./tv.js";
import CutoutPointer from "./CutoutPointer.js";

/** The TV look's glyphs strewn over the screen: where (in % across and down) and which. */
const STREWN: readonly [number, number, GlyphName][] = [
  [7, 7, "plus"],
  [46, 8, "star"],
  [93, 6, "speck"],
  [97, 47, "dot"],
  [89, 91, "sparkle"],
  [53, 92, "ring"],
  [10, 89, "speck"],
  [3, 52, "dot"],
];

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
 * the corners. The TV look shows the photo on an old TV screen (scanlines, dark corners, a faint reflection, dithered),
 * the name narrower, lowercase and glowing in a plain sans, the links in parentheses, and each link's preview photo
 * as a loose cut-out in the screen's margins, taped up and tilted, with a pixel glyph pinned to it and a loose line
 * to it from the link (CutoutPointer); a row of pixel glyphs under the name and a few strewn about, in an early terminal's
 * font where there's small type. The web page look is a page as a browser shows one unstyled: white, the name big and
 * lowercase in Helvetica, the rest in Times, the links blue and underlined, each link's photo as it is in the margins
 * with a thin straight line to it, and no photo behind it all. A few words can stand in place of the name (`name`), as on a page-not-found page. Animated, the lines draw themselves in and the globe turns, with a button to pause it (ChartPause);
 * interactive, a plotting cursor follows the pointer, dragging turns the globe, and pointing at a link turns the globe
 * to its place (ChartPointer), and with a `journey` clicking it carries on from the place into the next page
 * (journey.ts).
 *
 * Interactive, it can be scrolled through (`scroll`): the screen stays put (a stage, sticky in a section a screen
 * longer for each link) while scrolling turns the globe from place to place, the links in order, showing one link at
 * a time, with its line, its place and a card beside it, with its photo, name, a line and an Open link (which plays
 * the journey); the first screen is the name alone. The corner links then go to their cards, on this page;
 * ChartPointer turns the globe, shows each link and card and scrolls to them.
 *
 * Or it scrolls through to the sections (`scrollTo` "sections"): the links go to sections further down the page, and
 * the stage stays behind the whole page (fixed) and the sections are held still over it, each filling the screen
 * (`sectionsLayout` "full") or the half on its link's side beside the globe ("beside"), scrolling only playing them:
 * a screen of the chart where the globe turns to the next one's place, then the section drawn in by a sweeping line on
 * the stage, a line drawn from its heading to its place, and drawn out (ChartPointer, pinned.ts). The links
 * themselves don't show. No cards; the first screen is the name alone.
 */
export default function Callouts({ id, data, site }: Props<"callouts">) {
  const chart = data.look === "chart";
  const tv = data.look === "tv";
  const web = data.look === "web";
  // The looks with each link's photo cut out in the screen's margins, a line to it from its link (CutoutPointer).
  const cutouts = tv || web;
  const motion = (chart || cutouts) && data.motion;
  const interactive = (chart || cutouts) && data.interactive;
  const scroll = interactive && data.scroll ? (data.scrollTo === "sections" ? "sections" : "cards") : "";
  const cards = scroll === "cards";
  const links = CORNERS.flatMap(([key, at]) => {
    const link = data[key];
    return link ? [{ key, at, link }] : [];
  });
  const cardId = (at: string) => `${id}-${at}`;
  const count = (n: number) => String(n).padStart(2, "0");
  const screen = (
    <>
      {chart && (
        <div className="t-callouts-plate">
          {data.photo?.src && <Photo image={data.photo} path="photo" className="t-callouts-photo" />}
          <ChartLines motion={motion} turning={motion || interactive} places={interactive} />
          {interactive && <ChartPointer turning={motion} journey={data.journey} scroll={scroll} />}
        </div>
      )}
      {chart && <ChartMarks />}
      {tv && (
        <>
          {TV_FONTS.map((href) => (
            <link key={href} rel="stylesheet" href={href} precedence="default" />
          ))}
          <svg className="t-tv-defs" width="0" height="0" aria-hidden="true" focusable="false">
            {/* A few tones a colour, as an early computer's screen had: with the texture over the photos, dithered. */}
            <filter id={`${id}-dither`} colorInterpolationFilters="sRGB">
              <feComponentTransfer>
                <feFuncR type="discrete" tableValues="0 0.2 0.45 0.7 0.9 1" />
                <feFuncG type="discrete" tableValues="0 0.2 0.45 0.7 0.9 1" />
                <feFuncB type="discrete" tableValues="0 0.2 0.45 0.7 0.9 1" />
              </feComponentTransfer>
            </filter>
          </svg>
          <div className="t-callouts-plate">{data.photo?.src && <Photo image={data.photo} path="photo" className="t-callouts-photo" />}</div>
        </>
      )}
      {cutouts && (
        <ul className="t-cutouts" aria-hidden="true">
          {links.map(({ key, at, link }) => (
            <li key={key} className="t-cutout" data-at={at} data-photo={link.image?.src ? "" : undefined}>
              {link.image?.src && (
                <span className="t-cutout-frame">
                  <Photo image={link.image} path={`${key}.image`} className="t-cutout-photo" />
                </span>
              )}
              {tv ? <Glyph name="sparkle" className="t-cutout-pin" /> : <span className="t-cutout-pin" />}
            </li>
          ))}
        </ul>
      )}
      {tv && (
        <p className="t-tv-strewn" aria-hidden="true">
          {STREWN.map(([x, y, name], index) => (
            <Glyph key={index} name={name} style={{ left: `${x}%`, top: `${y}%` }} />
          ))}
        </p>
      )}
      {cutouts && (
        <svg className="t-cutout-lines" aria-hidden="true" focusable="false">
          {links.map(({ key, at }) => (
            <path key={key} data-at={at} d="" pathLength={motion ? 1 : undefined} />
          ))}
        </svg>
      )}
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
          <h1 className="t-callouts-name">{data.name ? <span {...field("name")}>{data.name}</span> : <span {...field("site:name")}>{site.name}</span>}</h1>
          {tv && (
            <p className="t-tv-glyph-row" aria-hidden="true">
              {GLYPH_ROW.map((name) => (
                <Glyph key={name} name={name} />
              ))}
            </p>
          )}
          <ul className="t-callouts-links">
            {links.map(({ key, at, link }) => {
              // The line is drawn corner to corner across the callout's box: from the link to the name.
              const down = at === "top-left" || at === "bottom-right";
              return (
                <li key={key} className="t-callout" data-at={at}>
                  <a className="t-callout-label" href={cards ? `#${cardId(at)}` : link.href}>
                    {tv && <span aria-hidden="true">(</span>}
                    <span {...field(`${key}.label`)}>{link.label}</span>
                    {tv && <span aria-hidden="true">)</span>}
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
      {cards && (
        <ol className="t-callout-cards">
          {links.map(({ key, at, link }, index) => (
            <li key={key} id={cardId(at)} className="t-callout-card" data-at={at} tabIndex={-1}>
              {/* On a TV or a web page, the link's cut-out comes forward as its photo. */}
              {!cutouts && link.image?.src && <Photo image={link.image} path={`${key}.image`} className="t-callout-card-photo" />}
              <p className="t-callout-card-count" aria-hidden="true">
                {count(index + 1)} / {count(links.length)}
              </p>
              <h2 className="t-callout-card-title" {...field(`${key}.label`)}>
                {link.label}
              </h2>
              {link.text && (
                <p className="t-callout-card-text" {...field(`${key}.text`)}>
                  {link.text}
                </p>
              )}
              <a className="t-callout-open" href={link.href}>
                Open<span className="t-hidden-label"> {link.label}</span>
                <Arrow />
              </a>
            </li>
          ))}
        </ol>
      )}
      {scroll && (
        <p className="t-callouts-hint" aria-hidden="true">
          Scroll
        </p>
      )}
      {scroll === "sections" && <span className="t-callouts-sweep" aria-hidden="true" />}
      {/* A web page's motion is over in about 2 seconds: nothing to pause. */}
      {motion && !web && <ChartPause />}
      {tv && (
        <>
          <span className="t-tv-trail" aria-hidden="true" />
          <span className="t-tv-glass" aria-hidden="true" />
        </>
      )}
      {cutouts && <CutoutPointer look={tv ? "tv" : "web"} motion={motion} interactive={interactive} journey={data.journey} scroll={scroll} />}
      <FitName />
    </>
  );
  return (
    <section
      className="t-callouts"
      data-look={chart || cutouts ? data.look : undefined}
      data-motion={motion ? "" : undefined}
      data-interactive={interactive ? "" : undefined}
      data-scroll={scroll || undefined}
      data-sections={scroll === "sections" ? (data.sectionsLayout === "beside" && !cutouts ? "beside" : "full") : undefined}
      style={cards || tv ? ({ ...(cards ? { "--stops": links.length } : {}), ...(tv ? { "--tv-dither": `url(#${id}-dither)` } : {}) } as CSSProperties) : undefined}
      {...sideAttr(data.side, data.colors)}
    >
      {scroll ? <div className="t-callouts-stage">{screen}</div> : screen}
    </section>
  );
}
