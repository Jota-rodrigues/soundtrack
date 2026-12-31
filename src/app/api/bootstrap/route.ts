import { connection, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveAlbumArtwork } from "@/lib/artwork";
import importedCatalog from "@/lib/imported-playlists.json";
import { fetchAllSerializedPlaylists } from "@/lib/playlists";
import { LEGACY_DUMMY_IDS, STARTER_TRACKS } from "@/lib/seed-data";

interface ImportedTrackEntry {
  spotifyId: string;
  youtubeId: string;
  title: string;
  artist: string;
  genre: string;
  durationSec: number;
  coverUrl: string;
}

interface ImportedPlaylistEntry {
  name: string;
  description?: string;
  coverUrl?: string | null;
  spotifyIds: string[];
}

let seedPromise: Promise<void> | null = null;

async function ensureSeeded() {
  await prisma.track.deleteMany({
    where: { youtubeId: { in: LEGACY_DUMMY_IDS } },
  });

  const systemPlaylists = await prisma.playlist.findMany({
    where: { isSystem: true, name: "Top #10 Rap de Anime" },
    orderBy: { createdAt: "asc" },
  });
  if (systemPlaylists.length > 1) {
    const extraIds = systemPlaylists.slice(1).map((p) => p.id);
    await prisma.playlist.deleteMany({ where: { id: { in: extraIds } } });
  }

  // 1. Ensure starter tracks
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

  // 2. Seed all imported Spotify tracks & playlists (respecting playlists absorbed into branches)
  const impTracks = (importedCatalog.tracks ?? []) as ImportedTrackEntry[];
  const impPlaylists = (importedCatalog.playlists ?? []) as ImportedPlaylistEntry[];

  const [existingPlaylists, existingBranches] = await Promise.all([
    prisma.playlist.findMany({ select: { name: true } }),
    prisma.playlistBranch.findMany({ select: { name: true } }),
  ]);

  const knownNames = new Set([
    ...existingPlaylists.map((p) => p.name),
    ...existingBranches.map((b) => b.name),
  ]);

  const missingImpPlaylists = impPlaylists.filter((p) => !knownNames.has(p.name));

  if (missingImpPlaylists.length > 0 && impTracks.length > 0) {
    const spotifyIdToDbTrackId = new Map<string, string>();

    for (const item of impTracks) {
      const dbTrack = await prisma.track.upsert({
        where: { youtubeId: item.youtubeId },
        update: {
          coverUrl: item.coverUrl || undefined,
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
      spotifyIdToDbTrackId.set(item.spotifyId, dbTrack.id);
    }

    for (const plDef of missingImpPlaylists) {
      let pl = await prisma.playlist.findFirst({ where: { name: plDef.name } });
      if (!pl) {
        pl = await prisma.playlist.create({
          data: {
            name: plDef.name,
            description: plDef.description ?? null,
            coverUrl: plDef.coverUrl ?? null,
            isSystem: false,
          },
        });
      }

      const seenTrackIds = new Set<string>();
      let pos = 0;
      for (const spId of plDef.spotifyIds) {
        const dbTrackId = spotifyIdToDbTrackId.get(spId);
        if (!dbTrackId || seenTrackIds.has(dbTrackId)) continue;
        seenTrackIds.add(dbTrackId);

        await prisma.playlistTrack.upsert({
          where: {
            playlistId_trackId: {
              playlistId: pl.id,
              trackId: dbTrackId,
            },
          },
          update: { position: pos },
          create: {
            playlistId: pl.id,
            trackId: dbTrackId,
            position: pos,
          },
        });
        pos++;
      }
    }
  }

  // 3. Upgrade any remaining 16:9 ytimg covers asynchronously (capped batch)
  const ytThumbTracks = await prisma.track.findMany({
    where: { coverUrl: { contains: "i.ytimg.com" } },
    take: 8,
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

  // 4. Ensure starter playlist exists
  let systemPl = await prisma.playlist.findFirst({
    where: { isSystem: true, name: "Top #10 Rap de Anime" },
  });
  const starterDbTracks = await prisma.track.findMany({
    where: { youtubeId: { in: STARTER_TRACKS.map((s) => s.youtubeId) } },
  });
  if (!systemPl && starterDbTracks.length > 0) {
    systemPl = await prisma.playlist.create({
      data: {
        name: "Top #10 Rap de Anime",
        description: "Os melhores raps de anime com videoclipe e letra completa.",
        coverUrl: starterDbTracks[0]?.coverUrl ?? null,
        isSystem: true,
      },
    });
    for (let i = 0; i < starterDbTracks.length; i++) {
      await prisma.playlistTrack.upsert({
        where: {
          playlistId_trackId: {
            playlistId: systemPl.id,
            trackId: starterDbTracks[i].id,
          },
        },
        update: { position: i },
        create: {
          playlistId: systemPl.id,
          trackId: starterDbTracks[i].id,
          position: i,
        },
      });
    }
  }
}

export async function GET() {
  await connection();
  try {
    if (!seedPromise) {
      seedPromise = ensureSeeded().finally(() => {
        seedPromise = null;
      });
    }
    await seedPromise;

    const [tracks, playlists, playGroups] = await Promise.all([
      prisma.track.findMany({ orderBy: { createdAt: "asc" } }),
      fetchAllSerializedPlaylists(),
      prisma.playEvent
        .groupBy({
          by: ["trackId"],
          _count: { _all: true },
          _sum: { listenedSec: true },
        })
        .catch(() => []),
    ]);

    const trackIdSet = new Set(tracks.map((t) => t.id));
    const featuredTrackIds = [...playGroups]
      .filter((g) => trackIdSet.has(g.trackId))
      .sort(
        (a, b) =>
          (b._count?._all ?? 0) - (a._count?._all ?? 0) ||
          (b._sum?.listenedSec ?? 0) - (a._sum?.listenedSec ?? 0)
      )
      .slice(0, 6)
      .map((g) => g.trackId);

    return NextResponse.json({ tracks, playlists, featuredTrackIds });
  } catch (error) {
    console.error("Bootstrap error:", error);
    return NextResponse.json({ error: "Erro ao inicializar catálogo" }, { status: 500 });
  }
}
