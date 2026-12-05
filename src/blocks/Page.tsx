import type { ReactNode } from "react";
import { renderBlocks, type BlockComponents } from "../render.js";
import type { RawBlock, SiteDef } from "../schema.js";

/**
 * A page's blocks for the live site, with header blocks before <main> and footers after it, so they stay the
 * page's banner and footer landmarks, plus a skip link. (In the editor's canvas the blocks render in one run.)
 */
export function TemplatePage<D extends SiteDef>({ blocks, components, site }: { blocks: readonly RawBlock[]; components: BlockComponents<D>; site: unknown }): ReactNode {
  const render = (entries: readonly RawBlock[]) => renderBlocks(components, entries as never, site as never);
  return (
    <>
      <a className="t-skip" href="#main">
        Skip to content
      </a>
      {render(blocks.filter((entry) => entry.type === "header"))}
      <main id="main" tabIndex={-1}>
        {render(blocks.filter((entry) => entry.type !== "header" && entry.type !== "footer"))}
      </main>
      {render(blocks.filter((entry) => entry.type === "footer"))}
    </>
  );
}
