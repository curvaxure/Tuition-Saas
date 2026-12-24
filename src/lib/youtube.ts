// YouTube video ids (Unit 20). Mirrors public.youtube_id_of in SQL, so the
// form can say "not a YouTube link" before saving; the database checks
// again.

const BARE_ID = /^[A-Za-z0-9_-]{11}$/;
const LINK =
  /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/;

/** The 11-character video id of a watch, youtu.be, shorts, embed or live link, or of a bare id. */
export function youtubeIdOf(link: string): string | null {
  const text = link.trim();
  if (BARE_ID.test(text)) return text;
  return LINK.exec(text)?.[1] ?? null;
}

/**
 * The privacy-enhanced embed address: no related videos from other
 * channels, no YouTube logo link where the player allows it.
 */
export function youtubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`;
}
