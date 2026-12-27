import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchSerializedPlaylist } from "@/lib/playlists";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; branchId: string }> }
) {
  try {
    const { id: playlistId, branchId } = await context.params;
    const body = (await req.json()) as {
      name?: string;
      description?: string | null;
      toggleTrackId?: string;
      included?: boolean;
      trackIds?: string[];
    };

    const branch = await prisma.playlistBranch.findFirst({
      where: { id: branchId, playlistId },
    });
    if (!branch) {
      return NextResponse.json(
        { error: "Ramificação não encontrada" },
        { status: 404 }
      );
    }

    if (typeof body.name === "string" && body.name.trim()) {
      const nextName = body.name.trim();
      if (nextName !== branch.name) {
        const conflict = await prisma.playlistBranch.findUnique({
          where: {
            playlistId_name: {
              playlistId,
              name: nextName,
            },
          },
        });
        if (conflict) {
          return NextResponse.json(
            { error: "Já existe outra ramificação com esse nome" },
            { status: 409 }
          );
        }
        await prisma.playlistBranch.update({
          where: { id: branchId },
          data: { name: nextName },
        });
      }
    }

    if (body.description !== undefined) {
      await prisma.playlistBranch.update({
        where: { id: branchId },
        data: { description: body.description?.trim() || null },
      });
    }

    if (body.toggleTrackId) {
      if (body.included) {
        const belongsToParent = await prisma.playlistTrack.findUnique({
          where: {
            playlistId_trackId: {
              playlistId,
              trackId: body.toggleTrackId,
            },
          },
        });
        if (belongsToParent) {
          await prisma.playlistBranchTrack.upsert({
            where: {
              branchId_trackId: {
                branchId,
                trackId: body.toggleTrackId,
              },
            },
            update: {},
            create: {
              branchId,
              trackId: body.toggleTrackId,
            },
          });
        }
      } else {
        await prisma.playlistBranchTrack.deleteMany({
          where: {
            branchId,
            trackId: body.toggleTrackId,
          },
        });
      }
    }

    if (Array.isArray(body.trackIds)) {
      const parentTracks = await prisma.playlistTrack.findMany({
        where: { playlistId },
        select: { trackId: true },
      });
      const validSet = new Set(parentTracks.map((pt) => pt.trackId));
      const cleanIds = Array.from(
        new Set(body.trackIds.filter((tid) => validSet.has(tid)))
      );

      await prisma.$transaction([
        prisma.playlistBranchTrack.deleteMany({ where: { branchId } }),
        ...(cleanIds.length > 0
          ? [
              prisma.playlistBranchTrack.createMany({
                data: cleanIds.map((trackId) => ({ branchId, trackId })),
              }),
            ]
          : []),
      ]);
    }

    const playlist = await fetchSerializedPlaylist(playlistId);
    return NextResponse.json({ playlist });
  } catch (error) {
    console.error("Update playlist branch error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar ramificação" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; branchId: string }> }
) {
  try {
    const { id: playlistId, branchId } = await context.params;

    await prisma.playlistBranch.deleteMany({
      where: { id: branchId, playlistId },
    });

    const playlist = await fetchSerializedPlaylist(playlistId);
    return NextResponse.json({ ok: true, playlist });
  } catch (error) {
    console.error("Delete playlist branch error:", error);
    return NextResponse.json(
      { error: "Erro ao remover ramificação" },
      { status: 500 }
    );
  }
}
