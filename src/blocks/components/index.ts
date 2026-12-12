import type { BlockComponents } from "../../render.js";
import type { Schema } from "../schema.js";
import Cards from "./Cards.js";
import Cover from "./Cover.js";
import Cta from "./Cta.js";
import Emblem from "./Emblem.js";
import Facts from "./Facts.js";
import Figure from "./Figure.js";
import Footer from "./Footer.js";
import Form from "./Form.js";
import Gallery from "./Gallery.js";
import Gate from "./Gate.js";
import GlitchEmblem from "./GlitchEmblem.js";
import Header from "./Header.js";
import Lead from "./Lead.js";
import Marketplace from "./Marketplace.js";
import Links from "./Links.js";
import Mosaic from "./Mosaic.js";
import Note from "./Note.js";
import Callouts from "./Callouts.js";
import Plain from "./Plain.js";
import SideMosaic from "./SideMosaic.js";
import Prose from "./Prose.js";
import Quote from "./Quote.js";
import Showcase from "./Showcase.js";
import Split from "./Split.js";
import Stack from "./Stack.js";
import Statement from "./Statement.js";
import Steps from "./Steps.js";
import Title from "./Title.js";
import Video from "./Video.js";
import Voyage from "./Voyage.js";

/** The component for each template block, for a site's block map (spread it, then add the site's own). */
export const templateComponents: BlockComponents<Schema> = {
  header: Header,
  split: Split,
  gate: Gate,
  voyage: Voyage,
  plain: Plain,
  callouts: Callouts,
  emblem: Emblem,
  glitch: GlitchEmblem,
  stack: Stack,
  mosaic: Mosaic,
  note: Note,
  sideMosaic: SideMosaic,
  lead: Lead,
  showcase: Showcase,
  marketplace: Marketplace,
  cover: Cover,
  cards: Cards,
  statement: Statement,
  title: Title,
  figure: Figure,
  video: Video,
  gallery: Gallery,
  prose: Prose,
  quote: Quote,
  facts: Facts,
  steps: Steps,
  links: Links,
  cta: Cta,
  form: Form,
  footer: Footer,
};

export { default as TemplateLayout } from "../Layout.js";
export { TemplatePage } from "../Page.js";
