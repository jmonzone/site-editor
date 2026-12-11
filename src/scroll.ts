/**
 * Going to a section of the page a link is on: the same for the site (see SectionLinks) and the editor's Preview
 * (see EditorCanvas), so both scroll the same way.
 */

/**
 * The section of this page a link goes to, by id ("" for the page's top: a link to the page itself), or null for a
 * link that leaves the page (another page, another site, or this page with another query).
 */
export function sectionTarget(link: URL, here: URL): string | null {
  if (link.origin !== here.origin || link.pathname !== here.pathname || link.search !== here.search) return null;
  if (!link.hash || link.hash === "#") return "";
  try {
    return decodeURIComponent(link.hash.slice(1));
  } catch {
    return link.hash.slice(1);
  }
}

/**
 * Scrolls to a section of the page (the element with this id), or to its top for "", smoothly unless motion is
 * reduced. It lands under a header that stays at the top (scroll-padding-top, see blocks.css). A menu the link was in
 * (a <details>, such as the header's Menu) closes first. Focus moves to the section, without scrolling again, so the
 * keyboard and screen readers carry on from there as they would after a jump. False, doing nothing, if the page has
 * no such section.
 */
export function scrollToSection(id: string, link?: Element | null): boolean {
  const target = id ? document.getElementById(id) : null;
  if (id && !target) return false;
  const menu = link?.closest("details[open]");
  if (menu instanceof HTMLDetailsElement) menu.open = false;
  const behavior: ScrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  if (!target) {
    window.scrollTo({ top: 0, behavior });
    return true;
  }
  // Focusable for the script only (it stays out of the tab order), as a heading isn't.
  if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior, block: "start" });
  return true;
}
