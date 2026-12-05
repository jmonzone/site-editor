/** A YouTube or Vimeo link, parsed into what the player needs. */
export type VideoSource = { provider: "youtube"; id: string } | { provider: "vimeo"; id: string };

export function parseVideo(url: string | null | undefined): VideoSource | null {
  if (!url) return null;
  const youtube = url.match(/(?:youtu\.be\/|[?&]v=|youtube(?:-nocookie)?\.com\/embed\/)([\w-]{11})/);
  if (youtube) return { provider: "youtube", id: youtube[1]! };
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return { provider: "vimeo", id: vimeo[1]! };
  return null;
}

/** The player, with controls, without tracking cookies where the provider allows. */
export const embedUrl = (video: VideoSource) =>
  video.provider === "youtube" ? `https://www.youtube-nocookie.com/embed/${video.id}?rel=0` : `https://player.vimeo.com/video/${video.id}?dnt=1`;

/** A still of the video, shown under the player (and in Figma, which can't show the player). */
export const posterUrl = (video: VideoSource) => (video.provider === "youtube" ? `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg` : null);
