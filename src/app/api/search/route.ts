import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveAlbumArtwork } from "@/lib/artwork";
import { searchYouTube } from "@/lib/youtube";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) {
    return NextResponse.json({ results: [] });
  }

  try {
    const ytResults = await searchYouTube(q, 10);

    const enriched = await Promise.all(
      ytResults.map(async (item) => {
        const existing = await prisma.track.findUnique({
          where: { youtubeId: item.youtubeId },
        });
        if (existing && !existing.coverUrl.includes("i.ytimg.com")) {
          return existing;
        }
        const art = await resolveAlbumArtwork(item.title, item.artist, item.youtubeId);
        return prisma.track.upsert({
          where: { youtubeId: item.youtubeId },
          update: {
            coverUrl: art.coverUrl,
            album: art.album ?? existing?.album ?? null,
          },
          create: {
            youtubeId: item.youtubeId,
            title: item.title,
            artist: item.artist,
            album: art.album ?? null,
            genre: item.genre,
            durationSec: item.durationSec,
            coverUrl: art.coverUrl,
          },
        });
      })
    );

    return NextResponse.json({ results: enriched });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json({ error: "Erro na busca" }, { status: 500 });
  }
}
