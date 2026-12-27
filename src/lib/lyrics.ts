import * as cheerio from "cheerio";

export interface FetchedLyrics {
  source: "lrclib" | "letras.mus.br" | "manual";
  sourceUrl?: string;
  plainLyrics: string;
  syncedLrc?: string | null;
}

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titleSimilarity(target: string, candidate: string): number {
  const tWords = normalizeText(target).split(" ").filter(Boolean);
  const cWords = normalizeText(candidate).split(" ").filter(Boolean);
  if (tWords.length === 0 || cWords.length === 0) return 0;

  const tSet = new Set(tWords);
  const cSet = new Set(cWords);
  let overlap = 0;
  for (const w of tSet) {
    if (cSet.has(w)) overlap++;
  }
  // Jaccard-like penalty so "Imperador" doesn't blindly match "Yonkou Imperador Do Mar"
  const union = new Set([...tWords, ...cWords]).size;
  return overlap / union;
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

export async function fetchFromLrcLib(
  title: string,
  artist: string,
  durationSec?: number
): Promise<FetchedLyrics | null> {
  try {
    const q = normalizeQuery(title, artist);
    const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, {
      headers: { "User-Agent": "SoundTrack/1.0" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const list = (await res.json()) as Array<{
      trackName?: string;
      artistName?: string;
      duration?: number;
      plainLyrics?: string;
      syncedLyrics?: string;
    }>;
    if (!Array.isArray(list) || list.length === 0) return null;

    const primaryArtist = artist.split(",")[0].trim();

    let bestItem: (typeof list)[0] | null = null;
    let bestScore = 0;

    for (const item of list) {
      if (!item.plainLyrics && !item.syncedLyrics) continue;
      const tSim = titleSimilarity(title, item.trackName ?? "");
      const aSim = titleSimilarity(primaryArtist, item.artistName ?? "");
      const durDiff =
        durationSec && item.duration ? Math.abs(durationSec - item.duration) : 0;

      // Reject clearly wrong songs (e.g. "Yonkou, Imperador Do Mar" 369s vs "Imperador" 238s)
      if (tSim < 0.45) continue;
      if (durationSec && item.duration && durDiff > 30) continue;

      const score = tSim * 0.65 + aSim * 0.25 + (item.syncedLyrics ? 0.1 : 0) - durDiff * 0.002;
      if (score > bestScore) {
        bestScore = score;
        bestItem = item;
      }
    }

    if (!bestItem) return null;

    const plain =
      bestItem.plainLyrics ??
      (bestItem.syncedLyrics
        ? bestItem.syncedLyrics.replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]\s*/g, "")
        : "");

    return {
      source: "lrclib",
      plainLyrics: plain.trim(),
      syncedLrc: bestItem.syncedLyrics ?? null,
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

export async function searchAndFetchLetrasMusBr(
  title: string,
  artist: string
): Promise<FetchedLyrics | null> {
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
    // Strip JSONP wrapper such as LetrasSug({...})
    const jsonText = raw.replace(/^[a-zA-Z0-9_$]*\(/, "").replace(/\);?\s*$/, "");
    const data = JSON.parse(jsonText);
    const docs = (data?.response?.docs ?? []) as Array<{
      t?: string;
      dns?: string;
      url?: string;
      txt?: string;
      art?: string;
    }>;

    const songDocs = docs.filter((d) => d.t === "2" && d.dns && d.url);
    if (songDocs.length === 0) return null;

    const primaryArtist = artist.split(",")[0].trim();
    let bestDoc = songDocs[0];
    let bestScore = -1;

    for (const d of songDocs) {
      const score =
        titleSimilarity(title, d.txt ?? "") * 0.7 +
        titleSimilarity(primaryArtist, d.art ?? "") * 0.3;
      if (score > bestScore) {
        bestScore = score;
        bestDoc = d;
      }
    }

    const pageUrl = `https://www.letras.mus.br/${bestDoc.dns}/${bestDoc.url}/`;
    return await fetchLyricsFromLetrasUrl(pageUrl);
  } catch {
    return null;
  }
}

export async function fetchLyricsCascade(
  title: string,
  artist: string,
  customUrl?: string | null,
  durationSec?: number
): Promise<FetchedLyrics | null> {
  if (customUrl && customUrl.includes("letras.mus.br")) {
    const fromCustom = await fetchLyricsFromLetrasUrl(customUrl);
    if (fromCustom) return fromCustom;
  }

  const [lrcResult, letrasResult] = await Promise.all([
    fetchFromLrcLib(title, artist, durationSec),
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
