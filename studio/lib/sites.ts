import { execFile, spawn, type ChildProcess } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, promises as fs } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { readEnv, type EditorEnv } from "@jmonzone/site-editor/server";
import type { SiteDef } from "@jmonzone/site-editor";

/**
 * The sites Site Editor can open: every project next to this repo (or in SITES_DIR) that uses
 * @jmonzone/site-editor and has a schema and a canvas page. Nothing about them is written down here, so this
 * public repo names no clients.
 */

const run = promisify(execFile);

/** The folder holding the site projects. `npm run studio` runs from studio/, so the default is this repo's parent. */
export const SITES_DIR = path.resolve(process.env.SITES_DIR ?? path.join(process.cwd(), "..", ".."));

const SCHEMA_FILE = "lib/schema.ts";
const CANVAS_FILE = "app/edit/canvas/page.tsx";
const CANVAS_PATH = "/edit/canvas";

export interface Site {
  /** The project's folder name, which is also its address in Site Editor. */
  id: string;
  dir: string;
  /** The port from its dev script's `-p`. */
  port: number;
  url: string;
  canvasUrl: string;
}

async function readSite(id: string): Promise<Site | null> {
  const dir = path.join(SITES_DIR, id);
  let pkg: { name?: string; scripts?: Record<string, string>; dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
  try {
    pkg = JSON.parse(await fs.readFile(path.join(dir, "package.json"), "utf8"));
  } catch {
    return null;
  }
  if (pkg.name === "@jmonzone/site-editor" || !{ ...pkg.dependencies, ...pkg.devDependencies }["@jmonzone/site-editor"]) return null;
  if (!existsSync(path.join(dir, SCHEMA_FILE)) || !existsSync(path.join(dir, CANVAS_FILE))) return null;
  const port = Number(/(?:-p|--port)[=\s]+(\d+)/.exec(pkg.scripts?.dev ?? "")?.[1] ?? 3000);
  const url = `http://localhost:${port}`;
  return { id, dir, port, url, canvasUrl: `${url}${CANVAS_PATH}` };
}

export async function listSites(): Promise<Site[]> {
  const entries = await fs.readdir(SITES_DIR, { withFileTypes: true }).catch(() => []);
  const sites = await Promise.all(entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith(".")).map((entry) => readSite(entry.name)));
  return sites.filter((site): site is Site => site !== null).sort((a, b) => a.id.localeCompare(b.id));
}

export async function getSite(id: string): Promise<Site | null> {
  return /^[\w-][\w.-]*$/.test(id) ? readSite(id) : null;
}

/** Site Editor only runs locally: content is read from and saved to each site's folder, never GitHub. */
export const studioEnv = (): EditorEnv => ({ ...readEnv(), github: null });

// ---------------------------------------------------------------------------
// Schemas: the site's own lib/schema.ts, run by Node (which strips the types) in the site's folder, so it
// resolves the site's copy of the package. A schema is plain data, so it comes back as JSON.
// ---------------------------------------------------------------------------

const LOADER = "const m = await import(process.argv[1]); process.stdout.write(JSON.stringify(m.schema ?? m.default));";
const schemas = new Map<string, { stamp: string; schema: SiteDef }>();

/**
 * When a site's schema last changed: its own file, or its copy of the package, whose blocks and fields it's built
 * from. A reinstall or rebuild makes a new dist folder, so a new block option shows up without touching the site.
 */
async function schemaStamp(site: Site, file: string) {
  const [own, pkg] = await Promise.all([
    fs.stat(file),
    fs.stat(path.join(site.dir, "node_modules", "@jmonzone", "site-editor", "dist")).catch(() => null),
  ]);
  return `${own.mtimeMs}:${pkg?.ctimeMs ?? 0}`;
}

export async function loadSchema(site: Site): Promise<SiteDef> {
  const file = path.join(site.dir, SCHEMA_FILE);
  const stamp = await schemaStamp(site, file);
  const cached = schemas.get(file);
  if (cached?.stamp === stamp) return cached.schema;
  const { stdout } = await run(
    process.execPath,
    ["--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", LOADER, pathToFileURL(file).href],
    { cwd: site.dir, env: childEnv(), timeout: 20_000 },
  );
  const schema = JSON.parse(stdout) as SiteDef;
  if (!schema?.blocks || !schema.pages) throw new Error(`${SCHEMA_FILE} doesn't export a schema made with defineSite.`);
  schemas.set(file, { stamp, schema });
  return schema;
}

// ---------------------------------------------------------------------------
// Dev servers. The canvas is the site's own page, so its dev server has to be running. Site Editor starts it
// when it isn't, as a child process: Ctrl-C on Site Editor stops them all.
// ---------------------------------------------------------------------------

export interface DevServer {
  child: ChildProcess;
  log: string;
  /** Exit code once it has stopped. */
  exited: number | null;
}

const servers: Map<string, DevServer> = ((globalThis as { __siteEditorServers?: Map<string, DevServer> }).__siteEditorServers ??= new Map());

/** Without Site Editor's own Next.js settings, which would confuse the site's. */
function childEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^(__NEXT|NEXT_|TURBOPACK|npm_)/.test(key) || key === "NODE_ENV" || key === "PORT") delete env[key];
  }
  return env;
}

export function isListening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: "localhost" });
    const done = (up: boolean) => {
      socket.destroy();
      resolve(up);
    };
    socket.setTimeout(1000);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

/** The dev server Site Editor started for a site, starting it if there's none. One that stopped stays stopped unless `restart`. */
export function devServer(site: Site, { restart = false } = {}): DevServer {
  const existing = servers.get(site.id);
  if (existing && (existing.exited === null || !restart)) return existing;

  const log = path.join(tmpdir(), "site-editor", `${site.id}.log`);
  mkdirSync(path.dirname(log), { recursive: true });
  const out = openSync(log, "w");
  const child = spawn("npm", ["run", "dev"], { cwd: site.dir, env: childEnv(), stdio: ["ignore", out, out] });
  closeSync(out);
  const server: DevServer = { child, log, exited: null };
  child.once("exit", (code) => {
    server.exited = code ?? 1;
  });
  child.once("error", () => {
    server.exited = 1;
  });
  servers.set(site.id, server);
  return server;
}

export async function logTail(file: string, lines = 30): Promise<string> {
  const text = await fs.readFile(file, "utf8").catch(() => "");
  return text.trimEnd().split("\n").slice(-lines).join("\n");
}
