import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { LEGACY_DUMMY_IDS, STARTER_TRACKS } from "@/lib/seed-data";

let seedPromise: Promise<void> | null = null;

async function ensureSeeded() {
  // Remove old dummy tracks & duplicate system playlists if present
  await prisma.track.deleteMany({
    where: { youtubeId: { in: LEGACY_DUMMY_IDS } },
  });

  const systemPlaylists = await prisma.playlist.findMany({
    where: { isSystem: true },
    orderBy: { createdAt: "asc" },
  });
  if (systemPlaylists.length > 1) {
    const extraIds = systemPlaylists.slice(1).map((p) => p.id);
    await prisma.playlist.deleteMany({ where: { id: { in: extraIds } } });
  }

  const count = await prisma.track.count();
  if (count === 0) {
    for (const t of STARTER_TRACKS) {
      await prisma.track.upsert({
        where: { youtubeId: t.youtubeId },
        update: {},
        create: t,
      });
    }

    const allTracks = await prisma.track.findMany({ orderBy: { createdAt: "asc" } });
    let playlist = await prisma.playlist.findFirst({ where: { isSystem: true } });
    if (!playlist) {
      playlist = await prisma.playlist.create({
        data: {
          name: "Top #10 Rap de Anime",
          description: "Os melhores raps de anime com videoclipe e letra completa.",
          coverUrl: allTracks[0]?.coverUrl ?? null,
          isSystem: true,
        },
      });
    } else {
      await prisma.playlist.update({
        where: { id: playlist.id },
        data: { coverUrl: allTracks[0]?.coverUrl ?? null },
      });
    }

    for (let i = 0; i < allTracks.length; i++) {
      await prisma.playlistTrack.upsert({
        where: {
          playlistId_trackId: {
            playlistId: playlist.id,
            trackId: allTracks[i].id,
          },
        },
        update: { position: i },
        create: {
          playlistId: playlist.id,
          trackId: allTracks[i].id,
          position: i,
        },
      });
    }
  }
}

export async function GET() {
  try {
    if (!seedPromise) {
      seedPromise = ensureSeeded().finally(() => {
        seedPromise = null;
      });
    }
    await seedPromise;

    const tracks = await prisma.track.findMany({
      orderBy: { createdAt: "asc" },
    });

    const playlists = await prisma.playlist.findMany({
      include: {
        tracks: {
          orderBy: { position: "asc" },
          include: { track: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      tracks,
      playlists: playlists.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        coverUrl: p.coverUrl ?? p.tracks[0]?.track.coverUrl ?? null,
        tracks: p.tracks.map((pt) => pt.track),
      })),
    });
  } catch (error) {
    console.error("Bootstrap error:", error);
    return NextResponse.json({ error: "Erro ao inicializar catálogo" }, { status: 500 });
  }
}
