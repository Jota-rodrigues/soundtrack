import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveAlbumArtwork } from "@/lib/artwork";
import { resolveSpotifyTrackUrl } from "@/lib/spotify-import";
import { searchYouTube } from "@/lib/youtube";

export async function GET() {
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
    playlists: playlists.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      coverUrl: p.coverUrl ?? p.tracks[0]?.track.coverUrl ?? null,
      tracks: p.tracks.map((pt) => pt.track),
    })),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      name: string;
      description?: string;
      importLines?: string[];
    };

    if (!body.name?.trim()) {
      return NextResponse.json({ error: "Nome da playlist obrigatório" }, { status: 400 });
    }

    const playlist = await prisma.playlist.create({
      data: {
        name: body.name.trim(),
        description: body.description?.trim() ?? null,
      },
    });

    // Optional batch import from Spotify track URLs or "Artist - Song" text lines
    if (Array.isArray(body.importLines) && body.importLines.length > 0) {
      let pos = 0;
      for (const line of body.importLines.slice(0, 120)) {
        const q = line.trim();
        if (!q) continue;

        const spResolved = q.includes("open.spotify.com/track/")
          ? await resolveSpotifyTrackUrl(q)
          : null;

        let track;
        if (spResolved) {
          track = await prisma.track.upsert({
            where: { youtubeId: spResolved.youtubeId },
            update: { coverUrl: spResolved.coverUrl },
            create: spResolved,
          });
        } else {
          const results = await searchYouTube(q, 1);
          const item = results[0];
          if (!item) continue;

          const art = await resolveAlbumArtwork(item.title, item.artist, item.youtubeId);
          track = await prisma.track.upsert({
            where: { youtubeId: item.youtubeId },
            update: {
              coverUrl: art.coverUrl,
              album: art.album ?? undefined,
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
        }

        await prisma.playlistTrack.upsert({
          where: { playlistId_trackId: { playlistId: playlist.id, trackId: track.id } },
          update: {},
          create: {
            playlistId: playlist.id,
            trackId: track.id,
            position: pos++,
          },
        });
      }
    }

    const full = await prisma.playlist.findUnique({
      where: { id: playlist.id },
      include: {
        tracks: {
          orderBy: { position: "asc" },
          include: { track: true },
        },
      },
    });

    return NextResponse.json({
      playlist: {
        id: full!.id,
        name: full!.name,
        description: full!.description,
        coverUrl: full!.coverUrl ?? full!.tracks[0]?.track.coverUrl ?? null,
        tracks: full!.tracks.map((pt) => pt.track),
      },
    });
  } catch (error) {
    console.error("Create playlist error:", error);
    return NextResponse.json({ error: "Erro ao criar playlist" }, { status: 500 });
  }
}
