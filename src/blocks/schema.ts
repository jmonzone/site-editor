import { block, defineSite, f, type BlockProps, type SiteData } from "../schema.js";

/**
 * The shared template blocks: generic, modular blocks for a site with two sides (e.g. a magazine and a studio),
 * plus the site settings they read: the two sides, the theme (palette, colours, fonts) and the style. A site
 * spreads them into its own schema with its brand's defaults:
 *
 *   defineSite({ name, site: { ...templateSite({ palette, colors, fonts }) }, blocks: { ...templateBlocks }, pages,
 *     pageFields: { ...templatePageFields } })
 *
 * This file is plain data, so Node can load a site's schema without React. The components are in
 * "@jmonzone/site-editor/blocks/components", the styles in "@jmonzone/site-editor/blocks.css".
 */

const side = f.select(
  [
    { value: "inherit", label: "The page's side" },
    { value: "a", label: "First side" },
    { value: "b", label: "Second side" },
  ],
  { label: "Side", default: "inherit", help: "Which side's colours and type this section uses, when the look gives each side its own." },
);

/** A section's colour set; the page's (its header's) unless it picks one. */
const colors = f.pick({
  from: "colorSets",
  label: "Colours",
  none: "The page's colours",
  help: "Which colour set this section uses. The sets are in Site settings.",
});

/**
 * The fields every page has, for `defineSite({ pageFields: { ...templatePageFields } })`: the page's colour set,
 * which its sections use unless they pick their own, and whether the cartography landing's chart carries on over it.
 */
export const templatePageFields = {
  colors: f.pick({
    from: "colorSets",
    label: "Colours",
    none: "The first colour set",
    help: "The colour set for the whole page; any section can pick its own. The sets are in Site settings.",
  }),
  chart: f.boolean({
    label: "Chart lines",
    help: "Carries the cartography landing's chart on over the page: a plotting cursor follows the mouse, reading where it is as a latitude (down the page) and a longitude (across it), and a graduated line along the top of each section, with its latitude, draws itself in as it comes into view. Still for visitors who ask for less motion. A film hero can have the chart's globe too (Chart lines over the film).",
  }),
};

const link = f.object({
  label: f.text({ label: "Label", default: "Link" }),
  href: f.url({ label: "Link" }),
});

/** One of the name-with-callouts block's links, at a corner, with a line pointing from it to the name. */
const callout = (corner: string, label: string) =>
  f.optional(
    f.object(
      {
        label: f.text({ label: "Label", default: label }),
        href: f.url({ label: "Link" }),
        text: f.optional(f.text({ label: "Preview line (scrolled through)", help: "On the link's card, under its name, when the chart is scrolled through." })),
        image: f.optional(f.image({ label: "Preview photo (scrolled through; the TV's or web page's cut-out)", help: "At the top of the link's card, when the chart is scrolled through. On a TV or a web page, the link's cut-out in the screen's margin, which comes forward as its photo." })),
      },
      { label: corner },
    ),
  );

const credits = f.list(
  f.object({ role: f.text({ label: "Role", default: "Text" }), name: f.text({ label: "Name", default: "Name" }) }),
  { label: "Credits", itemLabel: "Credit", labelField: "role", help: "Who made it: Text, Photos, Film…" },
);

const destination = (example: string) =>
  f.object(
    {
      label: f.text({ label: "Name", default: example }),
      tagline: f.optional(f.text({ label: "Tagline" })),
      href: f.url({ label: "Home page" }),
      image: f.image({ label: "Photo", help: "Fills this side's half of a split." }),
      focus: f.select(
        [
          { value: "top", label: "Top" },
          { value: "upper", label: "Upper third" },
          { value: "center", label: "Centre" },
          { value: "lower", label: "Lower third" },
          { value: "bottom", label: "Bottom" },
        ],
        { label: "Photo focus", default: "center", help: "The part of the photo to keep when a narrow screen crops it, e.g. Top for a face near the top." },
      ),
      links: f.list(link, { label: "Pages", itemLabel: "Page", labelField: "label" }),
    },
    { label: example },
  );

export type ColorRole =
  | "background"
  | "text"
  | "accent"
  | "accentText"
  | "secondBackground"
  | "secondText"
  | "secondAccent"
  | "secondAccentText"
  | "dark"
  | "onDark";
export type FontRole = "headings" | "text" | "labels" | "secondHeadings";
export type Style = "moods" | "duo" | "classic" | "cinema" | "zine" | "journal";

export interface ColorSetDefaults {
  name: string;
  /** This set's colours, by name. */
  palette: readonly { name: string; color: string }[];
  /** Which of its palette's colours each role uses; roles left out start as the first set's. */
  colors?: Partial<Record<ColorRole, string>>;
}

export interface TemplateDefaults {
  /** The brand's colours, by name: the first colour set's palette. */
  palette?: readonly { name: string; color: string }[];
  /** Which palette colour each role starts as, in the first colour set. */
  colors?: Partial<Record<ColorRole, string>>;
  /** The first colour set's name. Default "Main". */
  colorsName?: string;
  /** More colour sets after the first. Pages pick one in their settings, sections can pick their own. */
  colorSets?: readonly ColorSetDefaults[];
  /** Fonts from FONTS. `secondHeadings` gives the second side's headings their own; "" (the default) is the same. */
  fonts?: Partial<Record<FontRole, string>>;
  style?: Style;
  /** For styles that give each side its own type: "a" or "b" gives both sides that side's. Default "", each its own. */
  sameType?: "" | "a" | "b";
  /** How one page changes to another: "" loads it, "glitch" glitches it in. Default "". */
  pageTransition?: "" | "glitch";
  name?: string;
}

const NEUTRAL_PALETTE = [
  { name: "Ink", color: "#141414" },
  { name: "Paper", color: "#f7f5f0" },
  { name: "Signal", color: "#ff4d1c" },
  { name: "Night", color: "#101a2c" },
];

const NEUTRAL_COLORS: Record<ColorRole, string> = {
  background: "Paper",
  text: "Ink",
  accent: "Signal",
  accentText: "Ink",
  secondBackground: "Night",
  secondText: "Paper",
  secondAccent: "Signal",
  secondAccentText: "Paper",
  dark: "Ink",
  onDark: "Paper",
};

const ROLES: { role: ColorRole; label: string; help?: string }[] = [
  { role: "background", label: "Background" },
  { role: "text", label: "Text" },
  { role: "accent", label: "Accent", help: "Buttons, calls to action and rules." },
  { role: "accentText", label: "Small accent text", help: "Kickers and labels: keep it readable on the background." },
  { role: "secondBackground", label: "Second side background" },
  { role: "secondText", label: "Second side text" },
  { role: "secondAccent", label: "Second side accent" },
  { role: "secondAccentText", label: "Second side small accent text" },
  { role: "dark", label: "Dark", help: "Footers and the space behind photos." },
  { role: "onDark", label: "Text on dark" },
];

/** The site settings the template blocks read, starting from a brand's defaults. */
export function templateSite(defaults: TemplateDefaults = {}) {
  const colors = { ...NEUTRAL_COLORS, ...defaults.colors };
  const palette = defaults.palette ?? NEUTRAL_PALETTE;
  const swatch = (role: ColorRole) => {
    const entry = ROLES.find((candidate) => candidate.role === role)!;
    return f.swatch({ label: entry.label, help: entry.help, default: colors[role] });
  };
  const fonts = { headings: "Fraunces", text: "Inter", labels: "Inter", secondHeadings: "", ...defaults.fonts };
  const name = defaults.name ?? "Studio";
  return {
    name: f.text({ label: "Site name", default: name }),
    meta: f.object(
      {
        title: f.text({ label: "Browser tab title", default: name }),
        description: f.textarea({ label: "Description" }),
      },
      { label: "Search and sharing" },
    ),
    colorSets: f.list(
      f.object({
        name: f.text({ label: "Name", default: "New colours" }),
        palette: f.palette(palette),
        colors: f.object(
          {
            background: swatch("background"),
            text: swatch("text"),
            accent: swatch("accent"),
            accentText: swatch("accentText"),
            secondBackground: swatch("secondBackground"),
            secondText: swatch("secondText"),
            secondAccent: swatch("secondAccent"),
            secondAccentText: swatch("secondAccentText"),
            dark: swatch("dark"),
            onDark: swatch("onDark"),
          },
          { label: "Colours", help: "Each picks a colour from this set's palette. Only some styles give the second side its own colours." },
        ),
      }),
      {
        label: "Colour sets",
        itemLabel: "Colour set",
        labelField: "name",
        help: "Each set has its own palette and picks a colour for each role. Pages use the first set unless their header picks another, and any section can pick its own.",
        default: [
          { name: defaults.colorsName ?? "Main", palette, colors },
          ...(defaults.colorSets ?? []).map((set) => ({ name: set.name, palette: set.palette, colors: { ...colors, ...set.colors } })),
        ],
      },
    ),
    fonts: f.object(
      {
        headings: f.font({ label: "Headings", default: fonts.headings }),
        text: f.font({ label: "Text", default: fonts.text }),
        labels: f.font({ label: "Labels", default: fonts.labels, help: "Menus, kickers, buttons and credits." }),
        secondHeadings: f.font({
          label: "Second side's headings",
          default: fonts.secondHeadings,
          none: "Same as headings",
          help: "A font of its own for the second side's headings and titles, e.g. a modern sans beside a classic serif.",
        }),
      },
      { label: "Fonts" },
    ),
    look: f.select(
      [
        { value: "moods", label: "One brand, two moods" },
        { value: "duo", label: "Two looks" },
        { value: "classic", label: "Classic" },
        { value: "cinema", label: "Cinema" },
        { value: "zine", label: "Zine" },
        { value: "journal", label: "Journal" },
      ],
      {
        label: "Style",
        default: defaults.style ?? "moods",
        help: "The shape of the type and layout, in the theme's fonts and colours. One brand, two moods: heavy capitals on the first side, calm on the second. Two looks: each side its own shape. Classic: spaced serif capitals. Cinema: tight and large. Zine: tracked capitals, headlines on photos. Journal: capitals over bold subheads.",
      },
    ),
    sameType: f.select(
      [
        { value: "", label: "Each side its own" },
        { value: "a", label: "Both like the first side" },
        { value: "b", label: "Both like the second side" },
      ],
      {
        label: "Type on both sides",
        default: defaults.sameType ?? "",
        help: "For the styles that give each side its own type (One brand, two moods; Two looks): keep that, or give both sides one side's weight, capitals and sizes. Each side keeps its own colours.",
      },
    ),
    pageTransition: f.select(
      [
        { value: "", label: "Just load" },
        { value: "glitch", label: "Glitch" },
      ],
      {
        label: "Changing pages",
        default: defaults.pageTransition ?? "",
        help: "Going to another page by any link (the menus, the name, the switch, the footer). Glitch is like the BRIDGE emblem's: red and cyan ghosts pull apart from the type and scan lines cross the page, the pages cross-fade, and the ghosts settle, in under a second, without flashing. Switching between the two sides opens the other where it was last left. With reduced motion the page just changes.",
      },
    ),
    emblem: f.optional(f.image({ label: "Emblem", help: "A light mark for dark backgrounds." })),
    sides: f.object({ a: destination("First side"), b: destination("Second side") }, { label: "The two sides" }),
    social: f.list(link, { label: "Social links", itemLabel: "Link", labelField: "label", help: "Shown in the footer." }),
    footerNote: f.text({ label: "Footer note", default: `© ${name}` }),
  };
}

/** The template blocks, for a site's `blocks`. */
export const templateBlocks = {
    header: block({
      label: "Header",
      fields: {
        side,
        colors,
        menu: f.select(
          [
            { value: "sides", label: "A menu for each side" },
            { value: "pages", label: "Each side's pages, without the names" },
            { value: "section", label: "Switch sides, then this side's pages" },
            { value: "drop", label: "A drop-down from an arrow by the name" },
            { value: "dropName", label: "A drop-down from the name itself" },
            { value: "none", label: "None, just the name" },
          ],
          {
            label: "Menu",
            default: "sides",
            help: "A drop-down: the name still links to the home page, and an arrow beside it opens a card with both sides' pages in two columns, each under the side's name (with the line above the switch, e.g. \"by way of\", small over it) linking to that side's home page. On phones too, in place of the Menu button. From the name itself: pressing the name (a small arrow after it) opens the same card, and the name no longer links to the home page, so it suits a landing that is the home page. None leaves the pages to the page itself, such as the photo gate's lists under each side.",
          },
        ),
        toggle: f.select(
          [
            { value: "off", label: "None" },
            { value: "side", label: "On, at this side" },
            { value: "neither", label: "On, at neither side" },
          ],
          {
            label: "Side toggle",
            default: "off",
            help: "A sliding switch between the two sides, on phones too; flipping it wipes over to the other side's page. On a page of neither side, such as a landing, the knob waits in the middle. It replaces the menu's switch.",
          },
        ),
        floatSwitch: f.boolean({
          label: "Switch floating at the bottom",
          help: "The switch between the two sides floats at the bottom centre of the screen, on phones too, instead of sitting in the menu. Not with the side toggle, or with the drop-down menu (it holds both sides).",
        }),
        floatLead: f.text({
          label: "Line above the switch",
          help: "A short line right above the floating switch, or over each side's name in the drop-down menu, e.g. \"by way of\", so it reads as a phrase. Empty for none.",
        }),
        overlay: f.boolean({ label: "Over the next section", help: "Transparent, for a page that opens with a photo. Each part of it turns white or black, whichever reads better on the photo under it." }),
        sticky: f.boolean({
          label: "Stays at the top",
          help: "The header stays at the top of the screen as the page scrolls. Over the next section, it's clear at the top and takes its colours (a background) once the page moves.",
        }),
        clearTop: f.boolean({
          label: "Clear until the page scrolls",
          help: "With the header staying at the top: clear at the top of the page, its text black or white from what's under it, and its own colours (a background) once the page scrolls. Like a header over the next section, without covering it.",
        }),
        menuLater: f.boolean({
          label: "Menu once past the first section",
          help: "The menu waits until the page scrolls past its first section, such as a photo gate that lists the pages itself, then fades in. With the header staying at the top.",
        }),
        layout: f.select(
          [
            { value: "left", label: "Name on the left" },
            { value: "center", label: "Name in the middle" },
            { value: "big", label: "Name big in the middle" },
          ],
          { label: "Layout", default: "left", help: "In the middle, the menus sit either side of the name. Big makes the name the masthead, for a page that opens with a photo." },
        ),
        line: f.boolean({ label: "Line underneath", default: true, help: "A thin line along the bottom of the header. Off for a header with nothing under it, such as one over a photo." }),
        dark: f.boolean({
          label: "In the dark colours",
          help: "The header's background and the floating switch take the dark colours of its colour set (the page's, unless it picks one), like the footer: e.g. blue with white.",
        }),
      },
    }),
    stack: block({
      label: "Feature stack",
      fields: {
        side,
        colors,
        items: f.list(
          f.object({
            image: f.image({ label: "Photo" }),
            title: f.text({ label: "Title", default: "Title", help: "Set huge and cropped by the next feature, so keep it short." }),
            kicker: f.optional(f.text({ label: "Kicker" })),
            button: f.optional(link),
          }),
          { label: "Features", itemLabel: "Feature", labelField: "title" },
        ),
      },
    }),
    mosaic: block({
      label: "Mosaic",
      labelField: "heading",
      fields: {
        side,
        colors,
        heading: f.optional(f.text({ label: "Heading", default: "Latest" })),
        more: f.optional(link),
        pattern: f.select(
          [
            { value: "wide-pairs", label: "One wide, then two" },
            { value: "pairs", label: "Two by two" },
            { value: "wide", label: "All wide" },
          ],
          { label: "Pattern", default: "wide-pairs" },
        ),
        align: f.select(
          [
            { value: "right", label: "Right" },
            { value: "left", label: "Left" },
            { value: "center", label: "Centred" },
          ],
          { label: "Text", default: "right" },
        ),
        items: f.list(
          f.object({
            image: f.image({ label: "Photo" }),
            kicker: f.optional(f.text({ label: "Kicker" })),
            title: f.text({ label: "Title", default: "Story title" }),
            text: f.optional(f.textarea({ label: "Standfirst" })),
            href: f.optional(f.url({ label: "Link" })),
          }),
          { label: "Stories", itemLabel: "Story", labelField: "title" },
        ),
        panels: f.boolean({
          label: "Each side's panel",
          help: "A panel for each side among the stories, each beside a story in a row of two: the first side's on the left near the top, the second's on the right further down. In that side's colours, its name, tagline and pages from Site settings (The two sides), linking to its home page. They count as tiles, so the pattern runs on through them.",
        }),
        panelLead: f.text({ label: "Panels' lead-in", help: "A short line above each side's name in its panel, e.g. \"by way of\". Empty for none." }),
        panelLowercase: f.boolean({ label: "Panels' names in lowercase", help: "Shows the names from Site settings in lowercase in the panels, e.g. boat for BOAT." }),
      },
    }),
    sideMosaic: block({
      label: "Mosaic by side",
      fields: {
        colors,
        pattern: f.select(
          [
            { value: "column", label: "A column per side" },
            { value: "mosaic", label: "A small mosaic per side" },
          ],
          { label: "Pattern", default: "column", help: "A small mosaic puts one photo across the half, then two side by side." },
        ),
        align: f.select(
          [
            { value: "right", label: "Right" },
            { value: "left", label: "Left" },
            { value: "center", label: "Centred" },
          ],
          { label: "Text", default: "right" },
        ),
        first: f.object(
          { heading: f.optional(f.text({ label: "Heading", default: "Latest" })), more: f.optional(link) },
          { label: "First side" },
        ),
        second: f.object(
          { heading: f.optional(f.text({ label: "Heading", default: "Latest" })), more: f.optional(link) },
          { label: "Second side" },
        ),
        items: f.list(
          f.object({
            side: f.select(
              [
                { value: "a", label: "First side" },
                { value: "b", label: "Second side" },
                { value: "both", label: "Across both" },
              ],
              { label: "Side", default: "a", help: "Across both: a row the width of the page, between the columns." },
            ),
            image: f.image({ label: "Photo" }),
            kicker: f.optional(f.text({ label: "Kicker" })),
            title: f.text({ label: "Title", default: "Story title" }),
            text: f.optional(f.textarea({ label: "Standfirst" })),
            href: f.optional(f.url({ label: "Link" })),
          }),
          { label: "Stories", itemLabel: "Story", labelField: "title" },
        ),
      },
    }),
    lead: block({
      label: "Lead story",
      labelField: "title",
      fields: {
        side,
        colors,
        kicker: f.optional(f.text({ label: "Kicker" })),
        title: f.text({ label: "Title", default: "Story title" }),
        dek: f.optional(f.textarea({ label: "Subheading" })),
        credits,
        image: f.image({ label: "Photo" }),
        href: f.url({ label: "Link" }),
        button: f.optional(f.text({ label: "Button", default: "Continue reading" })),
      },
    }),
    showcase: block({
      label: "Showcase",
      labelField: "title",
      fields: {
        side,
        colors,
        title: f.text({ label: "Title", default: "Market" }),
        items: f.list(
          f.object({
            image: f.image({ label: "Photo" }),
            title: f.optional(f.text({ label: "Name" })),
            meta: f.optional(f.text({ label: "Price" })),
            href: f.optional(f.url({ label: "Link" })),
          }),
          { label: "Products", itemLabel: "Product", labelField: "title", help: "Half sit above the title, half below." },
        ),
        more: f.optional(link),
      },
    }),
    marketplace: block({
      label: "Marketplace",
      labelField: "heading",
      description:
        "Limited drops: closed between them (a photo, or none for a plain version, the next drop's date with a countdown, an email sign-up and an early-access password), or each drop with its products.",
      fields: {
        side,
        colors,
        heading: f.text({ label: "Heading", default: "Marketplace" }),
        status: f.select(
          [
            { value: "closed", label: "Closed: between drops" },
            { value: "open", label: "Open: the drops" },
          ],
          { label: "Status", default: "closed", help: "Flip it when a drop goes out, and back when it's over." },
        ),
        photo: f.optional(
          f.image({
            label: "Photo (closed)",
            help: "Behind or beside the words, as the layout says. Remove it for a plain version in the page's colours, a section rather than a whole screen.",
          }),
        ),
        layout: f.select(
          [
            { value: "screen", label: "Across the screen, the words over it" },
            { value: "framed", label: "In a frame, the words over it" },
            { value: "beside", label: "Beside the words, filling half" },
          ],
          { label: "Photo layout (closed)", default: "screen", help: "Under the words, the photo is darkened so the white type reads over any photo." },
        ),
        message: f.text({ label: "Message (closed)", default: "We'll be back soon." }),
        nextDrop: f.optional(
          f.text({
            label: "Next drop (closed)",
            placeholder: "2027-01-15 12:00",
            help: "The date and time it opens in New York, as 2027-01-15 12:00: shown as \"Fri, Jan 15 · 12:00 PM ET\", with a countdown to it (which can be paused).",
          }),
        ),
        signup: f.optional(
          f.text({ label: "Email sign-up (closed)", default: "Subscribe for first access to our next drop.", help: "The line over the email field. Not connected to a mailing list yet." }),
        ),
        password: f.boolean({
          label: "Early-access password (closed)",
          default: true,
          help: "An \"Enter password\" button opening a password field, for people let in before a drop opens. Not connected yet.",
        }),
        intro: f.optional(f.textarea({ label: "Intro (open)", help: "A line under the heading." })),
        look: f.select(
          [
            { value: "store", label: "Store: each drop's photo beside a grid of its products" },
            { value: "artist", label: "Artist page: each drop's photo across the screen, its name over it, in lowercase" },
          ],
          { label: "Look (open)", default: "store" },
        ),
        drops: f.list(
          f.object({
            title: f.text({ label: "Drop", default: "Drop name" }),
            line: f.optional(f.text({ label: "What it's released with", placeholder: "Released with the film, made with Steady" })),
            image: f.image({ label: "Campaign photo" }),
            link: f.optional(link),
            products: f.list(
              f.object({
                image: f.image({ label: "Photo" }),
                back: f.optional(f.image({ label: "Second photo", help: "Shown when pointed at, such as the back of a tee." })),
                name: f.text({ label: "Name", default: "Product" }),
                price: f.optional(f.text({ label: "Price" })),
                status: f.select(
                  [
                    { value: "available", label: "Available" },
                    { value: "limited", label: "Limited" },
                    { value: "sold", label: "Sold out" },
                  ],
                  { label: "Status", default: "available" },
                ),
              }),
              { label: "Products", itemLabel: "Product", labelField: "name" },
            ),
          }),
          { label: "Drops (open)", itemLabel: "Drop", labelField: "title", help: "Newest first. Products don't link anywhere yet." },
        ),
      },
    }),
    split: block({
      label: "Split",
      fields: {
        height: f.select(
          [
            { value: "screen", label: "Full screen" },
            { value: "tall", label: "Tall" },
            { value: "band", label: "Band" },
          ],
          { label: "Height", default: "screen" },
        ),
        prompt: f.optional(f.text({ label: "Prompt", placeholder: "Choose a side" })),
        showEmblem: f.boolean({ label: "Emblem in the middle", default: true }),
        showLinks: f.boolean({ label: "List each side's pages", default: true }),
        sameTitleSize: f.boolean({
          label: "Both titles the same size",
          help: "Some styles set each side's type at its own size (One brand, two moods makes the first side's bigger).",
        }),
      },
    }),
    gate: block({
      label: "Photo gate",
      description: "One full-screen photo with both sides over it as the choice; pointing at a side shows its own photo.",
      fields: {
        image: f.image({ label: "Photo", help: "One photo for both sides, shown until someone points at a side." }),
        focus: f.select(
          [
            { value: "top", label: "Top" },
            { value: "upper", label: "Upper third" },
            { value: "center", label: "Centre" },
            { value: "lower", label: "Lower third" },
            { value: "bottom", label: "Bottom" },
          ],
          { label: "Photo focus", default: "center", help: "The part of the photo to keep when a narrow screen crops it." },
        ),
        height: f.select(
          [
            { value: "screen", label: "Full screen" },
            { value: "tall", label: "Tall" },
          ],
          { label: "Height", default: "screen" },
        ),
        swap: f.boolean({
          label: "Each side's photo on hover",
          default: true,
          help: "Pointing at a side fades in its photo from Site settings (The two sides).",
        }),
        lead: f.text({
          label: "Lead-in",
          help: "A short line above each side's name, e.g. \"by way of\", so a header with the full name above doesn't just repeat it. Empty for none.",
        }),
        lowercase: f.boolean({ label: "Names in lowercase", help: "Shows the names from Site settings in lowercase here, e.g. boat for BOAT." }),
        titleSize: f.select(
          [
            { value: "large", label: "Large" },
            { value: "medium", label: "Medium" },
          ],
          { label: "Name size", default: "large", help: "Medium lets a big name in the header lead." },
        ),
        showTaglines: f.boolean({ label: "Each side's tagline", default: true, help: "The line under each name, from Site settings (The two sides)." }),
        showLinks: f.boolean({ label: "List each side's pages", help: "Under each name, e.g. with the header's menu set to None." }),
        dropMenu: f.boolean({
          label: "Pages in a drop menu",
          help: "With each side's pages listed: they wait in a menu that the arrow by each name opens, above the name (and pointing at the name, with a mouse), so the gate shows just the two names. The name still goes to the side's home page.",
        }),
        foot: f.boolean({
          label: "Social links and note along the bottom",
          help: "For a landing that's just this one screen, with no footer after it: the photo fills exactly what the screen shows (a phone's too, whatever its Height), with the social links and the footer note from Site settings in a small line along its bottom edge.",
        }),
      },
    }),
    voyage: block({
      label: "Sailing intro",
      description: "A full-screen intro: the emblem rides the swell, then settles, flips like a coin and opens onto the page.",
      fields: {
        side,
        colors,
        prompt: f.optional(f.text({ label: "Prompt", default: "Click or scroll", help: "Under the sea; it also starts the flip." })),
        oncePerVisit: f.boolean({ label: "Only once per visit", help: "Pages opened later in the same visit skip it." }),
      },
    }),
    plain: block({
      label: "Plain landing",
      description: "The whole first screen in type: the name, one line, a link to each side, the email.",
      fields: {
        side,
        colors,
        line: f.textarea({ label: "Line", default: "One sentence on who you are and where you work." }),
        contact: f.optional(link),
        showSocial: f.boolean({ label: "Social links", default: true, help: "From Site settings, beside the email." }),
      },
    }),
    callouts: block({
      label: "Name with callouts",
      description: "The whole first screen: the name across it, a line over it, and a link at each corner with a line pointing to the name.",
      fields: {
        side,
        colors,
        look: f.select(
          [
            { value: "plain", label: "Plain: the name on the page's colours" },
            { value: "chart", label: "Chart: drafting lines over a photo" },
            { value: "tv", label: "TV: photo cut-outs on an old screen" },
            { value: "web", label: "Web page: plain type, blue links, photos as they are" },
          ],
          {
            label: "Look",
            default: "plain",
            help: "Chart puts the photo under the name, lighter, with a thin circle round the name in the colour set's accent, a few perspective lines in its second accent and small marks in the corners. TV shows the photo on an old TV screen, dark, with scanlines; the name narrower, lowercase and glowing; the links in parentheses; and each link's preview photo as a cut-out taped up in the screen's margins, a pixel sparkle pinned to it and a loose line to it from the link, with pixel glyphs about. Web page looks like a page a browser shows unstyled: white, the name big and lowercase in Helvetica, everything else in Times with the links blue and underlined, and each link's preview photo as it is in the margins, a thin straight line to it from the link; no photo behind the name. Scrolled through to the sections, they're unstyled too.",
          },
        ),
        photo: f.optional(
          f.image({
            label: "Photo (chart or TV)",
            help: "Under the lines, filling the screen. A light print (stippled, say) keeps the name easy to read. The lines are drawn to a 5:3 picture: one that shape lines up with them on any screen.",
          }),
        ),
        motion: f.boolean({
          label: "Animate the lines (chart, TV or web page)",
          help: "They draw themselves in as the page opens, then the globe keeps turning, with a button to pause it. On a TV, the screen switches on, the cut-outs are stuck up one by one and then drift, the lines draw in and keep wobbling as if redrawn by hand, and the glyphs twinkle. On a web page, the photos load in from the top a band at a time, one after another, and the lines draw in; then nothing moves. Still for visitors who ask for less motion.",
        }),
        interactive: f.boolean({
          label: "Respond to the pointer (chart, TV or web page)",
          help: "A plotting cursor follows the mouse, reading its bearing and distance from the globe's middle; the perspective lines' meeting point follows it along the horizon; and dragging turns the globe. On a TV, pointing at a link brings its photo forward, the mouse leaves a trail of pixel glyphs, and the cut-outs can be dragged about. On a web page, pointing at a link brings its photo forward and turns its line blue, and the photos can be dragged about.",
        }),
        journey: f.select(
          [
            { value: "", label: "Just open the page" },
            { value: "iris", label: "Iris: the place's ring opens onto the next page" },
            { value: "dive", label: "Dive: the chart zooms into the place" },
            { value: "sweep", label: "Meridian sweep: the place's meridian wipes across" },
            { value: "route", label: "Route out: a course runs off the edge and the view follows" },
            { value: "tape", label: "Tape tracking: tracking lines roll down into the next page (TV)" },
            { value: "load", label: "Page load: a loading bar, then the next page loads in from the top (web page)" },
          ],
          {
            label: "Opening a link (interactive chart, TV or web page)",
            default: "",
            help: "Clicking a link turns the globe to its place, then carries on into the next page, about a second in all, finishing over it with a crosshair on the section the link goes to. Overrides the site's page change for these links. Just opens the page for visitors who ask for less motion.",
          },
        ),
        scroll: f.boolean({
          label: "Scroll through the links (interactive chart, TV or web page)",
          help: "One link at a time: the first screen is the name alone, then scrolling turns the globe from place to place, the links in order, showing each link with its line and place and a card beside it: its photo, its name, a line about it and an Open link (with the journey). The name fades back while a card shows, and a corner link scrolls to its card. The landing is a screen longer for each link, the screen staying put while it's scrolled. Card to card, without the turning, for visitors who ask for less motion; a Figma copy gets the first screen.",
        }),
        scrollTo: f.select(
          [
            { value: "cards", label: "Cards: one beside each link's place" },
            { value: "sections", label: "Sections: each link's section, further down this page" },
          ],
          {
            label: "Scrolling through shows (scrolled through)",
            default: "cards",
            help: "Sections: the chart stays behind the whole page, and each link goes to a section on this page (its link is that section's #id). The sections are held still over the chart and scrolling plays them: a screen of the chart where the globe turns to the next section's place, then the section drawn in, a long list a few items at a time, and drawn out. The links themselves don't show; a line runs from each section's heading to its place. The last section (the footer) stays.",
          },
        ),
        sectionsLayout: f.select(
          [
            { value: "full", label: "Full screen, centred" },
            { value: "beside", label: "Half the screen, beside the globe" },
          ],
          {
            label: "Sections sit (scrolled through to the sections)",
            default: "full",
            help: "Beside the globe: each section takes the half of the screen on its link's side (the first side's on the left), and the globe moves over to the other half. On a phone, every section fills the screen. The TV and web page looks' sections always fill the screen.",
          },
        ),
        lead: f.optional(f.text({ label: "Over the name", default: "By way of", help: "Set in italics, its words spaced out." })),
        name: f.optional(
          f.text({
            label: "Words in place of the name",
            help: "Across the screen instead of the site's name, sized the same way to fill the width, as on a page-not-found page. Keep it to a few words on one line: the page's heading.",
          }),
        ),
        topLeft: callout("Top left (first side)", "Newsstand"),
        bottomLeft: callout("Bottom left (first side)", "Marketplace"),
        topRight: callout("Top right (second side)", "Crew"),
        bottomRight: callout("Bottom right (second side)", "Contact"),
        corner: f.optional(
          f.object(
            {
              label: f.text({ label: "Label", default: "Main Landing Page" }),
              href: f.url({ label: "Link" }),
            },
            { label: "Small link, top right" },
          ),
        ),
      },
    }),
    emblem: block({
      label: "Emblem door",
      fields: {
        upper: f.select(
          [
            { value: "b", label: "Second side" },
            { value: "a", label: "First side" },
          ],
          { label: "Upper half opens", default: "b", help: "The lower half opens the other side." },
        ),
        prompt: f.optional(f.text({ label: "Prompt" })),
      },
    }),
    cover: block({
      label: "Cover story",
      labelField: "title",
      fields: {
        side,
        colors,
        layout: f.select(
          [
            { value: "overlay", label: "Text over the photo" },
            { value: "split", label: "Photo beside the text" },
          ],
          { label: "Layout", default: "overlay" },
        ),
        image: f.image({ label: "Photo" }),
        kicker: f.optional(f.text({ label: "Kicker", default: "Cover story" })),
        title: f.text({ label: "Title", default: "Story title" }),
        dek: f.optional(f.textarea({ label: "Standfirst" })),
        meta: f.optional(f.text({ label: "Byline and date" })),
        href: f.url({ label: "Link" }),
        cta: f.optional(f.text({ label: "Button", default: "Read the story" })),
        chart: f.boolean({
          label: "Chart lines over the photo (text over the photo)",
          help: "The cartography landing's chart over the photo, faint and white: a globe with a compass's ticks, perspective lines meeting on a horizon, and a thin frame with small marks on its corners. They draw themselves in as the page opens, then the globe keeps turning, with a button to pause it; the perspective lines' meeting point follows the pointer. Still for visitors who ask for less motion, and in Figma copies.",
        }),
      },
    }),
    cards: block({
      label: "Cards",
      labelField: "heading",
      fields: {
        side,
        colors,
        heading: f.optional(f.text({ label: "Heading", default: "Latest" })),
        more: f.optional(link),
        style: f.select(
          [
            { value: "story", label: "Stories" },
            { value: "product", label: "Products" },
            { value: "project", label: "Projects" },
            { value: "person", label: "People" },
          ],
          { label: "Kind", default: "story" },
        ),
        layout: f.select(
          [
            { value: "grid", label: "Grid" },
            { value: "rail", label: "Scrolling row" },
            { value: "lead", label: "Grid, first card large" },
            { value: "index", label: "Lead, two cards, then a list" },
            { value: "list", label: "A list, no photos (an archive)" },
            { value: "names", label: "Big names, one photo beside them" },
            { value: "numbered", label: "Numbered index, the photo on hover" },
            { value: "newsstand", label: "Newsstand: a grid with filters" },
          ],
          {
            label: "Layout",
            default: "grid",
            help: "Numbered index: a monospace line a card, [ 001 ] title [ K ] details (K the kicker's first letter); pointing at a line turns it into a bar and shows its photo beside it. Newsstand: the grid with a button for each kicker above it, to show only those cards.",
          },
        ),
        overlay: f.boolean({ label: "Text on the photo" }),
        preview: f.select(
          [
            { value: "photo", label: "The photo" },
            { value: "card", label: "The card, as in the newsstand" },
          ],
          { label: "On hover (numbered index)", default: "photo", help: "What pointing at a line of the numbered index shows beside it: its photo, or its whole card (photo, kicker, title and text)." },
        ),
        columns: f.select(["2", "3", "4"], { label: "Columns", default: "3" }),
        rows: f.select(
          [
            { value: "1", label: "1 row" },
            { value: "2", label: "2 rows" },
            { value: "3", label: "3 rows" },
            { value: "4", label: "4 rows" },
            { value: "all", label: "All the cards" },
          ],
          {
            label: "A page (newsstand)",
            default: "2",
            help: "How many rows of cards the newsstand shows at a time, with a menu of pages under them when there are more: Previous, the pages' numbers and Next. A filter pages through just the cards it shows.",
          },
        ),
        ratio: f.select(
          [
            { value: "landscape", label: "Landscape (3:2)" },
            { value: "portrait", label: "Portrait (4:5)" },
            { value: "square", label: "Square" },
            { value: "poster", label: "Poster (2:3)" },
          ],
          { label: "Photo shape", default: "landscape" },
        ),
        items: f.list(
          f.object({
            image: f.image({ label: "Photo" }),
            kicker: f.optional(f.text({ label: "Kicker", help: "Category, client or badge." })),
            title: f.text({ label: "Title", default: "Card title" }),
            text: f.optional(f.textarea({ label: "Text" })),
            meta: f.optional(f.text({ label: "Details", help: "Date, price, role or tags." })),
            href: f.optional(f.url({ label: "Link" })),
          }),
          { label: "Cards", itemLabel: "Card", labelField: "title" },
        ),
      },
    }),
    statement: block({
      label: "Statement",
      fields: {
        side,
        colors,
        eyebrow: f.optional(f.text({ label: "Eyebrow", help: "The section's heading, small over the statement, such as About us." })),
        pageHeading: f.boolean({
          label: "Eyebrow is the page's heading",
          help: "Makes the eyebrow the page's main heading (h1) rather than its section's, for a page that opens with this statement, such as Page not found. Only one a page.",
        }),
        text: f.textarea({ label: "Statement", default: "A sentence about who you are and what you make." }),
        button: f.optional(link),
        background: f.optional(
          f.image({
            label: "Background photo",
            help: "Fills the section behind the words, darkened so they show white over it whatever the colours. Best a dark photo with little detail behind the middle. Decorative: screen readers skip it.",
          }),
        ),
        hero: f.boolean({
          label: "Fills the first screen",
          help: "For the top of the page: the words in the middle of the screen, under a header laid over it, smaller and centred so a few sentences fit.",
        }),
        chart: f.boolean({
          label: "Chart lines over it",
          help: "The cartography landing's chart behind the words: a globe round them with a compass's ticks, perspective lines meeting on a horizon, and a thin frame with small marks on its corners, white over the photo (in the accent without one). They draw themselves in as the page opens, then the globe keeps turning, with a button to pause it; the perspective lines' meeting point follows the pointer. Still for visitors who ask for less motion, and in Figma copies.",
        }),
      },
    }),
    title: block({
      label: "Page title",
      labelField: "title",
      fields: {
        side,
        colors,
        kicker: f.optional(f.text({ label: "Kicker" })),
        title: f.text({ label: "Title", default: "Page title" }),
        dek: f.optional(f.textarea({ label: "Standfirst" })),
        meta: f.optional(f.text({ label: "Details", help: "Byline and date, or client and year." })),
        credits,
        align: f.select(
          [
            { value: "left", label: "Left" },
            { value: "center", label: "Centred" },
          ],
          { label: "Alignment", default: "left" },
        ),
      },
    }),
    glitch: block({
      label: "Glitch emblem",
      fields: {
        side,
        colors,
        image: f.optional(
          f.image({
            label: "Image",
            help: "Leave empty for the site's emblem. A light, one-colour mark on a transparent background works best: like the emblem, it turns dark on light colours.",
          }),
        ),
        background: f.optional(
          f.image({
            label: "Background photo",
            help: "Fills the block behind the emblem, darkened so the emblem shows white over it whatever the colours. Best a dark photo with little detail behind the middle. Decorative: screen readers skip it.",
          }),
        ),
        size: f.select(
          [
            { value: "small", label: "Small (200px)" },
            { value: "medium", label: "Medium (320px)" },
            { value: "large", label: "Large (440px)" },
          ],
          {
            label: "Size",
            default: "medium",
            help: "It tilts in 3D toward the cursor, spins when dragged, glitches when clicked or tapped or the cursor moves fast, and settles back to the plain emblem when left alone. Still when motion is reduced.",
          },
        ),
        dock: f.boolean({
          label: "Becomes the header's emblem",
          help: "While it shows on screen, the header leaves its emblem out; once it's scrolled away up behind the header, the header's emblem glitches in, and back out when it's scrolled back into view. With the site's emblem (no image of its own), on a page whose header stays at the top. Phones show no emblem in the header.",
        }),
        eyebrow: f.optional(f.text({ label: "Eyebrow" })),
        text: f.optional(
          f.textarea({ label: "Statement", help: "A sentence about who you are and what you make. With words (an eyebrow, a statement or a button), the emblem and they make one hero section." }),
        ),
        button: f.optional(link),
        layout: f.select(
          [
            { value: "below", label: "Text below the emblem" },
            { value: "beside", label: "Text beside the emblem" },
          ],
          { label: "Text", default: "below", help: "Once there's an eyebrow, statement or button. Beside it goes below it on narrow screens." },
        ),
      },
    }),
    figure: block({
      label: "Photo",
      fields: {
        side,
        colors,
        image: f.image({ label: "Photo" }),
        caption: f.optional(f.text({ label: "Caption" })),
        href: f.optional(f.url({ label: "Link", help: "Opens when the photo is clicked, e.g. the article it ran in." })),
        width: f.select(
          [
            { value: "column", label: "Text width" },
            { value: "wide", label: "Wide" },
            { value: "full", label: "Full width" },
          ],
          { label: "Width", default: "wide" },
        ),
      },
    }),
    prose: block({
      label: "Text",
      fields: {
        side,
        colors,
        heading: f.optional(f.text({ label: "Heading" })),
        paragraphs: f.list(f.textarea({ default: "Paragraph" }), { label: "Paragraphs", itemLabel: "Paragraph" }),
        dropCap: f.boolean({ label: "Drop cap" }),
      },
    }),
    quote: block({
      label: "Quote",
      fields: {
        side,
        colors,
        text: f.textarea({ label: "Quote", default: "A line worth repeating." }),
        cite: f.optional(f.text({ label: "Who said it" })),
      },
    }),
    facts: block({
      label: "Facts",
      fields: {
        side,
        colors,
        heading: f.optional(f.text({ label: "Heading" })),
        style: f.select(
          [
            { value: "details", label: "Details row" },
            { value: "numbers", label: "Big numbers" },
          ],
          { label: "Style", default: "details" },
        ),
        items: f.list(
          f.object({ value: f.text({ label: "Value", default: "Value" }), label: f.text({ label: "Label", default: "Label" }) }),
          { label: "Facts", itemLabel: "Fact", labelField: "label" },
        ),
      },
    }),
    steps: block({
      label: "Steps",
      labelField: "heading",
      fields: {
        side,
        colors,
        heading: f.text({ label: "Heading", default: "How it works" }),
        intro: f.optional(f.textarea({ label: "Intro" })),
        items: f.list(
          f.object({ title: f.text({ label: "Title", default: "Step" }), text: f.textarea({ label: "Text" }) }),
          { label: "Steps", itemLabel: "Step", labelField: "title" },
        ),
      },
    }),
    links: block({
      label: "Big links",
      labelField: "heading",
      fields: {
        side,
        colors,
        heading: f.optional(f.text({ label: "Heading" })),
        style: f.select(
          [
            { value: "big", label: "Big: a line each, in large type" },
            { value: "compact", label: "Compact: a list, in small type" },
          ],
          { label: "Style", default: "big", help: "Compact suits a longer list, such as channels." },
        ),
        items: f.list(
          f.object({
            label: f.text({ label: "Label", default: "Page" }),
            text: f.optional(f.text({ label: "Text" })),
            href: f.url({ label: "Link", help: "Leave empty for a link to come: it shows, marked Link to come, without leading anywhere." }),
          }),
          { label: "Links", itemLabel: "Link", labelField: "label" },
        ),
        social: f.boolean({ label: "Then the site's social links", help: "After these, the social links from Site settings, so they stay in step with the footer's." }),
        newWindow: f.boolean({ label: "Open in a new window", help: "For links to other sites. Each shows an arrow up and out and tells screen readers it opens a new window." }),
      },
    }),
    cta: block({
      label: "Call to action",
      labelField: "heading",
      fields: {
        side,
        colors,
        heading: f.text({ label: "Heading", default: "Let's make something" }),
        text: f.optional(f.textarea({ label: "Text" })),
        button: link,
      },
    }),
    form: block({
      label: "Inquiry form",
      labelField: "heading",
      fields: {
        side,
        colors,
        heading: f.text({ label: "Heading", default: "Start a project" }),
        intro: f.optional(f.textarea({ label: "Intro" })),
        budgets: f.list(f.text({ default: "Budget range" }), { label: "Budget options", itemLabel: "Option" }),
        button: f.text({ label: "Button", default: "Send" }),
      },
    }),
    video: block({
      label: "Video",
      labelField: "title",
      fields: {
        side,
        colors,
        // No defaults, so videos saved before these existed get empty ones, which don't show.
        heading: f.optional(f.text({ label: "Heading", help: "Above the player, like a section's heading." })),
        more: f.optional(
          f.object(
            { label: f.text({ label: "Label" }), href: f.url({ label: "Link" }) },
            { label: "Link beside the heading", help: "Such as the channel. Shows once it has a label and a link." },
          ),
        ),
        title: f.text({ label: "Title", default: "Video", help: "Read out by screen readers and shown while it loads." }),
        url: f.url({ label: "YouTube or Vimeo link", help: "Leave empty for a placeholder frame." }),
        caption: f.optional(f.text({ label: "Caption" })),
        width: f.select(
          [
            { value: "column", label: "Text width" },
            { value: "wide", label: "Wide" },
            { value: "full", label: "Full width" },
          ],
          { label: "Width", default: "wide" },
        ),
        hero: f.boolean({
          label: "As a hero",
          help: "Fills the first screen: the film plays muted and looping behind the heading and the caption (in large type), darkened, with Play (the film with sound, over the page) and the link beside it. Its poster shows until the film is playing, and in its place with reduced motion, while editing and in Copy for Figma. A button pauses the film behind, unless it's turned off (Pause button).",
        }),
        poster: f.optional(
          f.image({
            label: "Poster",
            help: "As a hero: a still of the film for behind the heading until it plays. Best a frame from the film at its size, so it carries on into it. Leave empty for YouTube's own. Decorative: screen readers skip it.",
          }),
        ),
        zoom: f.select(
          [
            { value: "1", label: "Whole frame" },
            { value: "1.25", label: "125%" },
            { value: "1.5", label: "150%" },
          ],
          { label: "Zoom behind the heading", default: "1", help: "As a hero: closer in, for a film framed in black or with bars, so it fills the screen without them. The poster is zoomed the same." },
        ),
        pause: f.boolean({
          label: "Pause button",
          default: true,
          help: "As a hero: a button that stops the film behind, once it's playing. Without it the film behind can't be stopped on the page, which fails WCAG 2.2.2 (Pause, Stop, Hide) for a film that moves for more than five seconds.",
        }),
        chart: f.boolean({
          label: "Chart lines over the film (hero)",
          help: "As a hero: the cartography landing's chart over the film, faint and white: a globe round the caption with a compass's ticks, perspective lines meeting on a horizon, and a thin frame with small marks on its corners. They draw themselves in as the page opens, then the globe keeps turning, stopped by the pause button (Pause motion, then); the perspective lines' meeting point follows the pointer. Still for visitors who ask for less motion, and in Figma copies.",
        }),
      },
    }),
    note: block({
      label: "Mockup note",
      labelField: "text",
      fields: {
        kind: f.select(["Motion", "3D", "Interaction"], { label: "Kind", default: "Motion" }),
        text: f.text({
          label: "Note",
          default: "What would move here, and how",
          help: "A magenta tag under the section above, for placement only (FPO): where motion, 3D or interaction would go. Delete it for the real site.",
        }),
      },
    }),
    gallery: block({
      label: "Gallery",
      fields: {
        side,
        colors,
        layout: f.select(
          [
            { value: "grid", label: "Grid" },
            { value: "row", label: "Scrolling row" },
          ],
          { label: "Layout", default: "grid" },
        ),
        columns: f.select(["2", "3", "4"], { label: "Columns", default: "3" }),
        ratio: f.select(
          [
            { value: "square", label: "Square" },
            { value: "landscape", label: "Landscape (3:2)" },
            { value: "portrait", label: "Portrait (4:5)" },
            { value: "natural", label: "As shot" },
          ],
          { label: "Photo shape", default: "square" },
        ),
        heading: f.optional(f.text({ label: "Heading", help: "Over the photos, such as Behind the scenes." })),
        enlarge: f.boolean({
          label: "Open each photo larger",
          help: "A click or tap on a photo shows it whole, as large as fits, over the page, with Previous and Next (or the arrow keys) to go through the rest, and Close (or Escape).",
        }),
        images: f.list(f.image({ label: "Photo" }), { label: "Photos", itemLabel: "Photo" }),
      },
    }),
    footer: block({
      label: "Footer",
      fields: {
        side,
        colors,
        layout: f.select(
          [
            { value: "band", label: "One band" },
            { value: "halves-bar", label: "A half per side, then a bar" },
            { value: "halves", label: "A half per side" },
          ],
          {
            label: "Layout",
            default: "band",
            help: "One band in the dark colour, or a half per side in that side's colours, like the split hero. The bar holds the name, social links and note; without it they go in the halves.",
          },
        ),
        lead: f.text({ label: "Lead-in", help: "A short line over each side's name, e.g. \"by way of\", as on the photo gate. Empty for none." }),
        showTaglines: f.boolean({ label: "Each side's tagline", default: true, help: "The line under each side's name, from Site settings (The two sides)." }),
        wordmark: f.boolean({ label: "Giant name at the bottom" }),
      },
    }),
};

// Either kind of site uses these blocks: pages in its schema, or editable pages in its content.
const templateSchema = defineSite({
  name: "Templates",
  site: templateSite(),
  blocks: templateBlocks,
  pages: {},
  editablePages: false as boolean,
  pageFields: templatePageFields,
});

export type Schema = typeof templateSchema;
export type Site = SiteData<Schema>;
export type Props<T extends keyof Schema["blocks"] & string> = BlockProps<Schema, T>;
export type Side = "a" | "b";
