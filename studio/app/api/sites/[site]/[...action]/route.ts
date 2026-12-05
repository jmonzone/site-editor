import { createEditorRoutes } from "@jmonzone/site-editor/server";
import { getSite, loadSchema, studioEnv } from "@/lib/sites";

type Context = { params: Promise<{ site: string }> };

/** The editor's API for one site, reading and saving that site's folder. */
async function routesFor(context: Context) {
  const site = await getSite((await context.params).site);
  if (!site) return null;
  return createEditorRoutes(await loadSchema(site), {
    apiPath: `/api/sites/${site.id}`,
    editPath: `/${site.id}`,
    root: site.dir,
    canvasUrl: site.canvasUrl,
    env: studioEnv,
  });
}

const notFound = () => Response.json({ error: "No such site." }, { status: 404 });

export async function GET(request: Request, context: Context) {
  return (await routesFor(context))?.GET(request) ?? notFound();
}

export async function POST(request: Request, context: Context) {
  return (await routesFor(context))?.POST(request) ?? notFound();
}
