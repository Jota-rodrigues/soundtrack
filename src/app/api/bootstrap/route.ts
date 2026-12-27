import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveAlbumArtwork } from "@/lib/artwork";
import { LEGACY_DUMMY_IDS, STARTER_TRACKS } from "@/lib/seed-data";

let seedPromise: Promise<void> | null = null;

async function ensureSeeded() {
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

  // Ensure starter tracks exist and always carry official 1:1 album covers
  for (const t of STARTER_TRACKS) {
    await prisma.track.upsert({
      where: { youtubeId: t.youtubeId },
      update: {
        title: t.title,
        coverUrl: t.coverUrl,
        album: t.album,
      },
      create: t,
    });
  }

  // Upgrade any other user-searched tracks still holding 16:9 ytimg thumbnails
  const ytThumbTracks = await prisma.track.findMany({
    where: { coverUrl: { contains: "i.ytimg.com" } },
    take: 12,
  });
  await Promise.all(
    ytThumbTracks.map(async (tr) => {
      const art = await resolveAlbumArtwork(tr.title, tr.artist, tr.youtubeId);
      if (!art.coverUrl.includes("i.ytimg.com")) {
        await prisma.track.update({
          where: { id: tr.id },
          data: {
            coverUrl: art.coverUrl,
            album: art.album ?? tr.album,
          },
        });
      }
    })
  );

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

  const countInSystem = await prisma.playlistTrack.count({
    where: { playlistId: playlist.id },
  });
  if (countInSystem === 0) {
    for (let i = 0; i < Math.min(allTracks.length, STARTER_TRACKS.length); i++) {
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
