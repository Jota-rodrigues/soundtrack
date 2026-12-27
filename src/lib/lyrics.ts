import * as cheerio from "cheerio";

export interface FetchedLyrics {
  source: "lrclib" | "letras.mus.br" | "manual";
  sourceUrl?: string;
  plainLyrics: string;
  syncedLrc?: string | null;
}

function normalizeQuery(title: string, artist: string): string {
  const cleanTitle = title
    .replace(/\(.*?\)/g, "")
    .replace(/\[.*?\]/g, "")
    .replace(/feat\.?|ft\.?/gi, "")
    .trim();
  const cleanArtist = artist.split(",")[0].trim();
  return `${cleanTitle} ${cleanArtist}`.trim();
}

export async function fetchFromLrcLib(title: string, artist: string): Promise<FetchedLyrics | null> {
  try {
    const q = normalizeQuery(title, artist);
    const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, {
      headers: { "User-Agent": "SoundTrack/1.0" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const list = (await res.json()) as Array<{
      plainLyrics?: string;
      syncedLyrics?: string;
    }>;
    if (!Array.isArray(list) || list.length === 0) return null;

    const best = list.find((item) => item.syncedLyrics) ?? list.find((item) => item.plainLyrics);
    if (!best || (!best.plainLyrics && !best.syncedLyrics)) return null;

    const plain =
      best.plainLyrics ??
      (best.syncedLyrics ? best.syncedLyrics.replace(/\[\d{2}:\d{2}\.\d{2,3}\]\s*/g, "") : "");

    return {
      source: "lrclib",
      plainLyrics: plain.trim(),
      syncedLrc: best.syncedLyrics ?? null,
    };
  } catch {
    return null;
  }
}

export async function fetchLyricsFromLetrasUrl(url: string): Promise<FetchedLyrics | null> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const html = await res.text();
    const $ = cheerio.load(html);

    const container = $(".lyric-original").length ? $(".lyric-original") : $(".cnt-letra");
    if (!container.length) return null;

    // Preserve line breaks from <br> and </p>
    container.find("br").replaceWith("\n");
    container.find("p").each((_, el) => {
      $(el).append("\n\n");
    });

    const text = container.text().replace(/\n{3,}/g, "\n\n").trim();
    if (!text) return null;

    return {
      source: "letras.mus.br",
      sourceUrl: url,
      plainLyrics: text,
      syncedLrc: null,
    };
  } catch {
    return null;
  }
}

export async function searchAndFetchLetrasMusBr(title: string, artist: string): Promise<FetchedLyrics | null> {
  try {
    const q = normalizeQuery(title, artist);
    const suggestRes = await fetch(
      `https://solr.sscdn.co/letras/m1/?q=${encodeURIComponent(q)}&wt=json&callback=`,
      {
        headers: { "User-Agent": "Mozilla/5.0" },
        cache: "no-store",
      }
    );
    if (!suggestRes.ok) return null;
    const raw = await suggestRes.text();
    const jsonText = raw.replace(/^\(/, "").replace(/\);?$/, "");
    const data = JSON.parse(jsonText);
    const docs = data?.response?.docs ?? [];
    const songDoc = docs.find((d: { t?: string; dns?: string; url?: string }) => d.t === "2" && d.dns && d.url);
    if (!songDoc) return null;

    const pageUrl = `https://www.letras.mus.br/${songDoc.dns}/${songDoc.url}/`;
    return await fetchLyricsFromLetrasUrl(pageUrl);
  } catch {
    return null;
  }
}

export async function fetchLyricsCascade(title: string, artist: string, customUrl?: string | null): Promise<FetchedLyrics | null> {
  if (customUrl && customUrl.includes("letras.mus.br")) {
    const fromCustom = await fetchLyricsFromLetrasUrl(customUrl);
    if (fromCustom) return fromCustom;
  }

  // Try LRCLIB first for synced lyrics, then letras.mus.br (best for anime rap & BR)
  const [lrcResult, letrasResult] = await Promise.all([
    fetchFromLrcLib(title, artist),
    searchAndFetchLetrasMusBr(title, artist),
  ]);

  if (lrcResult?.syncedLrc) {
    return {
      source: "lrclib",
      plainLyrics: letrasResult?.plainLyrics || lrcResult.plainLyrics,
      syncedLrc: lrcResult.syncedLrc,
      sourceUrl: letrasResult?.sourceUrl,
    };
  }

  if (letrasResult) return letrasResult;
  if (lrcResult) return lrcResult;
  return null;
}
