import { classifyGenre } from "./genre";
import { searchYouTube } from "./youtube";

export interface ResolvedSpotifyTrack {
  youtubeId: string;
  title: string;
  artist: string;
  genre: string;
  durationSec: number;
  coverUrl: string;
}

export async function resolveSpotifyTrackUrl(
  urlOrLine: string
): Promise<ResolvedSpotifyTrack | null> {
  const m = urlOrLine.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([a-zA-Z0-9]+)/i);
  if (!m) return null;
  const spotifyId = m[1];

  let title = "";
  let artist = "";
  let durationSec = 0;
  let coverUrl = "";

  try {
    const res = await fetch(`https://open.spotify.com/embed/track/${spotifyId}`, {
      headers: { "User-Agent": "Mozilla/5.0" },
      cache: "force-cache",
    });
    if (res.ok) {
      const html = await res.text();
      const nextMatch = html.match(
        /<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/
      );
      if (nextMatch) {
        const data = JSON.parse(nextMatch[1]);
        const entity = data?.props?.pageProps?.state?.data?.entity;
        if (entity?.name) {
          title = entity.name;
          artist =
            (entity.artists || [])
              .map((a: { name?: string }) => a.name)
              .filter(Boolean)
              .join(", ") || "Artista";
          durationSec = entity.duration ? Math.round(entity.duration / 1000) : 0;
          const rawCover = entity?.visualIdentity?.image?.[0]?.url || "";
          coverUrl = rawCover.replace("ab67616d00001e02", "ab67616d0000b273") || rawCover;
        }
      }
    }
  } catch {
    // fallback below
  }

  if (!title) {
    try {
      const oembed = await fetch(
        `https://open.spotify.com/oembed?url=https://open.spotify.com/track/${spotifyId}`
      ).then((r) => r.json());
      title = oembed.title || "";
      coverUrl = (oembed.thumbnail_url || "").replace(
        "ab67616d00001e02",
        "ab67616d0000b273"
      );
    } catch {
      return null;
    }
  }

  if (!title) return null;

  const firstArtist = artist.split(",")[0].trim();
  const ytResults = await searchYouTube(`${title} ${firstArtist}`.trim(), 1);
  const yt = ytResults[0];
  if (!yt) return null;

  return {
    youtubeId: yt.youtubeId,
    title,
    artist: artist || yt.artist,
    genre: classifyGenre(title, artist || yt.artist),
    durationSec: durationSec || yt.durationSec || 210,
    coverUrl: coverUrl || yt.coverUrl,
  };
}
