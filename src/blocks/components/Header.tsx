import Link from "next/link";
import { field, item } from "../../markers.js";
import type { Props, Side, Site } from "../schema.js";
import { Brand, sideAttr } from "../ui.js";
import SideToggle from "./SideToggle.js";

const SIDES: Side[] = ["a", "b"];

function Pages({ site, side, className }: { site: Site; side: Side; className?: string }) {
  return (
    <ul className={className}>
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

/**
 * The menu: both sides with their pages, or a switch between sides followed by this side's pages. The switch is
 * left out when the header has the side toggle instead.
 */
function Menu({ site, mode, current, pill = true }: { site: Site; mode: string; current: Side; pill?: boolean }) {
  if (mode === "section") {
    return (
      <>
        {pill && (
          <ul className="t-switch" aria-label="Sides">
            {SIDES.map((side) => (
              <li key={side}>
                <a href={site.sides[side].href} aria-current={side === current ? "true" : undefined} {...field(`site:sides.${side}.label`)}>
                  {site.sides[side].label}
                </a>
              </li>
            ))}
          </ul>
        )}
        <Pages site={site} side={current} className="t-menu-pages" />
      </>
    );
  }
  return (
    <ul className="t-menu">
      {SIDES.map((side) => (
        <li key={side} className="t-menu-group" data-type={side}>
          <a className="t-menu-label" href={site.sides[side].href} {...field(`site:sides.${side}.label`)}>
            {site.sides[side].label}
          </a>
          <Pages site={site} side={side} className="t-menu-pages" />
        </li>
      ))}
    </ul>
  );
}

export default function Header({ data, site }: Props<"header">) {
  const current: Side = data.side === "b" ? "b" : "a";
  const toggle = data.toggle === "side" || data.toggle === "neither" ? data.toggle : null;
  const toggleSide = (side: Side) => ({ label: site.sides[side].label, href: site.sides[side].href, marker: field(`site:sides.${side}.label`) });
  return (
    <header
      className="t-header"
      data-menu={data.menu}
      data-layout={data.layout}
      data-overlay={data.overlay || undefined}
      data-toggle={toggle ?? undefined}
      {...sideAttr(data.side, data.colors)}
    >
      {/* Over a photo: a dark scrim behind the white text, a real element so Copy for Figma keeps it. */}
      {data.overlay && <span className="t-header-scrim" aria-hidden="true" />}
      <Link className="t-header-brand" href="/">
        <Brand name={site.name} emblem={site.emblem} />
      </Link>
      {/* Outside the menus, so it shows on phones too. */}
      {toggle && <SideToggle at={toggle === "neither" ? "neither" : current} sides={{ a: toggleSide("a"), b: toggleSide("b") }} />}
      <nav className="t-header-nav" aria-label="Main">
        <Menu site={site} mode={data.menu} current={current} pill={!toggle} />
      </nav>
      <details className="t-header-mobile">
        <summary>Menu</summary>
        <nav aria-label="Main">
          <Menu site={site} mode="sides" current={current} />
        </nav>
      </details>
    </header>
  );
}
