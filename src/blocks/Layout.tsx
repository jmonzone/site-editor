import { themeStyle, type Swatch } from "../theme.js";
import type { LayoutProps } from "../render.js";
import ChartPage from "./components/ChartPage.js";
import PageGlitch from "./components/PageGlitch.js";
import SectionLinks from "./components/SectionLinks.js";
import type { Schema } from "./schema.js";

interface ColorSet {
  name: string;
  palette: readonly Swatch[];
  colors: Readonly<Record<string, string>>;
}

/** A set's name as a CSS string, safe inside a <style> element. */
const cssString = (value: string) => `"${value.replace(/[\\"]/g, "\\$&").replace(/</g, "\\3c ").replace(/[\r\n]/g, " ")}"`;

const declarations = (set: ColorSet) =>
  Object.entries(themeStyle({ palette: set.palette, colors: set.colors }).vars)
    .map(([name, value]) => `${name}:${value}`)
    .join(";");

/**
 * The colour sets as CSS: the first set on the site, the set a page picks (data-colors on .t-site) on the whole
 * page, and the set a section picks on that section. (blocks.css works each side's colours out again wherever
 * data-colors is set.)
 */
export function colorSetCss(sets: readonly ColorSet[]): string {
  if (!sets.length) return "";
  const rules = [`.t-site{${declarations(sets[0]!)}}`];
  for (const set of sets) {
    const name = cssString(set.name);
    rules.push(`.t-site[data-colors=${name}],.t-site [data-colors=${name}]{${declarations(set)}}`);
  }
  return rules.join("\n");
}

/**
 * Wraps every page. Three settings mix and match: the theme's fonts and colour sets (as CSS variables from
 * themeStyle), the style (data-look: the shape of type and layout; data-same-type: both sides in one side's type), and each page's blocks. A page takes its colour
 * set from its settings (`page.colors`) and its side from its header (see .t-site:has(.t-header[data-side]) in
 * blocks.css); any section can pick a side and a colour set of its own. The page route puts header blocks before
 * <main> and footers after it, so they stay landmarks. A page can carry the cartography landing's chart on over it
 * (`page.chart`, ChartPage), after its sections so its lines lie over them.
 */
export default function SiteLayout({ site, page, children }: LayoutProps<Schema>) {
  const theme = themeStyle({ fonts: site.fonts });
  return (
    <div className="t-site" data-look={site.look} data-same-type={site.sameType || undefined} data-colors={page?.colors || undefined} style={theme.vars as React.CSSProperties}>
      {theme.fontHrefs.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
      <style dangerouslySetInnerHTML={{ __html: colorSetCss(site.colorSets) }} />
      <SectionLinks />
      {site.pageTransition === "glitch" && <PageGlitch sides={[site.sides.a.href, site.sides.b.href]} />}
      {children}
      {page?.chart && <ChartPage />}
    </div>
  );
}
