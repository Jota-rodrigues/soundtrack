import { classifyGenre } from "./genre";

export interface YouTubeSearchResult {
  youtubeId: string;
  title: string;
  artist: string;
  durationSec: number;
  coverUrl: string;
  genre: string;
}

function parseDurationText(text: string): number {
  const parts = text.trim().split(":").map(Number);
  if (parts.some(Number.isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function cleanTitleAndArtist(
  rawTitle: string,
  channelName: string
): { title: string; artist: string } {
  const cleanChannel = channelName
    .replace(/ - Topic$/i, "")
    .replace(/\s*(Oficial|Official|Music|VEVO)\s*$/i, "")
    .trim();

  const noTags = rawTitle
    .replace(/\(Official\s*(Music\s*)?Video\)/gi, "")
    .replace(/\[Official\s*(Music\s*)?Video\]/gi, "")
    .replace(/\(Videoclipe\s*Oficial\)/gi, "")
    .replace(/\(Clipe\s*Oficial\)/gi, "")
    .replace(/\(AMV\)/gi, "")
    .trim();

  const pipeIdx = noTags.indexOf("|");
  if (pipeIdx !== -1) {
    const beforePipe = noTags.slice(0, pipeIdx).trim();
    const afterPipe = noTags.slice(pipeIdx + 1).trim();
    if (
      cleanChannel &&
      afterPipe &&
      afterPipe.toLowerCase().includes(cleanChannel.toLowerCase())
    ) {
      return {
        title: beforePipe || rawTitle,
        artist: afterPipe,
      };
    }
  }

  const cleaned = noTags.replace(/\|.*$/g, "").trim();

  if (cleaned.includes(" - ")) {
    const [left, ...rest] = cleaned.split(" - ");
    const right = rest.join(" - ").trim();
    const leftLooksLikeTitle = /\(.*\)/.test(left) && !/\(.*\)/.test(right);
    if (left.length < 40 && right.length > 2 && !leftLooksLikeTitle) {
      return { artist: left.trim(), title: right };
    }
  }

  return {
    title: cleaned || rawTitle,
    artist: cleanChannel || "Artista Desconhecido",
  };
}

export async function searchYouTube(
  query: string,
  limit = 12
): Promise<YouTubeSearchResult[]> {
  try {
    const res = await fetch(
      "https://www.youtube.com/youtubei/v1/search?prettyPrint=false",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context: {
            client: {
              clientName: "WEB",
              clientVersion: "2.20240726.00.00",
              hl: "pt",
              gl: "BR",
            },
          },
          query,
        }),
        cache: "no-store",
      }
    );

    if (!res.ok) return [];
    const data = await res.json();
    const sections =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
        ?.sectionListRenderer?.contents ?? [];

    const results: YouTubeSearchResult[] = [];
    for (const section of sections) {
      const items = section?.itemSectionRenderer?.contents ?? [];
      for (const item of items) {
        const video = item?.videoRenderer;
        if (!video?.videoId) continue;

        const rawTitle = video?.title?.runs?.[0]?.text ?? "Sem título";
        const channelName = video?.ownerText?.runs?.[0]?.text ?? "";
        const durationText = video?.lengthText?.simpleText ?? "0:00";
        const durationSec = parseDurationText(durationText);
        if (durationSec > 1800) continue;

        const { title, artist } = cleanTitleAndArtist(rawTitle, channelName);
        const coverUrl = `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`;

        results.push({
          youtubeId: video.videoId,
          title,
          artist,
          durationSec,
          coverUrl,
          genre: classifyGenre(rawTitle, artist),
        });

        if (results.length >= limit) return results;
      }
    }

    return results;
  } catch (err) {
    console.error("YouTube search error:", err);
    return [];
  }
}
