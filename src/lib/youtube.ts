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

function cleanTitleAndArtist(rawTitle: string, channelName: string): { title: string; artist: string } {
  const cleaned = rawTitle
    .replace(/\(Official\s*(Music\s*)?Video\)/gi, "")
    .replace(/\[Official\s*(Music\s*)?Video\]/gi, "")
    .replace(/\(Videoclipe\s*Oficial\)/gi, "")
    .replace(/\(Clipe\s*Oficial\)/gi, "")
    .replace(/\(AMV\)/gi, "")
    .replace(/\|.*$/g, "")
    .trim();

  if (cleaned.includes(" - ")) {
    const [left, ...rest] = cleaned.split(" - ");
    if (left.length < 40 && rest.join(" - ").length > 2) {
      return { artist: left.trim(), title: rest.join(" - ").trim() };
    }
  }

  return {
    title: cleaned || rawTitle,
    artist: channelName.replace(/ - Topic$/i, "").trim() || "Artista Desconhecido",
  };
}

export async function searchYouTube(query: string, limit = 12): Promise<YouTubeSearchResult[]> {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%253D%253D`;
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
      },
      cache: "no-store",
    });

    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
    if (!match) return [];

    const data = JSON.parse(match[1]);
    const sections =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents ?? [];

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
        if (durationSec > 1800) continue; // skip >30min compilations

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
