import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { STARTER_TRACKS } from "@/lib/seed-data";

export async function GET() {
  try {
    const count = await prisma.track.count();
    if (count === 0) {
      for (const t of STARTER_TRACKS) {
        await prisma.track.upsert({
          where: { youtubeId: t.youtubeId },
          update: {},
          create: t,
        });
      }

      const allTracks = await prisma.track.findMany();
      const playlist = await prisma.playlist.create({
        data: {
          name: "Top #10 Rap de Anime",
          description: "Os melhores raps de anime com videoclipe e letra completa.",
          coverUrl: allTracks[0]?.coverUrl ?? null,
          isSystem: true,
        },
      });

      for (let i = 0; i < allTracks.length; i++) {
        await prisma.playlistTrack.create({
          data: {
            playlistId: playlist.id,
            trackId: allTracks[i].id,
            position: i,
          },
        });
      }
    }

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
