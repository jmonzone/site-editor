import Link from "next/link";
import { field, item } from "../../markers.js";
import type { Props, Side, Site } from "../schema.js";
import { Brand, sideAttr } from "../ui.js";
import HeaderDrop from "./HeaderDrop.js";
import HeaderFit from "./HeaderFit.js";
import HeaderStick from "./HeaderStick.js";
import HeaderTone from "./HeaderTone.js";
import SideToggle from "./SideToggle.js";

const SIDES: Side[] = ["a", "b"];

function Pages({ site, side, className, label }: { site: Site; side: Side; className?: string; label?: string }) {
  return (
    <ul className={className} aria-label={label}>
      {site.sides[side].links.map((page, i) => (
        <li key={i} {...item(`site:sides.${side}.links`, i)}>
          <a href={page.href} {...field("label")}>
            {page.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The switch between the sides, as a pill: this side's name filled in. */
function Switch({ site, current, label = true }: { site: Site; current: Side; label?: boolean }) {
  return (
    <ul className="t-switch" aria-label={label ? "Sides" : undefined}>
      {SIDES.map((side) => (
        <li key={side}>
          <a href={site.sides[side].href} aria-current={side === current ? "true" : undefined} {...field(`site:sides.${side}.label`)}>
            {site.sides[side].label}
          </a>
        </li>
      ))}
    </ul>
  );
}

/**
 * The menu: both sides with their pages (with or without the sides' names), or a switch between sides followed by
 * this side's pages. The switch is left out when the header has the side toggle instead, or floats it at the bottom.
 */
function Menu({ site, mode, current, pill = true }: { site: Site; mode: string; current: Side; pill?: boolean }) {
  if (mode === "section") {
    return (
      <>
        {pill && <Switch site={site} current={current} />}
        <Pages site={site} side={current} className="t-menu-pages" />
      </>
    );
  }
  // Without the names, each side's list is still named for screen readers.
  const names = mode !== "pages";
  return (
    <ul className="t-menu">
      {SIDES.map((side) => (
        <li key={side} className="t-menu-group" data-type={side}>
          {names && (
            <a className="t-menu-label" href={site.sides[side].href} {...field(`site:sides.${side}.label`)}>
              {site.sides[side].label}
            </a>
          )}
          <Pages site={site} side={side} className="t-menu-pages" label={names ? undefined : site.sides[side].label} />
        </li>
      ))}
    </ul>
  );
}

export default function Header({ data, site }: Props<"header">) {
  const current: Side = data.side === "b" ? "b" : "a";
  const toggle = data.toggle === "side" || data.toggle === "neither" ? data.toggle : null;
  const toggleSide = (side: Side) => ({ label: site.sides[side].label, href: site.sides[side].href, marker: field(`site:sides.${side}.label`) });
  // Both sides' pages in a card dropping from an arrow by the name, the only menu (on phones too) and the switch.
  const drop = data.menu === "drop" || data.menu === "dropName";
  const listed = data.menu !== "none" && !drop;
  const float = data.floatSwitch && !toggle && !drop;
  // A menu that waits for the page to scroll past its first section needs a header that stays at the top.
  const later = data.sticky && data.menuLater && listed;
  // Clear with its text black or white from what's under it: over the next section, or (staying at the top) at the
  // top of the page until it scrolls. Both are styled as data-overlay.
  const clear = data.overlay || (data.sticky && data.clearTop);
  // Staying at the top but not over the next section, it floats when it can shrink (the name big in the middle) or
  // is clear at the top, and a space holds its place in the page.
  const space = data.sticky && !data.overlay && (data.layout === "big" || data.clearTop);
  return (
    <>
      <header
        className="t-header"
        data-menu={data.menu}
        data-layout={data.layout}
        data-overlay={clear || undefined}
        data-sticky={data.sticky || undefined}
        data-menu-later={later || undefined}
        data-line={data.line ? undefined : "none"}
        data-dark={data.dark || undefined}
        data-toggle={toggle ?? undefined}
        {...sideAttr(data.side, data.colors)}
      >
        {drop ? (
          <HeaderDrop
            sides={{ a: site.sides.a, b: site.sides.b }}
            lead={data.floatLead ?? ""}
            name={site.name}
            brand={<Brand name={site.name} emblem={site.emblem} />}
            from={data.menu === "dropName" ? "name" : "arrow"}
          />
        ) : (
          <Link className="t-header-brand" href="/">
            <Brand name={site.name} emblem={site.emblem} />
          </Link>
        )}
        {/* Outside the menus, so it shows on phones too. */}
        {toggle && <SideToggle at={toggle === "neither" ? "neither" : current} sides={{ a: toggleSide("a"), b: toggleSide("b") }} />}
        {/* With no menu, the page itself links to the pages, as the photo gate can. */}
        {listed && (
          <>
            <nav className="t-header-nav" aria-label="Main">
              <Menu site={site} mode={data.menu} current={current} pill={!toggle && !float} />
            </nav>
            <details className="t-header-mobile">
              <summary>Menu</summary>
              <nav aria-label="Main">
                <Menu site={site} mode="sides" current={current} />
              </nav>
            </details>
          </>
        )}
        {/* The links while they fit beside the name, else the Menu button. */}
        {listed && <HeaderFit />}
        {/* Over a photo: white or black text for each part, from the photo under it. */}
        {clear && <HeaderTone />}
        {/* Staying at the top: over a photo, its own background once the page scrolls; a menu that waits, shown past the first section. */}
        {data.sticky && (clear || later || space) && <HeaderStick />}
      </header>
      {space && <div className="t-header-space" aria-hidden="true" />}
      {/* Outside the header, so it keeps this side's colours over any section rather than the header's over a photo. */}
      {float && (
        <nav className="t-float-switch" aria-label="Sides" data-dark={data.dark || undefined} {...sideAttr(data.side, data.colors)}>
          {data.floatLead && (
            <p className="t-float-lead" {...field("floatLead")}>
              {data.floatLead}
            </p>
          )}
          <Switch site={site} current={current} label={false} />
        </nav>
      )}
    </>
  );
}
