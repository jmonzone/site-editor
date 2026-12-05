import { themeStyle } from "../theme.js";
import type { LayoutProps } from "../render.js";
import type { Schema } from "./schema.js";

/**
 * Wraps every page. Three settings mix and match: the theme's fonts and colours (as CSS variables from
 * themeStyle), the style (data-look: the shape of type and layout), and each page's blocks. A page takes its side
 * from its header (see .t-site:has(.t-header[data-side]) in globals.css), and any section can pick a side of its
 * own. The page route puts header blocks before <main> and footers after it, so they stay landmarks.
 */
export default function SiteLayout({ site, children }: LayoutProps<Schema>) {
  const theme = themeStyle({ palette: site.palette, colors: site.colors, fonts: site.fonts });
  return (
    <div className="t-site" data-look={site.look} style={theme.vars as React.CSSProperties}>
      {theme.fontHrefs.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
      {children}
    </div>
  );
}
