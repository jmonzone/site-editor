import { Fragment } from "react";
import { field, item } from "../../markers.js";
import type { Props, Side } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";

type Data = Props<"sideMosaic">["data"];
type Story = Data["items"][number];
interface Placed {
  story: Story;
  /** Where it is in the list, for the editor's markers. */
  index: number;
}
interface Run {
  a: Placed[];
  b: Placed[];
  /** The story across both halves that ends the run. */
  across: Placed | null;
}

/** The stories in runs of first-side and second-side columns, each run ended by a story across both halves. */
export function sideRuns(items: readonly Story[]): Run[] {
  const runs: Run[] = [];
  let current: Run = { a: [], b: [], across: null };
  items.forEach((story, index) => {
    if (story.side === "both") {
      runs.push({ ...current, across: { story, index } });
      current = { a: [], b: [], across: null };
    } else current[story.side === "b" ? "b" : "a"].push({ story, index });
  });
  if (current.a.length || current.b.length || runs.length === 0) runs.push(current);
  return runs;
}

/**
 * Stories in two halves under a split hero: the first side's down the left in its colours, the second side's down
 * the right in its own, as a column or a small mosaic each. A story across both halves breaks the columns for a row;
 * behind it each half keeps its colour. On a phone the halves stack, run by run.
 */
export default function SideMosaic({ data }: Props<"sideMosaic">) {
  const heads = { a: data.first, b: data.second };
  const headed = [data.first, data.second].some((head) => head.heading || head.more);
  const titled = !!(data.first.heading || data.second.heading);
  return (
    <section className="t-halves" data-pattern={data.pattern} data-align={data.align} aria-label="Stories" {...sideAttr(null, data.colors)}>
      {sideRuns(data.items).map((run, r) => (
        <Fragment key={r}>
          {(run.a.length > 0 || run.b.length > 0 || (r === 0 && headed)) && (
            <div className="t-halves-row">
              {(["a", "b"] as Side[]).map((side) => (
                <div key={side} className="t-halves-col" data-side={side}>
                  {r === 0 && <Head side={side} head={heads[side]} />}
                  {run[side].length > 0 && (
                    <ul className="t-halves-list">
                      {run[side].map((placed) => (
                        <Tile key={placed.index} placed={placed} titled={titled} />
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
          {run.across && (
            <div className="t-halves-across">
              <span className="t-halves-fill" data-side="a" aria-hidden="true" />
              <span className="t-halves-fill" data-side="b" aria-hidden="true" />
              <ul className="t-halves-list">
                <Tile placed={run.across} titled={titled} />
              </ul>
            </div>
          )}
        </Fragment>
      ))}
    </section>
  );
}

function Head({ side, head }: { side: Side; head: Data["first"] }) {
  if (!head.heading && !head.more) return null;
  const key = side === "a" ? "first" : "second";
  return (
    <div className="t-section-head">
      {head.heading && (
        <h2 className="t-section-title" {...field(`${key}.heading`)}>
          {head.heading}
        </h2>
      )}
      {head.more && (
        <a className="t-more" href={head.more.href}>
          <span {...field(`${key}.more.label`)}>{head.more.label}</span>
          <Arrow />
        </a>
      )}
    </div>
  );
}

function Tile({ placed, titled }: { placed: Placed; titled: boolean }) {
  const { story, index } = placed;
  const Title = titled ? "h3" : "h2";
  return (
    <li className="t-mosaic-item" {...item("items", index)}>
      <Photo image={story.image} path="image" className="t-mosaic-photo" />
      <div className="t-mosaic-text">
        {story.kicker && (
          <p className="t-mosaic-kicker" {...field("kicker")}>
            {story.kicker}
          </p>
        )}
        <Title className="t-mosaic-title">
          {story.href ? (
            <a className="t-stretch" href={story.href} {...field("title")}>
              {story.title}
            </a>
          ) : (
            <span {...field("title")}>{story.title}</span>
          )}
        </Title>
        {story.text && (
          <p className="t-mosaic-dek" {...field("text")}>
            {story.text}
          </p>
        )}
      </div>
    </li>
  );
}
