import { notFound } from "next/navigation";
import { connection } from "next/server";
import { EditorShell } from "@jmonzone/site-editor/client";
import { loadEditorContent } from "@jmonzone/site-editor/server";
import { devServer, getSite, isListening, loadSchema, logTail, studioEnv } from "@/lib/sites";
import { Starting } from "./Starting";

type Props = { params: Promise<{ site: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SitePage({ params, searchParams }: Props) {
  await connection();
  const site = await getSite((await params).site);
  if (!site) notFound();

  if (!(await isListening(site.port))) {
    const server = devServer(site, { restart: "restart" in (await searchParams) });
    if (server.exited === null) return <Starting id={site.id} url={site.url} />;
    return (
      <Problem title={`${site.id}'s dev server stopped`} href={`/${site.id}?restart`} action="Start it again">
        <p>
          It exited with code {server.exited}. The end of its log ({server.log}):
        </p>
        <pre className="st-log">{await logTail(server.log)}</pre>
      </Problem>
    );
  }

  let schema;
  try {
    schema = await loadSchema(site);
  } catch (error) {
    return (
      <Problem title={`Couldn't read ${site.id}'s schema`} href={`/${site.id}`} action="Try again">
        <pre className="st-log">{(error as Error).message}</pre>
      </Problem>
    );
  }

  const { content, sha } = await loadEditorContent(schema, studioEnv(), site.dir);
  const mode = (await searchParams).mode === "preview" ? "preview" : "edit";
  return (
    <EditorShell
      site={schema}
      initialContent={content}
      initialSha={sha}
      email="local"
      storage="local"
      apiPath={`/api/sites/${site.id}`}
      canvasPath={site.canvasUrl}
      siteUrl={site.url}
      home={{ href: "/", label: "All sites" }}
      canCapture
      initialMode={mode}
    />
  );
}

function Problem({ title, href, action, children }: { title: string; href: string; action: string; children: React.ReactNode }) {
  return (
    <main className="se-page st-page">
      <p className="se-eyebrow">Site Editor</p>
      <h1 className="st-title">{title}</h1>
      {children}
      <a className="se-button se-button-primary" href={href}>
        {action}
      </a>{" "}
      <a className="se-button se-button-quiet" href="/">
        All sites
      </a>
    </main>
  );
}
