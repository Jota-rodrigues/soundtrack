import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveAlbumArtwork } from "@/lib/artwork";
import {
  fetchAllSerializedPlaylists,
  fetchSerializedPlaylist,
} from "@/lib/playlists";
import { resolveSpotifyTrackUrl } from "@/lib/spotify-import";
import { searchYouTube } from "@/lib/youtube";

export async function GET() {
  await connection();
  const playlists = await fetchAllSerializedPlaylists();
  return NextResponse.json({ playlists });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      name: string;
      description?: string;
      importLines?: string[];
      initialTrackIds?: string[];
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

    let pos = 0;

    if (Array.isArray(body.initialTrackIds) && body.initialTrackIds.length > 0) {
      for (const trackId of body.initialTrackIds) {
        await prisma.playlistTrack.upsert({
          where: { playlistId_trackId: { playlistId: playlist.id, trackId } },
          update: {},
          create: {
            playlistId: playlist.id,
            trackId,
            position: pos++,
          },
        });
      }
    }

    // Optional batch import from Spotify track URLs or "Artist - Song" text lines
    if (Array.isArray(body.importLines) && body.importLines.length > 0) {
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

    const full = await fetchSerializedPlaylist(playlist.id);
    return NextResponse.json({ playlist: full });
  } catch (error) {
    console.error("Create playlist error:", error);
    return NextResponse.json({ error: "Erro ao criar playlist" }, { status: 500 });
  }
}
