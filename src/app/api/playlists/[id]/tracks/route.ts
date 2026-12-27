import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchSerializedPlaylist } from "@/lib/playlists";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: playlistId } = await context.params;
    const { trackId, branchId } = (await req.json()) as {
      trackId: string;
      branchId?: string;
    };

    if (!trackId) {
      return NextResponse.json({ error: "trackId obrigatório" }, { status: 400 });
    }

    const agg = await prisma.playlistTrack.aggregate({
      where: { playlistId },
      _max: { position: true },
    });
    const nextPos = (agg._max.position ?? -1) + 1;

    await prisma.playlistTrack.upsert({
      where: { playlistId_trackId: { playlistId, trackId } },
      update: {},
      create: {
        playlistId,
        trackId,
        position: nextPos,
      },
    });

    if (branchId) {
      const branch = await prisma.playlistBranch.findFirst({
        where: { id: branchId, playlistId },
      });
      if (branch) {
        await prisma.playlistBranchTrack.upsert({
          where: { branchId_trackId: { branchId: branch.id, trackId } },
          update: {},
          create: { branchId: branch.id, trackId },
        });
      }
    }

    const playlist = await fetchSerializedPlaylist(playlistId);
    return NextResponse.json({ ok: true, playlist });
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

    await prisma.playlistBranchTrack.deleteMany({
      where: {
        trackId,
        branch: { playlistId },
      },
    });

    await prisma.playlistTrack.deleteMany({
      where: { playlistId, trackId },
    });

    const playlist = await fetchSerializedPlaylist(playlistId);
    return NextResponse.json({ ok: true, playlist });
  } catch (error) {
    console.error("Remove from playlist error:", error);
    return NextResponse.json({ error: "Erro ao remover da playlist" }, { status: 500 });
  }
}
