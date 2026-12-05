import Link from "next/link";
import { connection } from "next/server";
import { isListening, listSites, loadSchema, SITES_DIR } from "@/lib/sites";

export default async function Home() {
  await connection();
  const sites = await Promise.all(
    (await listSites()).map(async (site) => {
      const [name, up] = await Promise.all([
        loadSchema(site).then(
          (schema) => schema.name,
          () => site.id,
        ),
        isListening(site.port),
      ]);
      return { ...site, name, up };
    }),
  );

  return (
    <main className="se-page st-page">
      <p className="se-eyebrow">Site Editor</p>
      <h1 className="st-title">Sites</h1>
      {sites.length === 0 ? (
        <p className="st-note">
          No sites found in <code>{SITES_DIR}</code>. A site shows up here when it depends on @jmonzone/site-editor and has
          lib/schema.ts and app/edit/canvas/page.tsx. Set SITES_DIR in studio/.env.local to look somewhere else.
        </p>
      ) : (
        <ul className="st-sites">
          {sites.map((site) => (
            <li key={site.id} className="st-site">
              <div className="st-site-text">
                <p className="st-site-name">{site.name}</p>
                <p className="st-site-meta">
                  <span className="st-dot" data-up={site.up || undefined} />
                  {site.up ? "Running" : "Stopped"} at {site.url} · {site.id}
                </p>
              </div>
              <Link className="se-button se-button-primary" href={`/${site.id}`}>
                Edit
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="st-note">Opening a site starts its dev server if it isn&rsquo;t running. Saving writes its content.json; commit and push from the site&rsquo;s folder to deploy.</p>
    </main>
  );
}
