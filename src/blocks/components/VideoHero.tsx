"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { field } from "../../markers.js";
import { embedUrl, type VideoSource } from "../media.js";
import type { ImageValue } from "../../schema.js";
import { Arrow, sideAttr } from "../ui.js";
import { ChartLines, ChartMarks } from "./Chart.js";
import ChartFollow from "./ChartFollow.js";

/** The film behind the heading: muted, looping, without controls, and answering to pause and play from the page. */
export function loopUrl(video: VideoSource) {
  return video.provider === "youtube"
    ? `https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&mute=1&loop=1&playlist=${video.id}&controls=0&disablekb=1&fs=0&iv_load_policy=3&playsinline=1&rel=0&enablejsapi=1`
    : `https://player.vimeo.com/video/${video.id}?background=1&autoplay=1&loop=1&muted=1&dnt=1`;
}

/** The film with sound and controls, started by a press of Play. */
export const playUrl = (video: VideoSource) => `${embedUrl(video)}&autoplay=1`;

/** A still of the film as large as the provider has (YouTube's largest; its smaller one if that's missing). */
export const heroPosterUrl = (video: VideoSource) => (video.provider === "youtube" ? `https://i.ytimg.com/vi/${video.id}/maxresdefault.jpg` : null);

/** Where the player's messages come from, and go. */
const ORIGIN = { youtube: "https://www.youtube-nocookie.com", vimeo: "https://player.vimeo.com" } as const;

/** Whether a message from the player says the film is playing. */
export function saysPlaying(provider: VideoSource["provider"], data: unknown) {
  let message: unknown = data;
  if (typeof data === "string") {
    try {
      message = JSON.parse(data);
    } catch {
      return false;
    }
  }
  if (!message || typeof message !== "object") return false;
  const { event, info } = message as { event?: string; info?: unknown };
  if (provider === "vimeo") return event === "play" || event === "playProgress";
  if (event === "onStateChange") return info === 1;
  return event === "infoDelivery" && !!info && typeof info === "object" && (info as { playerState?: number }).playerState === 1;
}

/** The message that asks the player to pause or play. */
export function command(provider: VideoSource["provider"], play: boolean) {
  return provider === "youtube" ? JSON.stringify({ event: "command", func: play ? "playVideo" : "pauseVideo", args: [] }) : JSON.stringify({ method: play ? "play" : "pause" });
}

interface Props {
  id: string;
  video: VideoSource;
  title: string;
  heading: string | null | undefined;
  caption: string | null | undefined;
  more: { label: string; href: string } | null;
  poster: ImageValue | null | undefined;
  zoom: string;
  /** Whether there's a button to stop the film behind. */
  pause: boolean;
  /** Whether the cartography landing's chart is drawn over the film. */
  chart?: boolean;
  side: Parameters<typeof sideAttr>[0];
  colors: Parameters<typeof sideAttr>[1];
}

/**
 * The film as a hero: the first screen, the film playing muted and looping behind its heading and title, darkened,
 * with Play (the film with sound, in a dialog over the page) and the link beside it. The poster shows first and stays
 * until the player says the film is playing (so a blocked autoplay shows no player), and in its place with reduced
 * motion, with data saving on, while editing and in Copy for Figma. A pause button (unless it's turned off: `pause`)
 * stops the film behind (WCAG 2.2.2); it pauses on its own while off screen. Zoomed in (`zoom`), a film framed in black fills the screen without its frame.
 *
 * With `chart`, the cartography landing's chart is drawn over the film, under the words (Chart.tsx): its globe, ticks
 * and perspective lines, its frame and corner marks, drawn in as the page opens, then the globe turning. The pause
 * button stops that too (so it shows whenever something moves, and says "Pause motion"), and the perspective lines'
 * meeting point follows the pointer (ChartFollow).
 */
export default function VideoHero({ id, video, title, heading, caption, more, poster, zoom, pause, chart = false, side, colors }: Props) {
  const block = useRef<HTMLElement>(null);
  const loop = useRef<HTMLIFrameElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [looping, setLooping] = useState(false);
  // Whether anything may move: the film behind (unless data saving's on) and the chart's globe.
  const [moving, setMoving] = useState(false);
  const [shown, setShown] = useState(false);
  const [paused, setPaused] = useState(false);
  const [playing, setPlaying] = useState(false);
  const own = poster?.src ? poster : null;
  const [still, setStill] = useState(own?.src ?? heroPosterUrl(video));
  const headingId = `${id}-heading`;

  // The film behind starts once the page is up, unless it shouldn't move.
  useEffect(() => {
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const decide = () => {
      const mode = document.documentElement.dataset.seMode;
      const may = !calm.matches && mode !== "edit" && mode !== "capture";
      setMoving(may);
      setLooping(may && !saving);
    };
    decide();
    calm.addEventListener("change", decide);
    const modes = new MutationObserver(decide);
    modes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-se-mode"] });
    return () => {
      calm.removeEventListener("change", decide);
      modes.disconnect();
    };
  }, []);

  // Shown once the player says it's playing; paused while off screen, or paused by the visitor, or while Play is on.
  useEffect(() => {
    if (!looping) {
      setShown(false);
      return;
    }
    const frame = loop.current;
    const area = block.current;
    if (!frame || !area) return;
    const origin = ORIGIN[video.provider];
    const send = (message: string) => frame.contentWindow?.postMessage(message, origin);
    const listen = () => {
      if (video.provider === "youtube") send(JSON.stringify({ event: "listening", id, channel: "widget" }));
      else for (const value of ["play", "playProgress"]) send(JSON.stringify({ method: "addEventListener", value }));
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== frame.contentWindow) return;
      if (saysPlaying(video.provider, event.data)) setShown(true);
    };
    let onScreen = true;
    const apply = () => send(command(video.provider, onScreen && !area.dataset.held));
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = !!entry?.isIntersecting;
      apply();
    });
    seen.observe(area);
    window.addEventListener("message", onMessage);
    frame.addEventListener("load", listen);
    const held = new MutationObserver(apply);
    held.observe(area, { attributes: true, attributeFilter: ["data-held"] });
    return () => {
      window.removeEventListener("message", onMessage);
      frame.removeEventListener("load", listen);
      seen.disconnect();
      held.disconnect();
    };
  }, [looping, video.provider, id]);

  const editing = () => document.documentElement.dataset.seMode === "edit";
  const play = () => {
    if (editing()) return;
    setPlaying(true);
    dialog.current?.showModal();
  };

  return (
    <section
      ref={block}
      className="t-video-hero"
      data-shown={shown || undefined}
      data-held={paused || playing || undefined}
      data-chart={chart ? "" : undefined}
      aria-labelledby={heading ? headingId : undefined}
      aria-label={heading ? undefined : title}
      style={{ "--hero-zoom": zoom } as CSSProperties}
      {...sideAttr(side, colors)}
    >
      <div className="t-video-hero-media">
        {still && (
          // eslint-disable-next-line @next/next/no-img-element -- a still of the film, at any size; decorative
          <img
            className="t-video-hero-poster"
            src={still}
            alt=""
            aria-hidden="true"
            draggable={false}
            onError={() => setStill((now) => (!own && video.provider === "youtube" && now?.includes("maxres") ? `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg` : now))}
            {...(own ? field("poster") : {})}
          />
        )}
        {/* Only in the browser (never in the server's page), so the page's own address can go with it, for the player to answer. */}
        {looping && (
          <iframe
            ref={loop}
            className="t-video-hero-loop"
            src={video.provider === "youtube" ? `${loopUrl(video)}&origin=${encodeURIComponent(window.location.origin)}` : loopUrl(video)}
            title=""
            aria-hidden="true"
            tabIndex={-1}
            allow="autoplay; encrypted-media; picture-in-picture"
          />
        )}
      </div>
      <span className="t-video-hero-shade" aria-hidden="true" />
      {chart && (
        <div className="t-hero-chart">
          <ChartLines motion />
          <ChartMarks />
          <ChartFollow />
        </div>
      )}
      <div className="t-video-hero-body">
        {heading && (
          <h2 id={headingId} className="t-kicker" {...field("heading")}>
            {heading}
          </h2>
        )}
        <p className="t-video-hero-title" {...field(caption ? "caption" : "title")}>
          {caption || title}
        </p>
        <div className="t-video-hero-actions">
          <button type="button" className="t-button t-button-solid" aria-label={`Play film: ${title}`} onClick={play}>
            <svg className="t-arrow" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
            </svg>
            <span>Play film</span>
          </button>
          {more && (
            <a className="t-button" href={more.href}>
              <span {...field("more.label")}>{more.label}</span>
              <Arrow />
            </a>
          )}
        </div>
      </div>
      {pause && (shown || (chart && moving)) && (
        <button type="button" className="t-video-hero-pause" aria-pressed={paused} onClick={() => setPaused((now) => !now)}>
          {chart ? (paused ? "Play motion" : "Pause motion") : paused ? "Play background film" : "Pause background film"}
        </button>
      )}
      <dialog ref={dialog} className="t-video-hero-dialog" aria-label={title} onClose={() => setPlaying(false)}>
        <form method="dialog">
          <button type="submit" className="t-video-hero-close">
            Close
          </button>
        </form>
        {playing && (
          <div className="t-video-hero-player">
            <iframe
              src={playUrl(video)}
              title={title}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </div>
        )}
      </dialog>
    </section>
  );
}
