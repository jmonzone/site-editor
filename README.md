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

**Type on both sides:** the styles One brand, two moods and Two looks give each side its own weight, capitals and
sizes. Site settings' "Type on both sides" keeps that ("Each side its own", the default) or gives both sides the
first or second side's (`templateSite({ sameType: "a" | "b" })`). Each side keeps its own colours.

**Colour sets:** Site settings hold a list of named colour sets, each with its own palette and a colour for each
role. A page uses the first set unless its own Colours (at the top of its panel, with nothing selected) picks
another, and any section, the header included, can pick its own (for a page that mixes them).
`templateSite({ palette, colors, colorsName, colorSets })` sets the first set and any more. Content from 0.2.0 kept
`site.palette` and `site.colors`: move them into `site.colorSets[0]` (with a `name`) when upgrading, or the first set
starts from the schema's defaults. Before page fields, a header's Colours set the whole page's: move it to the
page's `settings.colors` when upgrading, or it colours only the header.

**Chart lines:** a page's Chart lines (under its Colours) carries the cartography landing's chart on over it: a
plotting cursor follows the mouse anywhere on the page, reading where it is as a latitude (90°N at the top of the
page to 90°S at its bottom) and a longitude (across the screen), in white that turns dark over light colours, and a
faint parallel along the top of each section after the first, graduated every 10° and labelled with its latitude,
draws itself in as it comes into view (at once while editing, in Copy for Figma and with reduced motion). A film hero
can have the chart's globe over the film too (Chart lines over the film).

**Links in Preview:** links work as on the site. A block can play its own transition as Preview opens another page,
or say where that page opens (`CANVAS_NAVIGATE` and its `top`, as the glitch between the sides does). One to another
page opens it in the editor, at its top unless a block said otherwise; one to a section (`/boat#films`) scrolls to it, smoothly on this page as on the site, or once the other page is open. Links to other sites open in
a new tab.

**Motion in the editor:** the canvas marks `<html>` with `data-se-mode` ("edit", "preview" or "capture"; none on
the live site). The sailing intro uses it to stand still in the page while editing, play again in Preview and stay
out of Copy for Figma; attach storyboard frames with "Only in Figma copies" to show it there.

**Side toggle:** a header can show a sliding switch between the two sides (Side toggle, in its panel), next to the
name and on phones too. Flipping it slides the knob, then the other side's page wipes in from the knob in its own
colours (a view transition; a plain page load where that's unsupported or motion is reduced). "At neither side" puts
the knob in the middle, for a landing. It replaces the pill switch of the "Switch sides" menu.

**Switch floating at the bottom:** with the header's "Switch floating at the bottom" on, the BOAT | BRIDGE pill leaves
the menu and floats at the bottom centre of the screen, on phones too, in the page side's colours with a shadow. The
footer gets room underneath so it's never covered. Copy for Figma shows it at the bottom of the first screen. A line
above it ("Line above the switch", such as "by way of") sits right over the pill as plain text, with no card
behind it, inverting whatever is under it as the page scrolls, a playing film included: white on black, black on white,
other colours as their opposites (in a Figma copy, which can't blend, it's in the side's text colour).

**Drop-down menu:** with the header's Menu set to "A drop-down from an arrow by the name", the name stays as it is,
a link to the home page, and an arrow beside it opens a card under it: both sides' pages in two columns, each under
the side's name, which links to that side's home page, with the line above the switch ("by way of") small and italic
over it. Pressing the arrow opens it (no hover); following a link, Escape, a click outside or focus leaving closes it.
In the middle layouts the arrow hangs off the name's end, so the name stays centred. It's the only menu, on phones
too: no other menu, Menu button or floating switch. "A drop-down from the name itself" opens the same card from the name: the whole name
(emblem and all) is the button, with a small arrow after it, and no longer links to the home page, so it suits a
landing that is the home page.

**Line under the header:** the header's "Line underneath" (on unless turned off) draws a thin line along its bottom;
turn it off for a header with nothing under it, such as one over a photo.

**Links to a section:** a link to a section of the page it's on (`/boat#films` on /boat, or `#films`) scrolls there
smoothly instead of jumping, landing just under a header that stays at the top; one to the page itself scrolls up to
its top. A Menu it was in closes, focus moves to the section (so the keyboard and screen readers carry on from there),
and the address shows the section, so Back returns. With reduced motion it jumps. A link to a section of another page
opens that page at the section.

**Changing pages:** the Site setting "Changing pages" set to Glitch makes any link to another of the site's pages
(the menus, the name, the switch, the footer, a page's own links) glitch like the BRIDGE emblem: red and cyan ghosts
pull apart from the type and scan lines cross the page, the pages cross-fade (a view transition, where the browser has
them), and the other page's ghosts wobble back into place, in under a second. The offsets ease, so nothing flashes.
The other page opens at its top, or at the section a link points to; switching between the two sides opens the other
where the visitor last left it (its top the first time). Links to files, such as a PDF, just open. It plays in the
editor's Preview too. With reduced motion the page just changes, still opening where it was left.

**Header links or Menu button:** a header shows its links while they fit beside the name, and its Menu button once
they would run into the name or past the edge, at whatever width that is for its name, layout and links (checked
again as the window changes size, a font arrives, the name shrinks at the top, or the wording changes). Before the
page's script has run, narrow screens (960px and under) get the Menu button.

**Header staying at the top:** with the header's "Stays at the top" on, it stays at the top of the screen as the page
scrolls. Over the next section it's clear at the top, and once the page moves it takes its own colours: a background,
its text colour in place of the white or black from the photo, and its line unless that's off. With the name big in
the middle, the name shrinks to a slim bar (over no photo, a space holds the header's full height so the page doesn't
move as it shrinks). Links to a section land just under it. "Clear until the page scrolls" does the same for a header
over no photo: clear at the top with its text black or white from the page under it, its colours once the page
scrolls, and its place held so it covers nothing. Back at the top it's clear and full size again. Pick its colours
with the header's colour set. With "Menu once past the first section" on, the menu waits until the page has scrolled
past its first section (such as a photo gate that lists the pages itself), then fades in; the menu "Each side's pages,
without the names" puts the first side's pages at one end and the second's at the other with the name in the middle.
"In the dark colours" gives the header's background and the floating switch the dark colours of its colour set (the
page's unless it picks one), like the footer.

**Header over a photo:** each part of a header set "Over the next section" (the name, each menu, the Menu button) gets
white or black text, whichever reads better on the photo right under it. The browser reads the photo once it loads, so
it's white until then (and for a photo from another site that doesn't allow reading it); it's measured again when the
window or header changes size, when a photo fades in or out (such as a side's photo on the photo gate), when the page
under it changes (another page, or sections edited) and once a page transition such as the glitch between the sides is
over. Copy for Figma waits for photos, so copies get the same colours.

Blocks: header (name on the left, in the middle, or big in the middle as a masthead), split, photo gate (one full-screen photo with both sides over it as the choice; pointing at a side fades in its own photo; a lead-in such as "by way of" over lowercase names makes the choice a phrase, under a header with the full name and no menu; it can be the whole landing, one screen that fills exactly what the screen shows, with the social links and footer note in a small line along its bottom under a deeper shade; each side's pages can wait in a drop menu by its name, opened by the arrow beside it, or by pointing with a mouse, above the name), sailing intro (the emblem rides the swell over the page until a click, scroll or eight seconds, then settles, flips like a coin and opens onto the page), plain landing (the name, one line, a link to each side and the email), name with callouts (one screen of type: the name across it, sized to fill the width, a line such as "By way of" over it in spaced italics, a link at each corner, the first side's on the left and the second's on the right, each with a thin line pointing to the name, and a small link in the top corner; a few words can stand in place of the name, such as "Off the chart" under "Page not found" on a page-not-found page; on a phone the links sit under the name in two columns; or as a chart, the name over a photo that fills the screen, lighter (a light print, stippled say, reads best), with faint drafting lines over it, a globe round the name with a compass's ticks in the colour set's accent and perspective lines meeting on a horizon under the links in its second accent, and a thin frame with small crosshairs on its corners, animated if wanted (the lines draw themselves in as the page opens, within about 3 seconds, then the globe keeps turning, with a button to pause it; still for visitors who ask for less motion, and in Figma copies), and interactive if wanted (a plotting cursor follows the mouse with its bearing and distance from the globe's middle, the perspective lines' meeting point follows it along the horizon, dragging, with a finger too, turns the globe, and each link has a place on the globe that it turns to face, marked and named, while the link is pointed at or reached with the keyboard, its callout's line running from the link to that place and following it round, and clicking a link can carry on from its place into the page it opens, about a second in all, finishing over that page with a crosshair on the section the link goes to: an iris (the place's ring opens onto the page), a dive (the chart zooms into the place), a meridian sweep (the place's meridian splits and wipes across) or a route out (a dashed course runs off the link's side and the view pans after it), in the editor's Preview too, not for visitors who ask for less motion), and scrolled through if wanted (one link at a time: the first screen is the name alone, then the screen stays put while scrolling turns the globe from place to place in the links' order, each link showing with its line and place and a card opening beside the place, on the far side from the link so it never covers the link or its line, with its photo, name, a line and an Open link that plays the journey, the name fading back meanwhile; the corner links go to their cards, and tabbing to a card scrolls to it; card to card without the turning for visitors who ask for less motion, and the first screen alone in a Figma copy; or scrolled through to the page's own sections, the corner links going to sections further down the page: the chart then stays behind the whole page as the background of every section (they lose their own, a band in the accent's or the dark colour included, their words in the text and accent colours of the colour set's first side, black and blue in Day say, whatever side they're on, quieter words included; a section given a colour set of its own takes that set's), and the sections are held still over it, nothing moving with the scrolling but the drawing: each fills the middle of the screen, or, beside the globe, the half on its link's side while the globe moves over to the other half (a phone always fills the screen); for each, a screen of the chart alone while the globe turns and tips (north kept up) to bring its link's place to the same spot every time, high on its face where the top links' places face the viewer, and marks it (the links themselves don't show, and the name gives way all the way), then it's drawn in as the chart's own lines are, a line in the chart's ink drawing across it and sweeping down it, uncovering it, its headings, paragraphs and items written in left to right one after another and a line drawing out from its heading to its place on the globe; a list too long for the screen shows as many whole rows as fit and pages through the rest in the same place, the page showing written out (the last first) and the next written in; then it's drawn out the same way backwards, the last of them (the footer) staying; a section reached with the keyboard, or by a link to it, is scrolled to where it's shown in full; for visitors who ask for less motion and while editing the sections lie down the page over the chart instead, the globe turning and tipping to each as it comes up the screen; in a Figma copy every screen it plays, one under the other: the name over the chart, then each section a screen tall (more if it's longer) with its words in the middle, or on its half beside the globe, over its own copy of the photo and the chart in their frame, the globe turned and tipped to bring its link's place to the spot, marked, with the line drawn in full from its heading to it, and the footer last, the globe as the section before left it); the lines are drawn to a 5:3 picture, so over a 5:3 photo they keep their places on it at any size; or on a TV, loose, messy graphics on an old screen, dark whatever the colour set: the photo on it in a few tones of a colour under a fine checker, dithered, with scanlines, dark corners and a faint reflection over it all; the name narrower, big, lowercase and glowing white with a touch of a videotape's red and cyan, in a plain sans with Arial's widths (Arimo), the links lowercase in parentheses, the line over the name, the hint and the cards' numbers in an early terminal's font (VT323), a row of pixel glyphs (• * ° + ·) under the name and a few strewn about; each link's preview photo a cut-out in the screen's margins on its side, a print with a white edge, taped up and tilted, with a pixel sparkle pinned to the edge facing its link and a loose, hand-drawn line from the link to the pin (on a phone the cut-outs sit small in the corners, without lines); animated if wanted (the screen switches on, the name tunes in, the cut-outs are stuck up one by one and the lines draw in, within about 2 seconds, then the cut-outs drift, the glyphs twinkle, a faint band rolls down the glass and the lines boil, redrawn a few times a second; paused by the button, still for visitors who ask for less motion and in Figma copies); interactive if wanted (pointing at a link, or reaching it with the keyboard, brings its photo forward, straightened and grown, the others dimmed; a mouse or pen leaves a trail of glyphs; the cut-outs can be dragged about, not while editing; and clicking a link can bring its photo forward, then play a journey from its pin: the tape's (the landing jolts and splits into red and cyan as tracking lines roll in, then roll down over the next page as it comes in, about a second in all) or any of the chart's); and scrolled through if wanted, as the chart is: to the cards, each link's photo coming forward to the middle, grown, with its card beside it (which has no photo of its own), or to the sections, always filling the screen (never beside), each section's photo coming forward as it's reached and a line drawing from its heading to the pin; in a Figma copy every screen it plays, as the chart's: the name, then each section a screen tall (more if it's longer) over its own copy of the screen, its link's photo forward, the others dimmed, and the line drawn in full from its heading to the photo's pin, the footer last with the photos at rest; the photos upright in a Figma copy, which can't keep a tilt; or as a web page, a page as a browser shows one unstyled, white whatever the colour set: the name big and lowercase in Helvetica, its lines close, everything else in Times at one size, the links blue and underlined (purple once visited, red while pressed), each link's preview photo as it is in the screen's margins, square-cornered, unframed and straight, with a thin straight black line from its link to its edge, no photo behind the name, and no glow or glyphs; animated if wanted (the photos load in from the top a band at a time, one after another, as a slow connection brought images in, then the lines draw in, all within about 2 seconds, then nothing moves, so there's no pause button); interactive if wanted (pointing at a link, or reaching it with the keyboard, brings its photo forward and turns its line blue, the photos can be dragged about, and clicking a link can play a page load: a browser's blue loading bar runs along the top as the landing goes blank, then the next page loads in from the top a band at a time, under a second in all); and scrolled through as the TV is, to the cards or to the sections, which are then unstyled too: white, in Times, black, their links and buttons blue and underlined, nothing rounded or in capitals, and the line drawing each in the blue of a loading bar; a Figma copy gets every screen it plays as the TV's does, each section on white, with the links' underlines), emblem door, feature stack, mosaic (with a panel for each side among the stories if wanted: "by way of BOAT" on the left of a row of two near the top and "by way of BRIDGE" on the right of one further down, each in its side's colours with its tagline and pages, linking to its home page; they count as tiles, so the pattern runs on through them, and a tile left alone in a row of two at the end takes the whole row), mosaic by side (a half per side under a split hero, with rows across both), lead story, showcase, marketplace (limited drops, each released with a film or an event: closed between drops, as one darkened photo filling the screen (or in a frame, a margin of the page around it, or filling half beside the words, which keep the page's colours) with "We'll be back soon.", the next drop's date in New York with a countdown to it that a button pauses, an email sign-up and an "Enter password" early-access field, neither connected yet, or with the photo removed, the
same words plainly in the page's colours, a section rather than a whole screen, the message smaller; open, each drop newest first with its campaign photo, name, what it came out with and a link, then its products, each with a second photo shown when pointed at and tagged when limited or sold out, not linked yet; as a store, the drop's photo staying beside a grid of its products in small capitals, or as an artist page, the photo across the screen with the drop's name over it, in lowercase), cover story (with the photo behind the words, chart lines can be drawn over it, as over a film hero, the globe turning with a button to pause it at the bottom right), cards (also as a list with no photos, like an archive, as big names with one photo beside them, as a numbered index, one monospace line a card, [ 001 ] TITLE [ K ] DETAILS, the line pointed at a bar in the accent colour with the photo, or the whole card as in the newsstand, beside it, or as a newsstand, the grid with a filter button for each kicker, two rows of cards a page by default (one to four, or all of them), with a menu of pages under the grid when there are more: Previous, the pages' numbers and Next, in the filters' type, the page showing underlined, saying the page to screen readers, and back up to the grid's top if it's gone off the screen; a filter pages through just the cards it shows), statement (its eyebrow the section's heading, or the page's for a page that opens with it, such as Page not found; over a background photo, darkened, in white; and as a hero, filling the first screen under a header laid over it, the words centred and smaller so a few sentences fit; and with chart lines behind the words, as over a film hero, the globe turning with a button to pause it), page
title, photo, video (with an optional heading and a link beside it, such as the channel; or as a hero, filling the first screen with the film playing muted and looping behind its heading and caption, darkened, once the player says it's playing, over a poster that's zoomed the same (to crop a black frame) and shows alone with reduced motion, data saving, while editing and in Copy for Figma; Play opens the film with sound in a dialog, and a button pauses the film behind unless it's turned off, which fails WCAG 2.2.2; with chart lines over the film, the cartography landing's globe, ticks, perspective lines, frame and corner marks in white over it, under the words, drawn in as the page opens, then the globe turning, stopped by the same button (then "Pause motion"), and the perspective lines' meeting point following the pointer), gallery (under a heading if wanted, such as Behind the scenes; and each photo can open larger over the page, whole, with Previous and Next or the arrow keys round them all and Close or Escape, not while editing), text, quote, facts, steps, big links (or a compact list in small type, such as a film's channels; a link left empty shows marked Link to come without leading anywhere; the site's social links from Site settings can follow the block's own; and links can open in a new window, with an arrow up and out, saying so to screen readers), call to action, inquiry form, glitch emblem (the emblem in 3D: it tilts toward the cursor, spins when dragged, and glitches in red and cyan on a click or tap and on fast moves, and settles back to the plain emblem when left alone; still with reduced motion and in Copy for Figma; optionally over a background photo, darkened, the emblem white over it, and with words of its own, an eyebrow, a statement and a button, below or beside it, to make one hero section; and it can become the header's emblem, which the header leaves out while it shows in the page and glitches in, sliding from the left, once it's scrolled away behind the header, and back out when it's back in view), mockup note (a magenta FPO tag saying where motion, 3D or interaction would go) and footer (one band, or a
half per side with or without a bar under it; a lead-in such as "by way of" can go over each side's name, and the taglines can be left out).
A demo site can show every block in every style; client sites spread the same blocks into their schemas.

## Pages

The top bar's **Pages** opens every page of the site: open one, tick several to copy for Figma (shift-click ticks a range;
**Select live pages** ticks just the pages on the site, one an address, without their options), and, on a site with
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

**On the site, in development, archived:** the Pages window lists a site's pages in three groups. **On the site**
are the pages the site builds. **In development** (`development: true` in `content.json`) are pages being worked on:
they open in the editor, its Preview and Copy for Figma, but `pageList` and `pageForPath` skip them, so the site
doesn't build them (they 404). **Archived** (`archived: true`) pages are kept with their name, address and sections,
folded away under the rest, to open, put back or delete. Tick pages (on the site or in development) to **Put on
site**, move **To development** or **Archive**; each row has the same. Pages move up and down within their group, with
their options. At least one page stays on the site, and the open page's panel says when it's in development or
archived.

**Options:** pages that share an address are one page's options, other versions of it to try: the one on the site
and those in development or archived (folded away under it), e.g. ten designs of `/about`. They share the page's
name (`label`); each has its own option name (`option` in `content.json`, e.g. "Chapters"). **Add option** on a page's
row adds one in development, starting from any of its versions or blank. **Put on site** on an option swaps it with
the one on the site, which becomes an option in development (named as it was), so it can go back. Renaming a page or
giving it another address does the same for its options; an option can be renamed on its own. A page's options
appear under its row in the Pages window and in the **Option** menu beside the page menu. In Preview a link to the
page opens the option of it last opened, so a landing's links can be seen going to one option of another page. Frames
copied for Figma are named with the option ("About · Chapters · Desktop"). A new page goes at an address no page has
(in development or on the site); a page in development at an address the site doesn't have is a new page, which can
have options of its own. `pageList(schema, content, { withDevelopment: true, withArchived: true })` lists every
version, marked `development` or `archived` and with its `option`; `pageOptions(entries)` groups them by address;
`pageName(entry)` gives "About · Chapters"; `pageForPath(schema, content, path, { withDevelopment: true })` falls back
to a page in development; `findPage` finds any page; `pageGroup(page)` says `"site"`, `"development"` or
`"archived"`.

**Copying names:** each row in the Pages window, in every group, has a copy button for that page's name and
address ("BOAT · Home 6 (/boat)"), which turns to a tick once copied; **Copy names** copies the ticked pages
the same way, one a line, e.g. to mention in a prompt. Both work whether or not the pages are editable.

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
- **Zoom**, beside the screen sizes: **Fit** shows the page at the width it's copied for Figma at (1440px for
  Desktop, 820 for Tablet, 390 for Phone), scaled down to fit the space (the menu says how far, "Fit (58%)"), so a
  narrow window still shows the desktop layout. **75%, 50%, 25%** zoom out as the browser does: the page's screen
  grows, so more of the page shows and a full-screen section still fills what shows; on Desktop the page fills the
  space at a wider layout. The zoom is remembered between visits. Editing works at any zoom.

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
`mask-image` fades, shadows, pseudo-elements, canvases and other sites' iframes (video embeds) don't carry over. A part
drawn on a canvas (a 3D scene, say) can show a picture of it instead while `<html>` has `data-se-mode="capture"`; until
the picture is in place it marks itself `data-se-busy`, and the capture waits for it (up to 15 seconds).

**Only in Figma copies.** Any section can be ticked **Only in Figma copies** in its panel, for notes that go with a
page but aren't part of it, such as a storyboard of motion it will have. The site leaves it out, and so does the
preview; while editing it shows below the page, after a dashed divider (the outline tags it "Only in Figma"). Copy
for Figma captures the page, then those sections on their own, and pastes them as one frame: the page's frame on
top and theirs below it ("…, only in Figma · Desktop"), 200px apart. Several pages copied together each keep their
own below them. In content.json the section carries `"figmaOnly": true`; it survives normalizing, copying a page
and Export / Import.

A headless Chromium renders `/edit/canvas?capture` with the draft, and
[dom-to-svg](https://github.com/sourcegraph/dom-to-svg) turns it into SVG. Every font face the page's text uses is loaded before
the page is measured, since Figma sets the text in the real fonts (a page laid out in a fallback face would paste at
other widths). Figma has no word spacing, so in text spaced out with `word-spacing` each word is placed on its own. Figma also
sets each line from where it starts, at its own widths; a block can ask (`--se-figma-anchor: on` in its CSS, as the
name with callouts does) for its centred lines to be placed by their middle and right-set ones by their end, so they
stay centred or flush right whatever width Figma gives them. Text strokes (`-webkit-text-stroke`) carry over too: one drawn
under the letters (`paint-order: stroke`), a ring of the page's colour round type over a photo, say, becomes a stroked copy
of the text beneath it, since Figma draws a text's stroke over its fill. The site needs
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
