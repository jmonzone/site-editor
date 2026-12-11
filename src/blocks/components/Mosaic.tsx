import { field, item } from "../../markers.js";
import type { Props, Side, Site } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";

type Data = Props<"mosaic">["data"];

/** The tiles in each run of the pattern: one wide then two, two, or one. */
const RUN: Record<string, number> = { "wide-pairs": 3, pairs: 2, wide: 1 };

/**
 * Where the sides' panels go among `count` stories, as the number of stories before each. They count as tiles, so
 * the pattern runs on through them: the first side's is the left half of the first row of two, beside a story; the
 * second side's the right half of the last row of two the tiles fill, further down. With rows of one, after the
 * first story and at the end.
 */
export function panelSlots(pattern: string, count: number): [number, number] {
  const run = RUN[pattern] ?? 1;
  const tiles = count + 2;
  // As tile positions, from 0.
  const first = run === 1 ? 1 : run - 2;
  const second = run === 1 ? tiles - 1 : run * Math.max(1, Math.floor(tiles / run) - 1) + run - 1;
  const a = Math.min(first, count);
  return [a, Math.min(Math.max(second - 1, a), count)];
}

/**
 * Photos tiled edge to edge with thin gutters, each story's headline set on its photo, under an optional heading.
 * Each side can have a panel among them too (see Panel, panelSlots).
 */
export default function Mosaic({ id, data, site }: Props<"mosaic">) {
  const headingId = `${id}-heading`;
  const Heading = data.heading ? "h3" : "h2";
  const stories = data.items.map((story, i) => (
    <li key={`story-${i}`} className="t-mosaic-item" {...item("items", i)}>
      <Photo image={story.image} path="image" className="t-mosaic-photo" />
      <div className="t-mosaic-text">
        {story.kicker && (
          <p className="t-mosaic-kicker" {...field("kicker")}>
            {story.kicker}
          </p>
        )}
        <Heading className="t-mosaic-title">
          <Title story={story} />
        </Heading>
        {story.text && (
          <p className="t-mosaic-dek" {...field("text")}>
            {story.text}
          </p>
        )}
      </div>
    </li>
  ));
  const panel = (side: Side) => <Panel key={`side-${side}`} site={site} side={side} lead={data.panelLead} Heading={Heading} />;
  const [a, b] = panelSlots(data.pattern, stories.length);
  return (
    <section
      className="t-mosaic"
      data-pattern={data.pattern}
      data-align={data.align}
      data-panel-case={data.panelLowercase ? "lower" : undefined}
      aria-labelledby={data.heading ? headingId : undefined}
      aria-label={data.heading ? undefined : "Stories"}
      {...sideAttr(data.side, data.colors)}
    >
      {(data.heading || data.more) && (
        <div className="t-section-head">
          {data.heading && (
            <h2 id={headingId} className="t-section-title" {...field("heading")}>
              {data.heading}
            </h2>
          )}
          {data.more && (
            <a className="t-more" href={data.more.href}>
              <span {...field("more.label")}>{data.more.label}</span>
              <Arrow />
            </a>
          )}
        </div>
      )}
      <ul className="t-mosaic-list">
        {data.panels ? (
          <>
            {stories.slice(0, a)}
            {panel("a")}
            {stories.slice(a, b)}
            {panel("b")}
            {stories.slice(b)}
          </>
        ) : (
          stories
        )}
      </ul>
    </section>
  );
}

/**
 * A side's panel, in its colours: "by way of BOAT" (the lead-in and its name, one link to its home page), its
 * tagline and its pages, all from Site settings.
 */
function Panel({ site, side, lead, Heading }: { site: Site; side: Side; lead: string; Heading: "h2" | "h3" }) {
  const { label, tagline, href, links } = site.sides[side];
  return (
    <li className="t-mosaic-panel" {...sideAttr(side)}>
      <Heading className="t-mosaic-panel-title">
        <a className="t-stretch" href={href}>
          {lead && (
            <>
              <span className="t-mosaic-panel-lead" {...field("panelLead")}>
                {lead}
              </span>{" "}
            </>
          )}
          <span className="t-mosaic-panel-name" {...field(`site:sides.${side}.label`)}>
            {label}
          </span>
        </a>
      </Heading>
      {tagline && (
        <p className="t-mosaic-panel-tagline" {...field(`site:sides.${side}.tagline`)}>
          {tagline}
        </p>
      )}
      {links.length > 0 && (
        <ul className="t-mosaic-panel-pages">
          {links.map((page, i) => (
            <li key={i} {...item(`site:sides.${side}.links`, i)}>
              <a href={page.href} {...field("label")}>
                {page.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Title({ story }: { story: Data["items"][number] }) {
  return story.href ? (
    <a className="t-stretch" href={story.href} {...field("title")}>
      {story.title}
    </a>
  ) : (
    <span {...field("title")}>{story.title}</span>
  );
}
