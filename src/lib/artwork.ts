export interface AlbumArtworkResult {
  coverUrl: string;
  album?: string;
}

function cleanForCatalogSearch(title: string, artist: string): {
  cleanTitle: string;
  shortTitle: string;
  primaryArtist: string;
  query: string;
} {
  const cleanTitle = title
    .replace(/\(.*?\)/g, " ")
    .replace(/\[.*?\]/g, " ")
    .replace(/\b(feat\.?|ft\.?|prod\.?|amv|clipe oficial|videoclipe|lyric video|oficial)\b.*/gi, " ")
    .replace(/\s+-\s+.*$/, " ")
    .replace(/\s+/g, " ")
    .trim();

  const shortTitle = cleanTitle
    .replace(/^rap\s+d[oa]s?\s+/i, "")
    .trim();

  const primaryArtist = artist
    .split(/,|&|\be\b|\bx\b|feat\.?|ft\.?/i)[0]
    .replace(/\b(rapper|player)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const baseTitle = shortTitle || cleanTitle || title;
  return {
    cleanTitle: cleanTitle || title,
    shortTitle: baseTitle,
    primaryArtist: primaryArtist || artist,
    query: `${baseTitle} ${primaryArtist || artist}`.trim(),
  };
}

function tokenOverlapScore(target: string, candidate: string): number {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1);

  const tTokens = norm(target);
  const cSet = new Set(norm(candidate));
  if (tTokens.length === 0) return 0;
  let hits = 0;
  for (const tk of tTokens) {
    if (cSet.has(tk)) hits++;
  }
  return hits / tTokens.length;
}

async function fetchItunesArtwork(
  title: string,
  artist: string
): Promise<{ result: AlbumArtworkResult; score: number } | null> {
  const { shortTitle, primaryArtist, query } = cleanForCatalogSearch(title, artist);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&country=BR&limit=6`,
      { signal: controller.signal, cache: "force-cache" }
    );
    clearTimeout(timer);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      results?: Array<{
        trackName?: string;
        artistName?: string;
        collectionName?: string;
        artworkUrl100?: string;
      }>;
    };

    const items = json.results ?? [];
    let best: AlbumArtworkResult | null = null;
    let bestScore = 0;

    for (const item of items) {
      if (!item.artworkUrl100) continue;
      const titleScore = tokenOverlapScore(shortTitle, item.trackName ?? "");
      const artistScore = tokenOverlapScore(primaryArtist, item.artistName ?? "");
      const score = titleScore * 0.55 + artistScore * 0.45;
      if (score > bestScore && titleScore >= 0.3 && artistScore >= 0.3) {
        bestScore = score;
        best = {
          coverUrl: item.artworkUrl100.replace("100x100bb", "1000x1000bb"),
          album: item.collectionName?.replace(/\s*-\s*Single$/i, ""),
        };
      }
    }
    return best ? { result: best, score: bestScore } : null;
  } catch {
    return null;
  }
}

async function fetchDeezerArtwork(
  title: string,
  artist: string
): Promise<{ result: AlbumArtworkResult; score: number } | null> {
  const { shortTitle, primaryArtist, query } = cleanForCatalogSearch(title, artist);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=6`,
      { signal: controller.signal, cache: "force-cache" }
    );
    clearTimeout(timer);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      data?: Array<{
        title?: string;
        artist?: { name?: string };
        album?: { title?: string; cover_xl?: string; cover_big?: string };
      }>;
    };

    const items = json.data ?? [];
    let best: AlbumArtworkResult | null = null;
    let bestScore = 0;

    for (const item of items) {
      const cover = item.album?.cover_xl || item.album?.cover_big;
      if (!cover) continue;
      const titleScore = tokenOverlapScore(shortTitle, item.title ?? "");
      const artistScore = tokenOverlapScore(primaryArtist, item.artist?.name ?? "");
      const score = titleScore * 0.55 + artistScore * 0.45;
      if (score > bestScore && titleScore >= 0.3 && artistScore >= 0.3) {
        bestScore = score;
        best = {
          coverUrl: cover,
          album: item.album?.title,
        };
      }
    }
    return best ? { result: best, score: bestScore } : null;
  } catch {
    return null;
  }
}

export async function resolveAlbumArtwork(
  title: string,
  artist: string,
  fallbackYoutubeId?: string
): Promise<AlbumArtworkResult> {
  const [itunes, deezer] = await Promise.all([
    fetchItunesArtwork(title, artist),
    fetchDeezerArtwork(title, artist),
  ]);

  if (itunes && (!deezer || itunes.score >= deezer.score - 0.05)) {
    return itunes.result;
  }
  if (deezer) {
    return deezer.result;
  }

  return {
    coverUrl: fallbackYoutubeId
      ? `https://i.ytimg.com/vi/${fallbackYoutubeId}/hqdefault.jpg`
      : "/assets/logos/app-icon.jpg",
  };
}
