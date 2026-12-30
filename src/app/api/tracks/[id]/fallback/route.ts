import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { artistSimilarity, titleSimilarity } from "@/lib/lyrics";
import { searchYouTube } from "@/lib/youtube";

const DISALLOWED_FALLBACK_WORDS =
  /\b(react|reagindo|reaction|slowed|reverb|speed up|sped up|nightcore|karaoke|cover|parodia|paródia)\b/i;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { failedYoutubeId } = (await req.json().catch(() => ({}))) as {
      failedYoutubeId?: string;
    };

    const track = await prisma.track.findUnique({ where: { id } });
    if (!track) {
      return NextResponse.json({ error: "Track não encontrada" }, { status: 404 });
    }

    const primaryArtist = track.artist.split(",")[0].trim();
    const results = await searchYouTube(`${track.title} ${primaryArtist} official audio`, 10);

    const candidates = results
      .filter((r) => {
        if (r.youtubeId === track.youtubeId || r.youtubeId === failedYoutubeId) {
          return false;
        }
        if (DISALLOWED_FALLBACK_WORDS.test(`${r.title} ${r.artist}`)) {
          return false;
        }
        if (
          track.durationSec > 0 &&
          r.durationSec > 0 &&
          Math.abs(track.durationSec - r.durationSec) > 90
        ) {
          return false;
        }
        const tSim = titleSimilarity(track.title, r.title);
        return tSim >= 0.4;
      })
      .map((r) => {
        const aSim = artistSimilarity(track.artist, r.artist);
        const tSim = titleSimilarity(track.title, r.title);
        const durPenalty =
          track.durationSec > 0 && r.durationSec > 0
            ? Math.abs(track.durationSec - r.durationSec) * 0.004
            : 0;
        const lyricPenalty = /\b(letra|lyrics)\b/i.test(r.title) && aSim < 0.5 ? 0.25 : 0;
        return {
          item: r,
          score: aSim * 0.55 + tSim * 0.45 - durPenalty - lyricPenalty,
        };
      })
      .sort((a, b) => b.score - a.score);

    const alt = candidates[0]?.item;
    if (!alt) {
      return NextResponse.json(
        { error: "Nenhuma fonte oficial alternativa encontrada" },
        { status: 404 }
      );
    }

    const existingWithAlt = await prisma.track.findUnique({
      where: { youtubeId: alt.youtubeId },
    });

    if (existingWithAlt) {
      return NextResponse.json({ track: existingWithAlt });
    }

    const updated = await prisma.track.update({
      where: { id },
      data: {
        youtubeId: alt.youtubeId,
        durationSec: alt.durationSec || track.durationSec,
      },
    });

    return NextResponse.json({ track: updated });
  } catch (error) {
    console.error("Fallback track error:", error);
    return NextResponse.json({ error: "Erro ao buscar fonte alternativa" }, { status: 500 });
  }
}
