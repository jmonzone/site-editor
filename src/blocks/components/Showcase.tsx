import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";

type Product = Props<"showcase">["data"]["items"][number];

function Row({ products, start }: { products: Product[]; start: number }) {
  if (products.length === 0) return null;
  return (
    <ul className="t-showcase-row">
      {products.map((product, i) => (
        <li key={start + i} className="t-showcase-item" {...item("items", start + i)}>
          <div className="t-showcase-media">
            <Photo image={product.image} path="image" className="t-showcase-photo" />
          </div>
          {(product.title || product.meta) && (
            <p className="t-showcase-caption">
              {product.title &&
                (product.href ? (
                  <a className="t-stretch" href={product.href} {...field("title")}>
                    {product.title}
                  </a>
                ) : (
                  <span {...field("title")}>{product.title}</span>
                ))}
              {product.meta && <span {...field("meta")}>{product.meta}</span>}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Products around an oversized title, like a shop's own page in a magazine. */
export default function Showcase({ id, data }: Props<"showcase">) {
  const half = Math.ceil(data.items.length / 2);
  return (
    <section className="t-showcase" aria-labelledby={`${id}-title`} {...sideAttr(data.side, data.colors)}>
      <Row products={data.items.slice(0, half)} start={0} />
      <h2 id={`${id}-title`} className="t-showcase-title" {...field("title")}>
        {data.title}
      </h2>
      <Row products={data.items.slice(half)} start={half} />
      {data.more && (
        <a className="t-button t-showcase-more" href={data.more.href}>
          <span {...field("more.label")}>{data.more.label}</span>
          <Arrow />
        </a>
      )}
    </section>
  );
}
