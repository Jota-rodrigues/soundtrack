import * as cheerio from "cheerio";

export interface FetchedLyrics {
  source: "youtube-cc" | "youtube-cc-aligned" | "lrclib" | "letras.mus.br" | "manual";
  sourceUrl?: string;
  plainLyrics: string;
  syncedLrc?: string | null;
}

const STOP_WORDS = new Set([
  "rap",
  "do",
  "da",
  "de",
  "dos",
  "das",
  "no",
  "na",
  "nos",
  "nas",
  "um",
  "uma",
  "o",
  "a",
  "os",
  "as",
  "feat",
  "ft",
  "part",
  "prod",
]);

export function normalizeText(s: string, stripParens = true): string {
  const base = s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ø/g, "o");
  const withoutParens = stripParens ? base.replace(/\(.*?\)|\[.*?\]/g, " ") : base;
  return withoutParens
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeArtistToken(artist: string): string {
  return normalizeText(artist, true)
    .replace(/\b(rapper|music|oficial|official|mc|ent|records|topic)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function artistSimilarity(targetArtistsRaw: string, candidateArtistRaw: string, candidateSlug?: string): number {
  const targetParts = targetArtistsRaw
    .split(/,|&|\be\b|\bfeat\.?\b|\bft\.?\b/i)
    .map((p) => normalizeArtistToken(p))
    .filter(Boolean);
  const candNorm = normalizeArtistToken(candidateArtistRaw);
  const slugNorm = candidateSlug ? normalizeArtistToken(candidateSlug.replace(/-/g, " ")) : "";

  if (targetParts.length === 0 || (!candNorm && !slugNorm)) return 0;

  let best = 0;
  for (const target of targetParts) {
    for (const cand of [candNorm, slugNorm].filter(Boolean)) {
      if (target === cand) return 1;
      if (target.length >= 3 && cand.length >= 3 && (cand.includes(target) || target.includes(cand))) {
        best = Math.max(best, 0.9);
        continue;
      }
      const tWords = target.split(" ").filter(Boolean);
      const cWords = cand.split(" ").filter(Boolean);
      if (tWords.length === 0 || cWords.length === 0) continue;
      const cSet = new Set(cWords);
      let overlap = 0;
      for (const w of new Set(tWords)) {
        if (cSet.has(w)) overlap++;
      }
      const union = new Set([...tWords, ...cWords]).size;
      best = Math.max(best, overlap / union);
    }
  }
  return best;
}

export function titleSimilarity(target: string, candidate: string): number {
  const calc = (stripParens: boolean) => {
    const tWords = normalizeText(target, stripParens).split(" ").filter(Boolean);
    const cWords = normalizeText(candidate, stripParens).split(" ").filter(Boolean);
    if (tWords.length === 0 || cWords.length === 0) return 0;

    const tFull = tWords.join(" ");
    const cFull = cWords.join(" ");
    if (tFull === cFull) return 1;

    const tCore = tWords.filter((w) => !STOP_WORDS.has(w));
    const cCore = cWords.filter((w) => !STOP_WORDS.has(w));
    const tUse = tCore.length > 0 ? tCore : tWords;
    const cUse = cCore.length > 0 ? cCore : cWords;

    const tSet = new Set(tUse);
    const cSet = new Set(cUse);
    let overlap = 0;
    for (const w of tSet) {
      if (cSet.has(w)) overlap++;
    }
    if (overlap === 0) return 0;

    // Anime rap titles on letras.mus.br/YouTube often prepend character/anime names:
    // e.g. target "Egoísta" vs candidate "Isagi Yoichi (Blue Lock) - Egoísta"
    const targetRecall = overlap / tSet.size;
    const union = new Set([...tUse, ...cUse]).size;
    const jaccard = overlap / union;
    return Math.max(jaccard, targetRecall * 0.78);
  };

  return Math.max(calc(true), calc(false));
}

function buildSearchQueries(title: string, artist: string): string[] {
  const primaryArtist = artist.split(",")[0].replace(/\s+Rapper$/i, "").trim();
  const cleanNoParens = title
    .replace(/\(.*?\)/g, "")
    .replace(/\[.*?\]/g, "")
    .replace(/♪/g, "")
    .replace(/feat\.?|ft\.?/gi, "")
    .trim();
  const cleanWithParens = title
    .replace(/[()[\]♪]/g, " ")
    .replace(/feat\.?|ft\.?/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const queries = [
    `${cleanNoParens} ${primaryArtist}`.trim(),
    `${cleanWithParens} ${primaryArtist}`.trim(),
  ];
  return Array.from(new Set(queries.filter(Boolean)));
}

function cleanDualScriptLine(line: string): string {
  const trimmed = line.trim();
  if (!trimmed) return "";

  // Deduplicate lines where letras.mus.br repeats the exact same text twice on one line
  if (trimmed.length >= 12 && trimmed.length % 2 === 0) {
    const half = trimmed.length / 2;
    if (trimmed.slice(0, half) === trimmed.slice(half)) {
      return trimmed.slice(0, half).trim();
    }
  }

  // Separate or strip glued trailing romaji appended directly onto CJK lines
  const cjkMatch = trimmed.match(
    /^([\u3000-\u303f\u3040-\u309f\u30a0-\u30ff\uff00-\uff9f\u4e00-\u9faf\u3400-\u4dbf\s「」『』！？、。…・ーa-zA-Z0-9'’"“”\-.,?!]+?)([A-Za-zĀ-žōūāēī'’\s\-.,?!]{8,})$/
  );
  if (
    cjkMatch &&
    /[\u3040-\u30ff\u4e00-\u9faf]/.test(cjkMatch[1]) &&
    !/[\u3040-\u30ff\u4e00-\u9faf]/.test(cjkMatch[2])
  ) {
    return cjkMatch[1].trim();
  }

  return trimmed;
}

export function sanitizePlainLyrics(rawText: string): string {
  return rawText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => (line.trim() === "" ? "" : cleanDualScriptLine(line)))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function fetchFromLrcLib(
  title: string,
  artist: string,
  durationSec?: number
): Promise<FetchedLyrics | null> {
  try {
    const queries = buildSearchQueries(title, artist);
    const seenIds = new Set<string>();
    const candidates: Array<{
      id?: number;
      trackName?: string;
      artistName?: string;
      duration?: number;
      plainLyrics?: string;
      syncedLyrics?: string;
    }> = [];

    for (const q of queries) {
      const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, {
        headers: { "User-Agent": "SoundTrack/1.0" },
        cache: "no-store",
      });
      if (!res.ok) continue;
      const list = (await res.json()) as typeof candidates;
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        const key = `${item.id ?? ""}:${item.trackName}:${item.artistName}:${item.duration}`;
        if (seenIds.has(key)) continue;
        seenIds.add(key);
        candidates.push(item);
      }
      if (candidates.length >= 12) break;
    }

    if (candidates.length === 0) return null;

    let bestItem: (typeof candidates)[0] | null = null;
    let bestScore = 0;

    for (const item of candidates) {
      if (!item.plainLyrics && !item.syncedLyrics) continue;
      const tSim = titleSimilarity(title, item.trackName ?? "");
      const aSim = artistSimilarity(artist, item.artistName ?? "");
      const durDiff =
        durationSec && item.duration ? Math.abs(durationSec - item.duration) : 0;

      // Require BOTH title and artist to genuinely match so same-title songs by different artists
      // (e.g. Shakira "Waka Waka", VMZ "Suzume", gospel "O Tribunal") are strictly rejected!
      if (tSim < 0.45) continue;
      if (aSim < 0.4) continue;

      const maxDurDiff = tSim >= 0.72 && aSim >= 0.75 ? 65 : 32;
      if (durationSec && item.duration && durDiff > maxDurDiff) continue;

      const score =
        tSim * 0.55 +
        aSim * 0.35 +
        (item.syncedLyrics ? 0.12 : 0) -
        durDiff * 0.002;
      if (score > bestScore) {
        bestScore = score;
        bestItem = item;
      }
    }

    if (!bestItem) return null;

    const rawPlain =
      bestItem.plainLyrics ??
      (bestItem.syncedLyrics
        ? bestItem.syncedLyrics.replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]\s*/g, "")
        : "");

    return {
      source: "lrclib",
      plainLyrics: sanitizePlainLyrics(rawPlain),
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

    const container = $(".lyric-original").length
      ? $(".lyric-original").first().clone()
      : $(".cnt-letra").first().clone();
    if (!container.length) return null;

    // Remove inline romanization/translation overlays that otherwise concatenate onto original lines
    container.find(".romanization, .romaji, [class*='romaniz'], rt, rp").remove();
    container.find("br").replaceWith("\n");
    container.find("p").each((_, el) => {
      $(el).append("\n\n");
    });

    const text = sanitizePlainLyrics(container.text());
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
    const queries = buildSearchQueries(title, artist);
    type SolrDoc = {
      t?: string;
      dns?: string;
      url?: string;
      txt?: string;
      art?: string;
    };

    let bestDoc: SolrDoc | null = null;
    let bestScore = -1;

    for (const q of queries) {
      const suggestRes = await fetch(
        `https://solr.sscdn.co/letras/m1/?q=${encodeURIComponent(q)}&wt=json&callback=`,
        {
          headers: { "User-Agent": "Mozilla/5.0" },
          cache: "no-store",
        }
      );
      if (!suggestRes.ok) continue;
      const raw = await suggestRes.text();
      const jsonText = raw.replace(/^[a-zA-Z0-9_$]*\(/, "").replace(/\);?\s*$/, "");
      const data = JSON.parse(jsonText);
      const docs = (data?.response?.docs ?? []) as SolrDoc[];
      const songDocs = docs.filter((d) => d.t === "2" && d.dns && d.url);

      for (const d of songDocs) {
        const candidateTitle = `${d.txt ?? ""} ${(d.url ?? "").replace(/-/g, " ")}`;
        const tSim = Math.max(
          titleSimilarity(title, d.txt ?? ""),
          titleSimilarity(title, candidateTitle) * 0.92
        );
        const aSim = artistSimilarity(artist, d.art ?? "", d.dns);

        // Enforce strict minimum artist AND title similarity so unrelated artists/songs never match
        if (aSim < 0.4 || tSim < 0.42) continue;

        const score = tSim * 0.6 + aSim * 0.4;
        if (score > bestScore) {
          bestScore = score;
          bestDoc = d;
        }
      }

      if (bestDoc && bestScore >= 0.78) break;
    }

    if (!bestDoc) return null;

    const pageUrl = `https://www.letras.mus.br/${bestDoc.dns}/${bestDoc.url}/`;
    return await fetchLyricsFromLetrasUrl(pageUrl);
  } catch {
    return null;
  }
}

function decodeXmlEntities(str: string): string {
  return (str || "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

function cleanCaptionLine(raw: string): string {
  let s = decodeXmlEntities(raw || "");
  s = s.replace(/<[^>]+>/g, "");
  s = decodeXmlEntities(s);
  s = s.replace(/[\u200B-\u200F\uFEFF\u2060]/g, "");
  s = s.replace(/\r?\n/g, " ");
  return s.replace(/\s+/g, " ").trim();
}

function formatLrcTimestamp(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const cs = Math.floor((clamped - Math.floor(clamped)) * 100);
  return `[${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(cs).padStart(2, "0")}]`;
}

function normCaptionLine(s: string): string {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseTimedTextXml(xml: string): Array<{ startSec: number; text: string }> {
  const cues: Array<{ startSec: number; text: string }> = [];
  if (!xml || !xml.includes("<")) return cues;

  if (xml.includes("<p ")) {
    const pRegex = /<p\s+([^>]*?)>([\s\S]*?)<\/p>/g;
    let m: RegExpExecArray | null;
    while ((m = pRegex.exec(xml)) !== null) {
      const tMatch = m[1].match(/\bt="(\d+)"/);
      if (!tMatch) continue;
      const text = cleanCaptionLine(m[2]);
      if (text) cues.push({ startSec: Number(tMatch[1]) / 1000, text });
    }
  }

  if (cues.length === 0 && xml.includes("<text ")) {
    const tRegex = /<text\s+([^>]*?)>([\s\S]*?)<\/text>/g;
    let m: RegExpExecArray | null;
    while ((m = tRegex.exec(xml)) !== null) {
      const sMatch = m[1].match(/\bstart="([\d.]+)"/);
      if (!sMatch) continue;
      const text = cleanCaptionLine(m[2]);
      if (text) cues.push({ startSec: Number(sMatch[1]), text });
    }
  }

  cues.sort((a, b) => a.startSec - b.startSec);

  const deduped: Array<{ startSec: number; lastSeenSec: number; text: string }> = [];
  for (const cue of cues) {
    const n = normCaptionLine(cue.text);
    if (!n) continue;
    const prev = deduped[deduped.length - 1];
    if (prev && normCaptionLine(prev.text) === n && cue.startSec - prev.lastSeenSec < 6) {
      prev.lastSeenSec = cue.startSec;
      continue;
    }
    if (
      prev &&
      cue.startSec - prev.startSec < 1.2 &&
      normCaptionLine(prev.text).startsWith(n) &&
      n.length < normCaptionLine(prev.text).length
    ) {
      continue;
    }
    if (
      prev &&
      cue.startSec - prev.startSec < 0.8 &&
      n.startsWith(normCaptionLine(prev.text)) &&
      n.length > normCaptionLine(prev.text).length
    ) {
      prev.text = cue.text;
      prev.lastSeenSec = cue.startSec;
      continue;
    }
    deduped.push({ startSec: cue.startSec, lastSeenSec: cue.startSec, text: cue.text });
  }

  return deduped.map(({ startSec, text }) => ({ startSec, text }));
}

export async function fetchYouTubeManualLyrics(
  youtubeId?: string | null,
  title = "",
  artist = ""
): Promise<FetchedLyrics | null> {
  if (!youtubeId || !/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) return null;

  const isJapanese = /[\u3040-\u30ff\u4e00-\u9faf]/.test(title);
  const isLaufey = /laufey/i.test(artist);

  const clients = [
    {
      ua: "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip",
      client: {
        clientName: "ANDROID",
        clientVersion: "20.10.38",
        hl: "pt",
        gl: "BR",
        androidSdkVersion: 30,
      },
    },
    {
      ua: "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)",
      client: { clientName: "IOS", clientVersion: "20.10.4", hl: "pt", gl: "BR" },
    },
  ];

  for (const cfg of clients) {
    try {
      const pRes = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": cfg.ua },
        body: JSON.stringify({ context: { client: cfg.client }, videoId: youtubeId }),
        cache: "no-store",
      });
      if (!pRes.ok) continue;
      const pData = await pRes.json();
      const capTracks = (pData?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? []) as Array<{
        kind?: string;
        languageCode?: string;
        baseUrl?: string;
      }>;
      const manual = capTracks.filter((t) => t.kind !== "asr" && t.baseUrl);
      if (manual.length === 0) continue;

      const chosen = isJapanese
        ? manual.find((m) => m.languageCode === "ja") ||
          manual.find((m) => m.languageCode?.startsWith("ja")) ||
          manual.find((m) => m.languageCode === "en")
        : isLaufey
        ? manual.find((m) => m.languageCode === "en") ||
          manual.find((m) => m.languageCode?.startsWith("en"))
        : manual.find((m) => m.languageCode === "pt-BR") ||
          manual.find((m) => m.languageCode === "pt") ||
          manual.find((m) => m.languageCode?.startsWith("pt"));

      if (!chosen?.baseUrl) continue;
      const tRes = await fetch(chosen.baseUrl, {
        headers: { "User-Agent": "Mozilla/5.0" },
        cache: "no-store",
      });
      if (!tRes.ok) continue;
      const xml = await tRes.text();
      const cues = parseTimedTextXml(xml);
      if (cues.length >= 6) {
        return {
          source: "youtube-cc",
          plainLyrics: cues.map((c) => c.text).join("\n"),
          syncedLrc: cues.map((c) => `${formatLrcTimestamp(c.startSec)} ${c.text}`).join("\n"),
        };
      }
    } catch {
      // try next client
    }
  }
  return null;
}

export async function fetchLyricsCascade(
  title: string,
  artist: string,
  customUrl?: string | null,
  durationSec?: number,
  youtubeId?: string | null
): Promise<FetchedLyrics | null> {
  if (youtubeId) {
    const fromYtCc = await fetchYouTubeManualLyrics(youtubeId, title, artist);
    if (fromYtCc) return fromYtCc;
  }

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
      plainLyrics: lrcResult.plainLyrics || letrasResult?.plainLyrics || "",
      syncedLrc: lrcResult.syncedLrc,
      sourceUrl: letrasResult?.sourceUrl,
    };
  }

  if (letrasResult) return letrasResult;
  if (lrcResult) return lrcResult;
  return null;
}
