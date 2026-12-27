import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchSerializedPlaylist } from "@/lib/playlists";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: playlistId } = await context.params;
    const body = (await req.json()) as {
      name?: string;
      description?: string;
      initialMode?: "all" | "empty";
      trackIds?: string[];
      absorbPlaylistId?: string;
      branchName?: string;
      removeSource?: boolean;
    };

    const target = await prisma.playlist.findUnique({
      where: { id: playlistId },
      include: {
        tracks: { orderBy: { position: "asc" } },
      },
    });

    if (!target) {
      return NextResponse.json({ error: "Playlist não encontrada" }, { status: 404 });
    }

    // Mode 1: Absorb another existing playlist as a branch of this playlist
    if (body.absorbPlaylistId) {
      if (body.absorbPlaylistId === playlistId) {
        return NextResponse.json(
          { error: "Não é possível absorver a própria playlist" },
          { status: 400 }
        );
      }

      const source = await prisma.playlist.findUnique({
        where: { id: body.absorbPlaylistId },
        include: {
          tracks: { orderBy: { position: "asc" } },
        },
      });

      if (!source) {
        return NextResponse.json(
          { error: "Playlist de origem não encontrada" },
          { status: 404 }
        );
      }

      const existingTrackIds = new Set(target.tracks.map((t) => t.trackId));
      let nextPos =
        target.tracks.reduce((max, t) => Math.max(max, t.position), -1) + 1;

      for (const st of source.tracks) {
        if (!existingTrackIds.has(st.trackId)) {
          await prisma.playlistTrack.upsert({
            where: {
              playlistId_trackId: {
                playlistId,
                trackId: st.trackId,
              },
            },
            update: {},
            create: {
              playlistId,
              trackId: st.trackId,
              position: nextPos++,
            },
          });
          existingTrackIds.add(st.trackId);
        }
      }

      const branchName = (body.branchName ?? source.name).trim() || source.name;
      const branch = await prisma.playlistBranch.upsert({
        where: {
          playlistId_name: {
            playlistId,
            name: branchName,
          },
        },
        update: {
          description: source.description ?? undefined,
        },
        create: {
          playlistId,
          name: branchName,
          description: source.description ?? null,
        },
      });

      for (const st of source.tracks) {
        await prisma.playlistBranchTrack.upsert({
          where: {
            branchId_trackId: {
              branchId: branch.id,
              trackId: st.trackId,
            },
          },
          update: {},
          create: {
            branchId: branch.id,
            trackId: st.trackId,
          },
        });
      }

      let removedPlaylistId: string | null = null;
      if (body.removeSource !== false && !source.isSystem) {
        await prisma.playlist.delete({ where: { id: source.id } });
        removedPlaylistId = source.id;
      }

      const playlist = await fetchSerializedPlaylist(playlistId);
      return NextResponse.json({
        playlist,
        branchId: branch.id,
        removedPlaylistId,
      });
    }

    // Mode 2: Create a brand new branch inside this playlist
    const rawName = body.name?.trim();
    if (!rawName) {
      return NextResponse.json(
        { error: "Informe um nome para a ramificação" },
        { status: 400 }
      );
    }

    const duplicate = await prisma.playlistBranch.findUnique({
      where: {
        playlistId_name: {
          playlistId,
          name: rawName,
        },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "Já existe uma ramificação com esse nome nesta playlist" },
        { status: 409 }
      );
    }

    const parentTrackIdSet = new Set(target.tracks.map((t) => t.trackId));
    let selectedTrackIds: string[] = [];

    if (Array.isArray(body.trackIds)) {
      selectedTrackIds = Array.from(
        new Set(body.trackIds.filter((tid) => parentTrackIdSet.has(tid)))
      );
    } else if (body.initialMode === "all") {
      selectedTrackIds = target.tracks.map((t) => t.trackId);
    }

    const branch = await prisma.playlistBranch.create({
      data: {
        playlistId,
        name: rawName,
        description: body.description?.trim() || null,
        tracks:
          selectedTrackIds.length > 0
            ? {
                create: selectedTrackIds.map((trackId) => ({ trackId })),
              }
            : undefined,
      },
    });

    const playlist = await fetchSerializedPlaylist(playlistId);
    return NextResponse.json({
      playlist,
      branchId: branch.id,
    });
  } catch (error) {
    console.error("Create playlist branch error:", error);
    return NextResponse.json(
      { error: "Erro ao criar ramificação da playlist" },
      { status: 500 }
    );
  }
}
