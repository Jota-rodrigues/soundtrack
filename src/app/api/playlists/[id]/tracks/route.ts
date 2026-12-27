import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: playlistId } = await context.params;
    const { trackId } = (await req.json()) as { trackId: string };

    if (!trackId) {
      return NextResponse.json({ error: "trackId obrigatório" }, { status: 400 });
    }

    const count = await prisma.playlistTrack.count({ where: { playlistId } });

    await prisma.playlistTrack.upsert({
      where: { playlistId_trackId: { playlistId, trackId } },
      update: {},
      create: {
        playlistId,
        trackId,
        position: count,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Add to playlist error:", error);
    return NextResponse.json({ error: "Erro ao adicionar à playlist" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: playlistId } = await context.params;
    const trackId = req.nextUrl.searchParams.get("trackId");
    if (!trackId) {
      return NextResponse.json({ error: "trackId obrigatório" }, { status: 400 });
    }

    await prisma.playlistTrack.deleteMany({
      where: { playlistId, trackId },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Remove from playlist error:", error);
    return NextResponse.json({ error: "Erro ao remover da playlist" }, { status: 500 });
  }
}
