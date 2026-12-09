import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import FitText from "../FitText.js";
import { Arrow, Photo, sideAttr } from "../ui.js";

/** Full-bleed features stacked down the page, each with its title set as large as fits across the photo. */
export default function Stack({ data }: Props<"stack">) {
  return (
    <section className="t-stack" aria-label="Features" {...sideAttr(data.side, data.colors)}>
      {data.items.map((feature, i) => (
        <article key={i} className="t-stack-item" {...item("items", i)}>
          <Photo image={feature.image} path="image" className="t-stack-photo" />
          {feature.kicker && (
            <p className="t-kicker t-stack-kicker" {...field("kicker")}>
              {feature.kicker}
            </p>
          )}
          {feature.button && (
            <a className="t-button t-stack-button" href={feature.button.href}>
              <span {...field("button.label")}>{feature.button.label}</span>
              <Arrow />
            </a>
          )}
          <FitText as="h2" text={feature.title} className="t-stack-title" max={360} textProps={field("title")} />
        </article>
      ))}
    </section>
  );
}
