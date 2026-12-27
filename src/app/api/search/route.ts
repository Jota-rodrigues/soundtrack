import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { searchYouTube } from "@/lib/youtube";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) {
    return NextResponse.json({ results: [] });
  }

  try {
    const ytResults = await searchYouTube(q, 12);
    const savedTracks = [];

    for (const item of ytResults) {
      const track = await prisma.track.upsert({
        where: { youtubeId: item.youtubeId },
        update: {
          coverUrl: item.coverUrl,
        },
        create: {
          youtubeId: item.youtubeId,
          title: item.title,
          artist: item.artist,
          genre: item.genre,
          durationSec: item.durationSec,
          coverUrl: item.coverUrl,
        },
      });
      savedTracks.push(track);
    }

    return NextResponse.json({ results: savedTracks });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json({ error: "Erro na busca" }, { status: 500 });
  }
}
