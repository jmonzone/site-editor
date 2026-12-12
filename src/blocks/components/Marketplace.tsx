import { field, item } from "../../markers.js";
import NotConnectedForm from "../NotConnectedForm.js";
import type { Props } from "../schema.js";
import { Arrow, Photo, sideAttr } from "../ui.js";
import Countdown from "./Countdown.js";
import EarlyAccess from "./EarlyAccess.js";

type Data = Props<"marketplace">["data"];

const TAGS: Record<string, string> = { limited: "Limited", sold: "Sold out" };

/**
 * Between drops: the message, the next drop, the sign-up and the password, with the photo (`layout`) across the
 * screen behind them, darkened; in a frame, a margin of the page around it, the words over it; or filling one half
 * with the words beside it in the page's colours. Without a photo, the words alone, plainly in the page's colours, a
 * quieter section rather than a whole screen.
 */
function Closed({ id, data }: { id: string; data: Data }) {
  const layout = data.photo === null ? null : data.layout;
  const photo = <Photo image={data.photo} path="photo" className="t-market-photo" />;
  const shade = <span className="t-market-shade" aria-hidden="true" />;
  const words = (
    <div className="t-market-closed">
      <h2 id={`${id}-title`} className="t-kicker t-market-heading" {...field("heading")}>
        {data.heading}
      </h2>
      <p className="t-market-message" {...field("message")}>
        {data.message}
      </p>
      {data.nextDrop && <Countdown at={data.nextDrop} />}
      {data.signup !== null && (
        <div className="t-market-signup">
          <p className="t-market-note" {...field("signup")}>
            {data.signup}
          </p>
          <NotConnectedForm className="t-market-form" label="First access to the next drop" notice="Sign-up isn't connected yet.">
            <label className="t-field">
              <span>Email</span>
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <button type="submit" className="t-button t-button-solid">
              Subscribe
            </button>
          </NotConnectedForm>
        </div>
      )}
      {data.password && <EarlyAccess />}
    </div>
  );
  return (
    <section className="t-market" data-status="closed" data-layout={layout ?? undefined} data-plain={layout ? undefined : ""} aria-labelledby={`${id}-title`} {...sideAttr(data.side, data.colors)}>
      {layout === "framed" ? (
        <div className="t-market-frame">
          <div className="t-market-picture">
            {photo}
            {shade}
            {words}
          </div>
        </div>
      ) : layout === "beside" ? (
        <>
          <div className="t-market-picture">{photo}</div>
          {words}
        </>
      ) : layout ? (
        <>
          {photo}
          {shade}
          {words}
        </>
      ) : (
        words
      )}
    </section>
  );
}

/**
 * A shop of limited drops, each released with a film or an event (`marketplace`). Closed between drops: one photo
 * filling the screen (or framed, or beside the words) with "We'll be back soon.", the next drop's date and a
 * countdown, an email sign-up for first access and an early-access password (neither connected yet); or, with the
 * photo removed, the words alone in the page's colours. Open: each drop, newest first, with its campaign photo, its name and what it came out with, then
 * its products (a second photo when pointed at; limited or sold out tagged). As a store, each drop's photo sits
 * beside a grid of its products; as an artist page, the photo runs across the screen with the drop's name over it,
 * all in lowercase. Products don't link anywhere yet.
 */
export default function Marketplace({ id, data }: Props<"marketplace">) {
  if (data.status !== "open") return <Closed id={id} data={data} />;
  return (
    <section className="t-market" data-status="open" data-look={data.look} aria-labelledby={`${id}-title`} {...sideAttr(data.side, data.colors)}>
      <div className="t-market-head">
        <h2 id={`${id}-title`} className="t-section-title" {...field("heading")}>
          {data.heading}
        </h2>
        {data.intro && (
          <p className="t-market-intro" {...field("intro")}>
            {data.intro}
          </p>
        )}
      </div>
      <div className="t-drops">
        {data.drops.map((drop, d) => (
          <article key={d} className="t-drop" aria-labelledby={`${id}-drop-${d}`} {...item("drops", d)}>
            <div className="t-drop-banner">
              <div className="t-drop-words">
                <h3 id={`${id}-drop-${d}`} className="t-drop-title" {...field("title")}>
                  {drop.title}
                </h3>
                {drop.line && (
                  <p className="t-drop-line" {...field("line")}>
                    {drop.line}
                  </p>
                )}
                {drop.link && (
                  <a className="t-drop-link" href={drop.link.href}>
                    <span {...field("link.label")}>{drop.link.label}</span>
                    <Arrow />
                  </a>
                )}
              </div>
              <Photo image={drop.image} path="image" className="t-drop-photo" />
              <span className="t-drop-shade" aria-hidden="true" />
            </div>
            <ul className="t-drop-products">
              {drop.products.map((product, p) => (
                <li key={p} className="t-product" data-status={product.status} {...item("products", p)}>
                  <div className="t-product-media">
                    <Photo image={product.image} path="image" className="t-product-photo" />
                    {product.back?.src && <Photo image={product.back} path="back" className="t-product-back" />}
                    {TAGS[product.status] && <span className="t-product-tag">{TAGS[product.status]}</span>}
                  </div>
                  <p className="t-product-name" {...field("name")}>
                    {product.name}
                  </p>
                  {product.price && (
                    <p className="t-product-price" {...field("price")}>
                      {product.price}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
