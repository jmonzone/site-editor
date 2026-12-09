import { field } from "../../markers.js";
import type { Props } from "../schema.js";

/** A mockup note: a small tag under the section above, saying where motion, 3D or interaction would go. */
export default function Note({ data }: Props<"note">) {
  return (
    <div className="t-note">
      <p className="t-note-tag" role="note">
        <span aria-hidden="true">↑</span>
        <span className="t-note-kind">{data.kind}</span>
        <span {...field("text")}>{data.text}</span>
      </p>
    </div>
  );
}
