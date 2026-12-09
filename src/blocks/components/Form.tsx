import { field, item } from "../../markers.js";
import type { Props } from "../schema.js";
import NotConnectedForm from "../NotConnectedForm.js";
import { sideAttr } from "../ui.js";

/** An inquiry form laid out but not connected to anything yet. */
export default function Form({ id, data }: Props<"form">) {
  return (
    <section className="t-form" {...sideAttr(data.side, data.colors)}>
      <div className="t-wrap t-form-grid">
        <div className="t-form-intro">
          <h2 className="t-section-title" {...field("heading")}>
            {data.heading}
          </h2>
          {data.intro && <p {...field("intro")}>{data.intro}</p>}
        </div>
        <NotConnectedForm className="t-form-fields" label={data.heading} notice="This form isn't connected yet.">
          <label className="t-field">
            <span>Name</span>
            <input name="name" autoComplete="name" required />
          </label>
          <label className="t-field">
            <span>Email</span>
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label className="t-field t-field-wide">
            <span>Company or project</span>
            <input name="company" autoComplete="organization" />
          </label>
          {data.budgets.length > 0 && (
            <fieldset className="t-field t-field-wide">
              <legend>Budget</legend>
              <div className="t-chips">
                {data.budgets.map((budget, i) => (
                  <label key={i} className="t-chip" {...item("budgets", i)}>
                    <input type="radio" name="budget" value={budget} id={`${id}-budget-${i}`} />
                    <span {...field(".")}>{budget}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <label className="t-field t-field-wide">
            <span>Tell us about it</span>
            <textarea name="message" rows={5} />
          </label>
          <button type="submit" className="t-button t-button-solid">
            <span {...field("button")}>{data.button}</span>
          </button>
        </NotConnectedForm>
      </div>
    </section>
  );
}
