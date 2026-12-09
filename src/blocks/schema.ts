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
 * which its sections use unless they pick their own.
 */
export const templatePageFields = {
  colors: f.pick({
    from: "colorSets",
    label: "Colours",
    none: "The first colour set",
    help: "The colour set for the whole page; any section can pick its own. The sets are in Site settings.",
  }),
};

const link = f.object({
  label: f.text({ label: "Label", default: "Link" }),
  href: f.url({ label: "Link" }),
});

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
            { value: "section", label: "Switch sides, then this side's pages" },
          ],
          { label: "Menu", default: "sides" },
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
        overlay: f.boolean({ label: "Over the next section", help: "Transparent, for a page that opens with a photo." }),
        layout: f.select(
          [
            { value: "left", label: "Name on the left" },
            { value: "center", label: "Name in the middle" },
          ],
          { label: "Layout", default: "left", help: "In the middle, the menus sit either side of the name." },
        ),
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
          ],
          { label: "Layout", default: "grid" },
        ),
        overlay: f.boolean({ label: "Text on the photo" }),
        columns: f.select(["2", "3", "4"], { label: "Columns", default: "3" }),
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
        eyebrow: f.optional(f.text({ label: "Eyebrow" })),
        text: f.textarea({ label: "Statement", default: "A sentence about who you are and what you make." }),
        button: f.optional(link),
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
        size: f.select(
          [
            { value: "small", label: "Small (200px)" },
            { value: "medium", label: "Medium (320px)" },
            { value: "large", label: "Large (440px)" },
          ],
          {
            label: "Size",
            default: "medium",
            help: "It tilts in 3D toward the cursor, spins when dragged, glitches when clicked or tapped and now and then on its own. Still when motion is reduced.",
          },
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
        items: f.list(
          f.object({ label: f.text({ label: "Label", default: "Page" }), text: f.optional(f.text({ label: "Text" })), href: f.url({ label: "Link" }) }),
          { label: "Links", itemLabel: "Link", labelField: "label" },
        ),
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
