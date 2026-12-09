# @jmonzone/site-editor

A visual editor for my Next.js sites. You see the real site and can click anything to select it, type into
text, add, delete, duplicate and reorder sections and list items, swap images, and change links. Git stays the
only copy of the content.

Two ways to run it:

- **Site Editor app** (`npm run dev`, below): one local app that edits every site next to this repo and
  saves into each site's folder. Sites only need a canvas page.
- **`/edit` on the site itself**: the original setup, where **Publish** commits the content file to GitHub and
  Vercel redeploys. Still supported by the package; no site uses it now.

> **This repo is public.** It holds no site content, keys or client details. Those live in each site's repo and
> Vercel settings.

## How it works

- A site's content is one JSON file. Each page is an ordered list of blocks (`{ id, type, data }`), plus shared
  site fields such as name, contact details and menu.
- The site describes its fields once with `defineSite`. The editor builds its forms from that, and the site gets
  its TypeScript types from it.
- Each block type is rendered by one of the site's own components. They stay plain components. The only editor
  hook is `data-se-*` attributes from `field()`, `item()` and `textItem()`, which do nothing on the live site.
- `/edit` loads the site in an iframe (`/edit/canvas`), so the phone and tablet previews use the site's real
  media queries.
- Drafts stay in the browser, with a localStorage backup, until Publish. Publish sends the content plus any
  uploads, and the server commits them in one commit. It refuses when the file changed since the editor
  loaded it, so nobody silently overwrites anyone.
- Under `next dev` there's no sign-in, and Save writes `content.json` in the working tree.

## Template blocks

A shared library of generic blocks for two-sided sites (e.g. a magazine and a studio), with a theme (colour sets,
fonts) and six styles in Site settings. A site built on it is mostly content:

```ts
// lib/schema.ts (plain data, so Site Editor can load it in Node)
import { templateBlocks, templatePageFields, templateSite } from "@jmonzone/site-editor/blocks";
export const schema = defineSite({
  name: "Brand",
  site: { ...templateSite({ name: "Brand", palette, colors, fonts }) },
  blocks: { ...templateBlocks },
  pages: { home: { label: "Home", path: "/" } },
  pageFields: { ...templatePageFields }, // each page's colour set
});

// lib/blocks.ts, the canvas page and the route
import { templateComponents, TemplateLayout, TemplatePage } from "@jmonzone/site-editor/blocks/components";
export const blocks: BlockComponents<Schema> = { ...templateComponents };
<TemplateLayout site={content.site} page={content.pages[key].settings}><TemplatePage blocks={content.pages[key].blocks} components={blocks} site={content.site} /></TemplateLayout>

// app/layout.tsx
import "@jmonzone/site-editor/blocks.css";
```

**Fonts:** headings, text and labels, plus an optional font for the second side's headings ("Same as headings" by
default), for a second side with a look of its own.

**Colour sets:** Site settings hold a list of named colour sets, each with its own palette and a colour for each
role. A page uses the first set unless its own Colours (at the top of its panel, with nothing selected) picks
another, and any section, the header included, can pick its own (for a page that mixes them).
`templateSite({ palette, colors, colorsName, colorSets })` sets the first set and any more. Content from 0.2.0 kept
`site.palette` and `site.colors`: move them into `site.colorSets[0]` (with a `name`) when upgrading, or the first set
starts from the schema's defaults. Before page fields, a header's Colours set the whole page's: move it to the
page's `settings.colors` when upgrading, or it colours only the header.

**Side toggle:** a header can show a sliding switch between the two sides (Side toggle, in its panel), next to the
name and on phones too. Flipping it slides the knob, then the other side's page wipes in from the knob in its own
colours (a view transition; a plain page load where that's unsupported or motion is reduced). "At neither side" puts
the knob in the middle, for a landing. It replaces the pill switch of the "Switch sides" menu.

Blocks: header, split, emblem door, feature stack, mosaic, mosaic by side (a half per side under a split hero, with rows across both), lead story, showcase, cover story, cards (also as a list with no photos, like an archive, or as big names with one photo beside them), statement, page
title, photo, video (with an optional heading and a link beside it, such as the channel), gallery, text, quote, facts, steps, big links, call to action, inquiry form, glitch emblem (the emblem in 3D: it tilts toward the cursor, spins when dragged, and glitches in red and cyan on a click or tap, on fast moves and now and then on its own; still with reduced motion and in Copy for Figma), mockup note (a magenta FPO tag saying where motion, 3D or interaction would go) and footer (one band, or a
half per side with or without a bar under it).
A demo site can show every block in every style; client sites spread the same blocks into their schemas.

## Pages

The top bar's **Pages** opens every page of the site: open one, tick several to copy for Figma (shift-click ticks a range), and, on a site with
editable pages, add a page (blank or a copy of another), rename it or give it another address, reorder them and
delete them. Page edits are draft edits like any other: Undo brings a deleted page back until you save. The open page is
kept in the editor's address (`?page=/about`), so a refresh comes back to it.

Pages are editable when the site says so: `defineSite({ ..., pages, editablePages: true })`. Then the page list,
each page's name (`label`) and address (`path`), lives in `content.json` in order, and `pages` is only the list a
new site starts with. The site finds its pages from its content:

```ts
import { pageForPath, pageList } from "@jmonzone/site-editor";
export const generateStaticParams = () => pageList(schema, content).map((page) => ({ slug: page.path.split("/").filter(Boolean) }));
const key = pageForPath(schema, content, `/${slug.join("/")}`); // then content.pages[key].blocks
```

**Page fields:** settings every page has, such as its colour set: `defineSite({ ..., pageFields: { colors: f.pick(…) } })`.
Each page keeps them in `content.pages[key].settings`; the editor shows them under the page's name when nothing is
selected, a copied page keeps them, and Export / Import page carries them when an import replaces the page. Pass them
to the layout, which receives them as `page`: `<SiteLayout site={content.site} page={content.pages[key].settings}>`.
The canvas does this itself.

Without it, pages stay in the schema and the Pages window only opens and copies them.

## Export and import pages

The top bar's **Export** downloads the page as one file: its blocks, the site settings and the photos they use.
**Import** reads such a file into the open page of another site, replacing its sections or adding them after.
Blocks the site doesn't have are left out and named. The source's settings (theme, sides…) come too only if you
tick the box. A photo the site already has (same path, same size) is used as it is; the rest become uploads,
saved with the draft. Sites on the template blocks can swap any page this way.

## Site Editor app

```sh
npm run dev         # http://localhost:8010 (or `npm run studio`)
```

It lists every project in the folder this repo sits in (or `SITES_DIR` in `studio/.env.local`) that depends on
this package and has `lib/schema.ts` and `app/edit/canvas/page.tsx`. Nothing about the sites is written in this
repo.

- **Opening a site** starts its dev server (`npm run dev`, on the port in its dev script) if it isn't running.
  Ctrl-C on Site Editor stops the ones it started. Their logs go to `$TMPDIR/site-editor/<folder>.log`.
- **The schema** is the site's own `lib/schema.ts`, run by Node in the site's folder (Node 22.18+ strips the
  types), so it must export `schema` and import only this package.
- **The canvas** is the site's `/edit/canvas`, in an iframe from the site's own origin, so its CSS, fonts and
  `/public` files work as on the live site. Under `next dev` the canvas accepts any editor on localhost;
  elsewhere, only its own origin and `editorOrigins`.
- **Save** writes `content.json` and uploads into the site's folder. Commit and push from there to deploy.
  Published versions come from the site's git history.

The app is in `studio/`, uses this repo's own `next` and `react`, and imports the package source directly. It
runs on webpack because Turbopack can't map the source's `./schema.js` imports to `.ts` files.

## Add it to a site

```jsonc
// package.json: pin a tag
"@jmonzone/site-editor": "github:jmonzone/site-editor#v0.1.0"
```

1. **Schema**, e.g. `lib/schema.ts`:

   ```ts
   import { block, defineSite, f, type BlockProps } from "@jmonzone/site-editor";

   export const schema = defineSite({
     name: "Ada Lovelace",
     site: { name: f.text({ label: "Name" }), email: f.text({ label: "Email" }) },
     blocks: {
       papers: block({
         label: "Papers",
         labelField: "heading",
         fields: {
           heading: f.text({ default: "Papers" }),
           items: f.list(f.object({ title: f.text(), url: f.url() }), { itemLabel: "Paper", labelField: "title" }),
         },
       }),
     },
     pages: { home: { label: "Home", path: "/" } },
   });
   export type PapersProps = BlockProps<typeof schema, "papers">;
   ```

   Fields: `text`, `textarea`, `url` (with `accept` it gets an Upload button), `select`, `boolean`, `image`
   (`{ src, alt }`, with alt text prompted), `list`, `object`.

   **Themes:** `f.palette()` holds a brand's named colours, `f.swatch()` picks one by name (renaming a colour
   updates every swatch that used it; in Site settings a swatch looks for its palette beside it first, so each
   entry of a list can hold its own), `f.pick({ from })` picks an entry of a list in Site settings by name, such as
   a colour set (renames follow it too), `f.color()` is a single hex colour and `f.font()` a font from `FONTS`, a
   curated list of free Google Fonts that Figma also has. `themeStyle()` turns them into CSS variables and font
   stylesheets for the site's root element:

   ```tsx
   // lib/schema.ts, under site:
   palette: f.palette([{ name: "Harbor Blue", color: "#003884" }, { name: "Signal Orange", color: "#ff6600" }]),
   colors: f.object({ text: f.swatch({ default: "Harbor Blue" }), accent: f.swatch({ default: "Signal Orange" }) }),
   fonts: f.object({ headings: f.font({ default: "Libre Baskerville" }), text: f.font({ default: "Inter" }) }),

   // the site's layout:
   const theme = themeStyle({ palette: site.palette, colors: site.colors, fonts: site.fonts });
   <div style={theme.vars as React.CSSProperties}>
     {theme.fontHrefs.map((href) => <link key={href} rel="stylesheet" href={href} precedence="default" />)}
   ```

   Each colour role becomes `--color-<role>` plus `-rgb` (channels, for tints like `rgb(var(--color-text-rgb) /
   0.7)`), `-on` (white or near-black, whichever reads better on it) and `-dark` (1 or 0); each font role becomes
   `--font-<role>`. All of it is plain hex and rgb, which Copy for Figma carries into layers.

   **Removable parts:** wrap a field in `f.optional()` and editors can take it off the page and add it back,
   instead of only emptying it. A removed part is stored as `null`, and its type includes `null`. Wrap an
   `object` to remove several fields together, such as a badge's colour and text:

   ```ts
   badge: f.optional(f.object({ status: f.select(["Ongoing", "Published"]), label: f.text({ default: "Ongoing" }) }, { label: "Badge" })),
   doi: f.optional(f.text({ label: "DOI" })),
   ```

   In the editor:
   - **To remove a part:** click it inside the selected item, then press **Remove** in the toolbar (or press
     Delete). The side panel also has a remove button on each removable field.
   - **To add it back:** use the toolbar's **Add** menu, which lists what the selection is missing, or the
     "+ Badge" buttons in the panel. A part comes back with its field's default values.

   Emptying an optional text on the page also removes it. A key missing from the file still gets the
   default, so an optional field a site adds later shows up rather than starting out removed.

2. **Components** take `{ id, data, site }` and mark what's editable:

   ```tsx
   <h2 {...field("heading")}>{data.heading}</h2>
   {data.items.map((paper, i) => (
     <article key={i} {...item("items", i)}>
       <h3 {...field("title")}>{paper.title}</h3>
     </article>
   ))}
   <a {...field("site:email")}>{site.email}</a>
   ```

   Put `field()` only on elements whose sole child is the text. Use index keys in lists: items can repeat.
   Render nothing for a removed part (`{paper.badge && …}`). To outline a removable part as a whole, mark its
   box too, e.g. `<span {...field("badge")}>…<span {...field("badge.label")}>…</span></span>`.

3. **Content**: `content.json`, loaded with `parseContent(schema, raw)` and rendered with
   `renderBlocks(blocks, content.pages.home.blocks, content.site)` inside the site's layout.

4. **Canvas**, the only route Site Editor needs:

   ```tsx
   // app/edit/layout.tsx: import "@jmonzone/site-editor/editor.css" and set robots noindex
   // app/edit/canvas/page.tsx ("use client")
   export default () => <EditorCanvas site={schema} components={blocks} layout={SiteLayout} />;
   ```

   A hosted Site Editor on another origin needs listing: `editorOrigins={["https://editor.example.com"]}`.

   For `/edit` on the site itself, add the editor page and API too:

   ```tsx
   // app/edit/page.tsx
   export default createEditorPage(schema);
   // app/api/edit/[...action]/route.ts
   const routes = createEditorRoutes(schema);
   export const GET = routes.GET;
   export const POST = routes.POST;
   ```

   `santiago-cardenas` is the reference site.

## Settings for `/edit` (Vercel environment variables)

| Variable | |
|---|---|
| `EDITOR_SECRET` | 32+ random characters (`openssl rand -base64 32`). Signs sign-in links and sessions. |
| `EDITOR_EMAILS` | Comma-separated emails that can sign in. Removing one ends that person's session. |
| `EDITOR_GITHUB_TOKEN` | Fine-grained token for the site's repo only, with **Contents: read and write**. |
| `EDITOR_GITHUB_REPO` | `owner/name`. Optional on Vercel, which provides it through its Git integration. |
| `EDITOR_GITHUB_BRANCH` | Defaults to `main`. |
| `RESEND_API_KEY`, `EDITOR_EMAIL_FROM` | Sends sign-in links. The from address must be on a domain verified in Resend. |
| `NEXT_PUBLIC_SITE_URL` or `EDITOR_SITE_URL` | Base URL for sign-in links. Falls back to Vercel's production URL. |
| `EDITOR_REQUIRE_LOGIN=1` | Tries the sign-in flow under `next dev`. The link prints to the terminal. |

`/edit` lists anything missing. Commits come from the token's owner and name the editor who published in the
message, so Vercel's commit-author checks pass.

## Copy for Figma (local only)

Under `next dev`, the top bar has **Copy for Figma** (the open page; tick several in **Pages** to copy them side by
side in one paste, a frame each). It captures the whole page, as the draft stands, at
Figma's frame size for the previewed device, whatever the window size: **1440×1024** for Desktop, **820×1180**
for Tablet and **390×844** for Phone. The height is what `100vh` means, so a full-screen section comes out one
frame tall. Switch the preview's device to change it.

It copies the page as editable layers: SVG as text, which Figma turns into a frame named after the page and
device ("Landing: Split gate · Desktop") holding real text (Inter, Source Serif 4…) and vector shapes. Photos and CSS backgrounds
are embedded already cropped to their box, with any CSS `filter` (blur, brightness) baked in. Blend modes,
`mask-image` fades, shadows, pseudo-elements and other sites' iframes (video embeds) don't carry over.

**Only in Figma copies.** Any section can be ticked **Only in Figma copies** in its panel, for notes that go with a
page but aren't part of it, such as a storyboard of motion it will have. The site leaves it out, and so does the
preview; while editing it shows below the page, after a dashed divider (the outline tags it "Only in Figma"). Copy
for Figma captures the page, then those sections on their own, and pastes them as one frame: the page's frame on
top and theirs below it ("…, only in Figma · Desktop"), 200px apart. Several pages copied together each keep their
own below them. In content.json the section carries `"figmaOnly": true`; it survives normalizing, copying a page
and Export / Import.

A headless Chromium renders `/edit/canvas?capture` with the draft, and
[dom-to-svg](https://github.com/sourcegraph/dom-to-svg) turns it into SVG. The site needs
`playwright-core` as a dev dependency, pinned to a version whose Chromium is installed (`npx playwright install
chromium` otherwise). If the browser refuses the clipboard, the file downloads instead.

## Limits

- Uploads are images (resized to 2000px and re-encoded as WebP in the browser) or PDFs, each under 3 MB. SVG is
  refused because it can carry script.
- Sign-in links last 20 minutes and sessions 30 days.

## Develop

```sh
npm install
npm test            # schema, content edits, markers, reducer, tokens, GitHub commits, routes
npm run typecheck   # the package and studio/
npm version patch   # typecheck, test, build, tag and push
```

Site Editor picks up package changes live, but each site's canvas runs the package from the site's
node_modules. To try canvas changes before tagging: `npm install ../site-editor --install-links --no-save` in the
site (a copy, not a symlink, which Turbopack won't follow; `--no-save` keeps the git tag in package.json).
Reinstall after each change, and restart the site's dev server.
