import { isFigmaOnly, isRecord, normalizeContent, optionName, pageList, pageName, pageOptions, type RawContent, type SiteDef } from "../schema.js";
import { boardSvg, capturePage, CaptureError, combineSvgs, frameName } from "./capture.js";

/** The most pages one Copy for Figma takes. */
const MAX_CAPTURE_PAGES = 24;

/** Runs `run` over `items`, at most `limit` at a time, keeping their order. */
async function mapLimit<T, R>(items: readonly T[], limit: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await run(items[index]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
import { sendSignInLink } from "./email.js";
import { isAllowedEmail, readEnv, storageOf, type EditorEnv } from "./env.js";
import { gitBlobSha, preparePublish, RequestError } from "./files.js";
import { commitFiles, EDITOR_TRAILER, listHistory, readFile, type RepoFile } from "./github.js";
import { localHistory, localVersion, readLocal, readPublicFile, writeLocal } from "./local.js";
import {
  createToken,
  LOGIN_TTL_SECONDS,
  readCookie,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  sessionCookie,
  verifyToken,
} from "./session.js";

export interface EditorPaths {
  /** Where the site mounts `createEditorRoutes`, as `app/<apiPath>/[...action]/route.ts`. */
  apiPath: string;
  /** Where the site mounts `createEditorPage`; the canvas lives at `<editPath>/canvas`. */
  editPath: string;
}

export const DEFAULT_PATHS: EditorPaths = { apiPath: "/api/edit", editPath: "/edit" };

export interface EditorRouteOptions extends Partial<EditorPaths> {
  env?: () => EditorEnv;
  /** The folder local mode reads and writes. Defaults to the running project. */
  root?: string;
  /** Absolute URL of the site's canvas when another app serves it. Defaults to `<editPath>/canvas` here. */
  canvasUrl?: string;
}

type Session = { email: string };
type Handler = (request: Request, env: EditorEnv, session: Session) => Promise<Response>;

const ASSET_TYPES: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  avif: "image/avif",
  pdf: "application/pdf",
};

const json = (body: unknown, status = 200, headers?: HeadersInit) => Response.json(body, { status, headers });
const fail = (message: string, status: number) => json({ error: message }, status);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sessionFromRequest(request: Request, env: EditorEnv): Session | null {
  if (env.skipLogin) return { email: "local" };
  if (!env.secret) return null;
  const session = verifyToken(readCookie(request.headers.get("cookie"), SESSION_COOKIE), "session", env.secret);
  return session && isAllowedEmail(env, session.email) ? session : null;
}

/** Rejects cross-site posts. The session cookie is SameSite=Lax too; this is the second lock. */
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    return [request.headers.get("host"), request.headers.get("x-forwarded-host"), new URL(request.url).host].includes(host);
  } catch {
    return false;
  }
}

/**
 * The editor's API, for `app/api/edit/[...action]/route.ts`:
 *
 *   const routes = createEditorRoutes(schema);
 *   export const GET = routes.GET;
 *   export const POST = routes.POST;
 */
export function createEditorRoutes(site: SiteDef, options: EditorRouteOptions = {}) {
  const paths = { ...DEFAULT_PATHS, ...options };
  const getEnv = options.env ?? (() => readEnv());
  const root = options.root ?? process.cwd();
  const loginAttempts = new Map<string, number[]>();

  /** At most 5 sign-in emails per address per 15 minutes, per server instance. */
  function rateLimited(email: string): boolean {
    const now = Date.now();
    const recent = (loginAttempts.get(email) ?? []).filter((time) => now - time < 15 * 60 * 1000);
    recent.push(now);
    loginAttempts.set(email, recent);
    return recent.length > 5;
  }

  async function readCurrent(env: EditorEnv, ref?: string): Promise<RepoFile | null> {
    return storageOf(env) === "github" ? readFile(env.github!, site.contentFile, ref) : readLocal(site.contentFile, root);
  }

  const contentOf = (file: RepoFile | null) => normalizeContent(site, file ? JSON.parse(file.text) : {});

  const conflict = (file: RepoFile | null) =>
    json({ error: "The site changed since you opened the editor.", sha: file?.sha ?? null, content: contentOf(file) }, 409);

  const publicHandlers: Record<string, (request: Request, env: EditorEnv) => Promise<Response>> = {
    "POST login": async (request, env) => {
      const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
      const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
      if (!EMAIL.test(email)) return fail("Enter a valid email address.", 400);
      if (!env.secret) return fail("Sign-in isn't set up on this site yet.", 500);
      if (rateLimited(email)) return fail("Too many sign-in requests. Try again in a few minutes.", 429);
      // Unknown emails get the same answer, so the form doesn't reveal who can edit.
      if (isAllowedEmail(env, email)) {
        const token = createToken("login", email, env.secret, LOGIN_TTL_SECONDS);
        const base = (env.local ? null : env.siteUrl) ?? new URL(request.url).origin;
        const url = `${base.replace(/\/+$/, "")}${paths.apiPath}/verify?token=${token}`;
        if (env.resend) await sendSignInLink({ resend: env.resend, to: email, url, siteName: site.name });
        else if (env.local) console.info(`[site-editor] Sign-in link for ${email}:\n${url}`);
        else return fail("Sign-in emails aren't set up on this site yet.", 500);
      }
      return json({ ok: true });
    },

    "GET verify": async (request, env) => {
      const token = new URL(request.url).searchParams.get("token");
      const login = env.secret ? verifyToken(token, "login", env.secret) : null;
      if (!login || !isAllowedEmail(env, login.email)) {
        return new Response(null, { status: 303, headers: { Location: `${paths.editPath}?error=link` } });
      }
      const session = createToken("session", login.email, env.secret!, SESSION_TTL_SECONDS);
      return new Response(null, {
        status: 303,
        headers: { Location: paths.editPath, "Set-Cookie": sessionCookie(session, !env.local) },
      });
    },

    "POST logout": async (_request, env) => json({ ok: true }, 200, { "Set-Cookie": sessionCookie(null, !env.local) }),
  };

  const privateHandlers: Record<string, Handler> = {
    "POST publish": async (request, env, session) => {
      const body = (await request.json().catch(() => null)) as { baseSha?: unknown } | null;
      const prepared = preparePublish(site, body);
      const baseSha = typeof body?.baseSha === "string" ? body.baseSha : null;
      const message = `Update site content\n\n${EDITOR_TRAILER}${session.email}`;

      if (storageOf(env) === "github") {
        const result = await commitFiles(env.github!, {
          files: prepared.files,
          message,
          expected: { path: site.contentFile, sha: baseSha },
        });
        if ("conflict" in result) return conflict(result.conflict);
        return json({ sha: gitBlobSha(prepared.text), commit: result.commit, content: prepared.content });
      }

      const current = await readLocal(site.contentFile, root);
      if ((current?.sha ?? null) !== baseSha) return conflict(current);
      await writeLocal(prepared.files, root);
      return json({ sha: gitBlobSha(prepared.text), commit: null, content: prepared.content });
    },

    "GET latest": async (_request, env) => {
      const file = await readCurrent(env);
      return json({ sha: file?.sha ?? null, content: contentOf(file) });
    },

    "GET history": async (_request, env) =>
      json({
        entries: storageOf(env) === "github" ? await listHistory(env.github!, site.contentFile) : await localHistory(site.contentFile, root),
      }),

    "GET version": async (request, env) => {
      const sha = new URL(request.url).searchParams.get("sha") ?? "";
      if (!/^[0-9a-f]{7,40}$/.test(sha)) return fail("Unknown version.", 400);
      const text = storageOf(env) === "github" ? (await readFile(env.github!, site.contentFile, sha))?.text : await localVersion(site.contentFile, sha, root);
      return text ? json({ content: normalizeContent(site, JSON.parse(text)) }) : fail("That version has no content file.", 404);
    },

    "GET status": async (_request, env) => json({ storage: storageOf(env), deployedSha: env.deployedSha }),

    // A photo the site serves, for Export page (and to tell whether an imported photo is already here). The
    // editor may run on another origin than the site, so it can't fetch the site's files itself.
    "GET asset": async (request, env) => {
      const asset = new URL(request.url).searchParams.get("path") ?? "";
      const type = ASSET_TYPES[asset.split(".").pop()?.toLowerCase() ?? ""];
      if (!type || !/^\/[\w./ -]+$/.test(asset) || asset.includes("..")) return fail("Unknown file.", 400);
      let bytes: Uint8Array | null = null;
      if (storageOf(env) === "local") bytes = await readPublicFile(asset, root);
      else if (env.siteUrl) {
        const response = await fetch(new URL(asset, env.siteUrl));
        if (response.ok) bytes = new Uint8Array(await response.arrayBuffer());
      }
      return bytes ? new Response(bytes as BodyInit, { headers: { "Content-Type": type, "Cache-Control": "no-store" } }) : fail("No such file.", 404);
    },

    "POST capture": async (request, env) => {
      if (!env.local) return fail("Capturing for Figma only runs under `next dev`.", 403);
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      const { content, page, width, device } = body ?? {};
      if (!isRecord(content)) return fail("Missing content or page.", 400);
      // Pages by the draft's own list, since a site's pages can be added and renamed in the editor.
      const list = isRecord(content.pages) ? (content as { pages: Record<string, unknown> }) : null;
      const entries = pageList(site, list, { withDevelopment: true, withArchived: true });
      const entryOf = (key: string) => entries.find((entry) => entry.key === key);
      // A frame is named after the page and, for one of its options, the option: "About · Chapters".
      const labelOf = (key: string) => {
        const entry = entryOf(key);
        return entry ? pageName(entry) : undefined;
      };
      // With `options`, the page with its options in development (the one on the site first); else one page, or
      // several (`pages`), side by side in one SVG, a frame each.
      const group = body?.options === true && typeof page === "string" ? pageOptions(entries).find((entry) => [entry.head, ...entry.options, ...entry.archived].some((one) => one.key === page)) : undefined;
      if (body?.options === true && !group) return fail("Missing content or page.", 400);
      const pages: unknown[] = group ? [group.head, ...group.options].map((entry) => entry.key) : Array.isArray(body?.pages) ? body.pages : [page];
      if (pages.length === 0 || !pages.every((key): key is string => typeof key === "string" && !!labelOf(key))) return fail("Missing content or page.", 400);
      if (pages.length > MAX_CAPTURE_PAGES) return fail(`Copy at most ${MAX_CAPTURE_PAGES} pages at a time.`, 400);
      if (typeof width !== "number" || !Number.isInteger(width) || width < 240 || width > 3840) return fail("Unsupported width.", 400);
      try {
        const canvasUrl = options.canvasUrl ?? `${new URL(request.url).origin}${paths.editPath}/canvas`;
        // Not normalized: the draft may hold data URLs for images that aren't uploaded yet.
        const draft = content as unknown as RawContent;
        // A page with blocks only in Figma copies comes out as the page with those blocks below it, a gap between.
        const capture = async (key: string) => {
          const name = frameName(labelOf(key)!, device);
          const page = await capturePage({ canvasUrl, content: draft, page: key, width, name });
          const blocks = Array.isArray(draft.pages?.[key]?.blocks) ? draft.pages[key]!.blocks : [];
          if (!blocks.some((entry) => isRecord(entry) && isFigmaOnly(entry))) return page;
          const extraName = frameName(`${labelOf(key)!}, only in Figma`, device);
          const extra = await capturePage({ canvasUrl, content: draft, page: key, width, name: extraName, part: "figma" });
          return combineSvgs([{ svg: page, name }, { svg: extra, name: extraName }], { name, direction: "column" });
        };
        let captured: string;
        const size = `${typeof device === "string" && device.trim() ? `${device.trim()}, ` : ""}${width}px wide`;
        if (group) {
          // A board: the page's name and address over it, the one on the site, a line, then its options, each titled.
          const svgs = await mapLimit(pages, 3, capture);
          const frames = pages.map((key, index) => {
            const entry = entryOf(key)!;
            return { svg: svgs[index]!, name: frameName(pageName(entry), device), title: optionName(entry) };
          });
          const live = !group.head.development && !group.head.archived;
          const count = group.options.length;
          captured = boardSvg(live ? [{ frames: frames.slice(0, 1) }, { frames: frames.slice(1) }] : [{ frames }], {
            name: frameName(`${group.head.label}, ${count === 1 ? "1 option" : `${count} options`}`, device),
            title: group.head.label,
            subtitle: `${group.path} · ${size}`,
          });
        } else if (pages.length === 1) captured = await capture(pages[0]!);
        else {
          // Several pages: side by side, each titled with its name.
          const svgs = await mapLimit(pages, 3, capture);
          captured = boardSvg(
            [
              {
                frames: svgs.map((svg, index) => {
                  const entry = entryOf(pages[index]!)!;
                  return { svg, name: frameName(pageName(entry), device), title: pageName(entry) };
                }),
              },
            ],
            { name: frameName(`${pages.length} pages`, device), subtitle: size },
          );
        }
        return new Response(captured, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" } });
      } catch (error) {
        if (error instanceof CaptureError) return fail(error.message, 500);
        throw error;
      }
    },
  };

  async function handle(method: "GET" | "POST", request: Request): Promise<Response> {
    const pathname = new URL(request.url).pathname;
    const action = pathname.startsWith(`${paths.apiPath}/`) ? pathname.slice(paths.apiPath.length + 1) : "";
    const key = `${method} ${action}`;
    const env = getEnv();
    if (method === "POST" && !isSameOrigin(request)) return fail("Cross-site request refused.", 403);

    let signedIn = false;
    try {
      const publicHandler = publicHandlers[key];
      if (publicHandler) return await publicHandler(request, env);
      const handler = privateHandlers[key];
      if (!handler) return fail("Not found.", 404);
      if (!storageOf(env)) return fail("The editor isn't set up on this site yet.", 500);
      const session = sessionFromRequest(request, env);
      if (!session) return fail("Your session ended. Sign in again.", 401);
      signedIn = true;
      return await handler(request, env, session);
    } catch (error) {
      if (error instanceof RequestError) return fail(error.message, error.status);
      console.error(`[site-editor] ${key} failed`, error);
      // Details only go to signed-in editors; they can include GitHub's error text.
      return fail(signedIn && error instanceof Error ? error.message : "Something went wrong.", 500);
    }
  }

  return {
    GET: (request: Request) => handle("GET", request),
    POST: (request: Request) => handle("POST", request),
  };
}
