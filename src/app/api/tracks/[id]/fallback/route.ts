import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { searchYouTube } from "@/lib/youtube";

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

    // Search alternative embeddable video (audio / lyric / topic version)
    const results = await searchYouTube(`${track.title} ${track.artist} audio`, 6);
    const alt = results.find(
      (r) => r.youtubeId !== track.youtubeId && r.youtubeId !== failedYoutubeId
    );

    if (!alt) {
      return NextResponse.json({ error: "Nenhuma fonte alternativa encontrada" }, { status: 404 });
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
